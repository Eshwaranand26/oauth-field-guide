"use client";
import { useState, type ReactNode } from "react";
import type { Evidence, Source, Tier, Owner, Duration } from "@/lib/schema";
import { evidenceMeta, ownerMeta, tierMeta, formatDuration, scalePct, scaleTicks, toMinutes } from "@/lib/format";
import { evidenceTone, ownerTone, tierTone } from "./tones";

/** Square marker + label in the tier's colour. No pill. */
export function TierBadge({ tier, size = "sm" }: { tier: Tier; size?: "sm" | "md" }) {
  const m = tierMeta[tier];
  const t = tierTone[tier];
  return (
    <span title={m.blurb} className={`inline-flex items-center gap-1.5 whitespace-nowrap font-semibold ${t.text} ${size === "md" ? "text-base" : "text-xs"}`}>
      <span aria-hidden className={`inline-block shrink-0 ${size === "md" ? "h-2.5 w-2.5" : "h-2 w-2"} ${t.mark}`} />
      {m.label}
    </span>
  );
}

/** Who does the step, as a small text label set off by a rule. */
export function OwnerBadge({ owner }: { owner: Owner }) {
  const m = ownerMeta[owner];
  return <span className={`whitespace-nowrap border-l border-line pl-2 text-xs font-semibold ${ownerTone[owner]}`}>{m.label}</span>;
}

/** Footnote-style evidence mark: a dot, the level, and links to the cited sources. */
export function Ev({ e, sources }: { e: Evidence; sources: Source[] }) {
  const m = evidenceMeta[e.level];
  const t = evidenceTone[e.level];
  const cited = e.sourceIds.map((id) => sources.find((s) => s.id === id)).filter(Boolean) as Source[];
  const title = [m.blurb, ...cited.map((s) => `${s.id}: ${s.title}`), e.note ?? ""].filter(Boolean).join("\n");
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle text-xs leading-none" title={title}>
      <span aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full ${t.dot}`} />
      <span className={`font-semibold ${t.text}`}>{m.label}</span>
      {cited.map((s) => (
        <a
          key={s.id}
          href={`#src-${s.id}`}
          className="font-mono text-accent underline decoration-accent/30 underline-offset-2 transition-colors duration-120 hover:text-accent-hover hover:decoration-accent-hover"
        >
          {s.id}
        </a>
      ))}
    </span>
  );
}

function TimeRow({ label, d, tone }: { label: string; d: Duration | null; tone: string }) {
  const unknown = d === null;
  const none = !unknown && d.max === 0;
  const left = unknown || none ? 0 : scalePct(toMinutes(d, "min"));
  const right = unknown || none ? 0 : scalePct(toMinutes(d, "max"));
  return (
    <div className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-3 text-sm sm:grid-cols-[8rem_1fr_7rem]">
      <span className="text-ink-muted">{label}</span>
      <div className="relative h-3 rounded-sm bg-well">
        {unknown && <div className="hatch absolute inset-0 rounded-sm" title="No source gives a number" />}
        {!none && !unknown && (
          <div
            className={`absolute top-0 h-3 rounded-sm ${tone}`}
            style={{ left: `${left.toFixed(2)}%`, width: `${Math.max(right - left, 1.5).toFixed(2)}%` }}
          />
        )}
      </div>
      <span className={`font-semibold tabular-nums ${unknown ? "text-ink-muted" : "text-ink"}`}>{formatDuration(d)}</span>
    </div>
  );
}

/** Effort vs waiting on one shared log scale, so "4 hours" and "6 weeks" read honestly. */
export function TimeBars({ effort, wait, provider }: { effort: Duration | null; wait: Duration | null; provider: string }) {
  return (
    <div className="space-y-2">
      <TimeRow label="Your effort" d={effort} tone="bg-ink" />
      <TimeRow label={`Waiting on ${provider}`} d={wait} tone="bg-warning" />
      <div className="grid grid-cols-[6.5rem_1fr_5.5rem] gap-3 sm:grid-cols-[8rem_1fr_7rem]">
        <span />
        <div className="relative h-5 border-t border-line font-mono text-xs text-ink-muted">
          {scaleTicks.map((t) => (
            <span key={t.label} className="absolute top-1 -translate-x-1/2 whitespace-nowrap" style={{ left: `${scalePct(t.minutes).toFixed(2)}%` }}>
              {t.label}
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  );
}

export function CopyButton({ text, label, done = "Copied" }: { text: string | (() => string); label: string; done?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(typeof text === "function" ? text() : text);
        setOk(true);
        setTimeout(() => setOk(false), 1600);
      }}
      className="inline-flex items-center gap-1.5 rounded-sm border border-line-strong bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-120 hover:bg-well active:bg-line"
    >
      <span aria-live="polite">{ok ? done : label}</span>
    </button>
  );
}

export function Section({ id, title, aside, children }: { id?: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="rule-top scroll-mt-20 pt-3">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-medium text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
