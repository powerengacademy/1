# Feature Roadmap — 54 features (34 build-now · 20 coming-soon)

Produced by the 6-agent feature-strategy workflow (2026-06-30): 5 strategist lenses (parity ·
differentiator · learning-science · domain · growth/moonshot) → merged ~70 items to 54 distinct
features → prioritized against the real build state → mapped to the Instrument-Panel Sidebar IA.
**This is the product-vision source of truth** alongside `MASTER-REDESIGN-BLUEPRINT.md` (design)
and `REDESIGN-SHELL-SPEC.md` (shell). Recovered from the original workflow output 2026-07-01.

Priority logic: buildNow (34) = finishing/surfacing work over EXISTING internals (readiness engine,
mastery table, SRS scheduler, persisted attempts, pass_reports, code-lookup-data.ts,
email_subscribers, referrals, 0009_b2b seat schema) plus cheap parity wins. buildNow=false (20) =
net-new heavy bets + moonshots — laid into the nav NOW with polished Coming-Soon states so the full
vision reads complete and the copycat sees a deeper roadmap than they can match.

Sequencing spine: (1) shell + Control Room (everything docks off them) → (2) pedagogy +
honest-analytics moats (pass-rate north-star) → (3) parity gaps reskinned into the gauge aesthetic
(tools, formulas, resources, quiz history) → (4) growth/revenue loops (Pass Wall, Seat Console,
referral, lifecycle email) → (5) Coming-Soon depth headed by the Oral Board Viva + The Board.

---

## BUILD-NOW (34) — by priority

