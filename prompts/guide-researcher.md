# Guide researcher brief (used to write the library guides)

You write one library guide for a tool that tells developers how to create a provider OAuth app and get it approved, so their AI agent's users can connect that app through Composio. The reader is a developer deciding how much work and waiting is ahead. Today is 2026-12-29.

## Output
- Write valid JSON matching `src/lib/schema.ts` (the `Guide` type) to `data/guides/<slug>.json`.
- Run `npm run validate -- <slug>` from the project root and fix every error until it prints a ✓. The validator also enforces `src/lib/integrity.ts`: every id must resolve, every claim that isn't `unverified` needs a supporting `quote`, `official` claims must cite an official source, and estimates must be honest (`basis: "unknown"` means `range: null`).

## Evidence rules (most important)
- Research with WebSearch and WebFetch (load them via ToolSearch if deferred). Official provider docs first; then integration vendors (Composio, Nango, Arcade, Merge...); then community reports (forums, Reddit, Stack Overflow, GitHub issues) for timelines and real-world friction.
- Every claim's `evidence.quote` must be copied character-for-character from the page of the FIRST id in `sourceIds`, as it appears in the page text, under 30 words. A script will refetch the page and look for it, so do not paraphrase inside `quote`.
- `level`: `official` = the provider's own docs or policy; `vendor` = integration vendors or provider staff on forums; `community` = everything else public; `unverified` = your inference or a page you couldn't open. Never use `tested`; nobody has run a setup attempt for this guide yet. Leave `tests` out.
- Estimates: `effort` is hands-on developer time. You may use `basis: "judgment"` for effort with a `note` explaining it. For `wait`, use `"sourced"` only when a cited source gives the range; otherwise `"judgment"` with a note, or `"unknown"`. Do not invent precision.
- When sources disagree (for example, review times), add a `conflicts` entry with each position and its source. Do not average.
- Put what you could not confirm in `unknowns`. Saying "unknown" is better than guessing.
- `checked`: `{ "date": "2026-12-29", "by": "agent" }`, `status`: `"reviewed"`.

## Composio specifics (cite them)
- Composio's white-labeling guide says to register `https://backend.composio.dev/api/v3/toolkits/auth/callback` and set it as `oauth_redirect_uri`, because some toolkit defaults use the legacy `https://backend.composio.dev/api/v1/auth-apps/add`. Toolkit pages may still print the legacy URL. Instruction for developers: copy the exact URI shown on the auth config in the Composio dashboard and make the provider's value match it exactly. Source: https://docs.composio.dev/docs/authentication/white-labeling-authentication
- Managed vs own app: https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app and https://docs.composio.dev/docs/migration-guide/managed-to-own-app (switching requires users to reconnect; managed tokens can't be exported). Check the app's toolkit page at https://docs.composio.dev/toolkits/<toolkit> to see whether Composio offers a managed app for it.
- `composio.advice` must answer "Can I start on Composio's managed app, and when must I switch to my own?" for this app specifically.

## Content rules
- 2–4 `paths`, each a realistic situation that changes the tier or the wait (audience, scopes, distribution). Each path's `verdict` is one sentence a developer can act on; `longPole` names what to start first.
- `steps` are the real sequence, specific enough to follow (console names, menu labels, exact field names, URLs). Tag `owner`: `agent` when a coding agent can do it end to end (write config, generate a manifest, draft text, write the OAuth code, check settings via API); `you` when only a human can (create accounts, accept terms, verify a domain in DNS, pay, record a demo video, submit, answer reviewers); `both` when an agent drafts and the human finishes. Fill `agentPart` / `humanPart` with the concrete split.
- `blockers` use the literal error text or rejection reason when you can find it (e.g. `Error 400: redirect_uri_mismatch`), the cause, the fix, and where to escalate.
- `gotchas`: things that bite after setup works (token expiry, rate limits for unlisted apps, user caps, org approval policies). Use severity honestly.
- `recentChanges`: dated policy changes from 2024–2026 that affect setup, with sources.

## Style
Plain technical English for developers. Short sentences. Specific nouns and numbers. No marketing words (seamless, robust, crucial, powerful, effortless, leverage, delve, landscape), no "not X but Y" constructions, no one-line morals, few dashes, no emojis. Write the way a senior engineer writes a runbook for a teammate.

## Finish
Return a short report (under 200 words): paths and tiers, the 3 facts a developer most needs, anything you couldn't verify, and the validator's final line.
