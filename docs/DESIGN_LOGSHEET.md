# Logsheet: Power Eng Academy design language (v4)

Supersedes `BRAND_V3.md` (Hi-Vis) on the public site and in the Question Bank app.
The paper-subscriber platform (`src/app/(app)`) keeps v3 until it is reworked.

## Idea

A power engineer's day runs on two pieces of paper: the **shift logsheet** (ruled
rows, printed field names, ink) and the **circular chart recorder** (a paper disc a
pen traces as it turns). Students add a third mark: the **highlighter**.

So: ink on white, ruled like a form; one highlighter for what matters; a pen-red
trace for the learner's own data. No gradients, no blur, no pill badges, no
icon-card grids, no rounded corners.

## Tokens (`src/styles/logsheet.css`, scoped to `.ls`)

| Token | Value | Use |
|---|---|---|
| paper / sheet | #FFFFFF / #F5F5F3 | page / second sheet (neutral, never beige) |
| ink | #0D0D0E | text, rules, the primary action |
| graphite | #54565C | secondary text (7:1) |
| mark | #E2FF38 | highlighter: key words, numbers, the CTA's offset shadow |
| pen | #CE241B | the learner's trace; wrong answers struck through |
| blue | #1846C4 | the 65% pass line, focus |
| go | #067042 | correct |
| night / night-2 / dim | #0C0D0F / #181A1E / #9CA1AA | dark bands, the bank's instrument bar |

**Type:** Archivo on its width axis (`.w-cond` 62 for big readings, 100 for reading,
`.plate` 125 expanded caps for printed labels) + Martian Mono for every number
(`.readout`). Fonts: `src/lib/fonts/logsheet.ts`.

**Bridge:** inside `.ls` the v3 semantic tokens (`--color-*`) resolve to Logsheet
values and radii go square, so reused engines (practice, review, exam) adopt the
language without rewrites.

## Signature parts (`src/components/logsheet/`)

- `ChartRecorder`: the circular chart. Angle = time/question, radius = score, the
  dashed blue ring = pass mark, curved time arcs, a pen arm that swings to the newest
  reading.
- `.mark`: highlighter swipe (`.mark-draw` animates it in; reduced-motion safe).
- `LsLink`: square actions. Primary = ink slab with a highlighter offset shadow. One
  per screen.

## Funnel (home, `src/app/(marketing)/page.tsx`)

1. Compact masthead, then the **question is the hero**: answer a sample, get it marked
   like a paper, watch the recorder trace your running score against 65%.
2. After 3 answers the offer replaces the question (in-flow, goal gradient).
3. The bank as a parts-catalogue ledger with live counts.
4. Inside: the real console, rendered.
5. Honest reading: the four anti-gaming mechanics, each with a mono demo.
6. Price ticket ($39 / tear-off $99 season) + sourced comparison.
7. Academy (quiet upsell) · FAQ · the closer is a question whose answers are the plans.

## The bank app (`src/app/(bank)`)

Bank-only subscribers land on `/bank` (post-login and post-checkout). Dark instrument
bar + four destinations (Today · Practice · Review · Mock; bottom bar on mobile).
**Today** = recorder + one next set (due reviews ≥ 10, else the heaviest gap, else
open practice) + fresh/seen/due + mock + the paper as a ledger + the Academy offer,
which names the stuck section when one exists.