| # | Feature | Zone | Effort | What it is |
|---|---------|------|--------|------------|
| 1 | **Instrument-Panel Sidebar** ✅ SHIPPED (Control Rail+) | Shell | M | Grouped persistent rail docking the readiness gauge + next-best-action |
| 2 | **The Control Room** (dashboard as instrument panel) | Progress | L | Signature gauge + per-system sub-gauges + weak topics as amber/red ALARMS you "acknowledge" (→ routes into the drill) + shift-logbook of today's work |
| 3 | **Honest Pass-Probability + Weak-Topic Radar** | Progress | L | Calibrated readiness w/ honest uncertainty band, radar weighted by exam weighting, trend, forecast — every insight ends in a flow-engine action |
| 4 | **The Chief's Notebook** (open learner model) | Progress | L | Readable page of what the system believes about you — per-topic mastery WITH evidence, misconceptions, pace, what the Chief does next and why. Challenge a belief → schedules a prove-it |
| 5 | **Chief's Rounds** (daily plant-rounds ritual) | Learn | M | /learn reframed as operator's rounds: 3 gauge reads + 1 incident micro-drill + 1 due review + 1 logbook entry, stamped complete like a rounds sheet |
| 6 | **Gauge & Alarm Troubleshooting Drills** | Assess | M | Question STEM = the live signature dial / alarm annunciator; read the needle → first-action / most-likely-cause / correct-sequence |
| 7 | **Confidence-Calibrated Retrieval** | Assess | M | Pre-answer confidence tap (Sure / Think-so / Guess) + Calibration panel; "Confident + Wrong" targeted first |
| 8 | **Mixed Drill — Confusion-Pair Interleaving** | Assess | M | Deliberately interleaves confusable topics (safety vs relief valve, gauge vs absolute pressure, superheat vs subcooling) |
| 9 | **The Mastery Gate** (designed "Prove-It" ritual) | Assess | M | Flip an objective green ONLY via a short, mixed, lightly-timed retrieval set; gauge visibly locks to PASS |
| 10 | **Attempt History + "Review Your Misses"** | Assess | M | Searchable log of every attempt, default filter "wrong and not yet re-mastered"; one-tap re-drill / redo missed / ask-the-Chief-why |
| 11 | **The Instrument Bench** (calculators + tables) | Tools | L | Searchable steam/refrigerant tables + working calculators (interpolator, combustion, boiler efficiency, PRV capacity, COP, pump head, converter) each w/ "show the work" + "quiz me". Data EXISTS in code-lookup-data.ts. Ship ungated tables + flagship calcs now |
| 12 | **Formula Reference** (searchable, mastery-aware) | Tools | M | Formula sheet by paper→unit; worked example + plant-floor "why" + exam trap + "drill this" per card; dims mastered, highlights weak; printable |
| 13 | **Failure Post-Mortem + Retake Protocol** | Progress | M | On a reported FAIL: structured post-mortem → free comeback plan (access-until-pass covers it) + "comeback" gauge to the retake date |
| 14 | **Study Guide / Revision Notes** (per-paper cram) | Learn | M | Condensed chunked revision notes from verified lessons + final-week cram plan, weak units first, printable |
| 15 | **Forgetting-Curve & Retention Forecast Gauge** | Progress | M | Per-topic memory-decay curves + "retention on exam day" forecast; one tap schedules protective reviews |
| 16 | **Notes, Bookmarks & Personal Flashcard Deck** | Assess | M | Bookmark any question/lesson chunk → personal deck → SRS; auto-"my misconceptions" deck from real misses |
| 17 | **Verified Pass Wall** (public outcomes ledger) | Marketing | M | Public wall of VERIFIED pass reports w/ the standing clause + live verified count. pass_reports + admin verification already built |
| 18 | **Employer / Sponsor Seat Console** | Account/Admin | L | Org owner buys N passes, invites by email, assigns/reclaims seats, anonymized team board. Schema (0009_b2b) exists w/ zero UI |
| 19 | **Access-Until-Pass Guarantee Ledger** | Account | S | "Paid once on [date] · No renewal · Access until you pass" + honest contrast vs what a monthly rival would have billed by now |
| 20 | **Lifecycle + Exam-Countdown Email Engine** | Marketing | M | Welcome/activation series, streak-save, countdown drip keyed to real sitting date, win-back, automated post-exam pass-report ask. (Sender primitive now wired via Resend) |
| 21 | **Global Command Palette / Semantic Search** ✅ partial (⌘K nav shipped) | Shell | M | ⌘K across lessons/glossary/formulas/questions/threads + Chief-grounded cited answer |
| 22 | **Exam-Day Simulation** (scheduled open-code-book mock) | Assess | M | Full-length mock booked to the candidate's real exam date, open CodeLookup exactly as SOPEEC permits, per-topic debrief |
| 23 | **Syllabus Time-Estimates + Smart Study Calendar** | Learn | M | Per-unit "~40 min" estimates + day-by-day calendar from exam date + pace, adaptive re-planning, .ics export |
| 24 | **Jurisdiction & Certification Navigator** | Tools | M | Pick your province (ABSA/TSSA/TSBC/TSASK/MB) → acts & regs, staffing thresholds, cert ladder, booking + fees, reciprocity. Ship province-aware OFFICIAL links + logistics checklist now (⚠️ fee/data claims need SME verification before publishing specifics) |
| 25 | **Programmatic Regulator Pages + Exam Finder** | Marketing | M | One SSR page per province/regulator → "find your exam → matched study plan" CTA (⚠️ same SME-verified-dataset gate) |
| 26 | **Founder-Verified Question Bounty** | Tools | S | Flag a question → founder/admin verification queue → visible "reviewed by a 1st-class chief on [date]" provenance stamp |
| 27 | **Science-Cited Daily Session** (principle chips) | Learn | S | Every session item carries a chip naming the principle ("Reviews first — protects retention"); coach reason strings largely exist |
| 28 | **Growth-Mindset Coach + Weekly Digest** | Progress | M | Chief reflects real specific deltas ("3 weak topics → solid this week"); effort-attributed, never shames; weekly email hook |
| 29 | **Exam Wrappers + Predict-Then-Check** | Assess | M | Pre-session readiness prediction vs reality; post-mock miss classification (knowledge/misread/time/careless) → routed remediation |
| 30 | **Shareable Gauge Card + Verified Pass Credential** | Progress | S | Milestone-triggered branded gauge image w/ honest clause + referral code; Open-Badge credential on verified pass |
| 31 | **Pass-It-Forward Referral Loop** | Account | M | Finish the half-built system: reward_granted never flips today; credit toward next paper/ticket |
| 32 | **Founder Build Log** | Marketing | M | Build-in-public feed + votable roadmap + founder's OWN readiness gauge as he preps his 3rd class (⚠️ needs real dated entries + founder cadence commitment before opening the nav slot) |
| 33 | **Installable PWA + Offline Study** | Shell | L | Manifest + service worker; cache practice bank, due reviews, offline-coach, flashcards, formula sheet; queue attempts locally |
| 34 | **Visible ZPD "In-The-Zone" Meter + Difficulty Dial** | Assess | M | Surface targetDifficulty: "in the zone" indicator, learner nudge harder/easier, "in flow 78% of session" readout |

