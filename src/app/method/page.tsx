import type { Metadata } from "next";
import Link from "next/link";
import { allGuides, readReport } from "@/lib/guides";
import { evidenceMeta, tierMeta } from "@/lib/format";
import { evidenceTone, linkClass, tierTone } from "@/components/tones";
import type { EvidenceLevel, Tier } from "@/lib/schema";

export const metadata: Metadata = { title: "How it's checked" };

type Verification = {
  date: string;
  method: string;
  items: {
    guide: string;
    claim: string;
    verdict: "confirmed" | "corrected" | "outdated" | "unverifiable";
    finding: string;
    url?: string;
    applied?: boolean;
    appliedNote?: string;
  }[];
};
type Eval = {
  date: string;
  method: string;
  rows: {
    app: string;
    curatedTier: Tier;
    generatedTier: Tier | null;
    gatesExpected: string[];
    gatesFound: string[];
    managedMatch: boolean;
    input: string;
    verified: number;
    downgraded: number;
    seconds: number;
    notes: string;
  }[];
};

type EvalHistory = {
  runs: {
    run: number;
    tiersMatched: number;
    apps: number;
    gatesFound: number;
    gatesExpected: number;
    quotesFound: number;
    quotes: number;
    note: string;
  }[];
};

const verdictStyle: Record<Verification["items"][number]["verdict"], string> = {
  confirmed: "text-success",
  corrected: "text-warning",
  outdated: "text-danger",
  unverifiable: "text-ink-muted",
};

