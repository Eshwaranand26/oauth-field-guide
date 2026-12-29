import { z } from "zod";

/**
 * One schema for every guide, whether a person reviewed it or the agent
 * generated it a minute ago. The UI never branches on "curated vs generated"
 * except to show the review status banner.
 */

// How we know a claim is true. Ordered from strongest to weakest.
export const EvidenceLevel = z.enum([
  "tested", // we did it ourselves (setup attempt or live endpoint probe)
  "official", // provider's own docs or policy page
  "vendor", // integration vendors (Composio, Nango, Arcade...) or provider staff on forums
  "community", // forum posts, Reddit, Stack Overflow, blog write-ups
  "unverified", // model inference or a source we could not open
]);
export type EvidenceLevel = z.infer<typeof EvidenceLevel>;

export const Evidence = z.object({
  level: EvidenceLevel,
  sourceIds: z.array(z.string()).describe("ids from the guide's sources list"),
  testIds: z.array(z.string()).optional().describe("ids from the guide's tests list; required when level is tested"),
  quote: z.string().optional().describe("verbatim excerpt from the first cited source, under 30 words"),
  quoteVerified: z.boolean().optional().describe("set by code only: the quote was found in the fetched page"),
  note: z.string().optional().describe("short caveat, e.g. 'one forum report from 2025'"),
});
export type Evidence = z.infer<typeof Evidence>;

export const Source = z.object({
  id: z.string().describe("short id like s1, s2"),
  title: z.string(),
  url: z.string(),
  kind: z.enum(["official", "vendor", "community"]),
  accessed: z.string().describe("YYYY-MM-DD the page was read"),
});
export type Source = z.infer<typeof Source>;

export const Duration = z.object({
  min: z.number(),
  max: z.number(),
  unit: z.enum(["minutes", "hours", "days", "weeks"]),
});
export type Duration = z.infer<typeof Duration>;

// A time estimate that admits when it is a guess or unknown.
export const Estimate = z.object({
  range: Duration.nullable().describe("null when unknown"),
  basis: z.enum(["sourced", "judgment", "unknown"]).describe("sourced = a cited source gives this range"),
  note: z.string().optional(),
});
export type Estimate = z.infer<typeof Estimate>;

// Tier names the kind of gate, not an abstract score.
export const Tier = z.enum([
  "self-serve", // credentials work for real users the same day
  "light-review", // a form, a checklist or a quick review; days
  "formal-review", // submitted review with demo video, justifications; weeks
  "heavy", // security assessment, partner program, business verification or paid gate
]);
export type Tier = z.infer<typeof Tier>;

export const GateKind = z.enum([
  "none",
  "user-cap",
  "verification",
  "app-review",
  "security-assessment",
  "partner-program",
  "business-verification",
  "admin-consent",
  "marketplace-listing",
  "paid-tier",
]);

export const Gate = z.object({
  id: z.string(),
  kind: GateKind,
  name: z.string().describe("e.g. 'Google OAuth verification (sensitive scopes)'"),
  trigger: z.string().describe("what makes this gate apply to you"),
  requires: z.array(z.string()).describe("what you must prepare or submit"),
  wait: Estimate.optional(),
  cost: z.string().optional(),
  evidence: Evidence,
});
export type Gate = z.infer<typeof Gate>;

export const Path = z.object({
  id: z.string(),
  label: z.string().describe("short scenario name, e.g. 'Read Gmail for external users'"),
  whenToPick: z.string(),
  tier: Tier,
  verdict: z.string().describe("one sentence a developer can act on"),
  effort: Estimate.describe("hands-on work by the developer"),
  wait: Estimate.describe("calendar time spent waiting on the provider"),
  longPole: z.string().describe("the slowest item, which should be started first"),
  gateIds: z.array(z.string()),
  evidence: Evidence,
});
export type Path = z.infer<typeof Path>;

export const Owner = z.enum(["agent", "you", "both"]);
export type Owner = z.infer<typeof Owner>;