## COMING-SOON (20) — laid into the nav NOW with polished SOON states

| # | Feature | Zone | Why it waits |
|---|---------|------|--------------|
| 35 | **Oral Board Viva Simulator** (Chief as SOPEEC examiner) | Tutor | The ONE real parity gap (their AI mock interviews); 2nd/1st class REQUIRE oral boards. Top coming-soon |
| 36 | **"Why You Picked That"** misconception diagnosis | Assess | Content-gated: per-distractor rationales are SME content; no schema column yet |
| 37 | **Faded Interactive Worked Examples** (calc topics) | Learn | 3-stage fade (worked → fill-step → solo); L effort |
| 38 | **The Board — Live Plant-Floor Scenario Simulator** | Assess | Flagship un-copyable moonshot: live-animating HMI panel, plant upset in real time, safety-guardrailed |
| 39 | **Safety-Incident & Emergency-Response Drills** | Assess | Needs new ordered-steps question type + VERIFIED safety content |
| 40 | **Teach-Back Mastery Gate** (protégé effect) | Assess | Composes on Mastery Gate + Chief grading harness |
| 41 | **Operator Logbook & CoQ Hour Tracker** | Progress | Daily-open habit + regulator-ready hours export; keeps users for years |
| 42 | **The Plant — Equipment Reference Library** | Tools | Cutaway-illustrated equipment cards; doubles as Chief RAG grounding (kb_chunks empty) |
| 43 | **Boiler Startup / Shutdown Sequencer** | Assess | Step-ordering simulator w/ real consequences |
| 44 | **Pass-Down / Shift-Log Writing Coach** | Tutor | Chief grades a written handover for clarity/completeness/safety flags |
| 45 | **Interactive P&ID / Line-Tracing Trainer** | Learn | Click-through diagrams: trace the feedwater path, isolate this pump |
| 46 | **The Plant Floor — Community + Exam-Sprint Cohorts** | Community | Chief-seeded curated Q&A + regulator-anchored cohorts + Office Hours; launches when population supports it |
| 47 | **Refrigeration & Ammonia Specialty Bridge** | Assess | Ammonia leak response, CSA B52, purge/pump-down; previews specialty ticket |
| 48 | **Catalog Breadth: 5th-Class On-Ramp + Specialty Stubs** | Marketing | XL; verified-only content gate |
| 49 | **Snap-the-Gauge** — photo troubleshooting (vision) | Tutor | Photograph a real gauge/nameplate → identified, explained, drilled. Defer-don't-guess safety rule |
| 50 | **Chief on Call** — SMS/WhatsApp retrieval drip | Tutor | Daily one-question drill on a 98%-open channel |
| 51 | **Item-Calibration Flywheel** (IRT-lite) | Tools/Admin | Recalibrate difficulty from observed p-values; fixes answer_index B-skew; compounding data moat |
| 52 | **Employer SSO + LMS/SCORM** | Account/Admin | Enterprise procurement gate; sequence after Seat Console |
| 53 | **Outcomes-Based Employer Pass Guarantee** | Marketing/Account | Requires verified pass rates at volume; un-cloneable by subscription rivals |
| 54 | **SME Specialty-Ticket Marketplace** | Tools/Marketplace | Highest-risk; hard human-verification gate or it erodes the verified-content moat; launch late |

