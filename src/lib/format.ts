import type { Duration, Estimate, Tier, EvidenceLevel, Owner, Phase } from "./schema";

const UNIT_MINUTES = { minutes: 1, hours: 60, days: 60 * 24, weeks: 60 * 24 * 7 } as const;

export function toMinutes(d: Duration, which: "min" | "max"): number {
  return d[which] * UNIT_MINUTES[d.unit];
}

export function formatEstimate(e?: Estimate): string {
  if (!e || !e.range) return "unknown";
  return formatDuration(e.range);
}

export function formatDuration(d?: Duration | null): string {
  if (!d) return "unknown";
  const unit = (n: number) => {
    const singular = d.unit.slice(0, -1);
    return n === 1 ? singular : d.unit;
  };
  if (d.min === 0 && d.max === 0) return "none";
  if (d.min === d.max) return `${d.min} ${unit(d.max)}`;
  if (d.min === 0) return `up to ${d.max} ${unit(d.max)}`;
  return `${d.min}–${d.max} ${unit(d.max)}`;
}

// Position on a log scale from 10 minutes to 16 weeks, as a 0–100 percentage.
const SCALE_MIN = 10;
const SCALE_MAX = 16 * 7 * 24 * 60;
export function scalePct(minutes: number): number {
  const m = Math.min(Math.max(minutes, SCALE_MIN), SCALE_MAX);
  return (Math.log(m / SCALE_MIN) / Math.log(SCALE_MAX / SCALE_MIN)) * 100;
}
export const scaleTicks = [
  { label: "1 hr", minutes: 60 },
  { label: "1 day", minutes: 60 * 24 },
  { label: "1 wk", minutes: 60 * 24 * 7 },
  { label: "1 mo", minutes: 60 * 24 * 30 },
];

export const tierMeta: Record<Tier, { label: string; short: string; blurb: string; className: string }> = {
  "self-serve": {
    label: "Self-serve",
    short: "Self-serve",
    blurb: "Credentials work for real users the same day. No one at the provider reviews you.",
    className: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  },
  "light-review": {
    label: "Light review",
    short: "Light review",
    blurb: "A form, a checklist or a quick human check. Usually days, not weeks.",
    className: "bg-sky-50 text-sky-800 ring-sky-600/20",
  },
  "formal-review": {
    label: "Formal review",
    short: "Formal review",
    blurb: "A submitted review with justifications or a demo video. Plan for weeks.",
    className: "bg-amber-50 text-amber-900 ring-amber-600/25",
  },
  heavy: {
    label: "Heavy gate",
    short: "Heavy gate",
    blurb: "Security assessment, partner approval, business verification or a paid tier.",
    className: "bg-rose-50 text-rose-800 ring-rose-600/20",
  },
};

export const tierOrder: Tier[] = ["self-serve", "light-review", "formal-review", "heavy"];

export const evidenceMeta: Record<EvidenceLevel, { label: string; dot: string; text: string; blurb: string }> = {
  tested: { label: "Tested", dot: "bg-emerald-600", text: "text-emerald-800", blurb: "We did this ourselves or probed the live endpoint." },
  official: { label: "Official", dot: "bg-sky-600", text: "text-sky-800", blurb: "Stated in the provider's own docs or policy." },
  vendor: { label: "Vendor", dot: "bg-violet-500", text: "text-violet-800", blurb: "From an integration vendor or provider staff. Usually reliable, not authoritative." },
  community: { label: "Community", dot: "bg-amber-500", text: "text-amber-900", blurb: "Forum posts and write-ups. Treat as a data point, not a rule." },
  unverified: { label: "Unverified", dot: "bg-zinc-300 ring-1 ring-zinc-400", text: "text-zinc-600", blurb: "No source we could read backs this. Check before relying on it." },
};

export const ownerMeta: Record<Owner, { label: string; className: string }> = {
  agent: { label: "Agent can do", className: "bg-indigo-50 text-indigo-800 ring-indigo-600/20" },
  you: { label: "You", className: "bg-zinc-100 text-zinc-800 ring-zinc-500/20" },
  both: { label: "Agent drafts, you finish", className: "bg-teal-50 text-teal-800 ring-teal-600/20" },
};

export const phaseMeta: Record<Phase, string> = {
  prepare: "Before you start",
  create: "Create the app",
  configure: "Configure",
  test: "Test with real accounts",
  submit: "Submit for review",
  wait: "While you wait",
  launch: "Launch",
};
export const phaseOrder: Phase[] = ["prepare", "create", "configure", "test", "submit", "wait", "launch"];

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\.(com|io|ai|dev|app|co|org|net)(\/.*)?$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
