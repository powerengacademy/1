import { READINESS_TARGET, type Band } from './bands';

/**
 * @module modules/learning/coach
 * Data-driven personalization (CLAUDE.md §4, §6). Pure functions over the
 * learner's own mastery/SRS/exam state:
 *  - planTodaySession: a ~30-45 min focused session spent in priority order
 *    (overdue reviews -> weakest sub-0.65 objectives -> next in path), shifting
 *    toward timed-mock conditions as the exam date nears.
 *  - planWeek: focus + pace from the mastery spread and the exam date.
 *  - remediationFor: after a wrong answer, the re-teach + targeted follow-up
 *    payload, grounded in THAT objective's lesson.
 * Today and Week share ONE pacing computation so "behind" never disagrees.
 */

export const SESSION_BUDGET_MIN = 40;
export const REVIEW_CARD_CAP = 25; // don't let a backlog bury new material
export const MOCK_SHIFT_DAYS = 14; // within this many days, weave in mock conditions
export const SUSTAINABLE_PER_WEEK = 8; // objectives/week a committed student can truly master

const BAND_MINUTES: Record<Band, number> = {
  weak: 14,
  untouched: 14,
  shaky: 8,
  confirm: 6,
  solid: 0,
};

export interface Pacing {
  weeksLeft: number | null;
  objectivesPerWeek: number | null;
  behind: boolean;
}

/** Single source of truth for exam pacing — used by both Today and Week. */
export function computePacing(daysUntilExam: number | null, remaining: number): Pacing {
  const weeksLeft = daysUntilExam !== null && daysUntilExam > 0 ? Math.max(1, Math.ceil(daysUntilExam / 7)) : null;
  const objectivesPerWeek = weeksLeft ? Math.ceil(remaining / weeksLeft) : null;
  const behind = objectivesPerWeek !== null && objectivesPerWeek > SUSTAINABLE_PER_WEEK;
  return { weeksLeft, objectivesPerWeek, behind };
}

export interface CoachObjective {
  objectiveId: string;
  title: string;
  sectionId: string;
  sectionTitle: string;
  /** Paper code (e.g. "4A") when the section belongs to one — labels reasons. */
  paperCode?: string | null;
  band: Band;
  mastery: number;
  effectiveMastery: number;
  attempts: number;
  dueReviewCount: number;
  servable: boolean;
  hasLesson: boolean;
  questionCount: number;
  weight: number;
}

export interface CoachInput {
  today: string;
  examDate: string | null;
  daysUntilExam: number | null;
  objectives: CoachObjective[];
  srsDueTotal: number;
  resume: { objectiveId: string; title: string; href: string } | null;
  qualifyingMocks: number;
}

export type SessionItemType = 'review' | 'lesson' | 'practice' | 'confirm' | 'mock' | 'continue';

export interface SessionItem {
  type: SessionItemType;
  objectiveId?: string;
  label: string;
  href: string;
  reason: string;
  estMinutes: number;
}

export interface SessionPlan {
  items: SessionItem[];
  estMinutes: number;
  focusLabel: string;
  behind: boolean;
  reviewOverflow: number;
  note: string;
}

function objectiveHref(id: string): string {
  return `/learn/${id}`;
}
/** Attempted-weak drills land in the ASSEMBLED weak-spot set (practice pools
 *  every struggling objective together); untouched objectives keep their
 *  single-topic scope. */
function practiceHref(id: string, assembled: boolean): string {
  return assembled ? '/practice?focus=weak' : `/practice?topic=${id}`;
}

/** Weakest-first, weighted — but ATTEMPTED weak spots always outrank untouched
 *  material (founder: the plan surfaced unrelated never-seen drills instead of
 *  where the learner is actually struggling; untouched mastery reads 0 and was
 *  sorting ahead of a real 54% weak area). Untouched objectives belong to path
 *  continuation and only fill leftover budget. */
function focusOrder(objs: CoachObjective[]): CoachObjective[] {
  const rank = (o: CoachObjective) => (o.band === 'untouched' ? 1 : 0);
  return objs
    .filter((o) => o.servable && o.effectiveMastery < READINESS_TARGET && o.band !== 'solid')
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.effectiveMastery - b.effectiveMastery ||
        Math.max(0, b.weight) - Math.max(0, a.weight) ||
        (a.objectiveId < b.objectiveId ? -1 : 1),
    );
}

