# Design system: exam notebook

White ruled paper, a blue pen, a red examiner's pen, a yellow marker and a navy cover. The look comes from how students already study, and each colour has one job. It replaces the green chalkboard (and, before it, minimal monochrome).

Tokens live in `src/app/globals.css`: semantic HSL variables in `:root`, Tailwind tokens in `@theme`, and the live theme in the `.theme-chalk` block. The class and its `--chalk-*` tokens keep their old names because components across the app read them. **Never hard-code a colour in a component.** Use a token.

## Colour

| Role | Token | Value |
|---|---|---|
| Page | `--chalk-board`, `bg-paper` | `#FDFDFB` |
| Cards, sheets | `bg-paper-raised` | `#FFFFFF` |
| Tinted band | `bg-paper-deep` | `#F3F6FB` |
| Headings | `text-ink` | `#121A36` |
| Body, secondary | `text-ink-soft`, `text-ink-muted` | `#2B355A`, `#47517A` |
| **Blue pen**: links, primary action | `--chalk-yellow` | `#1F3A93` |
| **Red pen**: key terms, hooks, underlines, errors | `--chalk-mint`, `--chalk-pink` | `#B3261E` |
| **Marker**: must-remember facts, revealed answers, hover | `--marker` | `#FFE34D` |
| **Tick**: done, correct, ready | `--tick` | `#1C6B3C` |
| **Navy cover**: header, footer, sidebar, one panel per page | `--chalk-wood` | `#16224F` |

On the navy cover the primary action, logo and labels switch to the marker.

## Type

| Use | Family | Token |
|---|---|---|
| Headings, key terms, margin notes | Kalam 700 / 400 | `font-display`, `--font-hand` |
| Everything longer than a line or two | DM Sans | `font-ui` |
| "Printed" text on the homepage | Source Serif 4 | `--font-print` |

Never set a paragraph in Kalam: it is slanted and slow to read at length.

## Layout

- Hairlines and space separate things; boxes are the exception. General Studies pages have no cards.
- `.chalk-reading` is the spiral-bound sheet for current-affairs articles.
- Page styles: `src/app/home.css` (`.nb-*`) and `src/app/general-studies/general-studies.css` (`.gs-*`).

## Motion

- Motion is the pen doing something: marking, writing, striking out, stamping, drawing a line. It plays once.
- Hover on a readable title is a marker sweep (`.gs-sweep`).
- Everything is off under `prefers-reduced-motion`, and nothing is hidden when it is.

## Places map

- `StoryMap` (`src/features/places-in-news`) plays the news day by day, then offers short explainers from `map-stories.ts`. Add an explainer there.
- Pin colours are the `--place-*` tokens, one per news category. Each pin also keeps its category glyph, so colour is never the only cue.
- Fix a missing or misplaced pin in `place-geo.ts`.
- Borders in `public/maps/places-map.json` come from Natural Earth's India point-of-view edition, simplified.

## Helping people remember

- Hide answers until asked: `RecallCard`, `RevealCard`, and the "Quick revision" and "Practice questions" sections of a raw note (`RawNote`).
- In raw Markdown notes, write revision lines as `- Term: fact` under `## Quick revision`, and practice questions as `1. Question? (Answer: X)` under `## Practice questions`. The page turns both into self-tests.
