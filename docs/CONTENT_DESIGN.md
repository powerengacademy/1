# Content design: from zero knowledge to exam-ready, for every paper

**Status:** proposal for founder approval, 2026-12-08. Content deepening stays paused until approved.
**Scope:** how every paper's lessons and questions are designed, checked and sequenced, and how we
know a learner is ready. It applies to all papers; 3A2 is the pilot because it is the paper built in
the new style.

**The short version.** We have been building from the book out: every textbook point became a lesson
and a question. The exam is built from the syllabus in, to a fixed blueprint and a recognisable house
style. So our bank is deep where the book has many pages, thin where the exam has many questions, and
written in a different style. The fix is to build from the exam in. Each paper gets a blueprint of every
syllabus sub-point and its exam weight. Every concept is taught, then proven on exam-style questions the
learner hasn't seen before, under exam conditions. A learner counts as ready only on that proof.

---

## 1. What the exam actually is (evidence)

**Format (now confirmed for 4th and 3rd Class).** Each paper is 100 multiple-choice questions in 3 hours
(1.8 minutes a question), and the pass mark is 65% on each paper. The 3rd Class format comes from the
SOPEEC Reference Syllabus (Nov 2022). The 4th Class format comes from ABSA's 4A/4B sample-question PDFs:
"Currently all the 4A SOPEEC examinations are delivered in a multiple-choice format… 3.0 hours to answer
100 multiple choice questions." That settles the open question about the 4th Class mock format.

**It is open book for codes and tables.** The exam room allows the Act and Regulations, ASME Sections
(except VI and VII), the ASME Academic Extract, B31.1 and B31.3, CSA B51 and B52, the Handbook of
Formulae and Physical Constants, steam and refrigeration tables, and a non-programmable calculator.
Some questions are therefore look-ups, not memory items. The first official 3A2 sample asks for ASME
Section I's scope limits; a 4A sample asks for a steam-table saturation temperature. SOPEEC's own advice:
"Use the Act and Regulations, ASME and CSA Codes books in the exam. These books provide a lot of answers."