export function planTodaySession(input: CoachInput, budgetMin: number = SESSION_BUDGET_MIN): SessionPlan {
  const items: SessionItem[] = [];
  let spent = 0;
  const examNear = input.daysUntilExam !== null && input.daysUntilExam <= MOCK_SHIFT_DAYS && input.daysUntilExam >= 0;

  // 1) Overdue/due reviews first — capped so a backlog can't bury new material.
  let reviewOverflow = 0;
  if (input.srsDueTotal > 0) {
    const capped = Math.min(input.srsDueTotal, REVIEW_CARD_CAP);
    reviewOverflow = input.srsDueTotal - capped;
    const mins = Math.max(4, Math.round(capped * 0.6));
    items.push({
      type: 'review',
      label: `Clear ${capped} due review${capped === 1 ? '' : 's'}`,
      href: '/review',
      reason:
        reviewOverflow > 0
          ? `Leading with reviews protects retention; ${reviewOverflow} more roll forward to tomorrow.`
          : 'Leading with due reviews keeps what you have learned from slipping.',
      estMinutes: mins,
    });
    spent += mins;
  }

  // 2) Weakest sub-0.65 objectives, weighted. If behind on an exam, tighten to heavy topics.
  const ranked = focusOrder(input.objectives);
  const { behind } = computePacing(input.daysUntilExam, ranked.length);

  for (const o of ranked) {
    if (spent >= budgetMin) break;
    const mins = BAND_MINUTES[o.band] || 10;
    if (spent + mins > budgetMin && items.length > 1) break;
    // Route to the FULL lesson only for a NEVER-attempted objective (untouched). An
    // already-attempted-but-still-weak objective drills in PRACTICE (instant worked
    // feedback) instead of re-running the whole ORIENT->TEACH lesson it just did —
    // that re-read loop was the post-completion "treadmill". Learn mode stays one tap
    // away via the mode switcher for anyone who wants to re-read.
    const startWithLesson = o.hasLesson && o.band === 'untouched';
    // Attempted-but-weak drills go to the assembled weak-spot set so one tap
    // covers everything the learner is struggling with (founder 1.4b).
    const assembled = !startWithLesson && o.band !== 'untouched';
    items.push({
      type: startWithLesson ? 'lesson' : o.band === 'confirm' ? 'confirm' : 'practice',
      objectiveId: o.objectiveId,
      label: startWithLesson ? `Study & drill: ${o.title}` : `Practice: ${o.title}`,
      href: startWithLesson ? objectiveHref(o.objectiveId) : practiceHref(o.objectiveId, assembled),
      // Index-aware (sweep #14): only ONE objective can be "your weakest" — the
      // second item used to carry the identical sentence, a self-contradiction
      // in the first viewport of /learn. Later items also name their section
      // (the founder's labeling rule: an objective without context is ambiguous).
      reason: behind
        ? `Behind pace — ${o.paperCode ? `Paper ${o.paperCode} · ` : ''}${o.sectionTitle} is heavily weighted, so it closes the most ground.`
        : items.length === 0
          ? `Your weakest open objective (${Math.round(o.effectiveMastery)}%). Closing it lifts readiness.`
          : `Next weakest (${Math.round(o.effectiveMastery)}%) — ${o.paperCode ? `Paper ${o.paperCode} · ` : ''}${o.sectionTitle}.`,
      estMinutes: mins,
    });
    spent += mins;
  }

  // 3) As the exam nears, weave in timed-mock conditions.
  if (examNear && spent < budgetMin + 5) {
    items.push({
      type: 'mock',
      label: 'Timed mock conditions',
      href: '/exam',
      reason: `Exam in ${input.daysUntilExam} day${input.daysUntilExam === 1 ? '' : 's'} — rehearse under the clock to convert knowledge into a pass.`,
      estMinutes: 20,
    });
    spent += 20;
  }

  // 4) Otherwise, keep the path moving.
  if (items.length === 0 && input.resume) {
    items.push({
      type: 'continue',
      objectiveId: input.resume.objectiveId,
      label: `Continue: ${input.resume.title}`,
      href: input.resume.href,
      reason: 'Nothing urgent is queued — advance to the next objective in your path.',
      estMinutes: 14,
    });
    spent += 14;
  }

  // 5) Holes closed, nothing due, no lesson left to resume — the next step is to PROVE it
  // under the clock (the path to exam-ready), never a blank card.
  if (items.length === 0) {
    items.push({
      type: 'mock',
      label: 'Sit a timed mock',
      href: '/exam',
      reason:
        'No open gaps and nothing due — prove it under the clock. Passing timed mocks at 85%+ is what makes you exam-ready.',
      estMinutes: 25,
    });
    spent += 25;
  }

  const focusLabel = behind
    ? 'Catch-up: heaviest weak topics'
    : examNear
      ? 'Final prep: close gaps + mock'
      : input.srsDueTotal > 0
        ? 'Reviews first, then your weak spots'
        : 'Build mastery on your weak spots';

  const note = behind
    ? 'You are behind your exam pace. The plan is tightened to the highest-weight gaps; consider more time per day or moving the date.'
    : examNear
      ? 'You are in the final stretch — expect more timed practice from here.'
      : 'Steady progress. Reviews protect retention; weak objectives come next.';

  return { items, estMinutes: spent, focusLabel, behind, reviewOverflow, note };
}