---

## TARGET IA (by sidebar zone)

- **GLOBAL SHELL**: Instrument-Panel Sidebar ✅ · Command Palette (⌘K nav ✅, semantic search pending) · PWA/Offline [33]
- **LEARN**: Chief's Rounds [5] · Study Guide [14] · Smart Study Calendar [23] · Science chips [27] · (existing lessons/CourseMap/chapter exams) · SOON: Faded Worked Examples [37], P&ID Trainer [45]
- **ASSESS**: Gauge/Alarm Drills [6] · Confidence Calibration [7] · Mixed Drill [8] · Mastery Gate [9] · Attempt History [10] · Notes/Bookmarks/Deck [16] · Exam-Day Sim [22] · Exam Wrappers [29] · ZPD Meter [34] · SOON: Why-You-Picked-That [36], Safety Drills [39], Teach-Back [40], Startup Sequencer [43], Refrigeration Bridge [47], **The Board [38]**
- **TUTOR**: (existing Chief) · SOON: **Oral Board Viva [35]**, Shift-Log Coach [44], Snap-the-Gauge [49], Chief on Call [50]
- **PROGRESS**: Control Room [2] · Pass-Probability + Radar [3] · Chief's Notebook [4] · Retention Forecast [15] · Post-Mortem [13] · Growth-Mindset Coach [28] · Share Card/Credential [30] · SOON: Operator Logbook [41]
- **TOOLS (Instrument Bench)**: Bench calculators + tables [11] · Formula Reference [12] · Jurisdiction Navigator [24] · Question Bounty [26] · SOON: The Plant [42], Calibration Flywheel [51], Marketplace [54]
- **COMMUNITY (Plant Floor)**: SOON: whole zone [46] — nav slot present now ✅
- **ACCOUNT**: Guarantee Ledger [19] · Referral Loop [31] · (existing billing/focus) · Seat Console [18] · SOON: SSO/SCORM [52]
- **MARKETING**: Pass Wall [17] · Regulator Pages + Exam Finder [25] · Lifecycle Email [20] · Build Log [32] · SOON: Catalog Breadth [48], Employer Guarantee [53]

**Layout law:** every SOON feature gets a real nav slot + a polished, on-brand Coming-Soon state
(gauge aesthetic, honest label, scoped notify-me where useful) so the product reads complete and
deep on day one.

---

## Build-status ledger (updated as things ship)
- ✅ #1 Instrument-Panel Sidebar → shipped as Control Rail+ (2026-06-30)
- ✅ #21 (partial) ⌘K palette → shipped (nav jump; semantic search pending)
- ✅ Zone slots: Tools `/bench` + Community `/plant-floor` in nav with SOON states (2026-06-30)
- ✅ #20 (partial) Resend transactional sender primitive + weekly-report cron wired (2026-07-01)
- ✅ #11/#12 (first slice) The Instrument Bench → `/bench` real build: searchable property
  tables + formula reference + code map from code-lookup-data.ts; calculators + jurisdiction
  navigator hold in-page SOON slots (2026-07-01)
- ✅ #19 Access-Until-Pass Guarantee Ledger → on `/account` (2026-07-01)
- ✅ #2 (partial) Dashboard steering: weak-area DRILL→ affordances + path-to-exam-ready action
  (full Control-Room reimagining still open) (2026-07-01)
- ✅ Tutor quick-start chips (Quiz me / Teach me / Worked example) in the empty state (2026-07-01)
- _(update this list as features land)_
