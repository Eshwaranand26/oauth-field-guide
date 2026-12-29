# OAuth Field Guide

Setup guides for creating your own OAuth app with a provider and getting it approved, for developers who connect that provider to an AI agent through Composio. Each guide answers the questions you have before you start: where to begin, which approval gates apply to you, how long your own work takes versus how long you wait on the provider, what to prepare, what tends to block approval, and which steps a coding agent can do while you handle the rest. Every claim links to the page it came from, and anything nobody could confirm is labelled.

- Live: https://oauth-field-guide-steel.vercel.app
- Source: https://github.com/Eshwaranand26/oauth-field-guide

![The Google Workspace guide on its restricted-scopes path: a Heavy gate verdict with its sources, and your effort against Google's wait on one time scale](docs/google-guide.png)

## Try it in five minutes

1. Open the **Google Workspace** guide and switch between its four paths. Internal-only use works the same day. Restricted Gmail scopes mean a paid third-party security assessment every year, and the guide shows where Google's own estimate and developer reports disagree.
2. Go to **Generate a guide** and type an app that isn't in the library (for example `Calendly` or `docs.monday.com`). The agent streams its searches and the pages it reads, writes a draft in about a minute, then checks every quote against the page it cites. The draft gets a shareable link.
3. Open **How it's checked**. It has the fact-check sample, the review log for the agent-drafted Zoom guide, and the eval of the live agent against the library guides, including a first run that went badly and what changed after it.

## What's here

| | What it is | How it was made |
|---|---|---|
| Library guides | Google Workspace, Microsoft 365, Slack, GitHub | Research agents working from primary sources under one brief ([prompts/guide-researcher.md](prompts/guide-researcher.md)), then a schema and integrity check, a script that re-fetches every cited page, and a second agent that fact-checked a sample |
| Zoom | Drafted by the live agent, then corrected | A second agent checked the draft against sources and logged each change on the page |
| Agent drafts | 12 long-tail apps (Pipedrive, Calendly, Notion, HubSpot and others) | The live agent, unedited, labelled as drafts |
| Live generation | Any app name or website | Fixed six-stage pipeline described below |
| Coverage board | The 97 toolkits on composio.dev/auth, grouped into the 48 provider apps they need | Fetched list, grouped by which toolkits share one OAuth client |

Every guide has a **Copy for your coding agent** button. It exports the chosen path as a task list where each step is tagged AGENT, BOTH or HUMAN, with rules that stop the agent from creating accounts, accepting terms, paying or submitting anything.

## What was checked, and what it found

A confident, wrong guide can cost a developer weeks, so most of the effort went into checking.

**Quotes against live pages.** Every library claim above "Unverified" carries a short verbatim quote from its first source. `npm run reverify` fetches every cited page again and looks for each quote. On 2026-12-29, after every correction below, it found all 302 quotes across the five guides on 125 pages.

**Independent fact-check.** A second agent, which had not seen the writer's reasoning, re-checked 38 claims across the four library guides. It picked the ones most likely to be wrong: wait times, limits, dated changes, costs, and Composio callback and managed-app claims. A third agent confirmed each correction against its source before editing the guide.

| Guide | Checked | Confirmed | Corrected | Outdated |
|---|---|---|---|---|
| GitHub | 8 | 7 | 1 | 0 |
| Microsoft 365 | 8 | 3 | 5 | 0 |
| Google Workspace | 11 | 7 | 3 | 1 |
| Slack | 11 | 11 | 0 | 0 |
| **Total** | **38** | **28** | **9** | **1** |

What it caught, all since fixed in the guides:

- **Effort ranges that didn't add up.** GitHub's OAuth App path said 15 to 30 minutes, but its own step times add up to 27 to 70. Microsoft's single-tenant path said 30 to 90 minutes against steps that add up to about 70 to 165, and the multi-tenant path was short by a similar margin. Validation now warns whenever a path's effort and its step times disagree.
- **Microsoft, stretched conclusions.** The guide said a Partner Center request for more information restarts the verification clock, which the page doesn't say. It said password resets revoke refresh tokens, but Microsoft's revocation table says most resets don't. It said Microsoft "prefers" certificates, when the page says client secrets should not be used in production. And its list of scopes that need admin consent was missing the shared-mailbox and Exchange protocol scopes.
- **Google, wait and cost.** Sensitive-scope reviews in 2026 forum threads were still pending at 8, 11 and 12 weeks, so the planning range now runs to 16 weeks, labelled as judgment. The CASA assessment floor of $540 was a 2024 price; lab list prices now start at $675, and one authorized lab charges up to $6,000 at the lower assurance level.
- **Google, a policy change the guide undersold.** The December 21, 2026 revision of Google's AI tools addendum also widened its first term to tools that retrieve user data for indexing, embedding or querying by an AI model. That covers agents that build memory or search over Gmail or Drive, so it now appears in four places in the guide.

Slack came through clean.

A quote found on the page proves only that the page says it. Most of the errors above passed that test: the quote was right and the conclusion went past it, or the effort range didn't match the guide's own step times. The quote check can't catch either kind, which is why the fact-check sample exists.

**Zoom review.** The live agent wrote the first Zoom draft. A reviewer agent then checked it against Zoom's docs, Zoom staff posts on the developer forum and Composio's docs, and logged 26 findings on the guide page: 7 confirmed, 11 missed, 4 wrong, 3 outdated and 1 unsupported. The largest miss was domain verification. Zoom verifies every domain in an app's URLs, including the OAuth redirect, and keeps Submit disabled until all of them pass. Nobody outside Composio can verify composio.dev, so a developer who registers Composio's callback is blocked at submission; one who reported this on the forum on November 30 was still stuck on December 8. The draft's review estimate of 2 to 4 weeks came from a May 2025 staff post, while in December 2026 Zoom staff said about 10 days to first response plus about 10 days of security review. The draft also quoted Composio's Zoom page as giving the v3 callback, but that page prints the v1 URL. The quote check had already marked that claim Unverified. Only the reviewer found the domain problem.

**Live agent vs library guides.** I ran the live agent on the four library apps, typing what a developer would type, and compared its output with the library guide.

| App (typed as) | Hardest tier, library / agent | Gate types found | Quotes found | Time |
|---|---|---|---|---|
| GitHub ("GitHub") | Light review / Self-serve | 0 of 2 | 8 of 10 | 12s |
| Google Workspace ("Gmail") | Heavy / Heavy ✓ | 3 of 6 | 15 of 19 | 27s |
| Microsoft 365 ("Microsoft Outlook") | Light review / Formal review | 1 of 3 | 18 of 18 | 18s |
| Slack ("Slack") | Formal review / Formal review ✓ | 1 of 4 | 16 of 16 | 13s |

That is the third run. Across the three runs: tiers 1, 2 and 2 of 4; gate types 3, 7 and 5 of 15; quotes 50 of 54, 52 of 57 and 57 of 63.

The first run was the worst, and reading its drafts showed why. For "Gmail" the agent had taken documentation.arcserve.com, a backup vendor whose pages mention Gmail, as Google's official docs, and for "GitHub" it took `github.io`, so personal project sites counted as official GitHub documentation. It also read mostly setup pages and few review pages. The fix was a stricter domain picker (product families such as Gmail → google.com, no free-hosting domains, the domain name must match the app, otherwise ask for a website), a fourth search aimed at verification, security review and admin consent, and a prompt rule to check every gate type against the sources.

Runs 2 and 3 used the same code, and gate recall still moved from 7 to 5 depending on which free model wrote the draft. The agent now finds the right official docs every time and its quotes hold up, but it still misses about half the gates a researched guide documents. So its output is labelled a draft, and a library guide always wins when one exists.

**What I could not verify.** Current review queue times for Google, Slack and Zoom (only official estimates and scattered developer reports exist), which scopes Composio's managed apps are approved for, whether a redirect forwarder on your own domain passes Google's domain checks, whether Zoom will manually approve composio.dev as a redirect domain, and how long customer admins take to approve Microsoft apps. Each guide lists its own unknowns.

**What I did not test hands-on.** No app was created or submitted for review. The only "tested" facts are live probes the agent runs against each provider's OAuth endpoints (discovery documents and the authorize URL's response). Review times come from documentation and developer reports, and the guides say so.