export const Phase = z.enum(["prepare", "create", "configure", "test", "submit", "wait", "launch"]);
export type Phase = z.infer<typeof Phase>;

export const Step = z.object({
  id: z.string(),
  phase: Phase,
  title: z.string(),
  detail: z.string(),
  owner: Owner,
  agentPart: z.string().optional().describe("what an agent can do for this step"),
  humanPart: z.string().optional().describe("what only the developer can do, and why"),
  time: Duration.optional(),
  link: z.string().optional(),
  pathIds: z.array(z.string()).optional().describe("omit when the step applies to every path"),
  evidence: Evidence,
});
export type Step = z.infer<typeof Step>;

export const Requirement = z.object({
  item: z.string(),
  detail: z.string(),
  pathIds: z.array(z.string()).optional(),
  evidence: Evidence,
});

export const Gotcha = z.object({
  title: z.string(),
  detail: z.string(),
  severity: z.enum(["blocker", "warning", "info"]),
  evidence: Evidence,
});

export const Blocker = z.object({
  symptom: z.string().describe("what the developer sees, e.g. an error or rejection email"),
  cause: z.string(),
  fix: z.string(),
  escalation: z.string().optional().describe("where to go if the fix fails"),
  evidence: Evidence,
});

export const Conflict = z.object({
  topic: z.string(),
  positions: z.array(z.object({ claim: z.string(), sourceIds: z.array(z.string()) })),
  takeaway: z.string(),
});

export const TestRecord = z.object({
  id: z.string().describe("short id like t1"),
  what: z.string(),
  date: z.string(),
  result: z.string(),
  method: z.enum(["setup-attempt", "endpoint-probe", "doc-check"]),
});

export const Guide = z.object({
  slug: z.string(),
  name: z.string(),
  website: z.string(),
  category: z.string(),
  status: z.enum(["reviewed", "generated", "generated-reviewed"]),
  checked: z.object({ date: z.string().describe("YYYY-MM-DD"), by: z.enum(["human", "agent"]) }),
  generation: z
    .object({ model: z.string(), at: z.string(), searches: z.number(), pagesRead: z.number(), seconds: z.number() })
    .optional(),
  summary: z.string().describe("one or two sentences: how hard, how long, what decides it"),
  composio: z.object({
    managedApp: z.enum(["yes", "no", "unknown"]),
    advice: z.string().describe("can the developer start on Composio's managed app, and when must they switch"),
    callback: z.object({
      url: z.string().describe("the callback URL to register with the provider"),
      legacy: z.string().optional().describe("older callback still printed in some docs"),
      instruction: z.string().describe("how to get it exactly right"),
    }),
    notes: z.array(z.string()).optional(),
    evidence: Evidence,
  }),
  paths: z.array(Path).min(1),
  defaultPathId: z.string(),
  gates: z.array(Gate),
  steps: z.array(Step),
  requirements: z.array(Requirement),
  gotchas: z.array(Gotcha),
  blockers: z.array(Blocker),
  conflicts: z.array(Conflict).optional(),
  unknowns: z.array(z.string()),
  tests: z.array(TestRecord).optional(),
  templates: z
    .array(z.object({ title: z.string(), purpose: z.string(), body: z.string().describe("markdown") }))
    .optional()
    .describe("ready-to-edit drafts an agent can fill in, e.g. a scope justification"),
  reviewLog: z
    .array(
      z.object({
        field: z.string(),
        agentSaid: z.string(),
        corrected: z.string(),
        errorType: z.enum(["wrong", "outdated", "unsupported", "missed", "confirmed"]),
        sourceIds: z.array(z.string()),
      }),
    )
    .optional()
    .describe("for generated-reviewed guides: what the human reviewer changed and why"),
  recentChanges: z.array(z.object({ date: z.string(), change: z.string(), sourceIds: z.array(z.string()) })).optional(),
  sources: z.array(Source),
});
export type Guide = z.infer<typeof Guide>;
