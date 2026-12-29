// The live guide agent. A fixed pipeline, not an open-ended loop:
//   1. find the provider's developer docs
//   2. read the official pages about OAuth apps, scopes and review
//   3. read what integration vendors and the community report
//   4. probe the provider's live OAuth endpoints ourselves
//   5. one model call writes the guide, quoting a source for every claim
//   6. code checks every quote against the pages we actually read and
//      downgrades anything it can't find to "unverified"
// Each stage reports progress so the UI can show the work as it happens.
import { z } from "zod";
import { Guide, Evidence, type Source } from "../schema";
import { checkIntegrity } from "../integrity";
import { slugify } from "../format";
import { search, hostOf, rootDomain, type SearchHit, QuotaError } from "./web";
import { probeDiscovery, probeAuthorize, COMPOSIO_CALLBACK, type ProbeRecord } from "./probes";
import { generateJson, LlmQuotaError } from "./llm";
import { SYSTEM_PROMPT, buildPrompt } from "./prompt";

export type AgentEvent =
  | { type: "stage"; id: StageId; status: "running" | "done" | "failed"; detail?: string }
  | { type: "log"; stage: StageId; text: string; url?: string }
  | { type: "guide"; id: string; guide: Guide; downgraded: number; verified: number }
  | { type: "error"; message: string };

export { STAGES, type StageId } from "./stages";
import type { StageId } from "./stages";

// Sites that write about everyone's APIs. They are never the "official" domain.
const VENDOR_DOMAINS = [
  "composio.dev", "nango.dev", "pipedream.com", "merge.dev", "unified.to", "arcade.dev", "useparagon.com",
  "zapier.com", "make.com", "n8n.io", "rollout.com", "apideck.com", "getknit.dev", "truto.one", "auth0.com", "clerk.com",
];
const COMMUNITY_DOMAINS = [
  "reddit.com", "stackoverflow.com", "stackexchange.com", "medium.com", "dev.to", "github.com", "youtube.com",
  "news.ycombinator.com", "quora.com", "linkedin.com", "x.com", "twitter.com", "hashnode.dev", "substack.com",
];

// Free hosting where anyone can publish. A page here is never the provider's own docs.
const SHARED_HOSTS = [
  "github.io", "gitbook.io", "readme.io", "vercel.app", "netlify.app", "herokuapp.com", "notion.site", "pages.dev",
  "blogspot.com", "wordpress.com", "webflow.io", "framer.website", "substack.com", "mintlify.app",
];
// Products whose developer docs live on a parent company's domain.
const FAMILIES: [RegExp, string[]][] = [
  [/\b(gmail|google|youtube|g ?suite|workspace|bigquery|firebase)\b/i, ["google.com"]],
  [/\b(outlook|microsoft|office ?365|m365|teams|onedrive|sharepoint|excel|onenote|powerpoint|dynamics|azure|entra|bing)\b/i, ["microsoft.com"]],
  [/\b(jira|confluence|atlassian|trello|bitbucket)\b/i, ["atlassian.com"]],
  [/\b(instagram|facebook|whatsapp|meta|threads)\b/i, ["facebook.com", "meta.com"]],
  [/\b(amazon|aws|alexa)\b/i, ["amazon.com", "amazon.dev"]],
];

type Page = { id: string; url: string; title: string; kind: Source["kind"]; text: string; excerpt: string };

const KEYWORDS =
  /oauth|scope|review|approv|verif|redirect|callback|client id|client_id|client secret|marketplace|publish|install|rate limit|token|consent|partner|security|distribut|listing|submit|production|sandbox|developer account|app directory|business|limit|users|admin|assessment|audit|restricted|sensitive|policy|pricing|paid|plan|tier|quota|unverified|test user|allowlist|whitelist|install/i;

/** Keep the paragraphs that talk about OAuth setup and review, plus a little context. */
function excerpt(text: string, max = 4500): string {
  const paras = text.split(/\n+/).map((p) => p.trim()).filter((p) => p.length > 30);
  const keep = new Set<number>();
  paras.forEach((p, i) => {
    if (KEYWORDS.test(p)) [i - 1, i, i + 1].forEach((j) => j >= 0 && j < paras.length && keep.add(j));
  });
  let out = "";
  for (const i of [...keep].sort((a, b) => a - b)) {
    if (out.length + paras[i].length > max) break;
    out += paras[i] + "\n";
  }
  return out || text.slice(0, max);
}

