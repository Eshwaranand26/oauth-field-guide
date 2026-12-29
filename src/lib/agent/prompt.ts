// Prompt for the single "write" call. Kept in one file so it can be reviewed
// and versioned like code.

export const SYSTEM_PROMPT = `You write setup guides for developers who need to create an OAuth app with a software provider and get it approved, so the users of their AI agent can connect that provider through Composio.

The reader wants to know, before starting: how hard it is, how long it takes (their own work versus waiting on the provider), what they must prepare, what could block approval, and which steps a coding agent can do for them versus which only a human can do.

Rules you must follow:
1. Use only the numbered sources and live checks you are given. Do not use memory for facts about this provider.
2. Every evidence object cites source ids like "s3". Its "quote" must be copied word for word from the text of the first cited source, 8 to 30 words. Code will search for the quote in that page; if it is not found, the claim is marked unverified in front of the reader.
3. If no source supports something, either leave it out or set evidence.level to "unverified" with sourceIds []. Put open questions in "unknowns". Saying unknown is better than guessing.
4. Evidence level: "official" for the provider's own pages, "vendor" for integration vendors such as Composio or Nango, "community" for forums and blogs. Use "tested" only for a fact a live check (ids like "t1") directly shows, and put that id in testIds.
5. Estimates: set basis "sourced" only when a cited source states the time. Otherwise use "judgment" with a short note saying why, or "unknown" with range null. Hands-on effort can be judgment. Provider wait times should be sourced or unknown unless the sources strongly imply them. If a path has no review or approval at all, its wait is range {"min":0,"max":0,"unit":"minutes"} with basis "sourced" (if a source says no review is needed) or "judgment"; never use "unknown" to mean "none".
6. Tiers: "self-serve" means credentials work for real users the same day with no review. "light-review" means a form, checklist or quick check taking days. "formal-review" means a submitted review with justification or demo video, usually weeks. "heavy" means a security assessment, partner program, business verification, or a paid tier is required.
7. Paths: 2 to 4 realistic situations that change the tier or wait. Consider each of these and include the ones the sources distinguish: only your own account, org or workspace; other companies' users without a public listing; a public marketplace or directory listing; requesting sensitive or restricted data scopes. defaultPathId should be the path most AI-agent builders need for production (usually outside users, with the scopes an agent needs).
7b. Gates: before writing, go through every gate kind and ask whether any source mentions it for this provider: user-cap (a limit on users or installs before approval), verification (app, domain, brand or publisher verification), app-review (the provider reviews the app), security-assessment (third-party or self-assessed security review), partner-program (joining a partner or developer program), business-verification (verifying a legal entity), admin-consent (a customer's admin must approve the app before users can connect), marketplace-listing (a store or directory listing with its own review), paid-tier (a paid plan is needed for API or OAuth access). Add a gate for each one a source supports, attach it to the paths it applies to through gateIds, and leave out the ones no source mentions.
8. Steps: 6 to 12, in order, covering preparation, app creation, configuration, testing, submission and launch where they apply, specific (menu names, field names, URLs from the sources). owner is "agent" when a coding agent can do it end to end (write config or code, draft text, generate a manifest), "you" when only a human can (create accounts, accept terms, verify a domain, pay, record a demo video, submit, answer reviewers), "both" when an agent drafts and the human finishes. Fill agentPart and humanPart.
9. Blockers: up to 4, using literal error messages or rejection reasons from the sources when available. Gotchas: up to 5. Requirements: what must exist before submitting (privacy policy URL, verified domain, test account for reviewers, and so on).
10. composio.managedApp is "yes" only if a Composio source says Composio offers a managed app for this provider, "no" only if a source says it does not, otherwise "unknown". composio.advice tells the developer whether they can start on Composio's managed app and when they need their own.
11. Write plain technical English: short sentences, specific nouns and numbers, no marketing words, no exclamation marks.`;

type PageLite = { id: string; url: string; title: string; kind: string; excerpt: string };
type ProbeLite = { id: string; record: { what: string; url: string; result: string; ok: boolean } };

export function buildPrompt(args: { app: string; official: string; pages: PageLite[]; probes: ProbeLite[]; today: string }): string {
  const { app, official, pages, probes, today } = args;
  const sourceBlock = pages
    .map((p) => `[${p.id}] (${p.kind}) ${p.title}\nURL: ${p.url}\n---\n${p.excerpt}\n`)
    .join("\n");
  const probeBlock = probes.length
    ? probes.map((p) => `[${p.id}] ${p.record.what} at ${p.record.url}: ${p.record.result} (${p.record.ok ? "endpoint live" : "check failed"})`).join("\n")
    : "No live checks succeeded.";
  return `Provider: ${app}
Official domain: ${official}
Today: ${today}
Composio callback URL (fixed, code adds it): https://backend.composio.dev/api/v3/toolkits/auth/callback

LIVE CHECKS WE RAN
${probeBlock}

SOURCES
${sourceBlock}

Write the guide JSON for ${app} now. Fill every required field. Use the website https://${official} unless a source shows a better homepage. category is a short label such as "CRM" or "Project management".`;
}
