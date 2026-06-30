# Launch-night remediation — founder handoff

This run: closed the per-paper Practice architecture (R1), the access leaks (R2), built the
admin user-management + activity log (R6), then ran a full **main-page → certificate journey
sweep** (8 lenses, 52 findings) and fixed everything that was a clear, bounded code fix.
Every batch verified green (tsc + lint + 538 tests + production build) and committed.

---

## Fixed and committed tonight

**Per-paper Practice model (R1)** — server-owned `subscriptions.paper_id` binds access via RLS
+ resolver (not the mutable profile). `has_practice_access` RLS, per-paper preview re-rank,
$49 paper-switch checkout + fulfillment, per-paper free first lesson. Migration 0029 applied live.

**Access leaks (R2)** — tutor API gated (auth + lesson access); exam-grade derives course/paper
server-side (no readiness spoof); `ALLOW_DRAFT_CONTENT` hardened so prod never serves drafts.

**Admin user-management (R6)** — `/admin/users` (searchable list) + `/admin/users/[id]`
(identity, onboarding, plan/entitlements, progress, and the analytics_events **activity log**).
Linked from `/admin`. Added `tutor_message_sent` logging (was a dead event).

**Journey sweep fixes:**
- **Front-door regression I introduced** — landing + courses "Start practising" fired a
  paperless practice checkout (400 after R1). Both now route to `/subscribe` (the picker).
- **Certificate / finish end-state** (was entirely absent) — `/learn/certificate`: printable
  Certificate of Exam Preparation when exam-ready, the "sit the real exam" bridge, and the
  pass-report capture; the honest path to it before then. Linked from the readiness card.
- **Exam sim → SRS** — missed simulator questions now schedule for spaced review.
- **Readiness mis-attribution** — only per-paper `/mock-exam` attempts count toward exam-ready;
  the class-wide simulator + chapter exams no longer inflate it.
- **Keyboard a11y** — funnel paper / class / persona pickers + practice picker are now
  navigable radiogroups (roving tabindex + arrow keys).
- **Conversion** — per-course page now has a CTA after the syllabus; marketing "Start free"
  CTAs no longer dead-end at the auth-gated `/learn` (now `/onboarding`).
- **Mock index** gated per-paper (no live "Start mock" for papers you do not own).
- **Session plan never blank** — when holes are closed + nothing's due, the next step is now
  "Sit a timed mock" (not a blank card).
- **Practice subscribers land on `/practice`** (their product), not the lesson-wall `/learn`.
- **Result screens** — weak objectives show a "Drill" link; added "Practice your weak spots".
- **Copy/labels** — Practice qualified to per-paper everywhere; nav "Courses" consistent;
  tutor cap copy "resets daily" (was the confusing "midnight UTC").
- **a11y / honesty polish** — toast type icons (use-of-colour, not border alone); hero video
  control bumped to 44px; offline-coach copy made honest ("briefly unreachable", not "same
  coaching"); "Ask the Chief" hidden for tiers without the tutor (no link to an upgrade wall).
- **Streak on the daily home** — the class home (`/learn`) now shows the study streak
  (spec-core motivation; the dashboard already computed it but the daily surface did not).

---

## Needs YOU (cannot be done in code)

1. **Hero video is ~58MB, uncompressed, posterless** — a real landing-page LCP/Core-Web-Vitals
   blocker. Compress to a web-optimized MP4 (target < 5MB) + add a poster image. You have the
   source (the 58MB file).
2. **"1st-class chief power engineer" claim** — `blog`, `science` pages state content is "from"
   / "reviewed by" a 1st-class chief engineer. If that is not literally true, soften to a
   defensible line ("built and audited by working power engineers"). Honesty guardrail.

## Remaining — features (bigger than polish, decide if launch-blocking)

3. **Tutor RAG / syllabus citations never run** — the tutor grounds on the current lesson but
   does not cite the SOPEEC syllabus via pgvector (CLAUDE.md §4.2). A Phase-3 item.
4. **Offline fallback coach** — drills from the bank but its prose can be off-topic and it
   overclaims "same coaching." Lower-risk since the live API is the default path.
5. **Adaptive engine weak-area targeting** — practice selects by difficulty (ZPD) but does not
   yet prioritize weak topics from mastery-by-topic (it has the data). Pedagogical upside.

## Remaining — polish (non-blocking; ordered by value)

- Onboarding "reveal" path labels render 9–10px / truncate on mobile (SVG viewBox scaling).
- Route loading is a generic spinner, not content skeletons, on data-heavy pages.
- Lesson "That's mastered" (this session's score) can disagree with the map/readiness
  (durable persisted mastery) for the same objective — needs a design call on how to
  reconcile a session celebration with the durable instrument.
- Two competing primary buttons on the daily-loop home (a Hick's-Law refinement — subjective,
  needs a design call on which is the single primary action).

---

## Launch-readiness assessment

The product is in materially better shape than at the start of the night: the purchase flows
are coherent per-paper, the access model holds (server-owned + RLS), the journey no longer
dead-ends, and there is a real finish line (the certificate). The two **founder items above
(video, the credential claim)** are the most launch-sensitive remaining issues — the video for
performance, the claim for honesty. The features (RAG, adaptive targeting) are quality upside,
not correctness blockers. Full test suite + production build are green.
