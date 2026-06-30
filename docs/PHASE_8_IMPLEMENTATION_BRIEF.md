# Phase 8 — Implementation Brief

**Source:** synthesized from the two appendices of `docs/PHASE_3-8_UX_SPEC.md` — the *Course Organization Redesign Spec* (§lines 1068–1445) and the *Animation Redesign Spec* (§lines 1447–1739). This brief is the actionable build spec for Phase 8: the exact components to build, the exact Framer Motion variants to implement, and the exact navigation/architecture changes. Where the two specs touch (course-map motion, sheet slides, reduced-motion), the dependency is called out so the two workstreams don't collide.

The work splits into two parallel tracks against one shared foundation:

- **Track 1 — Course Organization** (navigation architecture, the course map, the assessment ladder, breadcrumbs, resume cursor).
- **Track 2 — Animation System** (the `motion.ts` token/variant source of truth, per-surface wiring, reduced-motion contract).

**Shared dependency / build ordering rule:** Track 2 step 1 (the `motion.ts` token + variant consolidation) is the foundation for Track 1's `CourseMap` motion. Land Track 2 §A.1–A.2 **before** wiring motion into the new course-map components. Everything else in the two tracks is independent and parallelizable. All additions are additive to shipped contracts — **no breaking changes**.

---

## PART A — Components to build

### A.1 Track 1: Course Organization components

