import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { dayDiff } from '@/lib/dates';
import { PASS_MARK } from '@/contracts';
import { getLearningOverview } from '@/modules/learning/data';

/**
 * @module modules/bank/console
 * Everything the Question Bank console ("Today") shows, in one read. Built on the
 * learning overview (paper-scoped sections, SOPEEC-weighted readiness, snapshots)
 * plus the learner's answer history for "seen / fresh" per section.
 *
 * One primary action (Hick): `next` is THE set to do now. Everything else is a
 * reading, not a choice.
 */

export interface ConsoleSection {
  id: string;
  title: string;
  questions: number;
  seen: number;
  /** Question-weighted effective mastery, 0-100; null when untouched. */
  mastery: number | null;
}

export interface ConsoleNext {
  kind: 'review' | 'objective' | 'open';
  title: string;
  detail: string;
  href: string;
  count: number;
}

export interface BankConsole {
  configured: boolean;
  paperCode: string | null;
  readiness: number;
  passMark: number;
  /** Up to 7 daily readings, oldest first, for the recorder. */
  week: { label: string; score: number }[];
  examDate: string | null;
  daysToExam: number | null;
  sections: ConsoleSection[];
  totals: { questions: number; seen: number; fresh: number; due: number };
  next: ConsoleNext;
  mock: { best: number | null; qualifying: number; required: number };
  /** The section that questions alone aren't moving: the Academy's honest pitch. */
  stuck: ConsoleSection | null;
}

const SET_SIZE = 20;
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function seenByTopic(userId: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  try {
    const supabase = createClient();
    const { data } = await supabase
      .from('attempts')
      .select('question_id, questions!inner(topic_id)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(8000);
    const seenQ = new Set<string>();
    for (const row of (data ?? []) as unknown as { question_id: string; questions: { topic_id: string } | { topic_id: string }[] }[]) {
      if (seenQ.has(row.question_id)) continue;
      seenQ.add(row.question_id);
      const q = Array.isArray(row.questions) ? row.questions[0] : row.questions;
      if (q?.topic_id) out.set(q.topic_id, (out.get(q.topic_id) ?? 0) + 1);
    }
  } catch {
    // Tolerant: a failed read shows "0 seen", never a broken console.
  }
  return out;
}

export async function loadBankConsole(): Promise<BankConsole> {
  const overview = await getLearningOverview();
  const user = await getCachedUser();
  const seen = user ? await seenByTopic(user.id) : new Map<string, number>();
  const passMark = Math.round(PASS_MARK * 100);

  const objectives = overview.path.sections.flatMap((s) => s.objectives);
  const sections: ConsoleSection[] = overview.path.sections.map((s) => {
    const questions = s.objectives.reduce((n, o) => n + o.questionCount, 0);
    const seenN = s.objectives.reduce((n, o) => n + Math.min(o.questionCount, seen.get(o.objectiveId) ?? 0), 0);
    const touched = s.objectives.filter((o) => o.attempts > 0 && o.questionCount > 0);
    const w = touched.reduce((n, o) => n + o.questionCount, 0);
    const mastery = w > 0 ? Math.round(touched.reduce((n, o) => n + o.effectiveMastery * o.questionCount, 0) / w) : null;
    return { id: s.sectionId, title: s.title, questions, seen: seenN, mastery };
  }).filter((s) => s.questions > 0);

  const due = objectives.reduce((n, o) => n + o.dueReviewCount, 0);
  const totalQ = sections.reduce((n, s) => n + s.questions, 0);
  const totalSeen = sections.reduce((n, s) => n + s.seen, 0);

  // Readiness trace: the last 7 days, carrying the last known reading forward.
  const today = overview.todayDate;
  const snaps = new Map(overview.readinessSnapshots.map((p) => [p.date, p.score]));
  const week: { label: string; score: number }[] = [];
  let carry: number | null = null;
  const first = overview.readinessSnapshots[0]?.date ?? null;
  for (let i = 6; i >= 0; i--) {
    const day = addDays(today, -i);
    const v = snaps.get(day);
    if (v != null) carry = v;
    if (i === 0) carry = overview.readiness.score;
    if (carry == null && first && day < first) continue;
    if (carry == null) continue;
    week.push({ label: DOW[new Date(`${day}T00:00:00Z`).getUTCDay()]!, score: carry });
  }
  if (week.length === 0) week.push({ label: DOW[new Date(`${today}T00:00:00Z`).getUTCDay()]!, score: overview.readiness.score });

  // THE next set: due reviews first (they decay), then the heaviest gap, else open practice.
  const gap = overview.readiness.whatsLeft[0];
  const gapNode = gap ? objectives.find((o) => o.objectiveId === gap.objectiveId) : undefined;
  let next: ConsoleNext;
  if (due >= 10) {
    next = {
      kind: 'review',
      title: `${due} questions due for review`,
      detail: 'Spaced review first: these are the ones you are about to forget.',
      href: '/bank/review',
      count: due,
    };
  } else if (gapNode && gapNode.questionCount > 0) {
    const fresh = Math.max(0, gapNode.questionCount - (seen.get(gapNode.objectiveId) ?? 0));
    const n = Math.min(SET_SIZE, gapNode.questionCount);
    next = {
      kind: 'objective',
      title: `${n} questions on ${gapNode.title}`,
      detail: `${gap!.weightPct}% of the paper and ${gap!.gap} points under the line. ${fresh.toLocaleString('en-CA')} you haven't seen.`,
      href: `/bank/practice?topic=${gapNode.objectiveId}&session=${n}`,
      count: n,
    };
  } else {
    next = {
      kind: 'open',
      title: `${SET_SIZE} questions across your paper`,
      detail: 'Fresh questions first, weighted toward your weakest objectives.',
      href: `/bank/practice?session=${SET_SIZE}`,
      count: SET_SIZE,
    };
  }

  const stuck =
    sections
      .filter((s) => s.mastery != null && s.mastery < passMark && s.seen >= 40)
      .sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0))[0] ?? null;

  return {
    configured: overview.configured,
    paperCode: overview.focusedPaperCode,
    readiness: overview.readiness.score,
    passMark,
    week,
    examDate: overview.examDate,
    daysToExam: overview.examDate ? dayDiff(today, overview.examDate) : null,
    sections,
    totals: { questions: totalQ, seen: totalSeen, fresh: Math.max(0, totalQ - totalSeen), due },
    next,
    mock: {
      best: overview.readiness.bestMock,
      qualifying: overview.readiness.qualifyingMocks,
      required: overview.readiness.requiredMocks,
    },
    stuck,
  };
}
