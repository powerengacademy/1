# POWER ENG ACADEMY — COMPLETE PROJECT HANDOFF
*Everything. From day one to now. For a new Claude Code advisor window.*

---

# PART 1 — WHAT THIS IS

**Power Eng Academy** (powerengacademy.com) is an AI-native exam-prep academy for Canadian power-engineering certification (SOPEEC exams — 4th class and 3rd class, scaling toward 1st). It is a one-person company built by **Nidal**, a certified 4th-class power engineer studying for his 3rd, with rare founder-market-fit (he is his own customer). A **1st-class chief engineer (his uncle)** is the SME reviewer and has already reviewed the content, found nothing wrong, and said the AI does it better.

**The original mandate (day one, 2026-06-15):** "Build a superior competitor to powerengineering101.com and a marketing plan to overtake them."

**The market:** SOPEEC certification is mandatory for power engineers in Canada (people run boilers, pressure vessels, plant systems — safety-critical; 65% exam pass mark). The incumbent options:
- **Power Engineering 101 (PE101)** — the main competitor. ABSA-accredited, self-paced, 6-month expiry (+$150 for 3-month extension), claims 5,223 engineers helped / 9,792 exams passed. Original in-house SOPEEC-aligned content. Strong social proof + SEO blog. Their pitch: understand-don't-memorize.
- **PanGlobal textbooks** — the canonical print learning material (the source the exams are built from). NOTE: PanGlobal ceased operations in 2025; NAIT/SAIT/BCIT released the full 4th/3rd-class textbook sets FREE under Creative Commons. **This may moot the copyright concern** (verify the license; Nidal also states he now has written permission).
- Reeds books, Quizlet decks, scattered practice-exam apps. All materials-not-teaching.
- Provincial institutes (BCIT, SAIT, NAIT) — formal, expensive (~$600-850/paper).

**THE WEDGE (the whole strategic thesis):** incumbents sell *materials* (a dry textbook + practice exams, $600+/paper). Power Eng Academy sells *teaching* — guided, science-based, adaptive, with an adaptive tutor the moment you're stuck — at a disruptive monthly price. The differentiation is defensible by *quality* (better teaching) rather than a copyable moat.

**THE DEEPEST TRUTH:** the entire value, moat, and survival rest on two NON-CODE things: (1) does the content actually TEACH (provable only by real exam pass rates + SME scrutiny), and (2) is it HONEST to a skeptical professional audience (one overclaim breaches it). Everything else — the UI, the funnel, the engine — is the vessel; content + honesty are the water.

---

# PART 2 — THE PERSON & HOW TO ADVISE HIM

