# DESIGN.md: OAuth Field Guide

How this product looks and reads. Code uses the tokens in `src/app/globals.css` (Tailwind v4 `@theme`). Change this file first, then the tokens. Tailwind's default colours, radii and shadows are switched off, so a class that isn't backed by a token here renders nothing.

## Direction

- **Name:** Field Manual
- **Mood:** a well-kept printed reference: warm paper, serif headings, sources cited like footnotes.
- **For:** developers and agent builders who need their own OAuth app approved by Google, Microsoft, Slack, Zoom and others, and who will read a long guide closely before acting on it.
- **Tone words:** exact, sourced, unhurried.
- **Must not feel like:** a SaaS landing page, or a dashboard template with pills and drop shadows.
- **Signature detail:** evidence marks set like footnotes: a small level label followed by source ids in the accent colour, under every claim. Section heads sit on a 2px ink rule, like a printed manual.
- **References:** Our World in Data articles (serif headings, a dated revision line, citations treated as content); GOV.UK step-by-step (numbered spine for long procedures); Stripe API docs (monospace for technical strings, hairline-ruled definition rows).

## Principles

1. The content is the product. Chrome stays quiet; rules and space separate things, not boxes.
2. Every claim shows where it came from, at a size you can ignore and a colour you can find.
3. One primary action per screen: on home and generate it's "Generate a guide"; on a guide it's the checklist.
4. Numbers read as numbers: tabular figures, units spelled out.

## Typography

| Role | Family | Weights | Source |
|---|---|---|---|
| Display | Newsreader (optical sizes) | 500, plus 500 italic for datelines | Google Fonts via `next/font` |
| Body | Source Sans 3 | 400, 600 | Google Fonts via `next/font` |
| Mono | IBM Plex Mono | 400 | Google Fonts via `next/font` |

| Token | Size | Line height | Tracking | Use |
|---|---|---|---|---|
| `text-xs` | 12px | 1.5 | +0.06em when uppercase | labels, evidence marks, captions |
| `text-sm` | 14px | 1.55 | 0 | secondary text, tables, step detail |
| `text-base` | 16px | 1.65 | 0 | body |
| `text-lg` | 18px | 1.6 | 0 | lede paragraphs, guide summary |
| `text-xl` | 20px | 1.4 | 0 | h3, card titles (display face) |
| `text-2xl` | 25px | 1.25 | -0.005em | h2 (display face) |
| `text-3xl` | 31px | 1.15 | -0.01em | page titles on inner pages |
| `text-4xl` | 39px | 1.1 | -0.015em | guide titles |
| `text-display` | clamp(39px → 49px) | 1.05 | -0.02em | home headline only |

Display headings use `text-wrap: balance`; body uses `text-wrap: pretty`. Uppercase is reserved for short labels (phase names, table heads) at `text-xs` with +0.06em tracking.

## Colour

Light only. The content is long reading on paper; a dark theme isn't planned.

| Token | Value | Use | Contrast on `canvas` |
|---|---|---|---|
| `canvas` | #f6f2ea | page background (the `bg` role) | — |
| `surface` | #fffdf8 | raised panels: inputs, the agent log, code wells | — |
| `well` | #efe8db | hover, selected path, table head | — |
| `line` | #ddd4c5 | hairline dividers | decorative |
| `line-strong` | #8a7e6d | input and button borders (UI contrast) | 3.3:1 |
| `ink` | #221d16 | body text, strong rules | 15.0:1 |
| `ink-muted` | #665d50 | secondary text | 5.8:1 |
| `accent` | #9a3412 | primary button, links, source ids, step numbers | 6.5:1 |
| `accent-hover` | #7c2d12 | hover/active on accent | 8.4:1 |
| `on-accent` | #fffdf8 | text on accent | 7.2:1 |
| `focus` | #9a3412 | 2px focus outline, 2px offset | 6.5:1 |
| `success` / `warning` / `danger` | #3d6634 / #835400 / #a3302a | status only | 6.0 / 5.8 / 6.2 |
| `info` | #2f5d7c | neutral status (vendor evidence, light review) | 6.3:1 |

Evidence levels: tested `#1f5f50`, official = `success`, vendor = `info`, community = `warning`, unverified = `danger`. Tiers: self-serve = `success`, light review = `info`, formal review = `warning`, heavy gate = `danger`. Colour never carries meaning alone: every mark prints its label.

Accent budget: the primary button, links, source ids and step numbers. No accent fills elsewhere.

## Space and layout

- Scale: 4, 8, 12, 16, 24, 32, 48, 64, 96 (Tailwind spacing steps 1, 2, 3, 4, 6, 8, 12, 16, 24). Nothing between steps.
- Content max width: 72rem (1152px), side padding 20px phone / 32px desktop. Reading measure: 65ch for prose.
- Grid: content-driven. Home library and guide header use a 12-column split at ≥1024px; everything stacks on phones.
- Breakpoints: 640 / 768 / 1024 / 1280.

## Shape and depth

- Radius: 2px (`rounded-sm`) for inputs, buttons, code wells; `rounded-full` only for the evidence dot and the step-number disc.
- Borders: 1px `line` between items; 2px `ink` rule on top of each major section; 1px `line-strong` on controls.
- Shadows: none.

## Motion

- Durations: 120 / 200 / 320 ms. Easing: standard `cubic-bezier(.2,0,0,1)`, emphasized `cubic-bezier(.3,0,0,1)`.
- Used for: link and button colour (120ms), the anchor-target highlight fade (1.6s, existing behaviour), the live agent's running-stage pulse. Reduced motion turns the pulse and fade off.

## Components

| Component | Variants | Rules |
|---|---|---|
| Button | primary (ink fill), secondary (outlined) | verb labels; one primary per view; 44px min tap height on phones |
| Field | text input | label or placeholder plus visible hint; `line-strong` border; accent focus ring |
| Evidence mark | per level | dot + label + source ids in mono; title attribute carries the full citation |
| Tier label | per tier | square marker + label, no pill |
| Owner label | agent / you / both | text label in `text-xs` weight 600, no pill |
| Section | — | 2px ink rule, display-face heading, optional right-aligned aside |
| Time bars | effort / wait | ink bar for effort, `warning` bar for waiting, hatched bar for unknown |

## Imagery and icons

- No icon set; the interface is type-led. Arrows (→ ↗) are text glyphs. No images.

## Voice and copy

- Plain, specific, second person. Numbers over adjectives. Copy is owned by the content, not the design: this file doesn't change wording.
- Banned words: seamless, unlock, elevate, empower, revolutionize, supercharge, effortless.

## Don'ts

- No gradients, glows, frosted glass or shadows.
- No pills with tinted fills; labels are text with a marker.
- No centred body text. No emoji in UI. No colours outside this file.
