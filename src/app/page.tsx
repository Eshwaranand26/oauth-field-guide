import Link from "next/link";
import { allGuides, library, sampleDrafts } from "@/lib/guides";
import { formatEstimate, tierOrder } from "@/lib/format";
import { TierBadge } from "@/components/ui";

export default function Home() {
  const guides = allGuides();
  const lib = library();
  const providers = [...lib.providers].sort((a, b) => b.toolkits.length - a.toolkits.length || a.id.localeCompare(b.id));
  const covered = new Map(guides.map((g) => [g.slug, g]));
  const coveredToolkits = providers.filter((p) => covered.has(p.id)).reduce((n, p) => n + p.toolkits.length, 0);
  const shared = providers.filter((p) => p.toolkits.length > 1);
  const drafts = new Map(sampleDrafts().map((d) => [d.id, d]));
  const nGuide = providers.filter((p) => covered.has(p.id)).length;
  const nDraft = providers.filter((p) => !covered.has(p.id) && drafts.has(p.id)).length;
  const draftToolkits = providers.filter((p) => !covered.has(p.id) && drafts.has(p.id)).reduce((n, p) => n + p.toolkits.length, 0);

  return (
    <div className="space-y-20">
      <section className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-end">
        <div className="space-y-6">
        <h1 className="max-w-3xl font-display text-display font-medium text-ink">
          Get your own OAuth app approved, one provider at a time.
        </h1>
        <p className="max-w-prose text-lg text-ink">
          Each guide says where to start, which review gates you will hit, how long the work and the waiting take, and which steps
          a coding agent can do for you. Claims link to the page they came from, and anything nobody could confirm is marked.
        </p>
        <form action="/generate" className="flex max-w-xl flex-col gap-2 sm:flex-row">
          <input
            name="app"
            required
            placeholder="Any app name or website, e.g. Pipedrive or calendly.com"
            className="min-h-11 flex-1 rounded-sm border border-line-strong bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-ink"
          />
          <button className="min-h-11 rounded-sm bg-ink px-5 py-2 text-base font-semibold text-on-accent transition-colors duration-120 hover:bg-accent-hover">
            Generate a guide
          </button>
        </form>
        </div>
        <p className="rule-top max-w-prose pt-3 text-sm text-ink-muted">
          An agent searches the provider&apos;s docs, reads them, probes the live OAuth endpoints and writes a draft in about a
          minute. It then checks that every quote it used appears on the page it cites.
        </p>
      </section>

      <section className="space-y-6">
        <div className="rule-top flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-3">
          <h2 className="font-display text-3xl font-medium text-ink">Library guides</h2>
          <Link href="/method" className="text-sm font-semibold text-accent underline decoration-accent/30 underline-offset-2 hover:text-accent-hover hover:decoration-accent-hover">
            How these were checked →
          </Link>
        </div>
        <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
          {guides.map((g) => {
            const p = g.paths.find((x) => x.id === g.defaultPathId) ?? g.paths[0];
            const hardest = [...g.paths].sort(
              (a, b) => tierOrder.indexOf(b.tier) - tierOrder.indexOf(a.tier),
            )[0];
            const toolkits = lib.providers.find((x) => x.id === g.slug)?.toolkits.length ?? 1;
            return (
              <Link
                key={g.slug}
                href={`/guides/${g.slug}`}
                className="group block border-t border-line-strong pt-4 transition-colors duration-120 hover:border-ink"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-medium text-ink underline-offset-4 group-hover:underline">{g.name}</h3>
                    <p className="text-sm text-ink-muted">
                      {g.category}
                      {toolkits > 1 && ` · one app covers ${toolkits} Composio toolkits`}
                    </p>
                  </div>
                  <TierBadge tier={hardest.tier} />
                </div>
                <p className="mt-3 text-base text-ink">{p.verdict}</p>
                <p className="mt-4 text-sm text-ink-muted">
                  Default path: <span className="font-semibold text-ink">{p.label}</span>
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-3 border-y border-line py-3 text-sm">
                  <div>
                    <dt className="text-ink-muted">Your work</dt>
                    <dd className="font-mono text-ink">{formatEstimate(p.effort)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Waiting on {g.name.split(" ")[0]}</dt>
                    <dd className={`font-mono ${p.wait.range && p.wait.range.max > 0 ? "text-warning" : "text-ink-muted"}`}>{formatEstimate(p.wait)}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-sm text-ink-muted">
                  {g.paths.length} path{g.paths.length > 1 ? "s" : ""} · checked {g.checked.date}
                  {g.status === "generated-reviewed" && " · live-agent draft, corrected by a second agent"}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="library" className="space-y-6">
        <div className="rule-top space-y-3 pt-3">
          <h2 className="font-display text-3xl font-medium text-ink">Coverage of Composio&apos;s 100 auth guides</h2>
          <p className="max-w-prose text-ink">
            <a className="font-semibold text-accent underline decoration-accent/30 underline-offset-2 hover:text-accent-hover hover:decoration-accent-hover" href={lib.source}>
              composio.dev/auth
            </a>{" "}
            lists {lib.toolkits.length} toolkits (after dropping one troubleshooting page and two extra Slack pages). They need
            only {providers.length} provider apps, because toolkits from the same provider can share one OAuth client:{" "}
            {shared.map((p, i) => (
              <span key={p.id}>
                {p.toolkits.length} {p.id[0].toUpperCase() + p.id.slice(1)}
                {i < shared.length - 1 ? ", " : ""}
              </span>
            ))}
            . So the {guides.length} library guides above already cover {coveredToolkits} of the {lib.toolkits.length}.
          </p>
          <p className="max-w-prose text-sm text-ink-muted">
            Sharing a client is the usual setup, not a rule. Some toolkits need more than the OAuth client, for example Google Ads
            and Microsoft Advertising also ask for a developer token. List fetched {lib.fetched}.
          </p>
        </div>
        <div className="grid divide-y divide-line border-y border-line text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="py-4 sm:pr-6">
            <div className="font-display text-4xl font-medium text-success tabular-nums">{nGuide}</div>
            <div className="mt-1 text-ink-muted">provider apps with a library guide ({coveredToolkits} toolkits)</div>
          </div>
          <div className="py-4 sm:px-6">
            <div className="font-display text-4xl font-medium text-warning tabular-nums">{nDraft}</div>
            <div className="mt-1 text-ink-muted">with an unreviewed agent draft ({draftToolkits} toolkits)</div>
          </div>
          <div className="py-4 sm:pl-6">
            <div className="font-display text-4xl font-medium text-ink tabular-nums">{providers.length - nGuide - nDraft}</div>
            <div className="mt-1 text-ink-muted">not started: generate one in about a minute</div>
          </div>
        </div>
        <div className="overflow-x-auto rounded-sm border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line-strong bg-well text-ink-muted">
              <tr>
                <th className="px-4 py-2 font-semibold">Provider app</th>
                <th className="px-4 py-2 font-semibold">Composio toolkits it serves</th>
                <th className="px-4 py-2 text-right font-semibold">Guide</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {providers.map((p) => {
                const g = covered.get(p.id);
                const draft = drafts.get(p.id);
                const name = p.toolkits.length > 1 ? p.id[0].toUpperCase() + p.id.slice(1) : p.toolkits[0];
                return (
                  <tr key={p.id} className="align-top">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-ink">{name}</div>
                      {p.label && <div className="text-ink-muted">{p.label}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-ink-muted">
                      {p.toolkits.length > 1 ? (
                        <details>
                          <summary className="cursor-pointer select-none text-ink">{p.toolkits.length} toolkits</summary>
                          <p className="mt-1 leading-relaxed">{p.toolkits.join(", ")}</p>
                        </details>
                      ) : (
                        p.toolkits[0]
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {g ? (
                        <Link href={`/guides/${g.slug}`} className="font-semibold text-success underline-offset-2 hover:underline">
                          Guide →
                        </Link>
                      ) : draft ? (
                        <Link href={`/g/${draft.id}`} className="font-semibold text-warning underline-offset-2 hover:underline">
                          Agent draft →
                        </Link>
                      ) : (
                        <Link
                          href={`/generate?app=${encodeURIComponent(p.toolkits.length > 1 ? name : p.toolkits[0])}`}
                          className="text-accent underline decoration-accent/30 underline-offset-2 hover:text-accent-hover hover:decoration-accent-hover"
                        >
                          Generate
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