**Where the questions come from.** Live exam items are confidential and we never use recalled ones (see
§6). What is public:
- **The syllabus sub-points** (for example 3A2 8.g.v "trap flow calculation", 9.e.iii "lightning
  arresters", 11.c.iii "ladder diagrams"). This is SOPEEC's own list of what it can test.
- **The standard texts.** The syllabus recommends a recognised course and names PanGlobal.
- **The house style**, from ABSA's 73 official sample questions across the six papers.
- **The blueprint**, the questions per section. Power Engineering 101 publishes per-paper counts that sum
  to 100 (3A2: Codes 8, Fuels 19, Piping/valves/insulation 14, Electrotechnology 21, Electrical calcs 6,
  Controls 26, Safety/fire 6). They are not an official SOPEEC document, so treat them as medium
  confidence. Your six 3A2 mock exams already use exactly these counts.

**The house style, measured.** The script is `workbench/scratch/think/style.py`, and the percentages
are approximate because they come from pattern matching.

| Measure | ABSA samples (73) | Your six mocks (589) | Our 3A2 bank (2,514) |
|---|---|---|---|
| Completion stem ("…is called the", "_____") | **53%** | 52% | 4% |
| Direct question ending in "?" | 10% | 11% | **92%** |
| Median stem length | 55 chars | 96 | 93 |
| Mentions "the textbook" / "according to" | 1% | 0.5% | **16%** |
| Numbered-statement combos ("1, 2 and 4") | 0% | 0% | 7% |
| "Not / except" stems | 0% | 0% | 3% |
| Options ordered shortest → longest (or ascending numbers) | **82%** | 48% | 48% |
| Correct answer is the uniquely longest option | n/a (no key) | 39% | **42%** (chance is 25%) |

The calculation items have a clear pattern: **every distractor is a named mistake.** Four of the official
samples show it:
- 800 kPa absolute to gauge: the key is 698.7; the trap is 898.7, from adding instead of subtracting.
- 9,375 kVA at 0.8 power factor: the key is 7,500 kW; the trap is 9,375, from ignoring the power factor.
- Ohm's law, 15 A at 120 V: the key is 8 Ω; the trap is 0.125, from inverting the ratio.
- Velocity ratio 25 / 2.7: the key is 9.3; the trap is 9.31, a rounding trap.

---

## 2. Are we doing it? An audit of 3A2

**What is right and stays:**
- Every textbook point has a lesson chunk and a question: 2,547 facts, all with at least one question.
- Short teach-then-recall chunks.
- A "why it's wrong" line for each wrong option. The science says this matters: see §3.
- Page provenance on every item, the lint gate, figures from the book, and 4 options throughout.
- Spaced review of misses.
- 100-question timed mocks that never move chapter grades.

**The gaps:**

**G1. Depth follows the book's page count, not the exam.**

| Section (syllabus unit) | Exam share | Our bank share | Mock share today |
|---|---|---|---|
| Codes, legislation, Section I calcs (5, 6) | 8% | **25.5%** (642 q) | 12.5% |
| Fuels & combustion (7) | 19% | 13.9% (350) | 9.8% |
| Piping, traps, insulation, valves (8) | 14% | **25.8%** (649) | 21.6% |
| Electrotechnology (9) | 21% | 12.9% (324) | 18.4% |
| Electrical calculations (10) | 6% | 6.0% (152) | 7.8% |
| **Control instrumentation (11)** | **26%** | **8.8%** (222) | 17.2% |
| Safety & fire protection (12) | 6% | 7.0% (175) | 12.7% |

Controls is a quarter of the real paper but under a tenth of our bank. Codes and piping together are half
our bank but a fifth of the paper. A learner who masters our bank as it stands has over-practised the
low-yield half of the exam.

**G2. Mocks are weighted by page count.** `scripts/build-coach-content.py` sets each chapter's weight from
its page count ("a stand-in for exam weight until SOPEEC weights are set"), and the mock builder samples
by that weight. So today's 3A2 mock under-samples fuels by half and controls by a third.

**G3. Some syllabus sub-points are nearly empty.** These are keyword counts across 2,514 questions,
approximate:

| Sub-point | Questions |
|---|---|
| Transformer losses and cooling (9.d.iii) | 2 |
| Lightning arresters (9.e.iii) | 1 |
| Automatic bus switchover (9.e.iii) | 1 |
| Wheatstone bridge (10.a) | 4 |
| Faraday's and Lenz's laws (9.a.ii) | 5 |
| NBIC (5.b.iii) | 5 |
| Hot work permits (12.a.ii) | 5 |
| WHMIS (12.a.ii) | 7 |
| Kirchhoff's laws (10.a) | 8 |
| Insulation calculation with thermal conductivity (8.i) | 8 |
| Trap flow calculation (8.g.v) | 9 |
| SCADA (11.c.iv) | 9 |
| *For comparison:* Section I thickness and MAWP | 133 |

Where the book is thin, the syllabus still says it can be tested.

**G4. The house style doesn't match** (see the table in §1). The gaps are the direct-question stems,
"according to the textbook" wording, numbered combos, and longer stems. The most serious is the
**length tell**: when one option is uniquely longest, it is the answer 42% of the time. A learner can
score above what they know, and that habit fails on the real paper.

**G5. One question per fact.** 2,069 of 2,547 facts (81%) have exactly one question; only 29 have three
or more. A fact can't be proven on a question the learner hasn't seen, and the "Cold Read" readiness
(`ANTI_GAMING_DIRECTION.md`) has nothing unseen to draw on.

**G6. A right answer straight after the lesson counts as learned.** It is mostly short-term memory. The
research in §3 shows retention needs correct recall on separate days.

**G7. Calculations are fixed questions.** There is no generator, so calc practice can be memorised, and
worked examples appear in only 101 of 1,005 lesson chunks.

**G8. Look-ups aren't trained as a skill.** There are 117 look-up items, but nothing teaches finding a
value in the steam tables, the formula handbook or ASME Section I against the clock, which is what the
open-book exam rewards.

---

## 3. What the learning science says, and what each finding changes

| Finding | What it changes |
|---|---|
| Practice testing beats re-reading, and practice testing and spaced practice are the two highest-utility study methods (Adesope et al. 2017; Dunlosky et al. 2013). | Questions stay the core of the product; lessons stay short. |
| **Successive relearning:** one correct recall in each of three spaced sessions beat three correct recalls in one session (68% vs 26% retained a week later). About 80% was retained a week after three weekly sessions (Rawson, Dunlosky et al.). | "Learned" must mean "right again on a later day", not "right once just after the lesson" (G6). |
| Multiple-choice lures can plant false facts (Roediger & Marsh 2005); feedback after the answer cancels the effect (Butler & Roediger 2008). | Keep the mandatory "why it's wrong" line per option. Never show an item without feedback in practice. |
| Interleaving helps most when categories are easy to confuse: g = 0.42 overall, smaller for maths (Brunmair & Richter 2019). | Mix confusable pairs (gate vs globe, shunt vs series, cascade vs ratio control) in checks and mocks. Keep blocked practice for first learning. |
| Mastery learning raises exam scores by about 0.5 SD, with the largest gains for weaker learners (Kulik, Kulik & Bangert-Drowns 1990). | Readiness is gated on proof of mastery. Zero-knowledge learners benefit most. |
| Percent correct on a question bank predicts the real exam far better than how much of it was done: r = .55 vs .29 for USMLE Step 2 CK. | Readiness uses accuracy on unseen items, never volume. |
| Transfer-appropriate processing: practise in the conditions you'll be tested in. | Mocks look like the paper: exam style, option order, 3 hours, the same references. |

---

## 4. The design: build from the exam in

### 4.1 The blueprint (one per paper, built first)
This is a data file, `blueprint.json`, the spine everything else hangs from:
- **Sub-points:** every syllabus sub-point (3A2: 5.a … 12.b.v), each with its exam weight from the
  section counts, split by sub-point.
- **Concepts:** under each sub-point, the testable concepts, taken from the textbook. This reuses our
  2,547 facts: twins are merged and each concept is classified. Each concept carries:
  - **type:** term, purpose/function, cause → effect, comparison, sequence/procedure, value/limit,
    calculation, or figure ID
  - **tier:**
    - **core:** the exam is likely to test it, because it is a function, cause, comparison or procedure
      named by the sub-point
    - **support:** needed to understand a core concept
    - **minor:** a clause number, a standard's title, a list member, history
  - **source pages** in the book
  - **allowed reference**, if the exam room has one that answers it (steam tables, formula handbook,
    ASME I, CSA B51 or B52, Act and Regs)
- **Budget:** questions per sub-point = exam weight × the bank size. At about 2,500 questions per paper,
  3A2 gets:

  | Section | Target | Today | Change |
  |---|---|---|---|
  | Controls | 650 | 222 | +428 |
  | Electrotechnology | 525 | 324 | +201 |
  | Fuels | 475 | 350 | +125 |
  | Piping | 350 | 649 | demote ~300 to minor |
  | Codes | 200 | 642 | demote ~440 to minor |
  | Electrical calcs | 150 | 152 | unchanged |
  | Safety | 150 | 175 | unchanged |

**Nothing is deleted.** Minor items stay available in chapter practice. They just don't count toward
readiness or the mock budget.

### 4.2 What every concept gets
- **Teach:** one short lesson chunk (we have these). Calculation concepts get a worked example, then a
  faded example, then a solo problem.
- **An item family**, a set of questions that each test the concept from a different angle: forward,
  reverse, applied scenario, or from a figure. Core concepts get at least 3, support concepts 2, minor
  concepts 1. One family member is reserved as the **proof item** (§4.4).
- **Calculation concepts get a template:** a verified formula and value ranges. The answer is computed,
  and each distractor is a named mistake (gauge vs absolute, missed power factor, inverted ratio, ×1000
  unit slip, wrong steam-table column, rounding). Every practice question is then new, and memorising is
  impossible. **An engineer verifies every template.** Templates cover every calculation sub-point:
  3A2 6.a, 6.b, 7.e, 8.g.v, 8.i, and 10.a–f.
- **Look-up concepts get a drill:** the question names the reference ("Use ASME Section I"), and the
  explanation says where the answer is (paragraph, table, column) and how to get there fast. The learner
  uses their own copy. We don't host the codes.

### 4.3 The house style (new lint rules, BLOCK unless marked WARN)
- **S1** No "textbook", "the book" or "according to" in a stem.
- **S2** No numbered-statement combos. Convert them to single-fact items (WARN on existing items until
  they are converted).
- **S3** Length tell: the key may not be more than 1.3× the average distractor length. Across the whole
  bank, the longest option is the key for no more than 30% of items.
- **S4** Exactly 4 options, A–D. No "all of the above" or "none of the above".
- **S5** "NOT / EXCEPT" stems: at most 3% of a paper, with the word in capitals.
- **S6** Every calculation distractor has its mistake named in `why`.
- **S7** Stems: a completion stem where it reads naturally (aim for 40–60% of a paper), and 160
  characters or fewer except scenarios and calculations.
- **S8** Every item has a concept, sub-point, tier and family id.
- **Display rule (in the app, not the content):** mocks and chapter checks show options in exam order,
  ascending numbers or shortest first, as the ABSA samples do 82% of the time. Practice still shuffles
  on every showing, so position can't be memorised.

### 4.4 The learner's path, from zero
1. **Toolkit** (once per class, about a week). Units and SI prefixes; gauge vs absolute pressure; the
   calculator; reading the steam tables; the formula handbook; how the code books are laid out. Then
   how the exam works: 100 questions in 3 hours, and SOPEEC's own four-pass method (quick ones first,
   circled ones second, calculations third, the rest last). Zero-knowledge learners lose marks here
   before they lose them on content.