| Component | File (new unless noted) | Reuses | Purpose |
|---|---|---|---|
| `CourseMap` (client) | `learn/map` route component | node-state glyphs/colors, `Entrance`/`EntranceItem` | Root of the new map; hosts MAP + CLIMB views and the `ViewToggle`. Replaces the top-level `CurriculumMap` accordion. |
| `CourseMapHeader` | new | `ReadinessRing` | Class title + readiness ring. |
| `CourseProgressRail` | new | `ProgressRing` | **Always-visible**, never-collapsed been/here/next rail. One `PaperPip` per paper. |
| `PaperPip` | new | `ProgressRing` (size 44, toned) | Mini per-paper ring + code + `chaptersDone/total`; tap jumps to that paper. |
| `ViewToggle` | new | focus-ring tokens | Segmented `Map`/`Climb` control. |
| `MapView` | new | — | Khan-style: vertical stack of paper bands. |
| `PaperBand` | new | — | One paper: header + chapter-tile grid. |
| `PaperBandHeader` | new | `paperLabel`, `chapterRollupLabel` | `code · title · rollup% · chapters done`. |
| `ChapterTileGrid` | new | — | Responsive grid: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4` (phone MAP fallback `grid-cols-1`). |
| `ChapterTile` | new | `NODE_GLYPH`/`NODE_CLASS`/`displayNodeState`, `ProgressBar`, `Badge` | State-colored tile: title, state color, `solidCount/total`, thin progress bar, `· cleared` badge. |
| `ClimbView` | new | — | Duolingo-style: connected vertical spine for the focused paper. |
| `PaperSpine` | new | — | Current paper expanded; other papers collapsed headers. |
| `ChapterNode` | new | `Card`, `Accordion`/`AccordionItem` (only here) | Connected spine node; expands to objective rungs + assessment rung. Connector: 2px `bg-border` rule, active connector `bg-accent`. `min-h-[56px]` header. |
| `ObjectiveRung` | evolve `NodeRow` | existing `NodeRow` | Objective row + `StepChecklist` beneath when expanded. |
| `StepChecklist` | new | `NODE_GLYPH` check/circle, success/muted tokens | Renders `ObjectiveNode.steps` (`PathStep[]`) — currently computed in `path.ts:116-150` and **dropped by the view**. `ol` of `StepRow`: `[done? CheckCircle2 : Circle] {step.label} → link(step.href)`. |
| `AssessmentRung` | new | `Button variant="ghost"` | Promotes chapter exam from the buried 12px inline link to a full-width rung at the bottom of each `ChapterNode`. States: `locked`/`ready`/`cleared` with lock/flag/check glyph + hint copy. |
| `ExamLadder` | new | `ProgressBar`, `ReadinessRing` | Single "Path to exam-ready" 3-rung stepper on `/learn` + atop CLIMB. Consolidates the orphaned Exam-room (`learn/page.tsx:180-196`) + Readiness (`:143-177`) cards into one ascent. Rungs: (1) Clear chapters `{cleared}/{total}`, (2) Pass mocks `{qualifying}/{required}`, (3) Exam-ready ring. |

**New pure module (the only new data shape):**

```ts
// src/modules/learning/map-view.ts  [NEW]
export interface MapPaperGroup {
  paperId: string | null;
  paperCode: string | null;
  title: string;            // from papersById
  chapters: SectionNode[];  // ordered via orderSections
  pct: number;              // (A) completion or (B) readiness.perPaper.score
  chaptersDone: number;     // count(s.chapterComplete)
  chaptersTotal: number;
}
export function groupPathByPaper(
  path: LearningPath,
  perPaper: PaperReadiness[],
  paperTitleById: Map<string, string>,
): MapPaperGroup[];
```

**Shared util to promote (P0, no behavior change):** move `curriculumOrder` / `orderSections` out of `curriculum-map.tsx` into `src/app/(app)/learn/map-order.ts` so both the picker sort and the map share one ordering.

**View-layer derived state (no engine change):**

```ts
function chapterDisplayState(s: SectionNode): NodeState {
  if (s.objectives.some(o => o.servable && o.dueReviewCount > 0) && s.status === 'mastered')
    return 'needs_review';
  return s.status as NodeState;
}
// per-tile: chapterPct = Math.round(100 * solidCount / Math.max(1, total))
```

Reuse the engine's node states verbatim (`displayNodeState`, `node-state.ts:13`); do **not** invent new states. State→glyph→token map is already defined at `curriculum-map.tsx:35-51`.

### A.2 Track 2: Animation system modules

Single source of truth is `src/components/ui/motion.ts`. The onboarding module's `motion.ts` must stop re-declaring `EASE`/`SPRING` and instead `export { EASE, SPRING } from '@/components/ui'` (this alone fixes the 10.C onboarding-ease drift at its root).

New/extracted components:

| Component | File | Purpose |
|---|---|---|
| `SelectableCard` | new (extract) | One motion treatment consuming `optionSelect` + the CSS color/border wash. Replaces the hand-rolled selectable-tile pattern duplicated 3× (`option-button`, `reveal-step.tsx:290` pace card, `class-date-step.tsx:101` class tile). |

---

## PART B — Navigation & architecture changes

### B.1 Canonical IA / labels (P0, pure copy — highest ROI)

The DB has exactly two content tiers under a paper. Canonical user-facing vocabulary, top→bottom:

| Tier | Label | DB source | Engine internal (unchanged) |
|---|---|---|---|
| 1 | **Class** | `courses.title` | — |
| 2 | **Paper** | `papers.code` + `papers.title` (e.g. "4A1") | — |
| 3 | **Chapter** | `topics` where `parent_topic_id === null` | `SectionNode` |
| 4 | **Objective** | `topics` where `parent_topic_id !== null` | `ObjectiveNode` |
| 5 | **Lesson** | `lessons` | — |

**Decision:** "Chapter" replaces "section", "Objective" is the canonical leaf. **Engine internals keep `section`/`SectionNode` names** (no churn to `path.ts`); every *visible* string uses Chapter/Objective. "topic" and "unit" are retired from the UI.

New contract export:

```ts
// src/modules/catalog/labels.ts  (ADD)
export const TIER_LABELS = {
  class:     { one: 'Class',     many: 'Classes' },
  paper:     { one: 'Paper',     many: 'Papers' },
  chapter:   { one: 'Chapter',   many: 'Chapters' },
  objective: { one: 'Objective', many: 'Objectives' },
  lesson:    { one: 'Lesson',    many: 'Lessons' },
} as const;

