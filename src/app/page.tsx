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
    <div className="space-y-16">
      <section className="space-y-6">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-zinc-950">
          Get your own OAuth app approved, one provider at a time.
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-zinc-700">
          Each guide says where to start, which review gates you will hit, how long the work and the waiting take, and which steps
          a coding agent can do for you. Claims link to the page they came from, and anything nobody could confirm is marked.
        </p>
        <form action="/generate" className="flex max-w-xl gap-2">
          <input
            name="app"
            required
            placeholder="Any app name or website, e.g. Pipedrive or calendly.com"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-zinc-500"
          />
          <button className="rounded-lg bg-zinc-900 px-4 py-2.5 text-[15px] font-medium text-white hover:bg-zinc-700">
            Generate a guide
          </button>
        </form>
        <p className="text-sm text-zinc-500">
          An agent searches the provider&apos;s docs, reads them, probes the live OAuth endpoints and writes a draft in about a
          minute. It then checks that every quote it used appears on the page it cites.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold text-zinc-950">Library guides</h2>
          <Link href="/method" className="text-sm text-zinc-600 hover:text-zinc-950">
            How these were checked →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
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
                className="group rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-400"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-950 group-hover:underline">{g.name}</h3>
                    <p className="text-sm text-zinc-500">
                      {g.category}
                      {toolkits > 1 && ` · one app covers ${toolkits} Composio toolkits`}
                    </p>
                  </div>
                  <TierBadge tier={hardest.tier} />
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-zinc-700">{p.verdict}</p>
                <p className="mt-4 text-sm text-zinc-500">
                  Default path: <span className="text-zinc-800">{p.label}</span>
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-zinc-500">Your work</dt>
                    <dd className="font-medium text-zinc-900">{formatEstimate(p.effort)}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Waiting on {g.name.split(" ")[0]}</dt>
                    <dd className="font-medium text-zinc-900">{formatEstimate(p.wait)}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-sm text-zinc-500">
                  {g.paths.length} path{g.paths.length > 1 ? "s" : ""} · checked {g.checked.date}
                  {g.status === "generated-reviewed" && " · live-agent draft, corrected by a second agent"}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="library" className="space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-zinc-950">Coverage of Composio&apos;s 100 auth guides</h2>
          <p className="max-w-3xl leading-relaxed text-zinc-700">
            <a className="underline decoration-zinc-300 hover:decoration-zinc-600" href={lib.source}>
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
          <p className="max-w-3xl text-sm text-zinc-500">
            Sharing a client is the usual setup, not a rule. Some toolkits need more than the OAuth client, for example Google Ads
            and Microsoft Advertising also ask for a developer token. List fetched {lib.fetched}.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-lg border border-zinc-200 bg-white p-3">
            <div className="text-2xl font-semibold text-emerald-700">{nGuide}</div>
            <div className="text-zinc-600">provider apps with a library guide ({coveredToolkits} toolkits)</div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-3">
            <div className="text-2xl font-semibold text-amber-700">{nDraft}</div>
            <div className="text-zinc-600">with an unreviewed agent draft ({draftToolkits} toolkits)</div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-3">
            <div className="text-2xl font-semibold text-zinc-900">{providers.length - nGuide - nDraft}</div>
            <div className="text-zinc-600">not started: generate one in about a minute</div>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-4 py-2 font-medium">Provider app</th>
                <th className="px-4 py-2 font-medium">Composio toolkits it serves</th>
                <th className="px-4 py-2 font-medium text-right">Guide</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {providers.map((p) => {
                const g = covered.get(p.id);
                const draft = drafts.get(p.id);
                const name = p.toolkits.length > 1 ? p.id[0].toUpperCase() + p.id.slice(1) : p.toolkits[0];
                return (
                  <tr key={p.id} className="align-top">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-zinc-900">{name}</div>
                      {p.label && <div className="text-zinc-500">{p.label}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-600">
                      {p.toolkits.length > 1 ? (
                        <details>
                          <summary className="cursor-pointer select-none">{p.toolkits.length} toolkits</summary>
                          <p className="mt-1 leading-relaxed">{p.toolkits.join(", ")}</p>
                        </details>
                      ) : (
                        p.toolkits[0]
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {g ? (
                        <Link href={`/guides/${g.slug}`} className="font-medium text-emerald-700 hover:underline">
                          Guide →
                        </Link>
                      ) : draft ? (
                        <Link href={`/g/${draft.id}`} className="text-amber-700 hover:underline">
                          Agent draft →
                        </Link>
                      ) : (
                        <Link
                          href={`/generate?app=${encodeURIComponent(p.toolkits.length > 1 ? name : p.toolkits[0])}`}
                          className="text-zinc-600 hover:text-zinc-950 hover:underline"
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
