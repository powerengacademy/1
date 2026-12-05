# Content Restructure — Prompts for Auditor B (run in order, ONE at a time)

You are the agent that produced the instructional-structure audit (`C:\Users\nidal\peu-audit-tmp\INSTRUCTIONAL_AUDIT_REPORT.md`) with the per-lesson student-view files at `C:\Users\nidal\peu-audit-tmp\content\{4th|3rd}\` and the outline/manifest in the same dir. You already hold: the 7 systemic findings (S1–S7), the per-lesson failure notes, the tier ratings (44 teaches-well / 114 adequate / 69 weak / 0 broken), and which lessons are the gold-standard exemplars. The accuracy audit (Pass 1) is a separate report — confirm its path before Stage 3 (default `C:\Users\nidal\peu-audit-tmp\CONTENT_AUDIT_PASS1.md`; if absent, ask).

**BEFORE STAGE 1 (founder does this): `git` checkpoint the repo AND snapshot/export the Supabase content tables.** The lessons live in Supabase, not git — git will not roll them back. Stages 1–3 edit; without a DB snapshot a bad restructure has no undo.

Run sequentially in THIS window: Stage 1 → Stage 2 → [founder glances at the sample] → Stage 3 → Stage 4. One editing pass at a time. Each stage: build/lint/tests green before done; report fully.

---

## STAGE 1 — ENGINE FIXES (code, not content; do first — the restructure rides on this)

The delivery engine (`src/modules/learning/lesson-flow.ts`, `lesson-runner.tsx`, `practice-runner.tsx`, `exam-runner.tsx`, the question data layer) has bugs that no content rework can fix and that would re-break restructured lessons. Fix these in code first. Root-cause each, fix, ship a test asserting corrected behavior, keep green.

1. **ORIENT bug (your finding S4).** `lesson-flow.ts` sets `outcome = title` then hides orientation when `outcome === title`, so the authored "By the end you'll be able to…" learning outcome NEVER renders — killing the goal-gradient framing. Fix: render the authored learning-outcome field as orientation, distinct from the title; graceful fallback only when the field is genuinely absent. Stop suppressing it when it exists.

2. **Positional question assignment (S3).** Questions spread across beats BY POSITION, so a check can test a concept taught beats later and the wrong-answer "re-read '{previous heading}'" pointer misfires. Fix: add a concept tag/anchor to the question schema; place each question after the beat teaching its concept (not positionally); make the re-read pointer target the beat that actually teaches the tested concept. Coupled question pairs (one depending on another's result) must order correctly. This is the engine half of S3; the authoring half (ensuring each concept beat HAS a matching question, tagged) happens in Stage 3.

3. **Option-position bias / no shuffle (Pass-1 systemic S1).** Correct option is "B" ~61.8% of the time and runners render `options.map((opt,i))` in stored order with no shuffle → "always guess B" ≈ 62%, making the simulator gameable and corrupting the readiness metric. Fix: shuffle option order per render (deterministic per question+attempt seed: stable within an attempt, varied across attempts), and remap `answer_index` to the shuffled position everywhere correctness is checked (practice, exam, mastery). Test: rendered correct-position distribution ≈ uniform AND grading still resolves to the right option post-shuffle.

4. **Worked-example badge is a dumb regex (S2, engine half).** The "Worked example" badge fires on any beat containing a digit+operator, so non-worked beats get badged. Fix: drive the badge from an explicit authored `worked_example` beat marker (Stage 2 defines the marker; Stage 3 adds them to content), not a number-detector. Define the marker contract here so Stage 2/3 can populate it.

GUARDRAILS: engine/delivery code only — do NOT edit lesson content in this stage. Don't weaken auth or other gates. Report per item: root cause → fix → test.

---

## STAGE 2 — DESIGN THE TEMPLATE + ONE RESTRUCTURED SAMPLE (one agent — you — not a swarm)

Formalize the single coherent instructional pattern the Stage-3 swarm will apply to all 227 lessons, then demonstrate it on ONE weak lesson. The current content's root flaw (your own finding) is that it was *generated, not designed* — no human set the pattern, so every lesson drifted. This template IS that pattern, and it must be reverse-engineered from the lessons that already work, NOT invented from scratch.

**GROUND IT IN YOUR 44 EXEMPLARS.** Re-read several of the `teaches_well` lessons you identified (their per-lesson notes describe exactly why they work — real plant-floor orientation, one-idea beats, genuine worked examples, explicit misconception/recap blocks, distractor-naming feedback). The template makes the other 183 lessons meet that standard. You already know which lessons these are and what makes them good — use that.

**THE TEMPLATE (required structure of every restructured lesson):**
1. **ORIENT** — open with a real plant-floor stakes sentence (what trips/explodes/fails if you get this wrong) + the authored "by the end you'll be able to…" outcome (Stage 1 now renders it). 13 lessons you flagged don't self-orient — the template fixes that.
2. **SEGMENTED TEACHING, ONE IDEA PER BEAT** — each distinct idea gets its own bolded lead-in, ≤~75 words, so it survives the chunker as its own beat; never a second new term mid-paragraph. This is S1 (under-segmentation, all 227). Segmentation, NOT expansion — added length is a failure; cognitive load is the enemy.
3. **WORKED EXAMPLE before any calc/procedure check** — canonical form: given → formula stated → substitution → arithmetic → result WITH units → one-line plant-floor interpretation; tagged with the `worked_example` marker (Stage 1 #4). Every quantitative topic needs one BEFORE the first check (S2: 29 calc lessons lack a real one; the `yes_real` lessons show the exact pattern).
4. **FADED PRACTICE** — after the worked example, a "now you try" with scaffold reduced (worked → guided → independent).
5. **CHECK MATCHES THE CHUNK** — each concept beat has a question testing THAT beat's idea, concept-tagged (Stage 1 places it). Never test un-taught material.
6. **CONSOLIDATION / MISCONCEPTION BEAT** — every lesson includes an explicit "Common misconceptions & exam traps" and/or recap block (the engine surfaces these as processing beats, excluded from quizzing — S5). Required element. Where authors already wrote one (your exemplars), it works — make it universal.
7. **ELABORATED FEEDBACK** — every question explanation must TEACH: why the right answer is right AND why each wrong distractor is wrong (name the specific trap/misconception), not restate the answer (S6: ~220 verification-only). The wrong-answer feedback IS this explanation, so it must stand alone as a teaching moment.
8. **VARIED RETRIEVAL** — mix recognition (MCQ) with generative/calculation items where the learner produces the answer; interleave problem types rather than blocking one kind.

**QUESTION QUALITY BAR:** exam-realistic to the real SOPEEC blueprint (format, scope, real per-topic weightings, matching difficulty) — all ORIGINAL, never leaked items. Distractors target SPECIFIC misconceptions (so choosing one + correction → conceptual change). Rationales teach.

**TERMINOLOGY FIDELITY:** use EXACT SOPEEC/field terms ("indicated power," "mean effective pressure," "saturated steam"), defined accurately, used as an examiner would — never paraphrased into casual synonyms (paraphrase causes exam-day translation errors). The explanatory PROSE around the terms is original, clearer, better-segmented than source. Exact terms + accurate definitions + original clearer explanation.

**DESIGN PRINCIPLE:** CLEAR but EFFORTFUL — not merely "easy." Retrieval, generating answers, spacing, interleaving feel harder but teach better (desirable difficulties). Optimize for clarity WITH real cognitive effort; do not dumb down to feel smooth.

**CONSTRAINT — RESTRUCTURE, DON'T REGENERATE:** reuse existing VERIFIED facts/content (they passed a separate accuracy audit); re-segment, add scaffold, sharpen questions, reorder. Do NOT invent new technical facts. Where a lesson genuinely lacks content to teach a concept, FLAG for human review — do not fabricate.

**DELIVERABLES:**
1. The template as a written, reusable spec — the structure above formalized with explicit rules: beat segmentation, worked-example form, the `worked_example`/consolidation markers the engine reads, question-concept tagging, the feedback standard, terminology rule, the quality bar. This spec is the law Stage 3 follows.
2. Apply it end-to-end to ONE representative WEAK lesson — ideally a calculation lesson from your S2 `missing_but_needed` list (e.g. #133 boiler-tube/MAWP, or another you judge representative) — fully restructured into the template, reusing its verified facts, as the reference exemplar the swarm copies.
3. A "before/after" note on that sample: what changed and why (segmentation, added worked example, consolidation beat, concept-matched questions, elaborated feedback) — mapped to the systemic findings it resolves.

Output the spec + the one restructured sample lesson. STOP after this — the founder glances at the sample before Stage 3 runs wide. Do not begin the wide restructure in this stage.

---

## STAGE 3 — RESTRUCTURE ALL LESSONS (wide parallel swarm; after the sample exists)

Apply the Stage-2 template + sample exemplar to all 227 lessons. Wide parallel swarm, DISJOINT batches — no two agents touch the same lesson. This is applying ONE approved pattern uniformly, NOT re-designing per lesson (re-design-per-lesson is the exact disease that produced the current drift). Continuous reports per batch.

**READ BOTH AUDIT REPORTS for per-lesson detail:** your instructional report (`INSTRUCTIONAL_AUDIT_REPORT.md` — per-lesson teaching failures + what to preserve) AND the accuracy report (`CONTENT_AUDIT_PASS1.md` — per-lesson factual fixes). Each lesson's specific fix-list is in these — USE THEM; do not restructure from memory alone.

**PRIORITIZE by your teaching tiers:** the 69 WEAK lessons first (largest gain), then the 114 ADEQUATE, and only lightly touch the 44 TEACHES-WELL (they ARE the standard — preserve them; fix only their flagged minor issues). Each lesson's "preserve" notes in your report say what NOT to break.

**PER LESSON, apply the template:**
- Re-segment to one-idea-per-beat (≤~75 words, one bolded lead-in per idea) — S1.
- Add a real worked example (given→formula→sub→arithmetic→result+units, `worked_example` marker) before any calc check — the 29 flagged calc lessons especially — S2.
- Add the explicit "Common misconceptions & exam traps"/recap consolidation block — S5.
- Concept-tag each question; ensure each concept beat has a matching check; rewrite every verification-only explanation into ELABORATED feedback (why right + why each distractor wrong, naming the trap) — S3/S6.
- **FOLD IN THE PASS-1 FACTUAL FIXES for that lesson in the same pass** (not a separate edit): the accuracy report lists per-lesson wrong worked-example values, inverted/malformed formulas, unit slips, terminology and distractor fixes — correct them WHILE rebuilding that lesson's worked examples/prose. Apply the HIGH-confidence factual fixes; for the LOW-confidence items the accuracy report flags for source verification (e.g. PG-27.2.1 tube formula, B31.1 PWHT rates, ammonia UFL, H₂S IDLH edition, PanGlobal unit locators), FLAG them for the beta engineers — do NOT guess. The single genuinely wrong ANSWER KEY (Pass-1 C4, API gravity, `3a2-t7-b`): set `answer_index = 0`.
- Preserve exact terminology; original clearer prose. Flag (don't fabricate) genuinely thin spots.

**FIX CROSS-LESSON ORDERING (S7):** reorder objectives where prerequisites are violated. Chapter A of Paper 4A is CRITICAL — reorder to: motion terms (current obj-5) → force/mass/acceleration & weight (obj-1) → scalars/vectors (obj-4) → forces/moments/equilibrium (obj-2) → work/power/pressure/energy (obj-6) → simple machines (obj-3) → friction (obj-7) → power transmission (obj-9) → stress/strain & factor of safety (obj-8). Apply the other per-paper ordering/duplication fixes your report lists (e.g. the 4A obj-8 ↔ 4F obj-1 materials-properties de-duplication with a single owning lesson + cross-reference). Do NOT disturb orderings your report said to preserve.

GUARDRAILS: restructure, never regenerate facts; reuse verified content; preserve verification; exact terminology; do NOT touch the engine (fixed in Stage 1) or other safety gates. Each batch: build/lint/tests green; report per batch — lessons restructured, what changed, anything flagged for human review.

---

## STAGE 4 — RE-AUDIT (read-only, after the swarm; the proof)

Re-run your instructional-structure methodology, read-only — change nothing. Re-score all 227 lessons on teaches-well / adequate / weak / broken and re-check the 7 systemic findings (under-segmentation, worked examples, question-concept matching, ORIENT, consolidation beats, elaborated feedback, cross-lesson order). Report the NEW distribution against the baseline (44 well / 114 adequate / 69 weak / 0 broken) so the restructure's measured effect is visible, and list any lesson still weak with why.

Then run an adversarial zero-to-mastery simulation on a sample of the restructured formerly-weak lessons: can a true beginner now reach mastery without getting lost, ambushed by an un-taught check, or hitting an unexplained leap? Report remaining gaps as a final punch-list before the beta engineers scrutinize it.

This is the proof the restructure worked — and the to-do list for any final touch-ups.