// ---- "I have 10 minutes" quick session (the shift-worker cut) ----------------
// The full plan assumes an ideal evening (~40 min). The real beachhead user is
// often studying at 11pm after a 12-hour shift — the quick composer cuts the
// same priorities down to ten honest minutes and always ends on a win.

/** The quick session's whole budget — ten minutes, honestly counted. */
export const QUICK_SESSION_BUDGET_MIN = 10;
/** Due cards taken into the ten minutes (~30s each; /review chunks the rest). */
export const QUICK_REVIEW_CAP = 8;
/** One warm drill set — /practice?session=6 serves a bounded 6-question set. */
export const QUICK_DRILL_SIZE = 6;
/** Reading one beat of the current path lesson — a real, finishable chunk. */
const QUICK_BEAT_MINUTES = 3;

const COUNT_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'] as const;

export interface QuickSessionPlan {
  /** 1-3 items, in serving order, totaling <= QUICK_SESSION_BUDGET_MIN. */
  items: SessionItem[];
  estMinutes: number;
  focusLabel: string;
  /** Completion framing — the plan always ends on a win, never a guilt trip. */
  closer: string;
}

/** TOUCHED = the learner has really worked it (graded attempts on record) and
 *  it still needs work. A ten-minute window is for WARM retrieval — never the
 *  cold start of an untaught objective (that needs the full lesson loop). */
function weakestTouched(objs: CoachObjective[]): CoachObjective | undefined {
  return objs
    .filter(
      (o) =>
        o.servable &&
        o.questionCount > 0 &&
        o.attempts > 0 &&
        o.band !== 'untouched' &&
        o.band !== 'solid',
    )
    .sort(
      (a, b) =>
        a.effectiveMastery - b.effectiveMastery ||
        Math.max(0, b.weight) - Math.max(0, a.weight) ||
        (a.objectiveId < b.objectiveId ? -1 : 1),
    )[0];
}

/**
 * Compose the ten-minute session from what the plan already knows:
 *  (a) up to QUICK_REVIEW_CAP due reviews (~4 min — /review serves the queue in
 *      sets on its own, so the plain link just works);
 *  (b) one warm drill on the weakest TOUCHED objective (a bounded
 *      ?session=6 set — never a cold/untaught objective in a 10-minute window);
 *  (c) one beat of the current path lesson — the fallback when nothing is due
 *      and nothing is touched, or the closer when the budget still has room.
 * Empty items only when there is truly nothing to serve (no dues, nothing
 * touched, no path resume) — the UI hides the control then.
 */
export function composeQuickSession(input: CoachInput): QuickSessionPlan {
  const items: SessionItem[] = [];
  let spent = 0;

  // (a) Due reviews first — same priority order as the full plan, smaller bite.
  if (input.srsDueTotal > 0) {
    const count = Math.min(input.srsDueTotal, QUICK_REVIEW_CAP);
    const mins = Math.max(2, Math.round(count * 0.5));
    items.push({
      type: 'review',
      label: `Clear ${count} review${count === 1 ? '' : 's'}`,
      href: '/review',
      reason:
        count < input.srsDueTotal
          ? `The first ${count} of ${input.srsDueTotal} due — the rest hold for tomorrow.`
          : 'Due cards first — warm memory is the fastest win you have.',
      estMinutes: mins,
    });
    spent += mins;
  }

  // (b) One warm drill — weakest touched objective, bounded set.
  const drill = weakestTouched(input.objectives);
  if (drill) {
    const qn = Math.min(QUICK_DRILL_SIZE, drill.questionCount);
    const mins = Math.max(2, Math.round(qn * 0.7));
    if (spent + mins <= QUICK_SESSION_BUDGET_MIN) {
      items.push({
        type: drill.band === 'confirm' ? 'confirm' : 'practice',
        objectiveId: drill.objectiveId,
        label: `${COUNT_WORDS[qn] ?? qn} on ${drill.title}`,
        // ?session sizes the bounded set; practice clamps to the served pool.
        href: `/practice?topic=${drill.objectiveId}&session=${QUICK_DRILL_SIZE}`,
        reason:
          drill.band === 'confirm'
            ? 'Quick confirmation — the reading is strong, the sample is small.'
            : `Warm retrieval on your weakest touched objective (${Math.round(drill.effectiveMastery)}%).`,
        estMinutes: mins,
      });
      spent += mins;
    }
  }

  // (c) One beat of new material — the fallback, or the closer when it fits.
  if (input.resume && (items.length === 0 || spent + QUICK_BEAT_MINUTES <= QUICK_SESSION_BUDGET_MIN)) {
    items.push({
      type: 'lesson',
      objectiveId: input.resume.objectiveId,
      label: `Read one beat: ${input.resume.title}`,
      href: `/learn/${input.resume.objectiveId}`,
      reason: 'One chunk of new material — tomorrow opens already moving.',
      estMinutes: QUICK_BEAT_MINUTES,
    });
    spent += QUICK_BEAT_MINUTES;
  }

  const hasReview = items.some((i) => i.type === 'review');
  const hasDrill = items.some((i) => i.type === 'practice' || i.type === 'confirm');
  const hasBeat = items.some((i) => i.type === 'lesson');
  const focusLabel =
    hasReview && hasDrill
      ? 'Short shift: dues, then one warm drill'
      : hasReview && hasBeat
        ? 'Short shift: dues, then one new beat'
        : hasReview
          ? 'Short shift: clear the dues'
          : hasDrill
            ? 'Short shift: one warm drill'
            : 'Short shift: one beat forward';

  return {
    items,
    estMinutes: spent,
    focusLabel,
    closer: "Ten good minutes. The needle holds — tomorrow's already staged.",
  };
}

