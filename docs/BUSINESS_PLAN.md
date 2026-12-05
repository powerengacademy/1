# Power Eng Academy — Business Plan v2: Question Bank First, Course as the Upsell

**Status:** Founder direction, 2026-12-05. **Supersedes the headline offer in `PRICING_AND_LAUNCH_STRATEGY.md`**
(that doc's psychology, honesty guardrails, and Pass Pledge economics still apply to the course tier).
Prices below are recommendations; the founder sets the final numbers.

---

## 1. The decision in one paragraph

People shopping for SOPEEC prep want **questions first**: a big, trustworthy bank they can drill
until they're ready. A guided course is something a small share of them will pay for, and only after
the bank has earned their trust. So the front door becomes **the Question Bank** (low price, easy yes,
huge perceived value). The **Academy course** (guided lessons, adaptive tutor, Pass Pledge) becomes
the high-ticket upsell offered to the few who need more than questions, with what they paid for the
bank credited toward it. Our edge over the practice-exam products already on the market is not more
questions alone. It is that **our readiness score is honest**: questions you've memorized never
inflate it (see `ANTI_GAMING_DIRECTION.md`). That makes the readiness number worth trusting, and it is
the thing we sell.

## 2. Why the pivot is cheap right now

- **Almost nothing to migrate.** The live database has 10 accounts, 5 All-Access subscriptions, 1
  enrollment, and 0 reported exam results (checked 2026-12-05). There is no installed base to protect.
- **The bank-only product already exists in code.** The `practice` tier (migrations 0017/0018/0029)
  already serves bank + practice + exams with no lessons and no tutor, scoped per paper by
  server-owned `subscriptions.paper_id` under RLS. Pass access windows (`ACCESS_LIFECYCLE`) already
  exist for time-boxed grants.
- **The bank is the strongest asset we have.** Servable, human-verified questions today:

  | Class | Papers | Questions served today |
  |---|---|---|
  | 4th | 4A 1,406 · 4B 1,430 | **2,836** |
  | 3rd | 3A1 450 · 3A2 889 · 3B1 694 · 3B2 778 | **2,811** (→ ~3,400 once the 600 founder 3A2 questions are added) |

  Every question has an explanation; every objective has at least 10 questions (median 15–25).

## 3. The market for practice banks (checked 2026-12-05)

| Who | What | Price |
|---|---|---|
| Power Engineering 101 | Practice exam subscription per paper: random 100-question exams from their bank, unlimited attempts, switch papers within a class | **CA$75/month per paper** |
| Power Engineering 101 | Tutorial course per paper (study guides + practice exams) | CA$675 (4th) – $875 (3rd) per paper |
| Open Exam Prep | Free SOPEEC practice, ~100 questions per class, explanations, paid AI credits | **Free** |
| PanGlobal | Textbook + practice exam sets (no teaching) | ~$700–760 per set |

**Correction to the June doc:** it said "nobody in this market sells a monthly subscription." The
incumbent does sell its *practice exams* monthly ($75/mo/paper). It does not sell its *courses* monthly.

**Where that leaves us:** there's a free floor (~100 questions a class) and a $75/month incumbent with
no published bank size and no readiness model. A bank 25–30× the free floor, priced under the
incumbent, with an honest readiness number, fits cleanly between them.

## 4. The offer ladder (3 cards on the pricing page)

### Free — "The First Shift" (top of funnel, SEO, trust)
- Placement diagnostic per paper → a live readiness number.
- **10 free questions a day per paper**, with full explanations.
- One free 25-question timed mini-mock per paper.
- Bounded on purpose: enough to prove quality, never enough to scrape or replace the bank.

### Question Bank — the hero (one-time, time-boxed, no monthly clock)
| Product | Recommended price | Access | vs incumbent |
|---|---|---|---|
| **Paper Bank** (one paper) | **$99** | 6 months, extended to cover your exam date | PE101 = $450 for 6 months |
| **Class Bank** (every paper in the class) | **4th $149 · 3rd $279** | 12 months | PE101 = $900 for 3 months of 4 papers |

Includes: the full verified bank for the paper(s), unlimited adaptive practice, full-length timed
SOPEEC-weighted mocks, spaced-repetition review, weak-objective drills, and the honest readiness score.
Excludes: guided lessons and the tutor (that's the course).

*Why one-time and time-boxed instead of monthly:* it keeps the June doc's best argument (fast students
don't pay least) and matches how dedicated question-bank products are usually sold (fixed 3/6/12-month
access). It also reads as ownership ("my 3A2 bank") instead of rent. **Optional:** keep a low-key
"Prefer monthly? $39/mo per paper" link under the cards. It answers the PE101 comparison without
being a fourth card.

### The Academy — the upsell (high ticket, few buyers, high margin)
Existing Paper Pass / Class Pass, unchanged in substance: guided lessons, the adaptive tutor, the
readiness-gated guarantee, the Pass Pledge.
| | Price | Bank buyer pays after credit |
|---|---|---|
| Academy Paper Pass | $399 (4th) / $449 (3rd) | $300 / $350 |
| Academy Class Pass | $699 (4th) / $1,499 (3rd) | $550 / $1,220 |

**100% of the Question Bank price is credited toward the Academy while the bank is active.** That
removes the "I'd be paying twice" objection, which is the main reason an upsell like this stalls.

### Retire from the headline
- **All-Access $109/mo**: grandfather the 5 active subscribers, remove it from the pricing page.
- **Practice $69/mo + $49 paper switch**: replaced by the Question Bank. (Charging $49 to switch
  papers when the incumbent switches free within a class is a bad comparison anyway.)

## 5. How the upsell works (ethical, triggered by evidence)

The Academy is offered **only when the learner's own data shows the bank isn't enough**, at most
once per session, never during a timed mock:

1. **Stuck objective.** An objective stays below 50% cold-read accuracy after 15+ fresh questions:
   *"Questions aren't closing this gap. The lesson for [objective] teaches it from the ground up."*
   Show the lesson's first section free as a preview.
2. **Explanation pull.** On a missed question, a "Learn this properly" link goes to the lesson section
   the question came from (preview paragraph, then unlock).
3. **Plateau.** Readiness hasn't moved in 14 days of active practice.
4. **Failed mock close to the exam date.** Offer the Academy with the Pass Pledge framing.
5. **Failed real exam (pass report).** Offer the Academy for the rewrite, with the credit applied.

Target: **3–8% of bank buyers upgrade.** That's the "super low amount" the plan is built around.
The business has to work on the bank alone, and the Academy is the margin on top.

## 6. Does the money work? (assumptions labelled; replace with real numbers once live)

Per 100 people who start the free tier:

| | Course-first (old) | Bank-first (new) |
|---|---|---|
| Buy the front-door product | assume 2 at ~$449 | assume **8** at ~$130 avg (mix of Paper/Class Bank) |
| Upgrade to Academy | — | 5% of 8 = 0.4 × ~$330 net of credit |
| **Revenue per 100 free starts** | **~$900** | **~$1,170** |

**Break-even rule:** each bank buyer is worth ~$147 ($130 + 5% × $330), versus $449 per course
buyer, so bank-first wins once the bank converts about **3× better than the course did**. Your observation (people want the bank first) says it will. Bank buyers also cost almost
nothing to serve, with no tutor tokens, while Academy buyers carry the AI cost. Measure this from day
one: free → bank conversion, bank → Academy upgrade, and refunds. Revisit the prices after the first
~50 bank purchases.

## 7. Positioning and copy (honesty rules still apply)

- **Headline idea:** *"Thousands of SOPEEC questions. One honest answer: are you ready?"*
- **Proof:** use concrete, checkable numbers ("2,800+ 3rd-class questions, every one with a worked
  explanation, mapped to the SOPEEC syllabus"), not superlatives like "largest" or "best" unless we
  can cite them.
- **The differentiator to explain:** *"Your readiness score only counts questions you're seeing fresh.
  Memorizing our bank can't fake it, so when it says you're ready, you are."*
- Keep: independent of SOPEEC / ABSA / every provincial authority; no fake urgency or scarcity.

## 8. What has to change in the product (the redesign list)

| Area | Change |
|---|---|
| Onboarding | Pick paper → diagnostic → readiness → **straight into today's free set**. No lesson-first path. |
| Home / dashboard | Becomes the bank cockpit: honest readiness, fresh questions left, weakest objectives, one next action (set / mock / review). |
| Flow engine (§6 of the brief) | Next-best-action logic rewritten around the bank; lessons appear only as the upsell surface. |
| Practice & mocks | The anti-gaming work (`ANTI_GAMING_DIRECTION.md`) is now **core product**, not polish. |
| Access & payments | New one-time, time-boxed `practice`-tier grants per paper / per class; Academy checkout applies bank credit; retire All-Access + $69/mo from the headline. |
| Pricing page | Three cards: Free · Question Bank · Academy. |
| SEO | Programmatic **free sample-question pages per objective**, drawn from a dedicated public set that is never served in paid practice (so public answers can't leak into scores). |
| Marketing site | Rewrite around the bank + honest readiness; the course becomes "go further". |
| Lifecycle email | Daily-free-set reminders, exam-date countdown, upsell triggers from §5. |

## 9. Risks

1. **Content provenance (highest risk now that the bank *is* the product).** The 3A2 mock exams
   state that most of their questions come "from your files, word for word". Their source tags point
   to `3rd_A-2.docx`, "Old Section 2 bank", "TLM objective bank", and "Textbook self-test" pages.
   About 460 of the 600 are traced to those sources and 140 are marked "New". The brief's IP rule is
   100% original content. **Founder must confirm we have the right to publish each source before
   those questions ship**, or have them rewritten as originals.
2. **Free competition.** A free ~100-question bank exists. Answer it with scale, explanations, mocks,
   and honest readiness, not with price.
3. **Scraping and account sharing.** A bank-first business is exposed to its bank being copied. The
   serving limits, rate limits, and per-account caps in `ANTI_GAMING_DIRECTION.md` matter more now.
4. **Readiness integrity.** The guarantee and the marketing both rest on the readiness number. If
   memorization can inflate it, both break.
5. **Low ARPU.** The plan depends on conversion volume. Watch the §6 numbers and adjust prices early.

## 10. Founder decisions

1. Approve or adjust the Question Bank prices ($99 per paper / $149 4th class / $279 3rd class) and access windows.
2. Monthly fallback link: offer $39/mo per paper or not.
3. Credit 100% of the bank toward the Academy (recommended), or a fixed amount.
4. Free tier size: 10 questions a day per paper + one 25-question mini-mock (recommended).
5. Grandfather the 5 All-Access subscribers (recommended) or migrate them.
6. **Confirm publishing rights for the 3A2 founder-bank sources (risk 1)** before those questions go live.