## Decisions

1. **One guide per provider app, not per toolkit.** composio.dev/auth lists 97 distinct toolkits, but they need only 48 provider apps: 27 Google toolkits can share one Google Cloud OAuth client, 17 Microsoft toolkits one Entra app registration, 7 Zoho toolkits one Zoho client. So the four researched guides already cover 46 of the 97 toolkits, and 47 with Zoom. For supply work, that's the unit to count and maintain.
2. **Difficulty is the type of gate, not a score.** Self-serve, light review, formal review, heavy (security assessment, partner program, paid tier). Your effort and the provider's wait are separate ranges on a shared log scale, because a two-hour setup with a six-week review is a different problem from a two-day build with no review. I rejected a 1–10 score because nobody can act on "6.5".
3. **Paths inside a guide.** The answer for Google depends on whether you need restricted scopes; for Microsoft, on whether customers' admins must consent. Each guide has 2–4 paths and the checklist filters to the one you pick.
4. **Depth first, breadth from the generator.** Four researched guides plus a live agent, instead of twenty thin ones. The assignment's 100 come from the generator and the coverage board; the deep guides are the quality bar and the eval's ground truth.
5. **A fixed pipeline, not an agent loop.** The live agent runs the same six stages every time: find the official domain, four searches on it, two outside searches, probe the OAuth endpoints, one model call, then a code check. It costs 7 searches and one model call, runs are comparable, and a failure lands in a known stage. I gave up the flexibility of letting a model decide what to read next.
6. **Code checks the model's quotes.** The model must quote its source for every claim. Code, not the model, looks for that quote on the cited page and downgrades the claim to Unverified if it isn't there. "Unknown" is a valid answer for any estimate, and the UI shows it as unknown instead of a guess.
7. **Free stack.** Gemini free tier (Flash, falling back to Flash-Lite when Flash is busy) and Tavily's free search tier. This keeps the demo free to run, at the cost of a weaker writer model, which the eval makes visible.
8. **Composio specifics up front.** Every guide opens with "Do you need your own OAuth app yet?", because Composio's managed apps cover many cases and switching later forces every user to reconnect. Guides also flag the v1 vs v3 callback URL mismatch in Composio's docs, and the domain-verification problem for Google and Zoom, where you can't verify composio.dev as your own domain.
9. **It reads like a printed manual.** Serif headings, one accent colour, no icons or images. The colour of a label carries meaning (tier, evidence level, wait), so nothing is decorative. The tokens and rules are in [DESIGN.md](DESIGN.md).