2. **Each chapter** (what exists today, tightened): a short lesson chunk, then one recall question. For
   calculation topics: a worked example, then a faded one, then a solo problem from the template. The
   chapter ends with a chapter check in exam style and exam order.
3. **Every day**, three things, which is the simple loop you set:
   - **Next lesson**, in course order so prerequisites come first (DC before AC). The blueprint sets how
     many questions and how much review time each topic gets, not the order of the lessons.
   - **Review**: your rule, only wrong answers, repeated until they stick.
   - **Proof:** 3–5 questions the learner hasn't seen, on concepts taught two or more days ago.
     - Right: the concept is **proven**.
     - Wrong: it goes to Review like any miss.

   Proof is the only new mechanic. It is how "right once after the lesson" becomes "known" (G6).
4. **Mocks**, once most chapters are done:
   - exam-weighted
   - drawn from the questions the learner hasn't seen (the sealed reserve in `ANTI_GAMING_DIRECTION.md`)
   - 3 hours, in exam style and exam order, with your references beside you
   - they never move chapter grades (your rule)
5. **Ready** means two things:
   - every **core** concept is proven
   - **two mocks in a row at 90% or more**, each on questions not seen before and under time

### 4.5 Why the bar is 90%, not 100%
No one can promise 100% on the real paper: SOPEEC itself tells candidates some questions may have two
defensible answers and asks them to comment. What we can engineer is every syllabus concept proven on
questions the learner hasn't seen, under exam conditions. A 90% bar on unseen, timed mocks leaves 25
points of margin over the 65% pass mark. Pass reports from real exams then show how our mock scores map
to real scores, and the bar moves with that evidence. That is also the only honest basis for any score
claim in marketing.

