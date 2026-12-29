"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { Guide, Step } from "@/lib/schema";
import { evidenceCounts } from "@/lib/integrity";
import { guideToMarkdown } from "@/lib/markdown";
import { evidenceMeta, formatEstimate, phaseMeta, phaseOrder, tierMeta } from "@/lib/format";
import { CopyButton, Ev, OwnerBadge, Section, TierBadge, TimeBars } from "./ui";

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
    <article className="space-y-10">
      {g.status === "generated" && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong className="font-semibold">Draft written by an agent on {g.checked.date}. No person has reviewed it yet.</strong>{" "}
          Any claim whose quote wasn&apos;t found on a page the agent read is marked Unverified. Check those before you rely on them.
          {g.generation && (
            <span className="block mt-1 text-amber-900/80">
              {g.generation.searches} searches, {g.generation.pagesRead} pages read, {Math.round(g.generation.seconds)}s, model {g.generation.model}.
            </span>
          )}
        </div>
      )}
      {g.status === "generated-reviewed" && (
        <div className="rounded-lg border border-sky-300 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          The live agent wrote the first draft. A second agent then checked it against the sources and corrected it. The review log at the bottom lists every change, including what the first draft got wrong.
        </div>
      )}

      {/* Header */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-zinc-500">
              {g.category} ·{" "}
              <a className="hover:underline" href={g.website} target="_blank" rel="noreferrer">
                {g.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-950">{g.name}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton label="Copy checklist" text={() => guideToMarkdown(g, path.id, "share", origin())} />
            <CopyButton label="Copy for your coding agent" text={() => guideToMarkdown(g, path.id, "agent", origin())} />
            <CopyButton label="Copy link" text={() => `${link()}#path=${path.id}`} />
          </div>
        </div>
        <p className="max-w-3xl text-lg leading-relaxed text-zinc-700">{g.summary}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-zinc-600">
          <span>
            Checked {g.checked.date} by {g.checked.by === "human" ? "a person" : "an agent"}
          </span>
          <span className="text-zinc-300">|</span>
          <span className="flex flex-wrap items-center gap-3">
            {total} claims:
            {(Object.keys(counts) as (keyof typeof counts)[])
              .filter((k) => counts[k] > 0)
              .map((k) => (
                <span key={k} className="inline-flex items-center gap-1" title={evidenceMeta[k].blurb}>
                  <span className={`h-2 w-2 rounded-full ${evidenceMeta[k].dot}`} />
                  {counts[k]} {evidenceMeta[k].label.toLowerCase()}
                </span>
              ))}
          </span>
        </div>
      </header>

      {/* Do you need your own app */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-zinc-900">Do you need your own OAuth app yet?</h2>
          <span className="text-sm text-zinc-500">
            Composio managed app:{" "}
            <strong className="font-medium text-zinc-800">
              {g.composio.managedApp === "yes" ? "available" : g.composio.managedApp === "no" ? "not offered" : "unknown"}
            </strong>
          </span>
        </div>
        <p className="mt-2 text-zinc-700 leading-relaxed">
          {g.composio.advice} <Ev e={g.composio.evidence} sources={g.sources} />
        </p>
        <div className="mt-4 rounded-lg bg-zinc-50 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-zinc-600">Callback URL to register:</span>
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[13px] ring-1 ring-zinc-200">{g.composio.callback.url}</code>
            <CopyButton label="Copy" text={g.composio.callback.url} />
          </div>
          <p className="mt-2 text-zinc-600">{g.composio.callback.instruction}</p>
          {g.composio.callback.legacy && (
            <p className="mt-1 text-zinc-500">
              Older docs still show <code className="font-mono text-[12px]">{g.composio.callback.legacy}</code>. Use whichever your
              auth config shows, character for character.
            </p>
          )}
        </div>
        {g.composio.notes?.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-600">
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
              className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                p.id === path.id ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
              }`}
            >
              <span className="block font-medium">{p.label}</span>
              <span className={`block text-xs ${p.id === path.id ? "text-zinc-300" : "text-zinc-500"}`}>
                {tierMeta[p.tier].label} · wait {formatEstimate(p.wait)}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-zinc-500">{path.whenToPick}</p>

        <div className="mt-5 grid gap-6 rounded-xl border border-zinc-200 bg-white p-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <TierBadge tier={path.tier} size="md" />
              <Ev e={path.evidence} sources={g.sources} />
            </div>
            <p className="text-lg font-medium leading-snug text-zinc-900">{path.verdict}</p>
            <p className="text-sm text-zinc-600">
              <span className="font-medium text-zinc-800">Start this first:</span> {path.longPole}
            </p>
          </div>
          <div className="space-y-3">
            <TimeBars effort={path.effort.range} wait={path.wait.range} provider={g.name.split(" (")[0]} />
            <EstimateNotes items={[["Effort", path.effort], ["Wait", path.wait]]} />
          </div>
        </div>
      </Section>

      {gates.length > 0 && (
        <Section title="Approval gates on this path" aside={<span className="text-sm text-zinc-500">{gates.length} gate{gates.length > 1 ? "s" : ""}</span>}>
          <div className="grid gap-3 md:grid-cols-2">
            {gates.map((x) => (
              <div key={x.id} className="rounded-lg border border-zinc-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-medium text-zinc-900">{x.name}</h3>
                  <span className="whitespace-nowrap text-sm tabular-nums text-zinc-600">{formatEstimate(x.wait)}</span>
                </div>
                <p className="mt-1 text-sm text-zinc-600">{x.trigger}</p>
                {x.requires.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-zinc-700">
                    {x.requires.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  {x.cost && <span className="text-zinc-700">Cost: {x.cost}</span>}
                  <Ev e={x.evidence} sources={g.sources} />
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Checklist guide={g} steps={steps} pathId={path.id} />

      {(reqs.length > 0 || g.gotchas.length > 0) && (
        <div className="grid gap-10 lg:grid-cols-2">
          {reqs.length > 0 && (
            <Section title="Have these ready before you submit">
              <ul className="space-y-3">
                {reqs.map((r, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-medium text-zinc-900">{r.item}.</span> <span className="text-zinc-700">{r.detail}</span>{" "}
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
                        className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          x.severity === "blocker" ? "bg-rose-100 text-rose-800" : x.severity === "warning" ? "bg-amber-100 text-amber-900" : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {x.severity}
                      </span>
                      <span className="font-medium text-zinc-900">{x.title}.</span> <span className="text-zinc-700">{x.detail}</span>{" "}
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
          <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
            {g.blockers.map((b, i) => (
              <details key={i} className="group p-4">
                <summary className="cursor-pointer list-none">
                  <span className="font-mono text-[13px] text-rose-700">{b.symptom}</span>
                  <span className="ml-2 text-xs text-zinc-400 group-open:hidden">show fix</span>
                </summary>
                <div className="mt-2 space-y-1 text-sm text-zinc-700">
                  <p>
                    <span className="font-medium text-zinc-900">Why:</span> {b.cause}
                  </p>
                  <p>
                    <span className="font-medium text-zinc-900">Fix:</span> {b.fix}
                  </p>
                  {b.escalation && (
                    <p>
                      <span className="font-medium text-zinc-900">If that fails:</span> {b.escalation}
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
              <div key={i} className="rounded-lg border border-zinc-200 bg-white p-4">
                <h3 className="font-medium text-zinc-900">{c.topic}</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {c.positions.map((p, j) => (
                    <li key={j} className="flex gap-2">
                      <span className="text-zinc-700">&ldquo;{p.claim}&rdquo;</span>
                      <span className="whitespace-nowrap">
                        {p.sourceIds.map((id) => {
                          const s = g.sources.find((x) => x.id === id);
                          return (
                            <a key={id} href={`#src-${id}`} className="ml-1 text-xs text-zinc-500 hover:text-zinc-900" title={s?.title}>
                              {s ? `${s.kind} · ${id}` : id}
                            </a>
                          );
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-zinc-600">
                  <span className="font-medium text-zinc-800">What to plan for:</span> {c.takeaway}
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
              <details key={i} className="rounded-lg border border-zinc-200 bg-white p-4">
                <summary className="cursor-pointer">
                  <span className="font-medium text-zinc-900">{t.title}</span>
                  <span className="ml-2 text-sm text-zinc-500">{t.purpose}</span>
                </summary>
                <div className="mt-3">
                  <div className="mb-2">
                    <CopyButton label="Copy draft" text={t.body} />
                  </div>
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded bg-zinc-50 p-3 font-mono text-[12.5px] leading-relaxed text-zinc-800">
                    {t.body}
                  </pre>
                </div>
              </details>
            ))}
          </div>
        </Section>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="What we tested ourselves">
          {g.tests?.length ? (
            <ul className="space-y-3 text-sm">
              {g.tests.map((t) => (
                <li key={t.id}>
                  <span className="font-mono text-xs text-zinc-400">{t.id}</span> <span className="font-medium text-zinc-900">{t.what}</span>{" "}
                  <span className="text-zinc-500">
                    ({t.method.replace("-", " ")}, {t.date})
                  </span>
                  <p className="text-zinc-700">{t.result}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-600">Nothing yet. Every claim on this page rests on the sources listed below.</p>
          )}
        </Section>
        <Section title="What we could not verify">
          {g.unknowns.length ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
              {g.unknowns.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-600">No open questions recorded.</p>
          )}
        </Section>
      </div>

      {g.recentChanges?.length ? (
        <Section title="Recent policy changes">
          <ul className="space-y-2 text-sm">
            {[...g.recentChanges]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((c, i) => (
                <li key={i} className="grid grid-cols-[6.5rem_1fr] gap-3">
                  <span className="font-mono text-xs leading-5 text-zinc-500">{c.date}</span>
                  <span className="text-zinc-700">
                    {c.change}{" "}
                    {c.sourceIds.map((id) => (
                      <a key={id} href={`#src-${id}`} className="font-mono text-[11px] text-zinc-400 hover:text-zinc-800">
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
          <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-3 py-2">Field</th>
                  <th className="px-3 py-2">Agent said</th>
                  <th className="px-3 py-2">After review</th>
                  <th className="px-3 py-2">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 align-top">
                {g.reviewLog.map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 font-medium text-zinc-900">{r.field}</td>
                    <td className="px-3 py-2 text-zinc-600">{r.agentSaid}</td>
                    <td className="px-3 py-2 text-zinc-800">
                      {r.corrected}{" "}
                      {r.sourceIds.map((id) => (
                        <a key={id} href={`#src-${id}`} className="font-mono text-[11px] text-zinc-400">
                          {id}
                        </a>
                      ))}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${r.errorType === "confirmed" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`}>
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
            <li key={s.id} id={`src-${s.id}`} className="scroll-mt-24 target:bg-yellow-50">
              <span className="mr-2 font-mono text-xs text-zinc-400">{s.id}</span>
              <span className="mr-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600">{s.kind}</span>
              <a href={s.url} target="_blank" rel="noreferrer" className="text-zinc-800 underline decoration-zinc-300 underline-offset-2 hover:decoration-zinc-800">
                {s.title}
              </a>
              <span className="ml-2 text-xs text-zinc-400">read {s.accessed}</span>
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
    <ul className="space-y-1 text-xs text-zinc-500">
      {notes.map(([label, e]) => (
        <li key={label}>
          <span className="font-medium text-zinc-600">{label}:</span>{" "}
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
        <span className="text-sm text-zinc-500">
          {finished}/{steps.length} done · agent can do {byOwner.agent}, drafts {byOwner.both}, you do {byOwner.you}
        </span>
      }
    >
      <div className="space-y-6">
        {phaseOrder.map((ph) => {
          const inPhase = steps.filter((s) => s.phase === ph);
          if (!inPhase.length) return null;
          return (
            <div key={ph}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{phaseMeta[ph]}</h3>
              <ul className="space-y-2">
                {inPhase.map((s) => (
                  <li key={s.id} className={`rounded-lg border bg-white p-4 ${done[s.id] ? "border-zinc-200 opacity-60" : "border-zinc-200"}`}>
                    <div className="flex gap-3">
                      <input
                        type="checkbox"
                        checked={!!done[s.id]}
                        onChange={() => toggle(s.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-zinc-900"
                        aria-label={`Mark "${s.title}" done`}
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-zinc-900">{s.title}</span>
                          <OwnerBadge owner={s.owner} />
                          {s.time && <span className="text-xs text-zinc-500">{formatEstimate({ range: s.time, basis: "judgment" })}</span>}
                        </div>
                        <p className="text-sm leading-relaxed text-zinc-700">{s.detail}</p>
                        {(s.agentPart || s.humanPart) && (
                          <div className="grid gap-1 text-sm sm:grid-cols-2 sm:gap-4">
                            {s.agentPart && (
                              <p className="text-indigo-900/90">
                                <span className="font-medium">Agent:</span> {s.agentPart}
                              </p>
                            )}
                            {s.humanPart && (
                              <p className="text-zinc-800">
                                <span className="font-medium">You:</span> {s.humanPart}
                              </p>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          {s.link && (
                            <a href={s.link} target="_blank" rel="noreferrer" className="text-sm text-sky-700 hover:underline">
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
