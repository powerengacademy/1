# Content Remediation Changelog

Every change applied to the live question bank, with rollback snapshots.

## 2026-06-30 — Template leaks (Phase 1)
- **123 questions** had authoring artifacts ("Option [N]" positional refs, "the worked
  example" cross-refs) in student-facing text → rewritten (artifact removed, every fact
  preserved). Re-verified: **0 leaks** across all 3,487.
- Rollback: `peu-audit-tmp/SNAPSHOT_pre-remediation_*.json`.

## 2026-06-30 — Launch-grade factual corrections (founder-signed-off)
- 117-agent accuracy audit flagged **130 issues** (2 critical / 18 major / 110 minor).
  Founder (certified PE) signed off on all, supplying authoritative code values (CSA
  B52/B51, ASME B31.1/Sec I, CSA B149.3, NFPA 85, ABSA).
- Applied: **72 questions corrected** (wrong keys, calc/unit errors, mismatched
  explanations, a stray malformed option, and the verified code values); **56 confirmed
  already-correct** (no change). Re-verify: 0 answer-index errors, 0 empty options, 0 leaks.
- Authoritative values now live: ammonia alarm **300 ppm**; HP cut-out **90%** of high-side
  design pressure; inert-gas leak test **2 h**; 3rd-class chief cap **5,000 kW**; blowoff to
  sewer **65 °C**; unattended boiler **two independent LWCOs**; B31.1 feedwater **lesser of
  1.25×MAWP or MAWP+1550 kPa**; Sec I min blowdown **greater of 15 kPa or 2%**; flame-failure
  **4 s >120 kW**; NFPA 85 single-burner purge **8 changes ≥70% MCR** (confirmed); 1 TR **3.517 kW**.
- Rollback: `peu-audit-tmp/SNAPSHOT_pre-corrections_*.json`.

## 2026-06-30 — Distractor length-balancing (#2)
- 1,098 questions had the correct answer as the uniquely-longest option (a 31.5% "pick the
  longest" tell, above the 25% random baseline). Lengthened only the DISTRACTORS into genuine
  SOPEEC-style traps (each encoding a specific misconception); the verified key was held
  byte-for-byte. A safety guard skipped any result that altered a key (3 caught, not applied).
- Applied **895**; key-is-longest now **592 (17%)** — below the 25% random floor, so the tell
  is eliminated. Re-verify: 0 answer-index errors, 0 empty options, 0 leaks.
- Rollback: `peu-audit-tmp/SNAPSHOT_pre-corrections_*.json` (covers this + the corrections).

## 2026-06-30 — Thin-bank top-ups (#4) — DRAFTS, awaiting sign-off
- 20 objectives were below the 10-question density floor (6–9 each). Authored **41 new
  ORIGINAL questions** (SOPEEC-grade, distractor-balanced, elaborated rationales,
  concept-tagged), grounded in the objective scope, distinct from existing items.
- Inserted as **drafts** (verification_status=draft, status=draft) — NOT served. Review in
  `THIN-BANK-NEW.md`; on sign-off I flip them to published + human_verified.

## In progress (toward ≥ 9/10)
- #5 glossary · #6 diagrams (hand-authored SVG, scoped to the lessons that carry a visual load).