const onRoot = (host: string, root: string) => host === root || host.endsWith("." + root);

// Forums on the provider's own domain (community.spotify.com, devforum.zoom.us) are user posts, not docs.
const FORUM_HOST = /^(community|communities|forum|forums|devforum|discuss|discussion|discussions|answers|support-community|feedback|ideas)\./;

function classify(url: string, official: string[]): Source["kind"] {
  const host = hostOf(url);
  if (SHARED_HOSTS.some((d) => onRoot(host, d))) return "community";
  if (FORUM_HOST.test(host) || /\/(community|forums?|answers)\//.test(url)) return "community";
  if (official.some((r) => onRoot(host, r))) return "official";
  if (VENDOR_DOMAINS.some((d) => host === d || host.endsWith("." + d))) return "vendor";
  return "community";
}

/**
 * Work out which domains are the provider's own. Returns [] when unsure, so the
 * caller can ask for a website instead of trusting a stranger's docs.
 */
function pickOfficialRoots(input: string, hits: SearchHit[]): string[] {
  const raw = input.trim();
  if (/^https?:\/\/|\.[a-z]{2,}(\/|$)/i.test(raw)) {
    const h = hostOf(raw.startsWith("http") ? raw : `https://${raw}`);
    if (h) return [rootDomain(h)];
  }
  const family = FAMILIES.find(([re]) => re.test(raw));
  if (family) return family[1];

  const tokens = raw.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
  const label = (root: string) => root.split(".")[0];
  const matches = (root: string) => tokens.some((t) => label(root) === t || (t.length >= 4 && label(root).includes(t)));
  const score = new Map<string, number>();
  hits.forEach((hit, rank) => {
    const host = hostOf(hit.url);
    const root = rootDomain(host);
    if (!root || SHARED_HOSTS.some((d) => onRoot(host, d))) return;
    // github.com is a community site, unless the app being researched is GitHub.
    const thirdParty = [...VENDOR_DOMAINS, ...COMMUNITY_DOMAINS].includes(root);
    if (thirdParty && !(label(root) === tokens[0])) return;
    if (!matches(root)) return;
    score.set(root, (score.get(root) ?? 0) + 1 + (hits.length - rank) / hits.length);
  });
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r]) => r);
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// What the model writes. Code fills in identity, sources, tests and the callback.
const Draft = Guide.omit({
  slug: true,
  status: true,
  checked: true,
  generation: true,
  sources: true,
  tests: true,
  reviewLog: true,
  templates: true,
}).extend({
  composio: z.object({
    managedApp: z.enum(["yes", "no", "unknown"]),
    advice: z.string(),
    notes: z.array(z.string()).optional(),
    evidence: Evidence,
  }),
});
export type Draft = z.infer<typeof Draft>;

