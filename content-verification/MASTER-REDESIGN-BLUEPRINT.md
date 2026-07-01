# Master redesign blueprint — "FORGE" (audit winner)

Produced by the 23-agent master-redesign workflow (2026-06-30): 3 competing visual systems → judged →
7 domain designs (each adversarially hardened) → 4 cross-cutting audits → this synthesis. Brand name in
this doc is the OLD "Power Engineer Pro"; the **Power Eng Academy** rebrand folds in during the build.

---

## Visual winner: FORGE — The Instrument Bench System
A warm-paper desk + cast-iron chrome + one ownable heat color — the exact inverse of the competitor's
navy+gold dark-SaaS on every axis. Ships as a **value-diff on existing token NAMES** (no component API
changes except the gauge + focus token).

**Squint test:** competitor reads "fintech dashboard at night." We read "a master engineer's warm
instrument bench in daylight — warm paper, cast-iron chrome, a molten-forge action color, a real redlined
pressure gauge." Zero gold/brass anywhere (the one axis a warm system could have collided with his gold).

### Color tokens
- **Warm paper surfaces:** `--bg-page #F4F2EE` (themeColor), FACE `--surface-raised #FDFCFA` (reading
  plane), `--surface-bezel #FFFFFF`, WELL `--surface-sunk #ECE9E2` / `#E2DED5`, hairlines `#E4E0D7` /
  `#CFC9BC`.
- **Ink (warm cast-iron):** `--ink #1A1712`, `--ink-2 #4C463C`, `--ink-3 #635C4E`,
  `--color-text-on-accent #FFFFFF` (serves primary+danger+destructive — the engineering win over pure orange).
- **Cast-iron chrome** (Control Rail, hero bands, /exam housing — "structural dark" without a dark theme;
  color-scheme stays light): `--iron-900 #1A1611`, `--iron-800/700`, `--on-iron #F4F1EC`,
  `--on-iron-muted #B8B0A4`.
- **FORGE heat:** `--forge #C2410C` (CTA/active/link/brand; white-on-forge 5.18:1, forge-on-paper ~4.7:1),
  `--forge-hot #9A3412` (hover + AA small-text/link shade), `--forge-bright #F97316` (the ONLY vivid
  "at-heat" point — needle-live, gauge hub, focus inner glow; NEVER text).
- **Semantic zones** (soft-tint + numerals + icon, never color-alone): `--success #157F4E`/text `#0E6B41`,
  `--warning #B26A00`/text `#8A5206` (functional caution ONLY, never chrome), `--danger #C6342A`/text `#B41E1E`.
- **Gauge zones** (MIRROR in `mastery.ts` MASTERY_TONE_COLOR): good `#157F4E`, mid `#B26A00`, low `#C6342A`,
  empty `#E2DED5`, track `#ECE9E2`.

### Typography / buttons / motion
- **Type:** Archivo 700/800/900 (nameplate grotesque) for headings via `--font-serif` alias; Inter for
  UI/body; IBM Plex Mono tabular for every score/%/timer/streak/stat + tracked-caps eyebrows. (Swaps are
  next/font value-diffs behind existing CSS vars: Crimson_Pro→Archivo, Space_Mono→IBM_Plex_Mono, keep Inter.)
- **Buttons:** radius 9px, ≥44px, sentence case, exactly ONE primary/screen. PRIMARY "the Key" = forge bg +
  white text + restrained heat glow. SECONDARY "Panel/Iron" = FACE + hairline + bezel shadow. MARKETING seal
  = transparent + forge-line + forge text (never white-on-gold). DESTRUCTIVE = danger + white, confirm-guarded.
