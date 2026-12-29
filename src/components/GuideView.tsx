"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { Guide, Step } from "@/lib/schema";
import { evidenceCounts } from "@/lib/integrity";
import { guideToMarkdown } from "@/lib/markdown";
import { evidenceMeta, formatEstimate, phaseMeta, phaseOrder, tierMeta } from "@/lib/format";
import { CopyButton, Ev, OwnerBadge, Section, TierBadge, TimeBars } from "./ui";
import { evidenceTone } from "./tones";

export function GuideView({ guide: g, shareUrl }: { guide: Guide; shareUrl?: string }) {
  // A path can be linked directly: /guides/google#path=p-restricted
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const linked = hash.match(/path=([\w-]+)/)?.[1];
  const [chosen, setChosen] = useState<string | null>(null);
  const pathId = chosen ?? (linked && g.paths.some((p) => p.id === linked) ? linked : g.defaultPathId);
  const path = g.paths.find((p) => p.id === pathId) ?? g.paths[0];
  const choose = (id: string) => {
    setChosen(id);
    history.replaceState(null, "", `#path=${id}`);
  };

  const steps = useMemo(() => g.steps.filter((s) => !s.pathIds || s.pathIds.includes(path.id)), [g.steps, path.id]);
  const gates = g.gates.filter((x) => path.gateIds.includes(x.id));
  const reqs = g.requirements.filter((r) => !r.pathIds || r.pathIds.includes(path.id));
  const counts = evidenceCounts(g);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const origin = () => window.location.origin;
  const link = () => shareUrl ?? window.location.href.split("#")[0];

  return (
    <article className="space-y-12">
      {g.status === "generated" && (
        <div role="note" className="border-l-2 border-warning bg-surface px-4 py-3 text-sm text-ink">
          <strong className="font-semibold">Draft written by an agent on {g.checked.date}. No person has reviewed it yet.</strong>{" "}
          Any claim whose quote wasn&apos;t found on a page the agent read is marked Unverified. Check those before you rely on them.
          {g.generation && (
            <span className="mt-1 block font-mono text-xs text-ink-muted">
              {g.generation.searches} searches, {g.generation.pagesRead} pages read, {Math.round(g.generation.seconds)}s, model {g.generation.model}.
            </span>
          )}
        </div>
      )}
      {g.status === "generated-reviewed" && (
        <div role="note" className="border-l-2 border-info bg-surface px-4 py-3 text-sm text-ink">
          The live agent wrote the first draft. A second agent then checked it against the sources and corrected it. The review log at the bottom lists every change, including what the first draft got wrong.
        </div>
      )}

      {/* Header */}
      <header className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <p className="font-display text-lg italic text-ink-muted">
              {g.category} ·{" "}
              <a className="underline decoration-line-strong underline-offset-2 hover:text-ink hover:decoration-ink" href={g.website} target="_blank" rel="noreferrer">
                {g.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
            </p>
            <h1 className="mt-1 font-display text-display font-medium text-ink">{g.name}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton label="Copy checklist" text={() => guideToMarkdown(g, path.id, "share", origin())} />
            <CopyButton label="Copy for your coding agent" text={() => guideToMarkdown(g, path.id, "agent", origin())} />
            <CopyButton label="Copy link" text={() => `${link()}#path=${path.id}`} />
          </div>
        </div>
        <p className="max-w-prose text-lg text-ink">{g.summary}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line py-3 text-sm text-ink-muted">
          <span>
            Checked {g.checked.date} by {g.checked.by === "human" ? "a person" : "an agent"}
          </span>
          <span aria-hidden className="text-line-strong">|</span>
          <span className="flex flex-wrap items-center gap-3">
            {total} claims:
            {(Object.keys(counts) as (keyof typeof counts)[])
              .filter((k) => counts[k] > 0)
              .map((k) => (
                <span key={k} className="inline-flex items-center gap-1" title={evidenceMeta[k].blurb}>
                  <span aria-hidden className={`h-2 w-2 rounded-full ${evidenceTone[k].dot}`} />
                  {counts[k]} {evidenceMeta[k].label.toLowerCase()}
                </span>
              ))}
          </span>
        </div>
      </header>

      {/* Do you need your own app */}
      <section className="rounded-sm border border-line bg-surface p-5 md:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-medium text-ink">Do you need your own OAuth app yet?</h2>
          <span className="text-sm text-ink-muted">
            Composio managed app:{" "}
            <strong className="font-semibold text-ink">
              {g.composio.managedApp === "yes" ? "available" : g.composio.managedApp === "no" ? "not offered" : "unknown"}
            </strong>
          </span>
        </div>
        <p className="mt-2 max-w-prose text-ink">
          {g.composio.advice} <Ev e={g.composio.evidence} sources={g.sources} />
        </p>
        <div className="mt-4 rounded-sm bg-well p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ink-muted">Callback URL to register:</span>
            <code className="break-all rounded-sm border border-line bg-surface px-1.5 py-0.5 font-mono text-sm text-ink">{g.composio.callback.url}</code>
            <CopyButton label="Copy" text={g.composio.callback.url} />
          </div>
          <p className="mt-2 text-ink-muted">{g.composio.callback.instruction}</p>
          {g.composio.callback.legacy && (
            <p className="mt-1 text-ink-muted">
              Older docs still show <code className="break-all font-mono text-xs text-ink">{g.composio.callback.legacy}</code>. Use whichever your
              auth config shows, character for character.
            </p>
          )}
        </div>
        {g.composio.notes?.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted marker:text-line-strong">
            {g.composio.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Paths and verdict */}
      <Section id="path" title="Pick the situation that matches yours">
        <div className="flex flex-wrap gap-2" role="tablist">
          {g.paths.map((p) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={p.id === path.id}
              onClick={() => choose(p.id)}
              className={`min-h-11 rounded-sm border px-3 py-2 text-left text-sm transition-colors duration-120 ${
                p.id === path.id ? "border-ink bg-ink text-on-accent" : "border-line-strong bg-surface text-ink hover:border-ink"
              }`}
            >
              <span className="block font-semibold">{p.label}</span>
              <span className={`block text-xs ${p.id === path.id ? "text-on-accent/80" : "text-ink-muted"}`}>
                {tierMeta[p.tier].label} · wait {formatEstimate(p.wait)}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 max-w-prose text-sm text-ink-muted">{path.whenToPick}</p>

        <div className="mt-6 grid gap-8 rounded-sm border border-line bg-surface p-5 md:p-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <TierBadge tier={path.tier} size="md" />
              <Ev e={path.evidence} sources={g.sources} />
            </div>
            <p className="font-display text-2xl font-medium text-ink">{path.verdict}</p>
            <p className="text-sm text-ink-muted">
              <span className="font-semibold text-ink">Start this first:</span> {path.longPole}
            </p>
          </div>
          <div className="space-y-3">
            <TimeBars effort={path.effort.range} wait={path.wait.range} provider={g.name.split(" (")[0]} />
            <EstimateNotes items={[["Effort", path.effort], ["Wait", path.wait]]} />
          </div>
        </div>
      </Section>

      {gates.length > 0 && (
        <Section title="Approval gates on this path" aside={<span className="font-mono text-sm text-ink-muted">{gates.length} gate{gates.length > 1 ? "s" : ""}</span>}>
          <div className="grid gap-3 md:grid-cols-2">
            {gates.map((x) => (
              <div key={x.id} className="rounded-sm border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-ink">{x.name}</h3>
                  <span className={`whitespace-nowrap font-mono text-sm tabular-nums ${x.wait?.range && x.wait.range.max > 0 ? "text-warning" : "text-ink-muted"}`}>{formatEstimate(x.wait)}</span>
                </div>
                <p className="mt-1 text-sm text-ink-muted">{x.trigger}</p>
                {x.requires.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-ink marker:text-line-strong">
                    {x.requires.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  {x.cost && <span className="text-ink">Cost: {x.cost}</span>}
                  <Ev e={x.evidence} sources={g.sources} />
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Checklist guide={g} steps={steps} pathId={path.id} />

      {(reqs.length > 0 || g.gotchas.length > 0) && (
        <div className="grid gap-12 lg:grid-cols-2">
          {reqs.length > 0 && (
            <Section title="Have these ready before you submit">
              <ul className="space-y-3">
                {reqs.map((r, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-semibold text-ink">{r.item}.</span> <span className="text-ink">{r.detail}</span>{" "}
                    <Ev e={r.evidence} sources={g.sources} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {g.gotchas.length > 0 && (
            <Section title="Things that bite after setup works">
              <ul className="space-y-3">
                {[...g.gotchas]
                  .sort((a, b) => sev(a.severity) - sev(b.severity))
                  .map((x, i) => (
                    <li key={i} className="text-sm">
                      <span
                        className={`mr-2 inline-block font-mono text-xs font-semibold ${
                          x.severity === "blocker" ? "text-danger" : x.severity === "warning" ? "text-warning" : "text-ink-muted"
                        }`}
                      >
                        {x.severity}
                      </span>
                      <span className="font-semibold text-ink">{x.title}.</span> <span className="text-ink">{x.detail}</span>{" "}
                      <Ev e={x.evidence} sources={g.sources} />
                    </li>
                  ))}
              </ul>
            </Section>
          )}
        </div>
      )}

      {g.blockers.length > 0 && (
        <Section title="If you get stuck">
          <div className="divide-y divide-line rounded-sm border border-line bg-surface">
            {g.blockers.map((b, i) => (
              <details key={i} className="group p-4">
                <summary className="cursor-pointer list-none">
                  <span className="font-mono text-sm text-danger">{b.symptom}</span>
                  <span className="ml-2 text-xs text-accent underline underline-offset-2 group-open:hidden">show fix</span>
                </summary>
                <div className="mt-3 max-w-prose space-y-1 text-sm text-ink">
                  <p>
                    <span className="font-semibold text-ink">Why:</span> {b.cause}
                  </p>
                  <p>
                    <span className="font-semibold text-ink">Fix:</span> {b.fix}
                  </p>
                  {b.escalation && (
                    <p>
                      <span className="font-semibold text-ink">If that fails:</span> {b.escalation}
                    </p>
                  )}
                  <Ev e={b.evidence} sources={g.sources} />
                </div>
              </details>
            ))}
          </div>
        </Section>
      )}

      {g.conflicts?.length ? (
        <Section title="Where sources disagree">
          <div className="space-y-4">
            {g.conflicts.map((c, i) => (
              <div key={i} className="rounded-sm border border-line bg-surface p-4">
                <h3 className="font-semibold text-ink">{c.topic}</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {c.positions.map((p, j) => (
                    <li key={j} className="flex gap-2">
                      <span className="font-display text-base italic text-ink">&ldquo;{p.claim}&rdquo;</span>
                      <span className="whitespace-nowrap">
                        {p.sourceIds.map((id) => {
                          const s = g.sources.find((x) => x.id === id);
                          return (
                            <a key={id} href={`#src-${id}`} className="ml-1 font-mono text-xs text-accent hover:text-accent-hover" title={s?.title}>
                              {s ? `${s.kind} · ${id}` : id}
                            </a>
                          );
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-line pt-2 text-sm text-ink-muted">
                  <span className="font-semibold text-ink">What to plan for:</span> {c.takeaway}
                </p>
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      {g.templates?.length ? (
        <Section title="Drafts an agent can fill in">
          <div className="space-y-3">
            {g.templates.map((t, i) => (
              <details key={i} className="rounded-sm border border-line bg-surface p-4">
                <summary className="cursor-pointer">
                  <span className="font-semibold text-ink">{t.title}</span>
                  <span className="ml-2 text-sm text-ink-muted">{t.purpose}</span>
                </summary>
                <div className="mt-3">
                  <div className="mb-2">
                    <CopyButton label="Copy draft" text={t.body} />
                  </div>
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-sm bg-well p-4 font-mono text-xs leading-relaxed text-ink">
                    {t.body}
                  </pre>
                </div>
              </details>
            ))}
          </div>
        </Section>
      ) : null}

      <div className="grid gap-12 lg:grid-cols-2">
        <Section title="What we tested ourselves">
          {g.tests?.length ? (
            <ul className="space-y-3 text-sm">
              {g.tests.map((t) => (
                <li key={t.id}>
                  <span className="font-mono text-xs text-tested">{t.id}</span> <span className="font-semibold text-ink">{t.what}</span>{" "}
                  <span className="text-ink-muted">
                    ({t.method.replace("-", " ")}, {t.date})
                  </span>
                  <p className="text-ink">{t.result}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">Nothing yet. Every claim on this page rests on the sources listed below.</p>
          )}
        </Section>
        <Section title="What we could not verify">
          {g.unknowns.length ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink marker:text-danger">
              {g.unknowns.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No open questions recorded.</p>
          )}
        </Section>
      </div>

      {g.recentChanges?.length ? (
        <Section title="Recent policy changes">
          <ul className="space-y-2 text-sm">
            {[...g.recentChanges]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((c, i) => (
                <li key={i} className="grid grid-cols-[6.5rem_1fr] gap-3 border-b border-line pb-2 last:border-b-0">
                  <span className="font-mono text-xs leading-5 text-ink-muted">{c.date}</span>
                  <span className="text-ink">
                    {c.change}{" "}
                    {c.sourceIds.map((id) => (
                      <a key={id} href={`#src-${id}`} className="mr-1 font-mono text-xs text-accent hover:text-accent-hover">
                        {id}
                      </a>
                    ))}
                  </span>
                </li>
              ))}
          </ul>
        </Section>
      ) : null}

      {g.reviewLog?.length ? (
        <Section title="Review log: what the reviewer changed in the agent's draft">
          <div className="overflow-x-auto rounded-sm border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="label-caps border-b border-line-strong bg-well text-ink-muted">
                <tr>
                  <th className="px-3 py-2">Field</th>
                  <th className="px-3 py-2">Agent said</th>
                  <th className="px-3 py-2">After review</th>
                  <th className="px-3 py-2">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {g.reviewLog.map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 font-mono text-xs text-ink">{r.field}</td>
                    <td className="px-3 py-2 text-ink-muted">{r.agentSaid}</td>
                    <td className="px-3 py-2 text-ink">
                      {r.corrected}{" "}
                      {r.sourceIds.map((id) => (
                        <a key={id} href={`#src-${id}`} className="mr-1 font-mono text-xs text-accent hover:text-accent-hover">
                          {id}
                        </a>
                      ))}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`font-mono text-xs font-semibold ${r.errorType === "confirmed" ? "text-success" : "text-danger"}`}>
                        {r.errorType}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      <Section id="sources" title="Sources">
        <ol className="space-y-1.5 text-sm">
          {g.sources.map((s) => (
            <li key={s.id} id={`src-${s.id}`} className="flash scroll-mt-24 py-0.5 target:bg-well">
              <span className="mr-2 inline-block w-8 font-mono text-xs text-accent">{s.id}</span>
              <span className="mr-2 text-xs italic text-ink-muted">{s.kind}</span>
              <a href={s.url} target="_blank" rel="noreferrer" className="text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                {s.title}
              </a>
              <span className="ml-2 font-mono text-xs text-ink-muted">read {s.accessed}</span>
            </li>
          ))}
        </ol>
      </Section>
    </article>
  );
}

function sev(s: "blocker" | "warning" | "info") {
  return s === "blocker" ? 0 : s === "warning" ? 1 : 2;
}

function EstimateNotes({ items }: { items: [string, Guide["paths"][number]["effort"]][] }) {
  const notes = items.filter(([, e]) => e.note || e.basis !== "sourced");
  if (!notes.length) return null;
  return (
    <ul className="space-y-1 text-xs text-ink-muted">
      {notes.map(([label, e]) => (
        <li key={label}>
          <span className="font-semibold text-ink">{label}:</span>{" "}
          {e.basis === "unknown" ? "No source gives a number we trust." : e.basis === "judgment" ? "Our estimate, not a published figure." : ""}{" "}
          {e.note}
        </li>
      ))}
    </ul>
  );
}

function Checklist({ guide: g, steps, pathId }: { guide: Guide; steps: Step[]; pathId: string }) {
  const key = `ofg:${g.slug}:${pathId}`;
  // Progress lives in localStorage so it survives a reload; the server renders it empty.
  const raw = useSyncExternalStore(subscribeProgress, () => localStorage.getItem(key) ?? "{}", () => "{}");
  const done = useMemo<Record<string, boolean>>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
  const toggle = (id: string) => {
    localStorage.setItem(key, JSON.stringify({ ...done, [id]: !done[id] }));
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  };
  const finished = steps.filter((s) => done[s.id]).length;
  const byOwner = { agent: 0, you: 0, both: 0 };
  steps.forEach((s) => byOwner[s.owner]++);

  return (
    <Section
      id="steps"
      title="Step by step"
      aside={
        <span className="font-mono text-sm text-ink-muted">
          {finished}/{steps.length} done · agent can do {byOwner.agent}, drafts {byOwner.both}, you do {byOwner.you}
        </span>
      }
    >
      <div className="space-y-8">
        {phaseOrder.map((ph) => {
          const inPhase = steps.filter((s) => s.phase === ph);
          if (!inPhase.length) return null;
          return (
            <div key={ph}>
              <h3 className="label-caps mb-2 text-accent">{phaseMeta[ph]}</h3>
              <ul className="divide-y divide-line border-y border-line">
                {inPhase.map((s) => (
                  <li key={s.id} className={`py-4 transition-opacity duration-200 ${done[s.id] ? "opacity-60" : ""}`}>
                    <div className="flex gap-3">
                      <input
                        type="checkbox"
                        checked={!!done[s.id]}
                        onChange={() => toggle(s.id)}
                        className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-ink"
                        aria-label={`Mark "${s.title}" done`}
                      />
                      <div className="min-w-0 max-w-3xl flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`font-semibold text-ink ${done[s.id] ? "line-through decoration-line-strong" : ""}`}>{s.title}</span>
                          <OwnerBadge owner={s.owner} />
                          {s.time && <span className="font-mono text-xs text-ink-muted">{formatEstimate({ range: s.time, basis: "judgment" })}</span>}
                        </div>
                        <p className="text-sm text-ink">{s.detail}</p>
                        {(s.agentPart || s.humanPart) && (
                          <div className="grid gap-1 text-sm sm:grid-cols-2 sm:gap-4">
                            {s.agentPart && (
                              <p className="text-ink">
                                <span className="font-semibold text-tested">Agent:</span> {s.agentPart}
                              </p>
                            )}
                            {s.humanPart && (
                              <p className="text-ink">
                                <span className="font-semibold">You:</span> {s.humanPart}
                              </p>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          {s.link && (
                            <a href={s.link} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent underline decoration-accent/30 underline-offset-2 hover:text-accent-hover hover:decoration-accent-hover">
                              Open {hostLabel(s.link)} ↗
                            </a>
                          )}
                          <Ev e={s.evidence} sources={g.sources} />
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function hostLabel(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const PROGRESS_EVENT = "ofg:progress";
function subscribeProgress(onChange: () => void) {
  window.addEventListener(PROGRESS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