export async function runAgent(appInput: string, emit: (e: AgentEvent) => void): Promise<Guide | null> {
  const started = Date.now();
  const app = appInput.trim().slice(0, 80);
  let searches = 0;
  const pages = new Map<string, Page>();
  const addPage = (hit: SearchHit, official: string[]) => {
    const key = hit.url.split("#")[0];
    if (pages.has(key) || !hit.content || hit.content.length < 200) return;
    const id = `s${pages.size + 1}`;
    pages.set(key, {
      id,
      url: key,
      title: hit.title || key,
      kind: classify(key, official),
      text: hit.content,
      excerpt: excerpt(hit.content),
    });
    emit({ type: "log", stage: pages.get(key)!.kind === "official" ? "official" : "community", text: `Read: ${hit.title || key}`, url: key });
  };
  const doSearch = async (stage: StageId, q: string, opts: Parameters<typeof search>[1] = {}) => {
    searches++;
    emit({ type: "log", stage, text: `Search: ${q}${opts.includeDomains ? `  (only ${opts.includeDomains.join(", ")})` : ""}` });
    return search(q, opts);
  };

  try {
    // 1. Find the docs
    emit({ type: "stage", id: "docs", status: "running" });
    const first = await doSearch("docs", `${app} OAuth 2.0 developer documentation create app`, { maxResults: 8 });
    let roots = pickOfficialRoots(app, first);
    if (!roots.length) {
      // Integration vendors often outrank the provider for "OAuth" queries. Ask for its own developer site instead.
      const second = await doSearch("docs", `${app} API developers official documentation site`, { maxResults: 8 });
      roots = pickOfficialRoots(app, second);
      first.push(...second.filter((h) => roots.includes(rootDomain(hostOf(h.url)))));
    }
    const official = roots[0] ?? "";
    if (!official) {
      emit({ type: "stage", id: "docs", status: "failed", detail: "Could not identify the provider's own website." });
      emit({ type: "error", message: `I couldn't find developer docs for "${app}". Try its website address instead, e.g. "pipedrive.com".` });
      return null;
    }
    emit({ type: "stage", id: "docs", status: "done", detail: `Official domain${roots.length > 1 ? "s" : ""}: ${roots.join(", ")}` });

    // 2 + 3. Official pages and outside reports, searched in parallel
    emit({ type: "stage", id: "official", status: "running" });
    emit({ type: "stage", id: "community", status: "running" });
    const [o1, o2, o3, o4, c1, c2] = await Promise.all([
      doSearch("official", `${app} OAuth app client ID redirect URI setup`, { includeDomains: roots, maxResults: 3, withContent: true }),
      doSearch("official", `${app} app review approval publish marketplace listing requirements`, { includeDomains: roots, maxResults: 3, withContent: true }),
      doSearch("official", `${app} OAuth scopes permissions rate limits`, { includeDomains: roots, maxResults: 2, withContent: true }),
      doSearch("official", `${app} app verification security assessment admin consent restricted scopes user limit`, { includeDomains: roots, maxResults: 3, withContent: true }),
      doSearch("community", `${app} OAuth app approval review how long experience`, { maxResults: 4, withContent: true }),
      doSearch("community", `${app} Composio auth config toolkit`, { includeDomains: ["docs.composio.dev", "composio.dev"], maxResults: 2, withContent: true }),
    ]);
    [...o1, ...o2, ...o3, ...o4].forEach((h) => addPage(h, roots));
    first.forEach((h) => classify(h.url, roots) === "official" && addPage(h, roots));
    [...c1, ...c2].forEach((h) => addPage(h, roots));
    const list = [...pages.values()];
    const nOfficial = list.filter((p) => p.kind === "official").length;
    emit({
      type: "stage",
      id: "official",
      status: nOfficial ? "done" : "failed",
      detail: nOfficial ? `${nOfficial} official page${nOfficial > 1 ? "s" : ""} read` : "No readable official pages; the guide will lean on outside sources",
    });
    emit({ type: "stage", id: "community", status: "done", detail: `${list.length - nOfficial} outside page${list.length - nOfficial === 1 ? "" : "s"} read` });

    // 4. Probe live endpoints
    emit({ type: "stage", id: "probe", status: "running" });
    const probes: { id: string; record: ProbeRecord }[] = [];
    const hostCandidates = [official, `auth.${official}`, `login.${official}`, `accounts.${official}`, `oauth.${official}`, `api.${official}`];
    const disc = await probeDiscovery(hostCandidates);
    const today = new Date().toISOString().slice(0, 10);
    if (disc.found) {
      const f = disc.found;
      probes.push({
        id: `t${probes.length + 1}`,
        record: {
          what: "OAuth discovery document is published",
          url: f.url,
          ok: true,
          result: `Found at ${f.url}. Authorize: ${f.authorizationEndpoint ?? "n/a"}. Token: ${f.tokenEndpoint ?? "n/a"}. PKCE methods: ${
            f.pkceMethods?.join(", ") || "not listed"
          }.${f.scopesSample?.length ? ` Sample scopes: ${f.scopesSample.slice(0, 6).join(", ")}.` : ""}`,
        },
      });
      emit({ type: "log", stage: "probe", text: `Discovery document found: ${f.url}`, url: f.url });
    } else {
      emit({ type: "log", stage: "probe", text: `No OAuth discovery document on ${official} or its auth subdomains` });
    }
    // Authorize URLs: discovery first, then any authorize-looking URL quoted in the official pages
    const authUrls = new Set<string>();
    if (disc.found?.authorizationEndpoint) authUrls.add(disc.found.authorizationEndpoint);
    for (const p of list.filter((x) => x.kind === "official")) {
      for (const m of p.text.matchAll(/https:\/\/[a-z0-9.-]+\/[^\s"'<>)\]]*(?:authorize|oauth2?\/auth)[^\s"'<>)\]?]*/gi)) {
        if (roots.includes(rootDomain(hostOf(m[0])))) authUrls.add(m[0].replace(/[.,;:]+$/, ""));
      }
    }
    for (const u of [...authUrls].slice(0, 2)) {
      const r = await probeAuthorize(u);
      probes.push({ id: `t${probes.length + 1}`, record: r });
      emit({ type: "log", stage: "probe", text: `Authorize endpoint ${u}: ${r.result}`, url: u });
    }
    emit({ type: "stage", id: "probe", status: "done", detail: `${probes.length} live check${probes.length === 1 ? "" : "s"} recorded` });

    if (!list.length) {
      emit({ type: "error", message: "The searches returned no readable pages, so there's nothing to base a guide on. Try again in a minute." });
      return null;
    }

    // 5. Write
    emit({ type: "stage", id: "write", status: "running" });
    const { data: draft, info } = await generateJson(Draft, SYSTEM_PROMPT, buildPrompt({ app, official, pages: list, probes, today }), {
      onRetry: (why) => emit({ type: "log", stage: "write", text: why }),
    });
    emit({ type: "stage", id: "write", status: "done", detail: `Written by ${info.model} in ${Math.round(info.ms / 1000)}s` });

    // 6. Check
    emit({ type: "stage", id: "check", status: "running" });
    const byId = new Map(list.map((p) => [p.id, p]));
    const testIds = new Set(probes.map((p) => p.id));
    let downgraded = 0;
    let verified = 0;
    // Model ids come back as "s3", "[s3]", "S3" or "3". Accept all of them.
    const cleanId = (id: string) => {
      const m = String(id).toLowerCase().match(/s?(\d+)/);
      return m ? `s${m[1]}` : "";
    };
    const normText = new Map(list.map((p) => [p.id, norm(p.text)]));
    const rank = { official: 0, vendor: 1, community: 2 } as const;
    const fix = (e: z.infer<typeof Evidence>): z.infer<typeof Evidence> => {
      const ids = [...new Set(e.sourceIds.map(cleanId))].filter((id) => byId.has(id));
      const tIds = (e.testIds ?? []).filter((id) => testIds.has(id));
      if (e.level === "tested" && tIds.length) return { ...e, sourceIds: ids, testIds: tIds };
      const src = ids[0] ? byId.get(ids[0]) : undefined;
      const quote = e.quote?.trim();
      const q = quote && quote.length >= 12 ? norm(quote) : "";
      if (src && q && normText.get(src.id)!.includes(q)) {
        verified++;
        return { level: src.kind, sourceIds: ids, quote, quoteVerified: true, note: e.note };
      }
      // The quote is real but the model cited the wrong page: credit the page it is actually on.
      const actual = q ? list.filter((p) => normText.get(p.id)!.includes(q)).sort((x, y) => rank[x.kind] - rank[y.kind])[0] : undefined;
      if (actual) {
        verified++;
        return {
          level: actual.kind,
          sourceIds: [actual.id, ...ids.filter((id) => id !== actual.id)],
          quote,
          quoteVerified: true,
          note: [e.note, `Quote found on ${actual.id}; the draft cited ${ids[0] ?? "no source"}.`].filter(Boolean).join(" "),
        };
      }
      downgraded++;
      return {
        level: "unverified",
        sourceIds: ids,
        quote,
        quoteVerified: false,
        note: src ? "The quoted text was not found on the cited page." : "No source we read supports this.",
      };
    };
    const guide: Guide = {
      ...draft,
      slug: slugify(app),
      status: "generated",
      checked: { date: today, by: "agent" },
      generation: { model: info.model, at: new Date().toISOString(), searches, pagesRead: list.length, seconds: (Date.now() - started) / 1000 },
      composio: {
        ...draft.composio,
        evidence: fix(draft.composio.evidence),
        callback: {
          url: COMPOSIO_CALLBACK,
          legacy: "https://backend.composio.dev/api/v1/auth-apps/add",
          instruction: "Copy the redirect URI shown on your auth config in the Composio dashboard and paste it into the provider's settings exactly. Composio's white-labeling guide recommends the v3 URL above.",
        },
      },
      paths: draft.paths.map((p) => ({ ...p, evidence: fix(p.evidence) })),
      gates: draft.gates.map((x) => ({ ...x, evidence: fix(x.evidence) })),
      steps: draft.steps.map((s) => ({ ...s, evidence: fix(s.evidence) })),
      requirements: draft.requirements.map((r) => ({ ...r, evidence: fix(r.evidence) })),
      gotchas: draft.gotchas.map((x) => ({ ...x, evidence: fix(x.evidence) })),
      blockers: draft.blockers.map((x) => ({ ...x, evidence: fix(x.evidence) })),
      conflicts: draft.conflicts?.map((c) => ({ ...c, positions: c.positions.map((p) => ({ ...p, sourceIds: p.sourceIds.map(cleanId).filter((id) => byId.has(id)) })) })),
      recentChanges: draft.recentChanges?.map((c) => ({ ...c, sourceIds: c.sourceIds.map(cleanId).filter((id) => byId.has(id)) })),
      tests: probes.map((p) => ({ id: p.id, what: p.record.what, date: today, result: p.record.result, method: "endpoint-probe" as const })),
      sources: list.map((p) => ({ id: p.id, title: p.title.slice(0, 160), url: p.url, kind: p.kind, accessed: today })),
    };
    repair(guide);
    const issues = checkIntegrity(guide).filter((i) => !i.problem.startsWith("no supporting quote"));
    emit({
      type: "stage",
      id: "check",
      status: "done",
      detail: `${verified} claim${verified === 1 ? "" : "s"} matched their source, ${downgraded} marked unverified${issues.length ? `, ${issues.length} structural fix${issues.length === 1 ? "" : "es"} needed` : ""}`,
    });
    emit({ type: "guide", id: guide.slug, guide, downgraded, verified });
    return guide;
  } catch (e) {
    const message =
      e instanceof QuotaError
        ? "The free search quota is used up for now. Library guides still work; live generation will be back when the quota resets."
        : e instanceof LlmQuotaError
        ? "The free model quota is used up for now (all fallback models are busy or capped). Library guides still work; try again in a few minutes."
        : (e as Error).message || "Something went wrong.";
    emit({ type: "error", message });
    return null;
  }
}

/** Fix references the model got wrong instead of throwing the whole guide away. */
function repair(g: Guide) {
  const gateIds = new Set(g.gates.map((x) => x.id));
  const pathIds = new Set(g.paths.map((p) => p.id));
  g.paths.forEach((p) => {
    p.gateIds = p.gateIds.filter((id) => gateIds.has(id));
    for (const est of [p.effort, p.wait]) {
      if (est.basis === "unknown") est.range = null;
      else if (!est.range) est.basis = "unknown";
      if (est.range && est.range.min > est.range.max) [est.range.min, est.range.max] = [est.range.max, est.range.min];
    }
  });
  g.gates.forEach((x) => {
    if (x.wait) {
      if (x.wait.basis === "unknown") x.wait.range = null;
      else if (!x.wait.range) x.wait.basis = "unknown";
    }
  });
  g.steps.forEach((s) => {
    if (s.pathIds) s.pathIds = s.pathIds.filter((id) => pathIds.has(id));
    if (s.pathIds && !s.pathIds.length) delete s.pathIds;
  });
  g.requirements.forEach((r) => {
    if (r.pathIds) r.pathIds = r.pathIds.filter((id) => pathIds.has(id));
    if (r.pathIds && !r.pathIds.length) delete r.pathIds;
  });
  if (!pathIds.has(g.defaultPathId)) g.defaultPathId = g.paths[0]?.id ?? "default";
}