export interface WeeklyPlan {
  focusObjectives: { objectiveId: string; title: string; sectionTitle: string; mastery: number }[];
  objectivesPerWeek: number | null;
  weeksLeft: number | null;
  behind: boolean;
  mockTarget: number;
  message: string;
}

export function planWeek(input: CoachInput): WeeklyPlan {
  const ranked = focusOrder(input.objectives);
  const { weeksLeft, objectivesPerWeek, behind } = computePacing(input.daysUntilExam, ranked.length);
  const examNear = input.daysUntilExam !== null && input.daysUntilExam <= MOCK_SHIFT_DAYS && input.daysUntilExam >= 0;
  const mockTarget = examNear ? 3 : input.daysUntilExam !== null && input.daysUntilExam <= 45 ? 1 : 0;

  const focusObjectives = ranked.slice(0, 5).map((o) => ({
    objectiveId: o.objectiveId,
    title: o.title,
    sectionTitle: o.sectionTitle,
    mastery: Math.round(o.effectiveMastery),
  }));

  let message: string;
  if (ranked.length === 0) {
    message = 'No open gaps this week — shift to timed mocks and spaced review to lock in your readiness.';
  } else if (objectivesPerWeek === null) {
    // Names where the work LIVES (today's session queues it) instead of
    // referencing a "weakest objectives" list that renders nowhere (sweep #13).
    message = `Focus where mastery is lowest — today's session queues it for you. Set an exam date to get a paced target.`;
  } else if (behind) {
    message = `Behind pace: ~${objectivesPerWeek} objectives/week needed with ${weeksLeft} week${weeksLeft === 1 ? '' : 's'} left. Tighten to the heaviest-weighted topics or extend your date.`;
  } else {
    message = `On track: master ~${objectivesPerWeek} objective${objectivesPerWeek === 1 ? '' : 's'}/week to clear all gaps with ${weeksLeft} week${weeksLeft === 1 ? '' : 's'} to spare for mocks.`;
  }

  return { focusObjectives, objectivesPerWeek, weeksLeft, behind, mockTarget, message };
}

export interface Remediation {
  objectiveId: string;
  misconceptionPrompt: string;
  reteachHref: string;
  followUpHref: string;
  strategy: string;
}

/** After a wrong answer: re-teach grounded in THAT objective's lesson, then a fresh targeted question. */
export function remediationFor(input: {
  objectiveId: string;
  title: string;
  sectionTitle: string;
  hasLesson: boolean;
}): Remediation {
  return {
    objectiveId: input.objectiveId,
    misconceptionPrompt: `The learner just missed a question on "${input.title}" (${input.sectionTitle}). Identify the most likely misconception behind a wrong answer here, re-teach the underlying principle in two or three plain sentences grounded in this objective's lesson, then pose ONE fresh question that targets exactly that misconception. Do not repeat the missed question.`,
    // Remediation is per-objective by definition — never the assembled set.
    reteachHref: input.hasLesson ? objectiveHref(input.objectiveId) : practiceHref(input.objectiveId, false),
    followUpHref: practiceHref(input.objectiveId, false),
    strategy: 'reteach_then_targeted_followup',
  };
}
