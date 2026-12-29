// Colour roles from DESIGN.md, shared by server and client components.
// Labels and blurbs stay in lib/format; this file only maps them to tokens.
import type { EvidenceLevel, Owner, Tier } from "@/lib/schema";

export const tierTone: Record<Tier, { text: string; mark: string }> = {
  "self-serve": { text: "text-success", mark: "bg-success" },
  "light-review": { text: "text-info", mark: "bg-info" },
  "formal-review": { text: "text-warning", mark: "bg-warning" },
  heavy: { text: "text-danger", mark: "bg-danger" },
};

export const evidenceTone: Record<EvidenceLevel, { text: string; dot: string }> = {
  tested: { text: "text-tested", dot: "bg-tested" },
  official: { text: "text-success", dot: "bg-success" },
  vendor: { text: "text-info", dot: "bg-info" },
  community: { text: "text-warning", dot: "bg-warning" },
  unverified: { text: "text-danger", dot: "border border-danger bg-transparent" },
};

export const ownerTone: Record<Owner, string> = {
  agent: "text-tested",
  you: "text-ink",
  both: "text-ink-muted",
};

/** Text link in the accent colour with a quiet underline. */
export const linkClass =
  "text-accent underline decoration-accent/30 underline-offset-2 transition-colors duration-120 hover:text-accent-hover hover:decoration-accent-hover";