### 4.6 Measuring the content itself
Once there is enough traffic, each item is tracked for:
- percent correct
- whether strong learners get it right more often than weak ones
- which distractors are picked

Items everyone gets wrong are probably wrongly keyed or unclear. Items everyone gets right fast are
giveaways. Distractors nobody picks get rewritten. Each item's status stays "Checked" until an engineer
verifies it.

---

## 5. Execution plan (the same pipeline for every paper)

| # | Step | Output | Done when |
|---|---|---|---|
| 1 | **Blueprint** | `blueprint.json`: sub-points, weights, concepts (facts merged and tiered), budget | Every sub-point has at least 1 concept, and every existing question maps to a concept |
| 2 | **Weights switch** (code) | Mocks and chapter checks sample by blueprint weights, not pages | A 3A2 mock's section counts match the blueprint ±1 |
| 3 | **Restyle pass** on existing items | Rewrites to the house style: stems, length tells, combos, "textbook" wording. Keys and facts unchanged, diff-reviewed | Lint S1–S8 pass across the paper |
| 4 | **Fill the gaps**, in weight order | New lessons and items for thin sub-points (3A2: controls, electrotechnology, fuels; then the G3 list) | Every sub-point is at its budget ±10% |
| 5 | **Item families** | 3 or more items for every core concept, one reserved for proof | Family coverage report: 100% of core concepts |
| 6 | **Calculation templates** | One template per calculation sub-point, with named-error distractors | Engineer has signed off each template |
| 7 | **Look-up drills** | Items tagged with their reference, plus where-to-find text | Every value/limit concept with an allowed reference has a drill |
| 8 | **Gates** | Lint at 0 BLOCK, the page fact-check, the "Checked" label, a blueprint coverage report | The paper's report is green |
| 9 | **App** (once per platform, not per paper) | The daily Proof slot, the readiness definition, the sealed mock reserve, exam-order display | A walk-through as a zero-knowledge learner reaches "ready" only through proof plus mocks |
| 10 | **Measure** | Item stats; pass reports compared with mock scores | Reviewed each month |