- **Focus ring (global):** `--forge` 3px offset 2 (~4.7:1 on paper, passes 1.4.11) + optional forge-bright
  inner glow; forge-bright-only focus ONLY on cast-iron. (Bans the spec's forge-bright-on-paper ~2.5:1.)
- **Motion:** durations 140/220/420, ease `cubic-bezier(0.2,0.8,0.2,1)`. Signature = needle sweep (spring
  120/16, ~3% overshoot) + synced Plex-Mono count-up (~600ms). Correct = green fill + drawn check, NO
  confetti; wrong = calm settle, correct fills green, "why" fades in, NO red flash/shake. ~ONE animated hot
  element per view. prefers-reduced-motion fully honored.
- **Restraint law:** forge heat appears in ONLY ~4 places on a working screen — the one Key, the active nav
  indicator, the focus ring, the gauge live-zone. The `--danger` redline is a SEPARATE metric-motif, sparse.
  Static-mini-gauge is a component DEFAULT so restraint can't drift.

### The gauge — ONE component, ONE `zoneMode` prop (baked as default) — the #1 coherence fix
Three modes so "the same instrument" never changes meaning across the onboarding→first-login→daily seam:
- **readiness** (DEFAULT — every readiness/mastery-progress dial): amber-climb sub-arc + forge-bright live
  hub + a 1px-paper-cased `--danger` redline tick @65 + green summit @100; label **"THE LINE"** (a product
  heuristic, never mislabeled "PASS 65%").
- **score** (mock/exam/chapter/post-mortem RESULTS): green ≥65, honest alarm-red on a genuine graded fail;
  redline tick @65; label **"PASS · 65%"**.
- **plant-trip** (Gauge/Alarm drill only): red TRIP band at top, NO green summit; label **"TRIP @ {value}"**
  (ceiling-to-stay-under vs floor-to-clear — instrument literacy a quiz template can't reproduce).

Every mini-gauge STATIC by default (`live={false}`); exactly ONE live sweeping hero dial per surface.
`role="meter"` + aria-valuetext speaks the line meaning; reduced-motion jumps to final.

### Code gates — ONE atomic PR (a partial swap is the worst outcome: uncanny-valley hybrid)
The live theme is still "V2 Indigo/Bright/Animated" and the signature dial renders in the enemy's color
family. Flip all together:
- `globals.css :root` → FORGE values.
- **Gotcha A:** `src/contracts/mastery.ts` MASTERY_TONE_COLOR is hardcoded indigo (#6366f1 etc.) — the gauge
  MID zone + all per-topic tones read from HERE, not CSS vars. Retint to gauge tokens.
- **Gotcha B:** `tailwind.config.ts` backgroundImage panel-metal/panel-amber/amber-sheen have literal
  #ffffff/#fbfcfe/rgba(79,70,229…). Retint warm/forge.
- **Gotcha C:** `src/app/layout.tsx` viewport.themeColor `#f7f8fb` → `#F4F2EE`; next/font swaps.
- `gauge-dial.tsx`: renderMarker PASS color `--color-accent-bright` → `--color-danger` (redline) + label text
  split to `--color-danger-text`; add the zoneMode contract; keep role=meter + reduced-motion.
- `hero-entrance.tsx`: indigo/slate → iron/forge/on-iron.
- Dark mode = defined but DEFERRED (cast-iron covers "structural dark"; a daylight study tool is light-first).

---

## The 11 coherence principles (make 7 domains read as ONE product)
1. **One gauge, one zoneMode prop, baked as default** (readiness/score/plant-trip) — ends the amber-vs-forge-vs-red contradiction.
2. **Redline-only-on-a-pass-threshold law** — the 65 tick appears ONLY where 65 is a pass/readiness threshold; NEVER on a rate axis (Pass Wall), time axis (access windows), retention curve (/science), exam-weight bar (sums to 100), or reading/stepper progress. "Above the redline" is the brand phrase.
3. **One verification truth, stated identically everywhere** — default until founder confirms line-by-line review of the 3,487-question bank: QUESTIONS = "independently audited answer keys" (drop "100%"), per-item VERIFIED — CHIEF stamp HELD; the founder-approved "100% pass rate — every reported result has passed" clause stays (a pass-RATE claim, clause bound under the number).
4. **One redline label convention** — "THE LINE" on readiness dials, "PASS · 65%" only on true SCORE surfaces.
5. **Restraint is engineered, not asserted** — one forge Key/screen (Hick's); recommended plan = forge RING + badge, never a 2nd forge button; ~4 forge places/screen; danger redline is a separate sparse motif; static-mini-gauge + one-primary are component defaults.
6. **One global focus token** — `--forge` (~4.7:1), optional forge-bright inner glow; forge-bright-only focus ONLY on cast-iron.
7. **Shell discipline with justified exceptions** — Control Rail+ for the app; centered bench for (auth); (marketing) layout for the public funnel; IMMERSIVE nav-suppression for runners/exam/tutor; onboarding is deliberately rail-less (funnel focus) but keeps cast-iron so it still reads as ours; rail returns at first-login.
8. **One sticky-primary convention** — sticky-bottom primaries ONLY on immersive runners (suppress shell nav) + marketing surfaces (no shell nav); on non-immersive shell hubs the primary Key lives IN-CONTENT, thumb-reachable; wherever sticky is used it sits ABOVE the 56px nav with safe-area offset + scroll-padding.
9. **One Coming-Soon treatment** — ink/forge "IN THE FORGE — SOON" stamp canonical for card slots; full SOON pages get a cast-iron/FACE hero + stamp + one scoped consented notify. Never warning-gold, never a dead link, always in its REAL nav slot.
10. **One CTA vocabulary + state-honesty** — canonical "Start free — no card" (personalized variants only where earned); prices resolve to real $X and FAIL CLOSED when paper unknown; thin-data states render honest "calibrating"/"provisional", never a fabricated number or fake gauge.
11. **Material + voice are one** — Archivo nameplates, Inter body, Plex-Mono readouts; warm-paper FACE / cast-iron chrome; machined depth where you OPERATE, editorial-flat where you READ; calm non-shaming feedback; glyph/icon+text for every state, never color-alone. Maximally un-navy, light-first, everywhere.

---

## Differentiation summary (why they switch for the experience alone)
The **single most switch-driving moment**: the anonymous onboarding reveal — after every diagnostic answer
taught you something in the Chief's voice, YOUR needle sweeps from empty and settles honestly below the 65
redline, count-up in the same spring physics. The emailed-score incumbent has no analog; a dark-SaaS template
has progress-dots. And the demo is the real engine (the CTA fulfils "operate the instrument" via the actual
free placement), so a template with no engine can't fake it.

**Four un-screenshot-copyable signatures** (clone one, still look like us): (1) FORGE #C2410C welded to the
SOPEEC 65 redline; (2) the redline-at-65 motif on every score/readiness gauge + progress-to-pass track and
nowhere else; (3) warm-paper + cast-iron surface split with machined BEZEL/FACE/WELL light physics; (4) the
elevated Sacred Dial + the ink+forge VERIFIED — CHIEF stamp. **Two ownable interactions in the structure not
the skin:** the Gauge/Alarm drill (the question BECOMES a live plant instrument) + the pass-floor-vs-trip-ceiling
grammar. **Moats that are pipeline + domain knowledge, not CSS:** the open-but-un-gameable Chief's Notebook,
the timing-aware Post-Mortem, the Jurisdiction Navigator, Question Bounty, calm-not-confetti feedback, and
radical honesty as the conversion strategy. **Guard the failure mode** (generic warm dev-tool = orange+iron
alone): the ownable delta is warm PAPER + the analog gauge + datasheet type — the dial must be the hero of
every top-level surface, and paper must never read "cream = dated."

---

## Domain blueprints (per-surface direction — condensed; full detail in the workflow output)

**1. Home & brand proof (/ · /science · /proof · /build-log · legal):** kill the navy full-viewport hero →
cast-iron instrument-bench cold-open with the Sacred Dial as the LCP hero (readiness zoneMode, one 0→100
climb on scroll-in, then rests above the line). H1 "Get above the redline. Pass your SOPEEC paper." Funnel
order: differentiate → method (4 FACE cards →/science) → ONE merged proof band (live verified count) →
platform stats + honest guarantee → honest-math price anchor → three ways in (only Paper Pass forge-ringed
"MOST CHOSEN") → FAQ → close + email strip. /proof Verified Pass Wall (aggregate dial NO redline — a rate
isn't a score; young-record suppression + populated per-ticket score bars WITH redline). /build-log gated
until real dated entries. Legal = value-diff retint.

**2. Pricing, commerce & account:** refuse the $19/mo frame structurally — lead with the Access-Until-Pass
GUARANTEE LEDGER instrument, not the lowest number. Dynamic price FAILS CLOSED ("from $399" on marketing,
real $X in-app, no checkout when paper unknown). Redline firewalled off time/rate axes. One forge Key/screen;
recommended = forge RING + badge. /account = Guarantee Ledger hero (TIME-axis access window with forge-bright
TODAY caret, NO redline + a separate readiness dial WITH redline). Refer + Seat Console = canonical SOON with
honest interim paths, privacy-correct target layouts.

**3. Onboarding & activation funnel (the acquisition flagship):** anonymous-first (diagnostic → reveal →
price BEFORE account, created at peak investment Step 7). The reveal dial = unified readiness zoneMode
(amber-climb + forge-bright hub + cased redline — NOT today's fail-red arc that paints a beginner ~15% fully
red at the emotional peak). localStorage-persist anonymous progress; fractional macro spine; ~8 adaptive
diagnostic items with one-line "why" + "Got it" fast-advance. Accessible vertical LADDER replaces the
truncated aria-hidden subway SVG. First-run /learn unifies ReadinessRing onto GaugeDial (onboarding's dial
becomes the daily instrument).

**4. Catalog, content & SEO:** move OFF force-dynamic to SSG/ISR (a per-request SEO surface forfeits the
speed moat). Single-accessible-link cards; drop per-card PulseCta; one page primary "Start free — no card";
CASL email capture; redline only where 65 is a pass threshold (OFF exam-weight + reading-progress bars).
/courses/[slug] hero = the Sacred redlined dial (score) + syllabus-as-datasheet (machined accordion, weight
as a NEUTRAL proportional bar). /find-your-exam = ownable lead-gen stepper; /exam/[province] = programmatic
SSG SEO with prominent "not affiliated" + dated facts. Verification truth applied ("independently audited",
stamp gated).

**5. Learn zone / daily loop (ships early — highest-traffic-per-user):** Chief's Rounds — read the master
gauge, act on the one reading that's off. Readiness dial = unified readiness zoneMode (Learn ABANDONS
pass-anchored-red-below-65 which reintroduced daily shame + hid the tick against a red arc). Two-column:
LEFT sticky instrument cluster (class nameplate + Sacred Dial 220px + WELL readouts + honesty sub "our
prediction, not a promise"); RIGHT Today's Rounds clipboard (numbered interleaved checklist, one forge Key
in-content) → CourseMap (forge on ONLY the single resume node) → Exam Room as Panel secondaries. Guided
lesson = TEACH/PRACTICE/PROVE spine + calm feedback + provisional DONE copy. Study Guide / Cards (no "Good"
default) / Chapter soft-gate / Smart Study Calendar annex. Faded Worked Examples + P&ID = canonical SOON.

**6. Assess zone (the north-star lever):** assessment is an instrument you operate, never lies about passing.
Assessment-integrity-as-UX: every option list RANDOMIZED position keyed on id (closes the answer_index-62%-B
gaming defect so practice score honestly predicts the exam). Drill Bench hub tiered hero→rack→advanced with a
designed cold-start placement (no fake recommendation from zero data). Immersive runners suppress shell nav
(one sticky bar). Gauge/Alarm drill = the signature (live gauge as the STEM, plant-trip zoneMode, operator
actions, content-gated on verification). Mastery Gate early-exit. Exam sim + Wrapper reskin (navigator parity
already BUILT). Review = SM-2 with transparent intervals, muted history (no shame). Attempt History logbook
table. Advanced rack = canonical SOON (safety-critical gated on verification).

**7. Progress + Tutor + Tools:** the instrument PANEL. Hero metric = EXAM READINESS (not a fabricated "pass
probability" the code can't back), EVERY narrative number DERIVED from one canonical integer. Control Room:
one live readiness dial + big-stat integer + derived status + 3-up WELL readout + one Key; "CALIBRATING"
early state (not red 0%); weak-topic radar (accessible ranked list + static minis); banded disclosure.
Chief's Notebook = open learner model, "that's not right" → 2-question re-check (never a self-serve override —
protects the north-star). Post-Mortem = timing-aware incident report. Share card = revocable token + OG
invalidation. The Chief = instrument identity, aria-live announces settled message, honest offline fallback,
**billing DEMOTED until RAG grounded** (kb_chunks empty). Instrument Bench = calculators/tables + Jurisdiction
Navigator + Question Bounty. Plant Floor = canonical SOON.

---

## Build sequence (phased; each ships green — tsc + vitest + next build — before the next)
Baseline: 538 tests/1 skip, next build clean, branch opus-platform-overhaul. Double-gutter + exam
navigator/persistence already RESOLVED (don't reopen).

- **PHASE 0 — Founder unblocks (parallel, non-code):** apply migration 0027 + confirm 0020-0026/0029 on prod;
  6 Stripe prices+secrets; ALLOW_DRAFT_CONTENT OFF; decide verification-truth (default: "independently
  audited", stamp held); begin line-by-line safety review of the 3,487-question bank (gates the stamp AND
  Gauge/Alarm + Safety drill CONTENT); verify/soften "1st-class chief"; compress/cut 58MB hero video;
  commit an SME-verified dated regulator/fee dataset before publishing Exam-Finder/regulator pages.
- **PHASE 1 — THE ATOMIC VISUAL-SYSTEM VALUE-DIFF (launch gate; one PR):** all of gotcha A+B+C + GaugeDial
  zoneMode + PASS-marker color/label split + global --forge focus ring + hero-entrance off indigo. Preserve
  role=meter + reduced-motion. Highest-leverage item in the whole audit; not yet shipped.
- **PHASE 2 — Learn zone / daily loop** [retint + reconcile to unified readiness dial].
- **PHASE 3 — Assess zone** [randomized options integrity, immersive nav-suppression, runners, gates].
- **PHASE 4 — Control Room + Progress/Tutor/Tools** [derived-integer dashboard, Notebook, Post-Mortem, Bench].
- **PHASE 5 — Onboarding & activation funnel** [reveal dial on unified mode, accessible ladder, localStorage resume].
- **PHASE 6 — Home & brand proof** [cast-iron bench + Sacred Dial LCP, funnel reorder, Pass Wall, Build Log].
- **PHASE 7 — Pricing, commerce & account** [Guarantee Ledger lead, fail-closed price, SOON stubs].
- **PHASE 8 — Content graph + SEO** [SSG/ISR, single-link cards, Exam-Finder/regulator pages gated on dataset].
- **Cross-phase QA gates:** every phase verify role=meter + reduced-motion, --forge focus contrast, one-forge-
  Key/screen, sticky-Key-above-nav on real 375px, and that no surface renders the held stamp or "100% verified keys."

---

## Open founder decisions (safe defaults baked in — confirm or override)
1. **Verification truth (highest — honesty moat):** default QUESTIONS = "independently audited answer keys"
   (no "100%"), per-item stamp HELD until line-by-line review; "100% pass rate — every reported result has
   passed" clause stays. Confirm the split + whether review completes before/after launch (gates the stamp +
   Gauge/Alarm + Safety drill content).
2. **Readiness-line semantics + free-card contradiction:** "THE LINE" is a product heuristic distinct from the
   SOPEEC pass mark. pricing.ts still lists "your real readiness number" on the Free card while landing dropped
   it — confirm signup/pricing promise only the baseline + moving needle until per-paper mocks populate a number.
3. **Migrations + Stripe:** apply 0027; confirm 0020-0026/0029 on prod; 6 Stripe prices+secrets; ALLOW_DRAFT_CONTENT OFF.
4. **Tutor positioning while RAG ungrounded (kb_chunks empty):** don't headline "world's best AI instructor";
   lead with Notebook + Post-Mortem; keep "Ask the Chief" AI-labeled + offline fallback. Confirm RAG timeline
   (don't ingest PanGlobal — IP). Verify/soften "1st-class chief".
5. **Incumbent price anchors + regulator data:** verify+DATE PanGlobal $1,400-1,500 / ABSA $113.10 (a per-paper
   RE-WRITE fee, never a govt fee) / ~$600/paper, or drop to the structural one-time-vs-monthly frame; commit an
   SME-verified dated per-province dataset before publishing Exam-Finder/regulator pages.
6. **Funnel price-position:** approve demoting pricing below proof/anchor on Home (persistent Pricing nav link
   mitigates); watch scroll-to-pricing analytics.
7. **Hero video:** compress ~58MB + poster or cut (the dial is LCP hero regardless).
8. **Compliance/legal:** entity + privacy@ + DNS; CASL consent copy; PIPEDA; "not affiliated" prominent;
   guarantee wording; scope French/Quebec before "across Canada".
9. **Build Log cadence:** commit to a real posting cadence + real dated founder dial before opening the nav slot.
10. **In-hero micro-diagnostic (Home enhancement):** approve or defer the scoped one-question needle-nudge
    (fulfilled via the existing free placement, never a bespoke dial that steals the CTA).

*Full workflow output (raw 7 domains + 4 audits + visual lock) archived in the run transcript;
this synthesis is the build source of truth.*
