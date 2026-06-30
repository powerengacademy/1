# Cold-user UX audit — findings, stage mapping, parked items

Multi-persona walk (re-attempter / operator-around-shifts / intimidated new entrant),
2026-06-22. Tone/hype is a FEATURE and stays; findings flag where it tips into
fake/overpromise or where the product doesn't yet match the promise. Audit was
report-only; fixes are folded into the reorg stages below.

## Folded into the reorg (being fixed in-stage)
- **Stage 3 (Class Home + review/progress rebuild):**
  - 🔴 Daily loop = two overwhelming infinite-scroll homes (`/learn` ~30k px full
    syllabus; `/dashboard` ~107-gauge wall) with "today" buried. New hub lands on
    TODAY (one session, one tap); syllabus becomes an opt-in map.
  - 🔴 **Review-demo bug:** the review path shows "Demo review queue (not verified) /
    1 of 1000 / sample set" to a real logged-in user. Root-cause: the review loader is
    reading the in-memory sample bank instead of the user's real `srs_cards`. Fix so a
    real user sees their real cards + real due count (no "demo/not verified" banner).
- **Stage 6 (contextual tutor):** one-tap "Ask the Chief" from every stuck-moment
  (missed check, confusing chunk); out of the mobile "More" menu.
- **Stage 7 (progress + motivation):** lead with the climb, not the cliff (no wall of
  red gauges); persona-tuned framing so an honest-low readiness % reassures a beginner
  ("everyone starts here — here's the climb") instead of crushing them.

## ⏸️ Parked for LAUNCH-PREP (do NOT do now — after the experience is dialed in)
- **Email-confirmation wall at signup** (`mailer_autoconfirm: false`): "Begin your
  training" → signup → "check your email" interrupts momentum before onboarding.
  Launch-prep decision: enable auto-confirm, magic-link/OTP onboarding, or a clear
  "confirm your email" interstitial.
- **Ungrounded 95% hero gauge** on the landing: reads as a stock aspirational number to
  a skeptic. Ground it (clearly illustrative / tie to a real example) at launch polish.

## 📝 For founder CONTENT review (content is locked — not touched)
- **Garbled section titles**, e.g. "06. Plant Plant Starting Plant Safety",
  "09. Plant Plant Maintenance" — duplicated words in topic/section titles render as
  broken/unpolished on `/learn`. Needs a content/data title cleanup.

## 🟠 Discovered in Stage 3 — practice misses don't seed SRS (daily-loop gap)
While fixing the review-demo bug: `recordPracticeAnswer` → `persistPracticeAnswer`
records the attempt + mastery but does NOT call `intakeReviewCard`. So **practice
misses never feed spaced repetition** — only lesson/mastery misses and exam misses
seed SRS cards. The old review-demo bug masked this (the demo queue always looked
"alive"). Pedagogically, a missed practice question is a strong candidate for review.
**Out of Stage 3 scope** (the ask was the review-demo bug); flagged as a daily-loop
coherence decision — consider wiring practice misses → `intakeReviewCard`.

## 🔴 Sign-out was broken (found Stage 5, fixed Stage 5)
The account-menu "Sign out" was `<Link href="/login">` — it navigated to /login
WITHOUT clearing the session; /login then redirects a logged-in user back to the
app, so sign-out silently bounced the user back in. Fixed in Stage 5: "Sign out"
now invokes the real `signOut` server action (createAuthClient().signOut() clears
the cookies, then redirects to /login). E2E asserts the session is actually cleared.

## Strengths to PROTECT (do not regress)
- Landing honesty engine: the literal "—" pass rate, the "honest math" anchor, founder
  build-in-public.
- Onboarding instructor voice + the **honest date negotiation** + two honestly-labeled
  paces — the biggest trust builders for the re-attempter.
- The **lesson orient screen** (focused, one objective, plant-floor hook, in-context
  "Ask the Chief") — the model the new hub should match.