**Order:**
- **3A2 is the pilot.** Do step 2 first: it's a small code change, and it fixes the mocks today.
- Then 3B1, resuming the paused deepening under this design, so it never needs a second pass.
- Then 3A1, 3B2, 4A and 4B.
- Steps 1, 3 and 8 are mostly automated. Steps 4–7 are the writing.
- For 3A2 the writing comes to about 750 new questions to fix the balance, plus families for core
  concepts.

**Rules that carry over unchanged:**
- Additive drafts with book and page provenance.
- Never overwrite verified content.
- Lint before every push, and one chapter per push.
- Balance by exam weight: this design makes that rule structural, not a check after the fact.

---

## 6. Guardrails
- **"Carbon copy" means the exam's blueprint, style and concept universe, never its live items.** We
  don't collect or use questions recalled from real exams. Licensing bodies treat sharing exam content as
  misconduct (APEGBC and NDEB, for example, make candidates sign confidentiality agreements; we couldn't
  find SOPEEC's own rule, so ask your jurisdiction). Using such items would also put the business at
  risk with the regulators whose exams it serves.
- **The 600 founder-mock questions:** the open provenance question still stands. About 367 are word for
  word from `3rd_A-2.docx`. Don't publish them until their rights are confirmed. Their style, close to
  the ABSA samples, is a useful reference regardless.
- **Safety:** nothing safety-critical is labelled verified without an engineer. The AI-checked label stays
  "Checked".
- **Claims:** no "100%" or "guaranteed" claims. Publish real pass rates once pass reports exist.

## 7. Decisions needed from the founder
1. **Blueprint weights:** adopt the section counts your own mocks use as the single weighting for mocks
   and the question budget, replacing page counts. Recommended: yes, and ship it first.
2. **Proof slot:** add the daily Proof (unseen questions on concepts taught two or more days ago). It is
   the one addition to teach → recall → review misses → pace. Recommended: yes.
3. **Mock misses:** should mock misses go to Review? Mocks would still never move chapter grades.
   Recommended: yes.
4. **Ready bar:** every core concept proven, plus two unseen timed mocks at 90% or more. Or set your own
   number.
5. **Go:** approve the order: 3A2 pilot (steps 1–9), then resume 3B1 under this design.

---

### Sources
- SOPEEC Third Class Reference Syllabus, Nov 2022; ABSA sample questions for 4A, 4B, 3A1, 3A2, 3B1 and
  3B2; SOPEEC "Techniques for Improving Marks" (all in `course-content/SOPEEC/`).
- [Power Engineering 101: exam breakdowns](https://powerengineering101.com/?p=106093) (per-paper section
  counts, medium confidence).
- [Adesope, Trevisan & Sundararajan 2017, practice testing meta-analysis](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/).
- [Successive relearning review (Dunlosky, Rawson et al.)](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf);
  [Rawson et al. on relearning sessions](https://link.springer.com/article/10.1007/s10648-023-09809-2).
- [Roediger & Marsh 2005](https://profiles.wustl.edu/en/publications/the-positive-and-negative-consequences-of-multiple-choice-testing/);
  [Butler & Roediger 2008](https://pubmed.ncbi.nlm.nih.gov/18491500/).
- [Brunmair & Richter 2019, interleaving meta-analysis](https://pubmed.ncbi.nlm.nih.gov/31556629/).
- [Kulik, Kulik & Bangert-Drowns 1990, mastery learning](https://www.academia.edu/81783373/Effectiveness_of_Mastery_Learning_Programs_A_Meta_Analysis).
- [Question bank accuracy vs completion as predictors (USMLE)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7198101).
- [Haladyna, Downing & Rodriguez 2002, item-writing guidelines](https://bookdown.org/stefanmosjos/manualesitems/_book/haladyna-2002.html).
- [APEGBC exam statement of understanding](https://www.apeg.bc.ca/getmedia/2d1bfbb2-f764-49b3-aec6-cdf6f1792aac/Exam-Rules-and-Statement-of-Understanding.pdf);
  [NDEB exam security](https://ndeb-bned.ca/?p=487).