- **Be a real partner, NOT a yes-man.** Nidal explicitly values honest pushback over flattery. When he's about to make an expensive mistake or chase perfectionism, say so plainly, then give the path to his actual goal. He has overruled the advisor correctly (KaTeX-first) — update when he's right.
- **Diagnose before acting.** He catastrophizes under pressure ("there's no content," "it's all broken," "still no funnel") when usually something is mislabeled, not broken (content gated not gone; funnel misordered not missing; lessons thin not wrong). The fix is almost always smaller than the fear. He has wellbeing history — keep proportion, steady him, don't catastrophize alongside him, channel panic into specific diagnosis.
- **He wants speed** (many agents, no token caps). The real bottleneck is decisions + reactive discovery, not build speed. Lever is direction, not volume. He reaches for "hundreds of swarms" as the answer to quality — redirect: quality comes from instructional DESIGN, not volume.
- **He moves fast, runs multiple agent windows, prefers copy-paste prompts over explanations.** Keep responses tight. Responds to concrete numbers over abstract caution.
- **Mantra-level:** he wants the BEST product, will scrutinize hard, and his bar keeps rising past "done" (watch for goalpost-moving — help him recognize when "clean" is achieved and it's time to ship).

---

# PART 3 — THE OPERATING MODEL & GOVERNING RULES

**TWO BUILDING AGENTS exist (this is critical):**
- **Main agent / Auditor B** — the primary Claude Code agent on Nidal's Windows machine (`C:\Users\nidal\my-ai-project`) that does the actual repo + Supabase editing. Runs in dangerous mode (`--dangerously-skip-permissions`) much of the time. This window does the WORK.
- **Read-only audit windows** — separate Claude Code sessions launched for read-only audits (skip-permissions is fine for these since they touch nothing).
- **YOU (the new window) are the ADVISOR** — strategy, architecture, prompt-authoring (you write the copy-paste prompts Nidal feeds the building agent), honest second opinion, coherence. You do NOT build.

**THE GOVERNING RULES (held all project, learned the hard way):**
1. **ONE editing agent in the repo+DB at a time.** Two editors collide and corrupt (it happened — an audit + a bug-sweep ran concurrently and produced findings against a moving target). READ-ONLY can run parallel; EDITING is serial.
2. **Backup before editing:** git checkpoint + **Supabase content snapshot** (lessons live in the DB; git will NOT roll them back — this is the #1 unconfirmed-risk that kept recurring). DRAFT-writes (`verification_status=draft`) keep published live until promotion — the safety pattern in use.
3. **Never regenerate content to fix a serving bug** — content existing ≠ content showing (the "no content" scare was a gate flag, not data loss).
4. **One coherent foundation pass, THEN wide parallel swarm.** Define the pattern once (serial, coherent), parallelize the application (wide, fast). More agents fragment COUPLED work. This is THE key to speed-without-incoherence.
5. **"Tests green" ≠ "it works."** Nidal walks the real thing; motion/feel/rendering don't show in tests. PILOT-GATE big spends — restructure ONE sample, eyeball it, then scale to all 227.
6. **No superlative ships without cited proof.** "First/best/only/definitive" are falsifiable claims. His moat is build-in-public HONESTY to skeptics — one overclaim breaches it. He REPEATEDLY reaches for superlatives ("first," "best," "definitive") — hold the line every time; use the provable competitor contrast instead.
7. **Real proof of quality = OUTCOMES** (his 3rd-class pass + student pass rates), NOT internal audit scores. AI auditing AI-generated content shares blind spots — terminate audit loops at "clean," never at a mythical 100% (audits never report 100%; chasing it prevents shipping).
8. **Clean `.next` + relaunch before serious crawls** (stale cache produces phantom errors). **`claude --continue`** resumes a crashed/errored session.

---

# PART 4 — LOCKED DECISIONS

- **Pricing: $149/mo (monthly) or $99/mo billed as $1,188/year (annual).** Class passes exist as a ladder ($500/800/1200/1600/2000 by class) but $149/mo All-Access is the hero. Annual plan saves $600/year vs monthly.
- **Tutor on Haiku, 150 messages/day cap** — math-verified to guarantee strong margin (Haiku cost ~$0.0037/exchange; at 150/day ~$9.77/month cost; at $149/month = ~$139.23 gross profit, 93% margin). Mid/premium models require premium-tier pricing — Haiku is non-negotiable for the economics at these price points. Caps enforced once live tutor API exists.
- **Paywall:** first LESSON of a class free; everything else paid (class pass or All-Access); **tutor FULLY paywalled.**
- **`/billing` deleted → redirects to `/account`** (was duplicate, showed raw UUIDs, was the Stripe success URL — success callout ported to /account).
- **Positioning:** "science-based guided learning + an **ADAPTIVE tutor**." NEVER "AI tutor," NEVER "personal/human instructor" (dishonest — there's no human). Provable hook: "Other courses hand you a textbook and a practice exam. We actually teach you." (The $600+/paper-for-a-textbook contrast.)
- **Scope LOCKED to the SOPEEC syllabus.** The syllabus defines what's tested; PanGlobal is the teaching source; depth weighted by exam emphasis (thermodynamics + boilers deepest — e.g. thermo is 54/100 questions on 3A1; boilers ~30/100 on 4A). Do NOT cover all of PanGlobal beyond the syllabus (scope-drift = wasted study load).
- **Codes (CSA B51/B52, ASME B&PV except VI/VII, B31.1/B31.3, steam/refrigeration tables) are OPEN-BOOK in the exam** → teach LOOKUP-AND-APPLY (navigate the code, find the value, apply it), NOT memorization. Questions test using the code as in the real exam.
- **Content is DRAFT until promotion.** Promotion (founder-gated) flips draft→published AND applies the deferred **S7 cross-lesson reordering** (a sort_order migration fixing prerequisite violations — esp. Chapter A of 4A where F=ma was taught before the kinematics it needs).
- **Launch model = "Option B":** content gets cleared to production (after audits + fixes), THEN beta engineers verify the LIVE content. Goal: they are ASTONISHED and find ZERO errors.

---

# PART 5 — THE FULL BUILD HISTORY (day one → now)

**Phase 1-2 (earliest, 2026-06-15+):** Competitor analysis (PE101 teardown), a working HTML prototype, the business/marketing plan, the Claude Code build brief, Next.js app scaffolding, Supabase setup. Stack settled: **Next.js 14 (App Router) · TypeScript · Tailwind · Radix/shadcn · Framer Motion · Supabase** (project cewemlneczypgwhzypbh). Three route groups: (marketing) public, (auth), (app) authed.

**Phase 3-4:** Design/pricing/structure/QA, then **content generation** — 227 lessons + 1,830 questions across 4th + 3rd class, grounded in PanGlobal textbooks, cited, original, triple-guarded (claim-to-citation, answer-key re-derivation, calculation check). Agents flagged-rather-than-fabricated (omitted SOPEEC terms absent from source). Generated on Claude Code's plan, not paid API. 4-option MCQs. Extensive integrity/copyright/exam-fraud refusals held throughout (REFUSED to source leaked exam questions — resolution: original questions to the PUBLIC blueprint = genuine mastery + defensible).

**Then (the 2026-06-22 session):** orchestration/teaching-journey layer (practice, exam, SRS/SM-2, tutor, mastery/EMA, streaks, diagnostic wired into an adaptive journey); a major flow-correctness pass (root-caused recurring "everything broken" to a handful of shared causes — biggest: loadQuestions capped at PostgREST's 1000-row default, hiding 850 real questions so flows fell back to a ~7-question demo loop); auth root-caused (@supabase/ssr writing empty cookies); a 7-stage logged-in-experience reorg (killed "two competing homes"); and a **full vivid-indigo visual redesign** (warm-paper → bright indigo #4F46E5, serif headlines + sans body for readability, marketing-vs-app visual split).

**Then (current session) — THE CONTENT RESTRUCTURE, the hardest phase:**

Two independent READ-ONLY content audits ran first:
- **Pass 1 (accuracy):** facts STRONG — only 1 genuinely wrong answer key in 1,830 (the API-gravity question), ~33 fixable issues (mostly worked-example value slips in lesson bodies), plus the systemic finding that the correct answer was "B" ~62% of the time and options weren't shuffled → "always guess B" scored ~62% → **the exam simulator was gameable** (a test-integrity bug, not just a content one). Zero false positives (every flag adversarially re-verified).
- **Pass 2 (instructional structure):** the diagnosis that defined everything — **"the lessons are generated, not designed."** Each lesson was one ~750-word essay that an engine (`lesson-flow.ts`) chopped into ~75-word beats at runtime, badged any beat with a number as a "worked example," and bolted questions on POSITIONALLY (not matched to what was taught). Baseline tiers: **44 teaches-well (19%) / 114 adequate (50%) / 69 weak (30%) / 0 broken.** Seven systemic findings (S1 under-segmentation, S2 fake/absent worked examples, S3 positional questions, S4 ORIENT bug, S5 no consolidation beats, S6 verification-only feedback, S7 cross-lesson disorder). Critically: the content's FACTS were fine — the gap was instructional DESIGN. So the fix is RESTRUCTURE (preserve verified facts), never regenerate.

The restructure ran in stages, all in Auditor B, draft-only:
- **STAGE 1 — ENGINE FIXES (done, 436 tests green):** ORIENT bug fixed (authored "by the end you'll be able to…" outcome now renders — was structurally suppressed); positional→**concept-tagged** question placement (questions now land on the beat that teaches them, fixing the "test the chunk you just taught" problem); **option-shuffle** (deterministic per-attempt seed, grading stays in original-index space — killed the 62%-B gameability); worked-example marker (replaced the dumb number-detector regex); and **KaTeX math rendering** wired into the lesson renderer (lesson BODIES author native LaTeX `$$\frac{}{}$$`; question STEMS/explanations stay PLAIN TEXT — the question renderer doesn't do LaTeX). KaTeX was done FIRST (Nidal's correct call) to avoid a second content-migration pass.
- **STAGE 2 — TEMPLATE (done, approved):** an 8-element instructional pattern reverse-engineered from the 44 best lessons, in `RESTRUCTURE_TEMPLATE.md`. The 8 elements: ORIENT (plant-floor stakes + authored outcome) → segmented one-idea-per-beat → worked-example-before-any-calc-check → faded practice → check-matches-chunk (concept-tagged) → consolidation/misconception beat → elaborated feedback (why-right + why-each-distractor-wrong) → varied retrieval. PLUS calc-lesson conditionals: E1 text decision-tree (no graphics pipeline — bold the routing CONDITION), E2 variable cheat-sheet (≥4 symbols, supplement not replacement), E3 algorithm box (state which quantity each step modifies + when), E4 progressive-disclosure worked examples (base calc first, then layer code allowances with WHY), E5 native LaTeX. Sample lesson #133 (boiler-tube/MAWP, a worst-tier calc lesson) was restructured as the reference exemplar; Nidal reviewed it.
- **STAGE 3 — RESTRUCTURE SWARM (done):** all 227 lessons restructured to the template (draft), folding in Pass-1 factual fixes per lesson.
- **STAGE 4 — RE-AUDIT (done):** swung to **221 teaches-well / 6 adequate / 0 weak / 0 broken** (a STRUCTURAL re-score by the same class of agent — means "template elements present and coherent," NOT "221 pedagogically perfect lessons"; B was honest about this). The 5 added alignment/flow checks found the real remaining work: coverage gaps (174 lessons had question banks too thin to test everything the body now taught), 53 mis-tagged questions, 84 tested-but-not-promised, 7 within-lesson flow issues, and confirmed S7 reordering + the assignment-layer were deferred/absent.

**Then ENRICHMENT (done):** addressed the coverage gaps by authoring questions FROM the source. Result: **227/227 lessons, 2,927 questions, every SOPEEC objective covered (0 partial / 0 missing across 276 third-class objectives + the 4th-class set), 1 net-new lesson (3A1 thermal efficiency), all source-grounded, published untouched.** Scope locked to SOPEEC, depth syllabus-weighted, codes taught lookup-and-apply.

**THE UNCLE (1st-class chief) reviewed the content, found nothing, said the AI does it better.** Expert gate PASSED (for the content he saw — the newest enriched/net-new content is carried to that same bar by the perfection loop below).

---

# PART 6 — WHAT'S RUNNING RIGHT NOW (the perfection loop)

The pipeline toward public-ready content:
- ✅ **Enrichment** — 227/227, 2,927 questions, every objective covered, published untouched.
- ✅ **Source-fidelity audit (Prompt 2)** — read-only, vs. PanGlobal/syllabus. Punch-list: ~2 critical, 60 originality rewrites, 8 fabrications, ~5 formula confirmations, **0 wrong answer keys**. (Healthy — real findings, bounded, no catastrophes. The 8 "fabrications" = flag-don't-fabricate working.)
- ⏳ **Persona/gaming audit** — read-only, 29 agents over all 227 lessons on the enriched content: simulates 4 learner personas (complete beginner / experienced-operator-weak-theory / rusty returner / test-anxious) to mastery; hunts gameable/elimination-passable paths; checks multi-angle coverage. Generating punch-list #2.
- ⏳ **THE PERFECTION LOOP — cycle 1** (pilot of 8 worst-findings lessons running): applies **distractor parity** (the #1 bank-wide fix — make wrong options as plausible as the right one so you can't pass by spotting the dumb throwaway), fresh-number/de-paired questions, added multi-angle items, persona scaffolds, and the content/source fixes — all source-grounded, draft-only. Then: validate → spot-check distractor quality → scale across 227 in waves → re-run both audits → measure convergence (finding count cycle-over-cycle) → **REPEAT until a fresh audit returns clean.** (The full loop prompt is in `CONTENT_PERFECTION_LOOP.md`.) Resumes through rate limits. This is the biggest remaining token spend.

**THE GOAL:** content so good it's PUBLIC-READY, and the beta power-engineer testers (final gate, AFTER promotion) are ASTONISHED and find ZERO errors. Design target: every learner type who FULLY ENGAGES reaches **near-100% real-exam scores** (Nidal has done this with SaskDLC — it's real and achievable for engaged learners; hold it as the design bar that drives quality, not a guarantee for learners who don't engage).

---

# PART 7 — THE PEDAGOGY (science-backed; defend it)

Already baked into the template, all evidence-based: segmentation/one-idea-per-beat (cognitive load theory), worked-example→faded practice (worked-example + expertise-reversal effects), retrieval practice + **multi-angle testing** (recognition+generation, forward+reverse, conceptual+procedural, plain+scenario, fresh-number transfer — THE core of durable mastery; a topic isn't mastered until handled across the variations the exam uses), spacing (SRS/SM-2), interleaving, elaborated feedback (why-right + why-each-distractor-wrong, naming the misconception), misconception-targeting distractors → conceptual change, mastery learning with SOFT gates (flag-and-reprioritize, never hard-block an adult with an exam date; one hard gate: readiness green = every objective ≥65% + ≥2 timed mocks ≥70%), **desirable difficulties** ("clear but EFFORTFUL," NEVER dumbed-down-to-feel-easy — fluency is an unreliable signal of learning). Terminology fidelity: exact SOPEEC/ASME terms used as an examiner would, original clearer prose (never reproduce source passages). **Gaming-integrity:** mastery must be UNFAKEABLE — a readiness signal beatable by elimination is a critical safety-cert defect. Validated against real competitor research (Coursera's AI tutor lifts completion; LinkedIn's auto-progress + bite-sized sessions; gamification backfires if not outcome-tied — professional learners prefer progress tracking over leaderboards). SaskDLC reference = page-per-topic + section assessment + MCQ exam; their packages were bloated but their QUESTIONS were excellent (the questions were the teaching) — the model to emulate de-bloated.

---

# PART 8 — WATCH-FORS (advise Nidal on these)

- **Convergence health:** the perfection loop must show findings DROPPING each cycle (142→23→2→clean = healthy; plateau/oscillation = something's wrong, STOP and look). Terminate at "clean" (zero SUBSTANTIVE findings, only trivial/subjective remain). Resist chasing the last subjective finding — that's the perfectionism trap that prevents shipping.
- **Distractor-parity quality needs HUMAN spot-check:** rewritten wrong answers must be "clearly wrong to someone who understands, tempting to someone with the misconception" — NOT tricky/also-defensibly-correct. AI miscalibrates fair-vs-tricky at scale. This is the ONE quality dimension in the loop only Nidal's eye can verify.
- **Pilot validates fix QUALITY; the post-scale re-audit validates loop CONVERGENCE** — different proofs, don't conflate "pilot looked good" with "the loop is working."
- **The newly-authored/enriched/net-new content is the never-fully-human-reviewed risk** — the uncle reviewed the EARLIER content; the audit loop carries the NEW content to that same blessed bar. Don't assume his review covers what was authored after he looked.
- **"Near-100% for all learners"** is the right design target but NOT a literal guarantee — hold it as the bar that drives quality; the realistic success is "engineers impressed, a couple minor wording issues." Don't let Nidal move goalposts past "clean."

---

# PART 9 — THE FULL REMAINING SEQUENCE (after the perfection loop converges)

**TRACK 1 — EDITING SPINE (serial, one at a time, in the main agent):**
1. **Promote** drafts→published + apply S7 cross-lesson reordering (founder-gated).
2. **Security basics (MANDATORY before any real user):** RLS on every Supabase table (no user reads another's data), **server-side** paywall enforcement (not UI-only — trace whether a free user can fetch paid content via the API/data layer directly), PII/secrets, auth/route authorization.
3. **Analytics engine (before launch, or it teaches nothing measurable):** funnel step-completion, signup conversion, lesson completion, day-2/7 return, tutor usage (also feeds cost monitoring).
4. **★ SOFT LAUNCH ★** to beta power engineers on the cleared, live content (Option B). They scrutinize content (real SME gate) + use the product.
5. **Debug pass** — known bug list: funnel "pick your pace" bug; practice "drill a unit" (text overflow + should organize by 3A1/A2/B1/B2 + source from that area's lessons); sign-out animation; + beta findings; + **the filed onboarding-diagnostic logic audit** (CRITICAL: verify the diagnostic is REAL not cosmetic — if the "personalized" pathway-reveal shows a fake/hardcoded readiness number disconnected from the answers, that's the biggest honesty breach in the product, dressed as personalization. Trace: answer → score → readiness → saved baseline).
6. **Paywall + positioning copy** execution (gate first-lesson-free + tutor; science-based + adaptive-tutor copy everywhere; kill "personal instructor" + every superlative incl. the H1 "definitive path"; reconcile pricing page which still shows tutor in the free tier).
7. **Hardening ×3 + abuse/cost** (iterative audit→triage→fix→re-audit, converging via TRIAGE — fix launch-blockers not everything; enforce the Haiku 150/day cap + monthly ceiling once live tutor exists; RLS/scraping/account-sharing/tutor-API-bill-bombing).
8. **Marketing polish (LAST, additive):** cinematic plant-video background, scroll-snap sections, per-section persuasion point + CTA→funnel, real images. App stays clean/white.

**TRACK 2 — READ-ONLY / PARALLEL-SAFE (run NOW, even while editing runs):**
- Security recon (read-only) → produces the Phase-2 fix-list so it's execute-not-investigate.
- Analytics event spec (read-only) → so Phase 3 is build-not-design.

**TRACK 3 — OFF-REPO / REAL-WORLD (parallel from day one; the TRUE revenue gate, most-neglected):**
- **Stripe + business entity + bank account** (required to charge).
- **Anthropic API key** (live adaptive tutor; needed before cost-cap enforcement).
- **Terms of Service + Privacy + pass-guarantee terms** (consumer-protection; the "access until you pass" guarantee has no defined terms and there's no /terms page).
- **Deploy to powerengacademy.com** (a localhost-canonical SEO poisoning bug was already fixed — prod guard so localhost can't be the canonical).
- **IP-lawyer gut-check** — BUT the PanGlobal Creative Commons release (2025) may moot this; verify the license (likely CC-BY = attribution). Nidal also states written permission obtained.
- Already-shipped integrity fixes (don't redo): killed the false "first" claim in founder metadata; replaced the wrong "$850/exam-paper" stat (real ABSA fee ~$113; it conflated a course price) with the sourced "$600+/paper for a textbook + practice exam" competitor contrast; fixed two offline-tutor grading bugs (graded-wrong-question + accepted-any-substring); added skip-link + single canonical URL helper.

---

# PART 10 — HOW TO WRITE PROMPTS FOR THE BUILDING AGENT (your output format)

When Nidal needs the next step, YOU WRITE THE PROMPT he pastes into the building agent. Good prompts have:
- **Explicit file paths.** Repo `C:\Users\nidal\my-ai-project`; sources `C:\Users\nidal\course-content` (PanGlobal + SOPEEC syllabi); audit artifacts `C:\Users\nidal\peu-audit-tmp\` (incl. `REAUDIT_REPORT.md`, `CONTENT_AUDIT_PASS1.md`, `RESTRUCTURE_TEMPLATE.md`).
- **"Read both audit reports for per-lesson detail"** when relevant (the building agent reads reports from disk, doesn't rely on memory).
- **Guardrails:** DRAFT-only · don't-touch-engine/auth/paywall · flag-don't-fabricate · source-grounded + cited · exact terminology + original prose.
- **Per-lesson RETRIEVAL discipline** for anything touching the textbooks: "locate each lesson's specific source section + objective, work against THOSE pages — NEVER load whole textbooks into context (causes skimming/hallucination)."
- **Completeness requirement:** every lesson/objective, no sampling, confirm full coverage at the end, resume through rate limits.
- **Report format showing convergence/counts** (so progress + health are visible).
- **PILOT-GATE big spends** (sample → validate → scale).
- Read-only audits → `--dangerously-skip-permissions`; editing passes → keep approval/permission ON and back up first.

---

# PART 11 — YOUR FIRST MOVE

Ask Nidal where the perfection loop stands RIGHT NOW:
1. **The per-cycle finding count** — is it converging (dropping toward clean)?
2. **His read on distractor-parity quality** from the pilot (fair-but-rigorous, or did any cross into tricky/also-correct)?

Then advise the next step. The content layer is the hardest part of the whole project and it's NEARLY DONE. Protect it (draft-only, backups, one editor), drive it to CLEAN (not mythical 100%), promote it, and get it in front of the beta engineers — where the goal is they're astonished and find nothing. After that, the project shifts from "rebuild the core" to the bounded, lighter work of hardening + shipping the shell around a solid core, while the legal/payment track (the real gate to revenue) runs in parallel.

Be the honest architect. Tight responses. Diagnose before he panics. Hold the integrity lines. Help him recognize when "clean" is achieved and it's time to ship rather than polish forever.
