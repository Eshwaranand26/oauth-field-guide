// Re-fetch every cited page and check that each quote is still on it.
// Usage: npm run reverify            (all reviewed guides)
//        npm run reverify -- slack   (one guide)
// Writes data/reports/reverify.json. Exit code 1 if any quote has disappeared.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Guide, type Evidence } from "../src/lib/schema";
import { htmlToText } from "../src/lib/agent/web";

const UA = "Mozilla/5.0 (compatible; OAuthFieldGuide-reverify/1.0)";
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

type PageText = { status: number; variants: string[] };
const pages = new Map<string, Promise<PageText>>();

function fetchPage(url: string): Promise<PageText> {
  const key = url.split("#")[0];
  if (!pages.has(key)) {
    pages.set(
      key,
      (async () => {
        try {
          const res = await fetch(key, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
          const html = await res.text();
          // Three readings of the same page, because a quote can straddle inline tags.
          return {
            status: res.status,
            variants: [htmlToText(html), html.replace(/<[^>]+>/g, " "), html.replace(/<[^>]+>/g, "")].map(norm),
          };
        } catch {
          return { status: 0, variants: [] };
        }
      })(),
    );
  }
  return pages.get(key)!;
}

type Row = { guide: string; where: string; sourceId: string; url: string; status: "found" | "missing" | "unreachable"; http: number; quote: string };

async function main() {
  const dir = join(process.cwd(), "data", "guides");
  const only = process.argv[2];
  const files = readdirSync(dir).filter((f) => f.endsWith(".json") && (!only || f.startsWith(only)));
  const jobs: Promise<Row>[] = [];

  for (const file of files) {
    const g = Guide.parse(JSON.parse(readFileSync(join(dir, file), "utf8")));
    const byId = new Map(g.sources.map((s) => [s.id, s]));
    const claims: [string, Evidence][] = [
      ["composio", g.composio.evidence],
      ...g.paths.map((x, i) => [`paths[${i}]`, x.evidence] as [string, Evidence]),
      ...g.gates.map((x, i) => [`gates[${i}]`, x.evidence] as [string, Evidence]),
      ...g.steps.map((x, i) => [`steps[${i}]`, x.evidence] as [string, Evidence]),
      ...g.requirements.map((x, i) => [`requirements[${i}]`, x.evidence] as [string, Evidence]),
      ...g.gotchas.map((x, i) => [`gotchas[${i}]`, x.evidence] as [string, Evidence]),
      ...g.blockers.map((x, i) => [`blockers[${i}]`, x.evidence] as [string, Evidence]),
    ];
    for (const [where, e] of claims) {
      if (!e.quote || !e.sourceIds.length) continue;
      const src = byId.get(e.sourceIds[0]);
      if (!src) continue;
      jobs.push(
        fetchPage(src.url).then((p) => {
          const q = norm(e.quote!);
          const status: Row["status"] = !p.variants.length || p.status >= 400 ? "unreachable" : p.variants.some((v) => v.includes(q)) ? "found" : "missing";
          return { guide: g.slug, where, sourceId: src.id, url: src.url, status, http: p.status, quote: e.quote! };
        }),
      );
    }
  }

  const rows = await Promise.all(jobs);
  const count = (s: Row["status"]) => rows.filter((r) => r.status === s).length;
  console.log(`${rows.length} quotes on ${pages.size} pages: ${count("found")} found, ${count("missing")} missing, ${count("unreachable")} unreachable`);
  for (const r of rows.filter((x) => x.status !== "found")) {
    console.log(`  ${r.status.padEnd(11)} ${r.guide} ${r.where} ${r.sourceId} (HTTP ${r.http}) ${r.url}\n              "${r.quote.slice(0, 90)}"`);
  }
  mkdirSync(join(process.cwd(), "data", "reports"), { recursive: true });
  writeFileSync(
    join(process.cwd(), "data", "reports", "reverify.json"),
    JSON.stringify({ date: new Date().toISOString().slice(0, 10), total: rows.length, found: count("found"), missing: count("missing"), unreachable: count("unreachable"), rows: rows.filter((r) => r.status !== "found") }, null, 2),
  );
  if (count("missing")) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