export default function MethodPage() {
  const guides = allGuides();
  const verification = readReport<Verification>("verification");
  const evals = readReport<Eval>("eval");
  const evalsV1 = readReport<Eval>("eval-v1");
  const history = readReport<EvalHistory>("eval-history");
  const summarize = (e: Eval) => {
    const tiers = e.rows.filter((r) => r.generatedTier === r.curatedTier).length;
    const found = e.rows.reduce((n, r) => n + r.gatesFound.length, 0);
    const expected = e.rows.reduce((n, r) => n + r.gatesExpected.length, 0);
    const ok = e.rows.reduce((n, r) => n + r.verified, 0);
    const all = e.rows.reduce((n, r) => n + r.verified + r.downgraded, 0);
    return `${tiers} of ${e.rows.length} hardest tiers matched, ${found} of ${expected} gate types found, ${ok} of ${all} quotes found on their page`;
  };
  const tests = guides.flatMap((g) => (g.tests ?? []).map((t) => ({ ...t, guide: g })));
  const reviewLogs = guides.flatMap((g) => (g.reviewLog ?? []).map((r) => ({ ...r, guide: g })));

  return (
    <article className="max-w-3xl space-y-14 text-ink">
      <header className="space-y-4">
        <h1 className="font-display text-display font-medium text-ink">How the guides are built and checked</h1>
        <p className="max-w-prose text-lg text-ink">
          Provider docs go stale, forum answers contradict them, and an agent can write a confident sentence that no page
          supports. This page lists what was checked, how, and what turned out to be wrong.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">Evidence levels</h2>
        <p>Every step, gate, requirement and gotcha carries one of these labels and links to its sources.</p>
        <ul className="space-y-2">
          {(Object.keys(evidenceMeta) as EvidenceLevel[]).map((k) => (
            <li key={k} className="flex gap-3">
              <span aria-hidden className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${evidenceTone[k].dot}`} />
              <span>
                <strong className={`font-semibold ${evidenceTone[k].text}`}>{evidenceMeta[k].label}.</strong> {evidenceMeta[k].blurb}
              </span>
            </li>
          ))}
        </ul>
        <p>
          A claim above Unverified must include a short verbatim quote from its first source. That makes it checkable by a
          script, not only by a reader: <code className="rounded-sm bg-well px-1 font-mono text-sm">npm run reverify</code> fetches every source again
          and reports quotes that have disappeared.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">Difficulty tiers</h2>
        <p>
          Tiers describe the kind of gate you face, not a score. Your own work and the provider&apos;s wait are shown
          separately, because a two-hour setup with a six-week review is a different problem from a two-day build with no
          review.
        </p>
        <ul className="space-y-2">
          {(Object.keys(tierMeta) as Tier[]).map((t) => (
            <li key={t} className="flex gap-3">
              <span aria-hidden className={`mt-2 h-2.5 w-2.5 shrink-0 ${tierTone[t].mark}`} />
              <span>
              <strong className={`font-semibold ${tierTone[t].text}`}>{tierMeta[t].label}.</strong> {tierMeta[t].blurb}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">How the live agent works</h2>
        <p>
          It runs the same six stages every time instead of letting a model plan its own research. That keeps it inside free
          quotas (7 searches and one model call per guide), makes runs comparable, and means a failure lands in a known
          stage.
        </p>
        <ol className="list-decimal space-y-2 pl-6 marker:font-mono marker:text-accent">
          <li>Search for the provider&apos;s developer docs and pick its official domain (aggregator and blog sites are excluded).</li>
          <li>Run four searches restricted to that domain: app setup, review and publishing, scopes and limits, and verification, security review and admin consent.</li>
          <li>Run one open search for developer reports, and one on Composio&apos;s docs for the toolkit page.</li>
          <li>
            Probe the provider&apos;s live OAuth endpoints: the discovery documents, and the authorize URL with a fake client ID
            to see how it responds. These become the guide&apos;s test records.
          </li>
          <li>
            One model call writes the guide as structured JSON. Each claim has to cite a page by ID and quote it word for word.
          </li>
          <li>
            Code (not the model) looks for each quote on the cited page. If it is there, the claim takes the level of that page
            (official, vendor or community). If the quote is on a different page the agent read, the claim is credited to that page. If it is on none of them, the claim is marked Unverified and says so.
          </li>
        </ol>
        <p>
          The agent never creates accounts, accepts terms or submits anything. The guide it writes marks which steps a coding
          agent can do, and the &ldquo;Copy for your coding agent&rdquo; button exports the steps with those rules attached.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">How the library guides were made</h2>
        <p>
          A research agent wrote each one from primary sources, following a shared brief that is committed with the code
          (<code className="rounded-sm bg-well px-1 font-mono text-sm">prompts/guide-researcher.md</code>). A schema and an integrity script reject a
          guide with broken references, an Official claim citing a non-official page, or a missing quote. A second agent that
          had not seen the first one&apos;s reasoning then re-fetched a sample of the claims and judged each one. Several of its corrections were effort ranges that didn&apos;t add up to the guide&apos;s own step times, so validation now warns whenever a path&apos;s effort and its steps disagree.
          {guides.some((g) => g.status === "generated-reviewed") &&
            " The Zoom guide went the other way: the live agent wrote it, then a reviewer corrected it against sources and logged every change."}
        </p>
      </section>

      {verification && (
        <section className="space-y-3">
          <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">Verification sample ({verification.date})</h2>
          <p>{verification.method}</p>
          <p className="font-mono text-sm text-ink-muted">
            {(["confirmed", "corrected", "outdated", "unverifiable"] as const)
              .map((v) => `${verification.items.filter((i) => i.verdict === v).length} ${v}`)
              .join(" · ")}
          </p>
          <div className="divide-y divide-line border-y border-line">
            {verification.items.map((i, n) => (
              <div key={n} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-mono text-xs font-semibold ${verdictStyle[i.verdict]}`}>{i.verdict}</span>
                  <Link href={`/guides/${i.guide}`} className="text-ink-muted underline-offset-2 hover:text-ink hover:underline">
                    {guides.find((g) => g.slug === i.guide)?.name ?? i.guide}
                  </Link>
                </div>
                <p className="mt-1 font-semibold text-ink">{i.claim}</p>
                <p className="mt-1 text-ink">
                  {i.finding}{" "}
                  {i.url && (
                    <a href={i.url} target="_blank" rel="noreferrer" className={linkClass}>
                      source
                    </a>
                  )}
                </p>
                {i.appliedNote && (
                  <p className="mt-1 text-success">
                    {i.applied === false ? "Not changed: " : "Fixed in the guide: "}
                    {i.appliedNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {reviewLogs.length > 0 && (
        <section className="space-y-3">
          <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">What the reviewer changed in agent drafts</h2>
          <div className="overflow-x-auto rounded-sm border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line-strong bg-well text-ink-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">Guide</th>
                  <th className="px-3 py-2 font-semibold">Agent said</th>
                  <th className="px-3 py-2 font-semibold">After review</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {reviewLogs.map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2">{r.guide.name}</td>
                    <td className="px-3 py-2 text-ink-muted">{r.agentSaid}</td>
                    <td className="px-3 py-2">{r.corrected}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{r.errorType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {evals && (
        <section className="space-y-3">
          <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">Live agent vs library guides ({evals.date})</h2>
          <p>{evals.method}</p>
          <div className="overflow-x-auto rounded-sm border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line-strong bg-well text-ink-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">App</th>
                  <th className="px-3 py-2 font-semibold">Hardest tier (library / agent)</th>
                  <th className="px-3 py-2 font-semibold">Gates found</th>
                  <th className="px-3 py-2 font-semibold">Quotes found</th>
                  <th className="px-3 py-2 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {evals.rows.map((r) => (
                  <tr key={r.app}>
                    <td className="px-3 py-2 font-semibold">{r.app}</td>
                    <td className="px-3 py-2">
                      {tierMeta[r.curatedTier].short} / {r.generatedTier ? tierMeta[r.generatedTier].short : "failed"}
                      {r.generatedTier === r.curatedTier ? " ✓" : ""}
                    </td>
                    <td className="px-3 py-2">
                      {r.gatesFound.length} of {r.gatesExpected.length}
                      <div className="text-xs text-ink-muted">{r.notes}</div>
                    </td>
                    <td className="px-3 py-2">
                      {r.verified} of {r.verified + r.downgraded}
                    </td>
                    <td className="px-3 py-2">{Math.round(r.seconds)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-ink-muted">Latest run: {summarize(evals)}.</p>
          {history && history.runs.length > 1 && (
            <div className="space-y-2 rounded-sm border border-line bg-surface p-4 text-sm">
              <p className="font-semibold text-ink">Every run so far</p>
              <ul className="space-y-1.5">
                {history.runs.map((r) => (
                  <li key={r.run}>
                    <span className="font-mono font-semibold">Run {r.run}:</span> tiers {r.tiersMatched}/{r.apps}, gates {r.gatesFound}/
                    {r.gatesExpected}, quotes {r.quotesFound}/{r.quotes}. <span className="text-ink-muted">{r.note}</span>
                  </li>
                ))}
              </ul>
              <p className="text-ink">
                Runs 2 and 3 used the same code, yet gate recall went from 7 to 5 depending on which free model wrote the draft. The
                agent reliably finds the official docs, and the quotes it gives are real, but it still misses about half of the
                approval gates. That is why library guides take priority when one exists, and why generated guides are labelled as
                drafts.
              </p>
            </div>
          )}
          {evalsV1 && (
            <div className="space-y-2 rounded-sm border border-line bg-surface p-4 text-sm">
              <p className="font-semibold text-ink">The first run, before fixes ({evalsV1.date})</p>
              <p>{summarize(evalsV1)}. Reading its drafts showed two causes:</p>
              <ul className="list-disc space-y-1 pl-5 marker:text-line-strong">
                <li>
                  It picked the wrong official site. For &ldquo;Gmail&rdquo; it took documentation.arcserve.com, a backup vendor whose
                  pages mention Gmail, as Google&apos;s own docs. For &ldquo;GitHub&rdquo; it took github.io, so personal project
                  sites counted as official GitHub docs. It now maps product families (Gmail to google.com, Outlook to
                  microsoft.com, Jira to atlassian.com), ignores free hosting domains, accepts only domains whose name matches the
                  app, and asks for a website when none does.
                </li>
                <li>
                  It missed most approval gates. The pages it read were mostly about creating the app, not about review. It now
                  runs a fourth search on the official site about verification, security review and admin consent, keeps more of
                  each page that mentions limits and approvals, and must check every gate type against its sources before writing.
                </li>
              </ul>
            </div>
          )}
        </section>
      )}

      {tests.length > 0 && (
        <section className="space-y-3">
          <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">Things that were actually tried</h2>
          <ul className="divide-y divide-line border-y border-line text-sm">
            {tests.map((t) => (
              <li key={`${t.guide.slug}-${t.id}`} className="py-3">
                <span className="font-mono text-xs text-ink-muted">
                  {t.guide.name} · {t.method.replace("-", " ")} · {t.date}
                </span>
                <p className="mt-1 font-semibold text-ink">{t.what}</p>
                <p className="text-ink">{t.result}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="rule-top pt-3 font-display text-2xl font-medium text-ink">Known limits</h2>
        <ul className="list-disc space-y-2 pl-5 marker:text-line-strong">
          <li>
            Review times come from provider docs and developer reports, not from submitting apps. Where those disagree, the guide
            shows both.
          </li>
          <li>
            A quote that appears on the cited page proves the page says it. It does not prove the model read it in context. The
            second-agent sample above is the check on that.
          </li>
          <li>
            The quote check covers the evidence, not the summary and verdicts written around it. In one Spotify run the draft quoted
            Spotify&apos;s own page saying up to 5 users can be added in Development Mode, the quote was verified, and the summary
            still said 25.
          </li>
          <li>
            The live agent uses free-tier models, which are weaker than paid ones and sometimes busy. Its drafts are labelled as
            drafts, and a library guide always takes priority when one exists.
          </li>
          <li>Generated drafts are cached for 14 days, so a provider change during that time won&apos;t show until someone reruns it.</li>
        </ul>
      </section>
    </article>
  );
}
