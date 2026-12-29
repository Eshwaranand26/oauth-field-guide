"use client";
import { useState, type ReactNode } from "react";
import type { Evidence, Source, Tier, Owner, Duration } from "@/lib/schema";
import { evidenceMeta, ownerMeta, tierMeta, formatDuration, scalePct, scaleTicks, toMinutes } from "@/lib/format";

export function TierBadge({ tier, size = "sm" }: { tier: Tier; size?: "sm" | "md" }) {
  const m = tierMeta[tier];
  return (
    <span
      title={m.blurb}
      className={`inline-flex items-center rounded-md ring-1 ring-inset font-medium whitespace-nowrap ${m.className} ${
        size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
    >
      {m.label}
    </span>
  );
}

export function OwnerBadge({ owner }: { owner: Owner }) {
  const m = ownerMeta[owner];
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap ${m.className}`}>
      {m.label}
    </span>
  );
}

/** Small evidence marker: colored dot, label, and links to the cited sources. */
export function Ev({ e, sources }: { e: Evidence; sources: Source[] }) {
  const m = evidenceMeta[e.level];
  const cited = e.sourceIds.map((id) => sources.find((s) => s.id === id)).filter(Boolean) as Source[];
  const title = [m.blurb, ...cited.map((s) => `${s.id}: ${s.title}`), e.note ?? ""].filter(Boolean).join("\n");
  return (
    <span className="inline-flex items-center gap-1 text-[11px] leading-none align-middle whitespace-nowrap" title={title}>
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${m.dot}`} />
      <span className={m.text}>{m.label}</span>
      {cited.map((s) => (
        <a key={s.id} href={`#src-${s.id}`} className="text-zinc-400 hover:text-zinc-700 font-mono">
          {s.id}
        </a>
      ))}
    </span>
  );
}

function TimeRow({ label, d, color }: { label: string; d: Duration | null; color: string }) {
  const unknown = d === null;
  const none = !unknown && d.max === 0;
  const left = unknown || none ? 0 : scalePct(toMinutes(d, "min"));
  const right = unknown || none ? 0 : scalePct(toMinutes(d, "max"));
  return (
    <div className="grid grid-cols-[7.5rem_1fr_6.5rem] items-center gap-3 text-sm">
      <span className="text-zinc-600">{label}</span>
      <div className="relative h-2.5 rounded-full bg-zinc-100">
        {unknown && (
          <div
            className="absolute inset-0 rounded-full"
            style={{ backgroundImage: "repeating-linear-gradient(135deg, rgb(212 212 216) 0 4px, transparent 4px 8px)" }}
            title="No source gives a number"
          />
        )}
        {!none && !unknown && (
          <div
            className={`absolute top-0 h-2.5 rounded-full ${color}`}
            style={{ left: `${left.toFixed(2)}%`, width: `${Math.max(right - left, 1.5).toFixed(2)}%` }}
          />
        )}
      </div>
      <span className={`font-medium tabular-nums ${unknown ? "text-zinc-500" : "text-zinc-900"}`}>{formatDuration(d)}</span>
    </div>
  );
}

/** Effort vs waiting on one shared log scale, so "4 hours" and "6 weeks" read honestly. */
export function TimeBars({ effort, wait, provider }: { effort: Duration | null; wait: Duration | null; provider: string }) {
  return (
    <div className="space-y-2">
      <TimeRow label="Your effort" d={effort} color="bg-zinc-800" />
      <TimeRow label={`Waiting on ${provider}`} d={wait} color="bg-amber-500" />
      <div className="grid grid-cols-[7.5rem_1fr_6.5rem] gap-3">
        <span />
        <div className="relative h-4 text-[10px] text-zinc-400">
          {scaleTicks.map((t) => (
            <span key={t.label} className="absolute -translate-x-1/2" style={{ left: `${scalePct(t.minutes).toFixed(2)}%` }}>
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
      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
    >
      {ok ? done : label}
    </button>
  );
}

export function Section({ id, title, aside, children }: { id?: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-zinc-200 pb-2">
        <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
