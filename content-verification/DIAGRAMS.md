# Diagram track — playbook & resume guide

Paused to protect token budget (the author→audit→correct pipeline at high effort burned
~3M tokens in ~7 min). Everything needed to resume cleanly is captured here.

## Goal
Original SVG diagrams for the lessons that carry a real visual load — so the content clears
9/10 (the learning-scientist + skeptic both named "text-only in a visual trade" the #1 gap).
**All figures are ORIGINAL vector art of standard engineering concepts — never reproductions
of any specific copyrighted textbook figure.**

## Scope (from the 227-lesson scan)
**187 figures specced** — see `DIAGRAM-PLAN.md` (human) and `peu-audit-tmp/diagram-plan.json`
(machine: each = {topicId, slug, figureTitle, figureType, spec, labels, placementHint}).
By type: schematic 77 · cross_section 39 · graph 21 · layout 14 · curve 13 · free_body 8 ·
vector 8 · cycle 7. Recommend doing the convention-sensitive types first (curve/free_body/
vector/cycle → cross_section/graph → schematic/layout).

## The locked gold standard
`public/diagrams/stress-strain-curve.svg` is the approved exemplar and house style. It went
through the founder (a certified PE) and now encodes the bar: **E at the end of the linear
region (at P); Upper vs Lower yield points distinguished; Elastic (normal operating) /
Plastic (permanent-deformation · retirement) zones shaded; an "Onset of necking" call-out.**
Match its look on every figure.

### House style
White bg · axes/structure #16181d w1.5 · gridlines #e5e8ef w1 · primary data/curve accent
#4f46e5 w2.75 round-join · muted axis titles #44495a system-ui 14px · key labels #16181d 600
12.5px · danger/failure #dc2626 · safe-zone shade #059669 @.07 · caution-zone shade #d97706
@.07 · leader lines #6b7280 w1 + an arrowhead `<marker>` · font system-ui. Always `role="img"`
+ a thorough `aria-label`. Add a small call-out wherever it answers a student "why".

## The pipeline (the model that works)
**author → expert-audit → auto-correct**, one figure each, parallel. The auditor is a
professor-grade engineer + instructional designer + learning-psychologist who reads the SVG
markup (reasons about coordinates), scores accuracy/pedagogy/design, and the correct stage
applies its fixes. The founder reviews only `safetyFlag:true` figures (rare). Saved script:
`...workflows/scripts/pep-diagram-pipeline-wf_ec0b4186-95c.js` (re-invoke via Workflow with
`scriptPath`).

**COST CONTROL on resume:** high effort × 3 stages × 36 ≈ 3M tokens. Resume cheaper by:
(a) `effort: 'medium'`, (b) skip the auto-correct stage unless the audit fails (2-stage),
(c) smaller batches (~15), (d) the 34 already-authored figures are CACHED — audit them, don't
re-author.

## State at pause
- First-run batch = 36 figures (curve/free_body/vector/cycle), indexed in
  `peu-audit-tmp/figures.json`.
- **34 SVGs authored** (`public/diagrams/fig-000.svg` … `fig-034.svg`) — **UNAUDITED**
  (pipeline stopped mid-run). Not embedded in any lesson, so invisible to users. Treat as
  drafts: AUDIT them first, then embed the ones that pass.
- cross_section / graph / schematic / layout (151 figures): not started.

## Embedding (when figures pass audit)
Renderer is `ReactMarkdown` (+ GFM + KaTeX) — markdown images render natively. Per figure:
1. Keep the SVG in `public/diagrams/`.
2. Insert `![<alt>](/diagrams/fig-NNN.svg)` at the `placementHint` point in the lesson `body`
   (DB `lessons.body`), ideally wrapped so it renders as a centered `<figure>` + caption.
3. (Nice-to-have) add an `img`/`figure` component override in `lesson-runner.tsx` `md()` for
   consistent figure styling.
4. Weave the founder's teaching-script framing (molecular story; operating-vs-retirement
   bridge) into the relevant lesson bodies as figures land.

## Resume checklist
1. Audit the 34 cached SVGs (2-stage, medium effort) → keep passes, fix fails.
2. Run the pipeline over cross_section + graph (medium effort, batches of ~15).
3. Then schematic + layout (trim low-value flags).
4. Embed passing figures + update lesson bodies.
5. Re-grade the content; target ≥ 9/10.