## Limits

- The live agent's drafts are shallower than the library guides (about half the gate types, fewer steps). They're labelled as drafts.
- The quote check covers the evidence, not the prose around it. In one Spotify run the draft quoted Spotify's own page saying up to 5 users can be added in Development Mode, the check verified that quote, and the summary still said 25. Read a draft's summary against its evidence.
- Free-tier models are sometimes overloaded. The pipeline caps each call and fails over to a smaller model; if all are busy or out of quota, it says so and the library still works.
- Generated drafts are cached for 14 days, in Upstash Redis when it's configured. Without it, a new draft lives only in the memory of the server that made it. On Vercel the share page runs as a separate function, so the link offers to generate the draft again instead. The committed sample drafts always work.
- Provider rules change. Each guide shows the date it was checked, and `npm run reverify` is the cheap way to catch pages that changed.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then add GEMINI_API_KEY and TAVILY_API_KEY (both free)
npm run dev
```

Keys: Gemini from https://aistudio.google.com/apikey, Tavily from https://app.tavily.com. The library pages work without keys; only live generation needs them.

| Command | What it does |
|---|---|
| `npm run dev` | Start the app on http://localhost:3000 |
| `npm run validate` | Schema and integrity check for every library guide |
| `npm run reverify` | Re-fetch every cited page and check each quote is still there |
| `npm run generate -- "Pipedrive"` | Run the live agent from the terminal |
| `npm run eval` | Run the live agent on the library apps and compare (writes `data/reports/eval.json`) |

**Cost.** One generated guide uses 7 Tavily searches (8 if it has to look for the official site) and one Gemini call. Tavily's free tier (1,000 searches a month) covers about 140 guides a month. Apps already in the library or generated in the last 14 days cost nothing. The public demo limits each IP address to 15 new guides a day and the whole site to 50, both configurable.

**Deploying.** On Vercel, import the repo and set `GEMINI_API_KEY` and `TAVILY_API_KEY`. Then add Upstash Redis from the project's Storage tab (free); it sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Without it, share links for new drafts don't work, because the share page and the generate route run as separate functions and don't share memory. The generate route sets `maxDuration = 300`.

## Layout

```
data/guides/        library guides (JSON, validated against src/lib/schema.ts)
data/generated/     committed agent drafts
data/reports/       reverify, fact-check and eval output
data/library.json   composio.dev/auth list grouped by provider app
prompts/            the brief the research agents worked from
scripts/            validate, reverify, generate, eval
src/lib/agent/      the live pipeline: search, probes, prompt, model call, quote check
src/lib/schema.ts   guide schema (evidence levels, estimates, paths, gates)
src/app/            pages and the streaming /api/generate route
```

## How AI was used

I built this with Claude Code doing most of the work, and I want to be straight about the split.

What I did: set the scope and the rules (free tiers only, every claim has to point to a page, the live agent never signs up for or submits anything), asked for competing agents to argue the main decisions before anything was built, got the Gemini and Tavily keys, set up the Vercel deploy, picked the visual direction from three options, and approved every push to `main`.

What the agents did: Claude Code wrote the code. Research agents wrote the four library guides from the brief in `prompts/`. Separate agents fact-checked a sample of claims and reviewed the Zoom draft, and another confirmed each correction before it went into a guide.

I did not check every claim by hand. That's why the checking is built into the repo instead of resting on my word: the schema and integrity check, the quote checker, `npm run reverify` and the eval. You can rerun all of them and get the numbers above.
