# Content Audit & Improvement Plan — Power Engineer Pro

**Bottom line: the content is already excellent.** It went through a 13-stage agent-swarm
QA pipeline (in `C:\Users\nidal\peu-audit-tmp`, all run against the live Supabase DB).
This plan exists so the next pass **extends** that work instead of redoing it.

## What's live (confirmed against the DB)
- **3,487 questions**, all `human_verified` + `published` — 1,764 (4th) + 1,723 (3rd) — across **227 objectives**.
- **227 published lessons**, 276 topics, 2 published courses.
- Every question carries `objective:` / `cognitive:` / `concept:` / `source:panglobal` / `restructure:v2` tags.

## Reconciliation — nothing valuable was lost
The 5,317-question snapshot (1,830 old-verified + 3,487 v2-draft) vs the live 3,487:
- The live 3,487 **are** the restructure-v2 set. The old 1,830 were **superseded in place**, not dropped.
- Both span the **exact same 227 objectives / 227 topics** — 0 topics emptied, 0 objectives lost, **0 density regressions** (every objective's v2 count ≥ its old count).
- v2 is strictly larger (+1,657 / +90%) and pedagogically better: rote recall 24.6%→13.4%, analysis 19.7%→24.7%; difficulty_value spread 1:148 / 2:560 / 3:1812 / 4:908 / 5:59.
- Fully reversible: `peu-audit-tmp/SNAPSHOT_content_*.json` + `restore-from-snapshot.mjs`.

## What the prior pipeline already audited (do NOT re-run)
Factual/answer-key accuracy (**0 wrong keys** after the source-fidelity pass), instructional
design (227 lessons re-scored 44/114/69 → **221 teaches-well / 6 / 0 / 0**), outcome→assessment
alignment, concept-tag coherence, syllabus coverage (408 objectives → 225/182/1), PanGlobal
textbook coverage (1,100 topics across 29 books → 711/266/57), originality, persona accessibility
(4 archetypes), anti-gaming, and distractor length parity. Machine-readable outputs to ingest:
`reaudit-results.json`, `prompt2-results.json`, `persona-results.json`, `syllcov-results.json`,
`covmap-results.json`.

## The residue — the real remaining work
1. **SME / founder sign-off pile** (`PROMPT2_PUNCHLIST.md`) — safety-critical or examiner-ambiguous
   values needing a 1st-class chief's decision (CT open-secondary wording, statutory welder-cert
   homes, berm 110% rule, dB thresholds, sync-speed formula form, etc.). **Domain decision, not an LLM pass.**
2. **2 source-vs-correct tensions** where v2 is mathematically right but diverges from the printed
   PanGlobal key a SOPEEC examiner may grade to (seq4 vectors 222N vs 177N; seq18 gasoline ignition 280°C vs 480°C).
3. **3 textbook-internally-inconsistent formulas** (PG-29.1 numerator/denominator; service-rating SD/t; Wheatstone arm labeling).
4. **20 thin question banks** (6–9 Qs, below the founder's density floor of 10) that v2 didn't top up.
5. **Coverage residue**: 1 genuinely-missing SOPEEC objective (3rd-class thermal efficiency), 55 in-scope
   textbook sub-topic gaps, plus the 182 syllabus partials / 57 covmap gaps — verify which the enrich wave
   actually closed in the live DB vs which remain.
6. **Un-executed S7 cross-lesson reorders** — only 4A Chapter A was applied at promotion; 3A2 Ch9/Ch10
   AC-theory duplication, 3B1 boiler/feedwater/welding prereq order, and 4B missing-thermo-foundation are documented but NOT done.
7. **Recommended lesson splits** (founder-gated; not executed).
8. **Newly-authored enrichment questions** — authored AFTER the source-fidelity sweep, still draft-flagged; re-check keys + originality.

## Execution plan (next phase — mutates the live content DB, so founder-gated)
- **Phase 0 — grounding**: extract the PanGlobal PDFs into `kb_chunks` (pgvector) — the RAG is currently
  empty — so both the tutor and the audit can cite the actual textbook section. (Needs an embeddings key.)
- **Phase 1 — reconcile to live**: ingest the prior JSON outputs; mark each finding resolved (by enrich/loopfix)
  vs still-open against the current published rows. Re-extract live content (reuse `extract.mjs` read path).
- **Phase 2 — close the residue**: top up the 20 thin banks + the 55 covmap gaps + the 1 missing objective
  (additive draft questions following `RESTRUCTURE_TEMPLATE.md`); re-verify the enrichment questions.
- **Phase 3 — coherence**: execute the verified S7 reorders + any approved splits against live `topic.sort_order`.
- **Phase 4 — SME queue**: surface the sign-off pile + the 2 tensions + 3 formula issues in the admin
  content-verification view for the founder's decision (final safety sign-off stays with the certified PE).

## Hard guardrails (preserve in any write path)
Restructure-don't-regenerate · never invent technical facts (flag low-confidence to SME) · exact
SOPEEC/ASME terminology · LaTeX in lesson body only, plain-text math in question stems/explanations ·
chunker-safe authoring (one idea per bold lead-in; never start an ordered-list item with **bold**) ·
concept-tag every question · ≥2 mastery-eligible items/objective · **distractor length parity** (key never
longest) · **one-lesson-in-one-lesson-out** (splits + syllabus-tree changes are founder-gated) ·
additive-draft-first with a published-count guard and a fresh snapshot before any promotion.
