# Brand V3: "Hi-Vis" — identity, voice, and conversion system

**Status:** Direction set 2026-12-05. Supersedes `VISUAL_DIRECTION_V2.md` (FORGE) on palette, type,
and voice. Pairs with `BUSINESS_PLAN.md` (bank first, Academy upsell) and `ANTI_GAMING_DIRECTION.md`
(Cold Read).

---

## 1. Why the site reads "generic Claude"

| Tell | Where it comes from |
|---|---|
| Warm cream paper ground (#F4F2EE) + burnt-orange primary (#C2410C) + warm near-black ink | Almost exactly claude.ai's palette |
| Calm editorial layout, soft rounded cards, generous beige whitespace | The default "tasteful AI product" look |
| Tracked mono eyebrows on everything (`CANADA'S POWER-ENGINEERING ACADEMY`) | Overused AI-landing-page decoration |
| Inter for UI | The most common UI font on the web |
| Copy: "Start free — no card", "— or train free until you do", "Meet the Chief" | Em-dash cadence, "X — or Y" headlines, tricolons, "not X, it's Y": the signature of machine-written copy |

The fix is not a new accent color. It is an identity that could only belong to the power-engineering
trade, and copy that sounds like a person who works in a plant.

## 2. The concept: Hi-Vis

Power engineers live in a world of **safety yellow and black**, **grey DCS screens where colour only
appears when something is wrong**, **stamped boiler nameplates**, **pipe markers**, and **analog
gauges with a red line**. That world is the brand.

Two registers, one system:
- **Marketing (loud, confident):** safety yellow on black and white, big condensed headlines,
  nameplates and pipe-marker bands. Reads like a tool brand for tradespeople (think the confidence
  of a yellow-and-black power-tool brand), not a SaaS app.
- **The app (quiet, ISA-101):** modern high-performance HMI practice. Neutral greys, ink, and
  **colour only when it means something**: red = wrong / alarm / below the 65 line, green = correct,
  amber = due / caution, yellow = the one thing to press. Operators will recognise this instantly;
  it is also exactly Apple's "deference" principle.

### Palette (semantic token → value)

All pairs below must be checked to WCAG AA; adjust a value by a step if any pair fails, never drop the pair.

| Role | Token (existing name kept where possible) | Value | Notes |
|---|---|---|---|
| Page ground | `--color-bg` | `#F3F4F6` | Cool neutral grey. **Never** cream/beige. |
| Surface / card | `--color-surface-1` | `#FFFFFF` | |
| Well / inset | `--color-surface-2` | `#E7E9EC` | inputs, tracks |
| Deep inset | `--color-surface-3` | `#DADDE2` | |
| Hairline | `--color-border` | `#D3D7DD` | |
| Strong edge | `--color-border-strong` | `#AEB4BD` | |
| Ink | `--color-text` | `#0E1116` | cool near-black |
| Ink 2 | `--color-text-secondary` | `#3A414B` | |
| Ink 3 / muted | `--color-text-muted` | `#59616D` | AA on white and on the well |
| **Hi-vis (primary action)** | new `--color-hivis` (+ `-rgb`, `-hover`) | `#FFC400`, hover `#F0B400` | **Fill only.** Text on it is always ink `#0E1116`. Never yellow text on light. |
| Blueprint (accent: links, focus, selected, active) | `--color-accent` | `#0B4F8A` (hover `#083D6B`, bright `#3B82C4`) | Text-safe on white; white text on it is AA. Replaces orange everywhere `accent` was used. |
| Control-room chrome | `--color-iron` / `-800` / `-700` | `#12161B` / `#1B2128` / `#2A323B` | Dark bands, the exam header, the gauge face |
| On chrome | `--color-on-iron` / `-muted` | `#E8ECF0` / `#9BA5B0` | |
| Correct | success | `#11795A` | |
| Caution / due | warning | `#B45309` (text `#92400E`) | Orange-amber, clearly distinct from hi-vis yellow |
| Wrong / alarm / redline | danger | `#C8202F` | Also the 65% line on every gauge |
| Trust | trust | map to blueprint shades | Keep the token; it no longer needs its own hue |

Delete the "legacy indigo/forge" aliases' orange values; nothing should render orange except caution states.

### Type

| Role | Font | Why |
|---|---|---|
| Display / headlines | **Barlow Semi Condensed** 600–700 (`--font-serif` var name kept so components don't rewire) | Industrial signage lineage; condensed headlines read like plant labelling, not an editorial magazine |
| UI + body | **IBM Plex Sans** (replaces Inter) | Engineering heritage, pairs with the mono already in use |
| Data / readouts | IBM Plex Mono, tabular figures | unchanged |

Headlines: sentence case, tight leading, big. **Cut mono eyebrows by ~80%:** use them only for
genuine instrument labels (paper codes, readouts, units), never as decoration above every heading.

### Signature elements (use sparingly; each one means something)

1. **The gauge** (keep, restyle): iron face, white ticks, hi-vis needle, red redline at 65.
2. **Nameplate chip** for paper codes (`3A2`, `4B`): stamped-plate look: hairline border, 4 tiny
   rivet dots in the corners, mono caps. Replaces generic badges for papers.
3. **Pipe-marker band** as the marketing section divider: a solid colour band with a flow arrow and a
   short label (`QUESTIONS ▶`, `MOCKS ▶`, `READINESS ▶`), like ANSI pipe markers.
4. **Hazard stripe** (yellow/black 45°): ONLY on the pass line / exam-conditions moments (mock exam
   header, "below 65" alarms). Never decorative.
5. Square-ish geometry: radius 4–6px on controls, 8px max on cards. Flat fills, 1px edges, no soft
   blurry shadows; depth comes from contrast and edges (like an HMI).

## 3. Voice

A chief engineer talking to an apprentice they rate. Blunt, warm, specific.

**Do:** short declarative sentences. Numbers instead of adjectives ("3,411 questions" not "a huge
bank"). Plant words: ticket, paper, sitting, shift, logbook, redline. Second person.

**Never:** em dashes in UI or marketing copy (use a full stop or a comma). "X — or Y" headlines.
Habitual groups of three. "Not just X, it's Y." Words: unlock, elevate, seamless, journey, empower,
supercharge, game-changer, revolutionize, cutting-edge, "Meet the ___". Exclamation marks.
Superlatives we can't prove ("best", "largest", "#1"). Fake urgency, fake scarcity, invented
testimonials, invented pass rates.

Before → after:
- "Pass your power engineering exam — or train free until you do." → "Practice until the real exam feels like a rerun."
- "Start free — no card" → "Take the free check"
- "An AI instructor that reads every answer…" → "Every question explained. A readiness score that only counts questions you haven't seen before."

## 4. Conversion system (bank first, Academy second)

**The one job of the marketing site:** get a candidate to take the free placement check (no card),
then get them onto the $39 Question Bank. The Academy is offered later, mostly in-app, when their own
results show questions aren't enough.

Principles (cite these in code comments only where they explain a constraint):
- **One primary action per screen** (Hick): "Take the free check". The bank price is the secondary
  text link. Mobile: a sticky bottom CTA bar in the thumb zone (Fitts).
- **Try before signup** (endowment + direct manipulation): the hero contains a real, answerable
  sample question with its explanation. Answering it is the first micro-commitment.
- **Specificity over adjectives:** live per-paper question counts from the database (ISR), never hardcoded.
- **Honest anchoring:** show Power Engineering 101's published practice-exam price (CA$75 per month
  per paper, verified 2026-12) next to ours ($39), with the date checked. Show the free alternatives
  exist and why ours is different (size, explanations, mocks, Cold Read). Never misstate a competitor.
- **Personalized price quote:** "When's your exam?" → `quoteBankPlans()` tells them honestly whether
  monthly or Exam Season is cheaper *for them*. Recommending the cheaper option builds trust.
- **Risk reversal that's true:** cancel anytime in two clicks; switch papers free; Academy credits
  your recent bank payments and stops the bank bill.
- **The differentiator, explained simply:** Cold Read ("only first-time answers count, so the number
  can't flatter you"), plus fresh-question memory ("you won't see a repeat until you've seen the rest").
- **Founder trust:** built by a working, certified power engineer who is writing their own 3rd class on
  it. Real, verifiable, no stock photos.
- **Performance is conversion:** LCP < 2.5s on mobile. The hero must not wait on a video. Use a still
  poster (or nothing) on mobile.

### Landing page order
1. Hero: headline, one-line sub, primary CTA (free check), secondary link (bank $39/mo), live sample question.
2. Proof strip: live question counts per paper · every answer explained · 100-question timed mocks weighted like the real paper · independent of SOPEEC/ABSA.
3. How it works: Check → Drill → Mock (three panels showing the real UI style).
4. Cold Read: why our readiness number can be trusted.
5. Price: $39/mo vs CA$75/mo (dated, sourced) · Exam Season · exam-date quote widget.
6. When questions aren't enough: the Academy (guided lessons + tutor), credit explained.
7. Built by a working power engineer.
8. FAQ (real objections: affiliation, how close to the real exam, cancel, switching papers, what if I fail).
9. Final CTA.

### Pricing page order
Free · **Question Bank $39/mo (highlighted)** · Exam Season $99/3 mo → exam-date quote widget →
factual comparison table (us / PE101 practice / free banks) → the Academy band (per paper/class, credit) →
FAQ. Data comes from `PRICING_PLANS` (group field) and `quoteBankPlans()` in `modules/payments/pricing.ts`.