export function paperLabel(code: string | null, title: string): string {
  return code ? `Paper ${code}: ${title}` : title;       // "Paper 4A1: Boilers"
}
export function chapterRollupLabel(done: number, total: number): string {
  return `${done} of ${total} chapters`;
}
```

Exact label sites to change:

| File:line | Current | Change to |
|---|---|---|
| `practice/topic-picker.tsx:62` | `Drill a unit` | `Drill an objective` |
| `practice/topic-picker.tsx:69` | `aria-label="Choose a unit to practice"` | `Choose an objective to practice` |
| `practice/topic-picker.tsx:70` | `placeholder="All topics (adaptive)"` | `All objectives (adaptive)` |
| `practice/topic-picker.tsx:73` | `All topics (adaptive)` item | `All objectives (adaptive)` |
| `dashboard/.../mastery-wall.tsx:14` | `Topic mastery` / "per topic" | `Objective mastery` / "per objective" |
| `curriculum/page.tsx:49` | `{group.paper?.title ?? 'Topics'}` | `paperLabel(group.paper?.code, group.paper?.title ?? 'General objectives')` |
| `learn/page.tsx:214` | `Curriculum` (h2) | `Your course map` (links to the new map) |
| `catalog/.../syllabus-tree.tsx:52,65,96` | "topic(s)" | "objective(s)"/"chapter(s)" via `TIER_LABELS` |
| `academy-home.tsx:33` | `Mastery` (per class) | unchanged (Class tier is correct) |

**Acceptance:** grep `.tsx` under `src/app` and `src/modules/*/components` for user-facing `unit`/`topic`/`Topics`; every match uses `TIER_LABELS`/`paperLabel` or is an internal variable name.

### B.2 Routing changes

- **New route `/learn/map`** — server component `CourseMapPage` hosting `CourseMap`. The full map is its own route, reachable from the rail and breadcrumbs.
- **`/learn` (Class Home)** stays TODAY-first. Replace the bottom `CurriculumMap` accordion (`learn/page.tsx:210-218`) with a **compact `CourseProgressRail` + "Open course map" `Button`** → `/learn/map`. Class Home stays a one-tap command center; the map is the opt-in deep view.
- **Scroll anchors** `#paper-{paperId}` / `#chapter-{sectionId}` honored by `CourseMap` scroll-on-mount.
- **TODAY hero** gains a secondary ghost link to `/learn/map#chapter-{resumeSectionId}` ("See it in your map"); `resumeSectionId` already computed at `learn/page.tsx:47-51`.

### B.3 View defaults & mobile

- **MAP** is the default ≥ `sm` (640px). **CLIMB** is the default < `sm` (single-column thumb-scroll spine; MAP's grid would force tiny tiles on phones).
- `CourseProgressRail` → horizontal scroll-snap strip of `PaperPip`s (each ≥44px) pinned under header on mobile.
- Resume chapter is always scrolled-into-view and outlined in both views (`scrollIntoView({block:'center'})`, gated by reduced-motion → `behavior:'auto'`).
- Reuse `Container` (20px gutters), `min-h-[44px]` + focus-ring from `NodeRow` (`curriculum-map.tsx:157`).

### B.4 Breadcrumbs (P1 — tappable at every tier)

`Breadcrumb` component needs **no change** (it already links any `href`-bearing item, marks the last `aria-current`). The fix is supplying the missing hrefs.

**Lesson page** (`learn/[objectiveId]/page.tsx:25-31`) — replace 3-item stub:
```
Class home (/learn) → Paper {code} (/learn/map#paper-{paperId})
  → {chapterTitle} (/learn/map#chapter-{sectionId})   ← currently NOT a link (bug)
  → {objectiveTitle} (current)
```
**Chapter exam page** (`chapter/[sectionId]/page.tsx:12`) — replace 2-item stub with the same 4-level shape ending in `Chapter exam (current)`; chapter now named.

**Blocker / contract extension** — `loadGuidedLesson` (`data.ts:492-547`) returns only `objective.sectionTitle`. Extend `GuidedLessonView.objective` (and `ObjectiveLessonView.objective`):
```ts
objective: {
  id: string; title: string;
  sectionId: string;        // obj.parent_topic_id
  sectionTitle: string;     // already loaded
  paperId: string | null;   // section.paper_id
  paperCode: string | null; // papersById.get(paperId)?.code
  paperTitle: string | null;
}
```
In `loadGuidedLesson`, after fetching the section row (`:500-507`), also select `paper_id` and resolve `papersById` (the join already exists in `loadStructure`).

### B.5 Resume cursor & next-best-action (P1)

`path.resume` is mastery-derived, not a real cursor (`path.ts:206`) — it can send a learner mid-chapter-9 back to chapter-3, and the copy "Pick up where you left off" (`path.ts:170`) overpromises.

1. **Persist** `last_objective_id` (+ `last_seen_at`) on lesson view — on `profiles` (single active class) or a cleaner `learner_state` row keyed `(user_id, course_id)`. Write via a tiny server action on lesson open.
2. **New pure helper** (keeps engine testable):
```ts
// path.ts — alongside buildLearningPath
export function resolveResume(
  path: LearningPath,
  cursor: { objectiveId: string } | null,
): ResumePointer | null {
  if (cursor) {
    const o = findObjective(path, cursor.objectiveId);
    if (o && o.servable && needsWork(o.band))
      return toResumePointer(o, 'Pick up where you left off.');  // copy now TRUE
  }
  return path.resume;  // band-derived fallback
}
```
3. **Copy honesty (P0, ship immediately):** `path.ts:170` default → `"Continue your path."` so it never lies even before the cursor ships. Reserve "Pick up where you left off" for the true-cursor branch.

The coach (`coach.ts`, `planTodaySession`) already returns the prioritized `SessionItem[]` — keep TODAY hero as the single CTA (`today.items[0]` else `resolveResume(...)`); keep truncation guard (`:101-104`); `items[1..]` render as the existing secondary list unchanged.

### B.6 Assessment-ladder data wiring

All six rollup values already exist in shipped contracts; the failure is they render in three disconnected places and `o.steps` is never drawn. Wire them into one ascent:

| Rung | Done when | Rollup shown |
|---|---|---|
| Lesson | `effectiveMastery ≥ 65` (`path.ts:137`) | check on step |
| Practice | `attempts ≥ 5` (`path.ts:145`) | check on step |
| Objective mastery | band `solid` | objective glyph `mastered` |
| Chapter exam | `chapterComplete` + ≥65% graded exam | `Chapter 3 of 6` |
| Paper (mock) | `qualifyingMocks ≥ requiredMocks` ≥70% | `Paper 47%` (`perPaper.score`) |
| Readiness | `noHoles && qualifyingMocks ≥ 2` | `ReadinessRing` green |

**Contract extension (P1) for honest `cleared`:** `SectionNode` lacks whether the chapter exam was actually passed. Add a read in `data.ts` from `exam_attempts` (filtered to chapter-exam attempts for the section) and surface `chapterExamPassed: boolean`. Until then `cleared` ≈ `chapterComplete` (copy it as "objectives mastered", not "exam passed").

### B.7 Practice picker fix (P0, SURFACE 3.5)

`topic-picker.tsx:65` `w-64` → `w-full sm:w-72 min-w-0` + `truncate` on trigger label; group `SelectItem`s by paper via `SelectGroup`/`SelectLabel`; sort with the shared `curriculumOrder`.

### B.8 Net contract changes (for the orchestrator)

| Change | File | Priority |
|---|---|---|
| `TIER_LABELS`, `paperLabel`, rollup helpers | `catalog/labels.ts` | P0 |
| Promote `curriculumOrder`/`orderSections` | `learn/map-order.ts` | P0 |
| `MapPaperGroup` + `groupPathByPaper` | `learning/map-view.ts` (new) | P0/P1 |
| Expose `paperTitleById` (or paper title on `SectionNode`) | `learning/data.ts`, `path.ts` | P1 |
| Extend `GuidedLessonView`/`ObjectiveLessonView` objective shape | `learning/data.ts` | P1 |
| `resolveResume` + `last_objective_id` persistence | `path.ts`, `profiles`/`learner_state` | P1 |
| `chapterExamPassed` on `SectionNode` | `path.ts`, `data.ts` | P1 |

---

## PART C — Framer Motion variants to implement

All defined in `src/components/ui/motion.ts`, referenced by name from consumers. Ground truth (verified in code): EASE `[0.2,0.8,0.2,1]`, SPRING 260/24, STAGGER 0.06, navIndicator 380/32; CSS durations `--motion-fast 140ms / --motion 220ms / --motion-slow 420ms` mirrored in `tailwind.config.ts:120-126`; reduced-motion CSS kill-switch `globals.css:189-198` (neutralizes CSS only, **NOT** Framer JS springs).

### C.1 Tokens (the single source of truth)

```ts
export type Bezier = [number, number, number, number];

export const EASE = {
  standard: [0.2, 0.8, 0.2, 1] as Bezier,   // default UI settle (= globals.css --ease)
  exit:     [0.4, 0.0, 1.0, 1.0] as Bezier,  // leaving the screen
  draw:     [0.4, 0.0, 0.2, 1.0] as Bezier,  // long self-drawing strokes (PathViz, gauge arc)
} as const;
export const EASE_STANDARD: Bezier = EASE.standard;   // back-compat (bare tuple many files import)

export const DURATION = {
  instant: 0,
  fast:    0.14,  // tap / hover / micro
  base:    0.22,  // selection, reveal, message-in
  slow:    0.42,  // page / section / chunk / list-item
  draw:    1.6,   // PathViz route, skeleton shimmer cycle
} as const;

export const STAGGER = 0.06;        // list children
export const STAGGER_TIGHT = 0.04;  // dense rows (answer review)

import type { Transition } from 'framer-motion';
export const SPRING = {
  default: { type: 'spring', stiffness: 260, damping: 24 } as Transition,  // gauges, rings, milestone, count-up sync
  nav:     { type: 'spring', stiffness: 380, damping: 32 } as Transition,  // nav indicator (already shipped)
  sheet:   { type: 'spring', stiffness: 320, damping: 34, mass: 0.9 } as Transition,
} as const;
export const gaugeSpring: Transition = SPRING.default;  // alias for current consumers
export const INSTANT: Transition = { duration: 0 };
```

`SPRING.default` (260/24) **replaces** four drifting springs: gauge/ring 120/16 (10.C #1), analyzing-step 200/22 (10.C #3), path-viz markers 260/18 (10.C #4). The gauge's `restDelta: 0.1` is retained via `{ ...SPRING.default, restDelta: 0.1 }`.

### C.2 Variants

```ts
export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 12 },
  enter:   { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE.standard } },
  exit:    { opacity: 0, y: -6, transition: { duration: DURATION.base, ease: EASE.exit } },
};

export const staggerContainer: Variants = {
  initial: {},
  enter: { transition: { staggerChildren: STAGGER, when: 'beforeChildren' } },
  exit:  { transition: { staggerChildren: STAGGER_TIGHT, staggerDirection: -1 } },
};
export const staggerItem: Variants = fadeInUp;
export const listContainer = staggerContainer;  // back-compat alias
export const listItem = staggerItem;             // back-compat alias (tutor-chat.tsx etc.)

export const pageEnter: Variants = {
  initial: { opacity: 0, y: 10 },
  enter: { opacity: 1, y: 0,
    transition: { duration: DURATION.slow, ease: EASE.standard, when: 'beforeChildren', staggerChildren: STAGGER } },
  exit: { opacity: 0, y: -8, transition: { duration: DURATION.base, ease: EASE.exit } },
};
export const beatTransition: Variants = pageEnter;     // lesson chunk / exam phase / onboarding step swap
export const chunkTransition = pageEnter;              // back-compat alias (lesson-runner)

type Side = 'right' | 'left' | 'bottom';
const SHEET_FROM: Record<Side, object> = { right: { x: '100%' }, left: { x: '-100%' }, bottom: { y: '100%' } };
export const sheetSlide = (side: Side): Variants => ({
  initial: SHEET_FROM[side],
  enter:   { x: 0, y: 0, transition: SPRING.sheet },
  exit:    { ...SHEET_FROM[side], transition: { duration: DURATION.base, ease: EASE.exit } },
});
export const sheetOverlay: Variants = {
  initial: { opacity: 0 },
  enter:   { opacity: 1, transition: { duration: DURATION.base, ease: EASE.standard } },
  exit:    { opacity: 0, transition: { duration: DURATION.base, ease: EASE.exit } },
};

export const optionSelect: Variants = {  // already defined; MUST now be consumed by OptionButton
  idle:     { scale: 1 },
  selected: { scale: 1, transition: { duration: DURATION.base, ease: EASE.standard } },
  tap:      { scale: 0.99, transition: { duration: DURATION.fast, ease: EASE.standard } },
};

export const answerReveal: Variants = {
  initial: { opacity: 0, y: 4 },
  correct: { opacity: 1, y: 0, transition: SPRING.default },                                    // spring lock-in
  wrong:   { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.standard } },  // calm — NO shake
};
export const feedback = answerReveal;  // back-compat alias

export const checkDraw: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  drawn:  { pathLength: 1, opacity: 1,
            transition: { pathLength: { duration: 0.24, ease: EASE.standard }, opacity: { duration: 0.08 } } },
};

export const milestonePop: Variants = {
  initial: { opacity: 0, scale: 0.8, y: 8 },
  enter:   { opacity: 1, scale: 1, y: 0, transition: SPRING.default },
};
```

**Mastery gauge / ring** is `useSpring`-driven (not a variant): `useSpring(target, { ...SPRING.default, restDelta: 0.1 })` + `useCountUp(pct, 420)` (was 600 — phase-lock to the 260/24 settle, 10.C #5). **Shimmer** stays the Tailwind keyframe (`shimmer 1.6s infinite`); document `DURATION.draw` as its source — Framer is the wrong tool for a continuous loader.

No error shake / no red flash anywhere (forbidden by the design system, `motion.ts:96`). "Error" feedback is explicitly `answerReveal.wrong` — a calm settle.

### C.3 Per-surface wiring

| Surface | Variant / transition | Notes |
|---|---|---|
| Marketing hero | `staggerContainer` + `fadeInUp` per line, gated by `useHasMounted` | content assembles top-down |
| Onboarding step swap | `beatTransition` via `<AnimatePresence mode="wait">` (already `onboarding-flow.tsx:157`) | fix `step-shell.tsx:93` rail ease → `EASE.standard` |
| Onboarding reveal | `staggerContainer` + `staggerItem` (rename of `stepVariants`/`itemVariants`, same physics) | |
| Calibrate question swap | horizontal slide `{x:24→0}` in / `{x:-24}` out, `{ duration: DURATION.base, ease: EASE.standard }` | replace `[0.2,0.6,0.2,1]` at `calibrate-step.tsx:119` |
| Lesson beat transitions | `beatTransition` via `AnimatePresence mode="wait"` (already `lesson-runner.tsx:271`) | ALSO wrap the `!hasContent` empty branch (10.B #5) + "objective complete" terminal in the same AnimatePresence with distinct `key` |
| Answer feedback (practice) | `answerReveal` + `AnswerCheckmark` via `checkDraw` | correct = spring + emerald draw; wrong = calm fade |
| Option select | `OptionButton` consumes `optionSelect`: `animate={visual==='selected'?'selected':'idle'}`, `whileTap="tap"`, `variants={reduced?reduce(optionSelect):optionSelect}` | wires the dead variant (`motion.ts:88`) |
| Mastery gauge / ring | `useSpring({ ...SPRING.default, restDelta: 0.1 })` + `useCountUp(pct, 420)` | |
| Practice loop | `fadeInUp` per question card via `AnimatePresence mode="wait"` keyed by question id | |
| Exam timer | NO entrance motion on digits (`tabular-nums`); ≤60s → single `animate={{ opacity:[1,0.55,1] }}` 1s loop on the **label only** | numbers must not bounce mid-exam |
| Exam phase swaps | wrap `loading/active/submitting/done` (`exam-runner.tsx:195-218`) in `AnimatePresence mode="wait"` + `beatTransition`; review cards `staggerContainer`+`staggerItem` and ADD `ease: EASE.standard` (omitted at `:260`) | 10.B #4 |
| Tutor sheet | `SheetContent` through `AnimatePresence` + `motion.div variants={sheetSlide('right')}` + overlay `sheetOverlay` | 10.B #2,#3 — today it hard-cuts both ways |
| Tutor chat messages | `fadeInUp` `DURATION.base` (existing `messageMotion`), container `staggerContainer` | |
| Dashboard | `staggerContainer` on card grid + `staggerItem`; gauges animate on first in-view via `whileInView` (once) | |
| Nav (desktop + bottom) | `layoutId={NAV_INDICATOR_LAYOUT_ID}` + `SPRING.nav` (already correct `nav-bar.tsx:58-61`) | |
| Streak / milestone | `milestonePop` (`SPRING.default`) | |
| Button (CTA) | `whileTap={pressTap}` (scale .97) + `whileHover={liftHover}` y **−2** (was −1, 10.E #1) | |
| Course-map (Track 1) | bands/nodes via `staggerContainer`/`staggerItem`; CLIMB connector "fills" to active via `ProgressBar` width idiom; milestone `cleared` flip via `milestonePop` | **depends on C.1/C.2 landing first** |

### C.4 Replace raw CSS transitions (SURFACE 10.D)

| # | Location | Replace with |
|---|---|---|
| 1 | `option-button.tsx:22,69` | Keep the COLOR wash as CSS; ADD `optionSelect` variant for scale/settle (`animate`, `whileTap="tap"`, `variants`). |
| 2 | `progress-bar.tsx:30` | Drive width with a Framer spring so bar + ring share physics: `motion.div` width via `useSpring` mapped to `${pct}%`, `transition: SPRING.default`. |
| 3 | `dialog.tsx:28,48,49,50,64` | **(a)** generic Dialog: add `slide-in/out-{right,left,bottom}` Tailwind keyframes + `data-[state=open/closed]:animate-slide-{in/out}-{side}` per `sideClasses`; `data-[state=closed]:animate-fade-out` on overlay (L28) + center content (L64). **(b)** TutorSheet: render inner panel as `motion.div` with `sheetSlide(side)` inside `AnimatePresence` + `sheetOverlay`. Use (b) for TutorSheet, (a) for generic Dialog. |
| 4 | `reveal-step.tsx:290` + `class-date-step.tsx:101` | Extract one `SelectableCard` consuming `optionSelect` + keeping the CSS color/border wash; all three selection surfaces share it. |

Off-system easings/springs to point at tokens:
- `step-shell.tsx:93`, `calibrate-step.tsx:119`, `class-date-step.tsx:124`: `[0.2,0.6,0.2,1]` → `EASE.standard`
- `analyzing-step.tsx:62`: `{stiffness:200,damping:22}` → `SPRING.default`
- `path-viz.tsx:77`: `[0.4,0,0.2,1]` → `EASE.draw`; `path-viz.tsx:90`: `{stiffness:260,damping:18}` → `SPRING.default`
- `exam-runner.tsx:260`: `{duration:0.22}` → `{ duration: DURATION.base, ease: EASE.standard }`
- `use-count-up.ts:14`: default `600` → `420`

### C.5 prefers-reduced-motion contract

Two layers — keep both; the JS layer is the authority for Framer.

- **Layer 1 — CSS kill-switch** (`globals.css:189-198`): neutralizes CSS `animation`/`transition` (shimmer, dot bob, fade keyframes, dialog `animate-*`). Leave as-is.
- **Layer 2 — JS gate** (authority for Framer): the CSS rule does **not** stop Framer's `useSpring`/tween/`AnimatePresence`. Every Framer consumer gates via `useReducedMotionSafe()` (`src/lib/motion/use-reduced-motion-safe.ts`):

```ts
const reduced = useReducedMotionSafe();
const v = reduced ? reduce(beatTransition) : beatTransition;   // reduce() swaps every transition → INSTANT (motion.ts:54)
<motion.div variants={v} initial={reduced ? false : 'initial'} animate="enter" exit={reduced ? undefined : 'exit'} />
```

Degradation policy:

| Class | Reduced behavior |
|---|---|
| Page/chunk/step/exam-phase (`beatTransition`) | opacity-only (y→0 via `reduce()`); vestibular-safe |
| List/stagger (`staggerItem`) | disabled — final position, no fade/stagger (`initial={false}`) |
| Sheet slide (`sheetSlide`) | slide disabled → opacity-only via `sheetOverlay` |
| Option select / button press/hover | disabled (no scale/lift); CSS color wash remains |
| Answer reveal + checkmark | opacity-only; checkmark renders fully drawn (`answer-checkmark.tsx:47`) |
| Gauge/ring + count-up | disabled — final arc/needle/number instantly (`useMotionValue(pct)`, count-up jumps) |
| Nav indicator | drop `layoutId` when reduced (already `nav-bar.tsx:58`) |
| PathViz route draw | disabled — `pathLength:1` from start (already gated `path-viz.tsx:74,87`) |
| AnalyzingStep | disabled + skip theatrical timers, `onDone()` immediately (already `analyzing-step.tsx:28-30`) |
| Shimmer / typing-dot | disabled by Layer 1 CSS |
| Exam timer ≤60s pulse | disabled |

Rule: **movement (x/y/scale/spring) is removed; opacity-only cross-fades retained for orientation; instruments and content always render their final, fully-legible state with zero layout shift.**

---

## PART D — Build order (prioritized, lowest-risk → highest-value)

### Foundation (do first — Track 2 unblocks Track 1's map motion)
1. **Token + variant consolidation** in `motion.ts` (C.1, C.2) + onboarding `motion.ts` re-exports. Resolves 10.C easings (#2) and springs (#1/#3/#4) by import changes.
2. **Gauge/ring spring** → `{ ...SPRING.default, restDelta: 0.1 }` + `useCountUp(pct, 420)` (10.C #1/#5).

### P0 — Coherence & the core map (no schema changes)
3. **`TIER_LABELS` + `paperLabel`** in `labels.ts`; apply all §B.1 label fixes. Copy honesty: `path.ts:170` → "Continue your path."
4. **Promote `curriculumOrder`/`orderSections`** to `learn/map-order.ts`.
5. **`CourseMap`** (MAP + CLIMB), `PaperBand`/`ChapterTile`/`ChapterNode`, `CourseProgressRail`, view-derived rollup (option A). Route `/learn/map`; replace the accordion overview. *(Motion depends on foundation steps 1–2.)*
6. **`StepChecklist`** (renders dropped `o.steps`) + **`AssessmentRung`** (promotes chapter exam from inline link).
7. **`ExamLadder`** on `/learn`, consolidating Exam-room + Readiness cards.
8. **Practice picker fix** (§B.7).
9. **Wire `optionSelect`** into `OptionButton` + extract `SelectableCard` (10.B #1 / 10.D #1,#4).

### P1 — Contracts that make the map honest
10. **Extend `GuidedLessonView`/`ObjectiveLessonView` objective shape**; build 4-level tappable breadcrumbs on lesson + chapter-exam pages; add `#paper-`/`#chapter-` anchors.
11. **Last-position cursor:** persist `last_objective_id`/`last_seen_at`; add `resolveResume(path, cursor)`.
12. **Engine-backed paper rollup (option B):** surface `readiness.perPaper` + `paperTitleById` via `groupPathByPaper`.
13. **`chapterExamPassed`** on `SectionNode` (read `exam_attempts`) so `AssessmentRung state='cleared'` is exam-true.
14. **Sheet slide + exit** via `sheetSlide`/`sheetOverlay` + Tailwind side keyframes (10.B #2,#3 / 10.D #3).
15. **Exam-runner AnimatePresence** wrap + review-card ease; **ProgressBar** spring (10.D #2); **lesson empty/terminal** in AnimatePresence (10.B #5); **button hover** y −2 (10.E #1).

### P2 — Polish & delight
16. **CLIMB connector animations** (fill-to-active), `milestonePop` on chapter→`cleared`, reduced-motion-safe.
17. **`/curriculum` ↔ map convergence:** make `/curriculum` the static syllabus reference and link to live `/learn/map` (or fold its weighting badges into `PaperBandHeader`).
18. **GaugeDial paper heroes** on wide MAP screens.
19. **MAP↔CLIMB shared-layout transition** via `layoutId`.

---

## PART E — Acceptance checks

- **Labels:** grep confirms no user-facing `unit`/`topic`/`Topics`; two arbitrary surfaces show the same five tier words (Class/Paper/Chapter/Objective/Lesson).
- **Map:** "where I've been / where I am / where to go" all visible without expansion (rail + grid); resume chapter outlined and scrolled into view in both views.
- **Ladder:** objective steps (lesson→practice→mastery) render per objective; chapter exam is a proper rung; the three orphaned cards are one `ExamLadder` ascent.
- **Breadcrumbs:** from any lesson a user can tap up to chapter and paper; chapter is always named; no dead crumb except current.
- **Resume:** "Pick up where you left off" appears only on the true-cursor branch.
- **Motion:** every spring/ease references a `motion.ts` token (no bespoke literals); reduced-motion renders final legible state with zero layout shift; sheets slide in *and* out; `optionSelect` is live (no dead variant).
- **No breaking changes:** every contract change is additive; engine open-path / mastery-as-signal philosophy preserved.
