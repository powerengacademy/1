import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { dayDiff, todayInTimeZone } from '@/lib/dates';
import { PASS_MARK } from '@/contracts';
import { loadBankContext, type BankContext } from './context';
import { computeReading, readingTrace, type BankReading } from './reading';
import { SET_RULES } from './sets';

/**
 * @module modules/bank/console
 * TODAY: the bank's home, in one read. One reading (exam mark today + ceiling + how
 * much of the paper is measured), one primary action, the paper as a ledger.
 *
 * The primary action is a decision, not a menu (Hick):
 *   no reading yet          → the First reading (30, marked at the end). Also
 *                             when old answers have aged out of the window.
 *   today's set not done    → Today's set (30: due reviews folded in + weak/unmeasured)
 *   done for today          → closure ("done"), with "one more set" as the quiet option
 */

export interface TodaySection {
  id: string;
  title: string;
  /** Share of the paper, 0-100. */
  weightPct: number;
  questions: number;
  seen: number;
  rate: number | null;
  measured: boolean;
}

export interface TodayPrimary {
  kind: 'first' | 'today' | 'done';
  title: string;
  detail: string;
  href: string;
  minutes: number;
}

export interface BankToday {
  paperCode: string;
  passMark: number;
  examDate: string | null;
  daysToExam: number | null;
  reading: BankReading;
  /** Reading before today's answers (for "what moved today"). */
  before: number | null;
  trace: { label: string; point: number | null }[];
  sections: TodaySection[];
  totals: { questions: number; seen: number; fresh: number; due: number };
  today: { answered: number; right: number; target: number };
  primary: TodayPrimary;
  /** Fresh questions a day to see the whole paper once before the exam. */
  pacePerDay: number | null;
  mock: { best: number | null; sittings: number };
  stuck: TodaySection | null;
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 86_400_000;

async function mockStats(ctx: BankContext): Promise<{ best: number | null; sittings: number }> {
  try {
    const { data } = await createClient()
      .from('exam_attempts')
      .select('score, total_questions')
      .eq('user_id', ctx.userId)
      .eq('paper_id', ctx.paperId)
      .not('submitted_at', 'is', null)
      .limit(200);
    const full = ((data ?? []) as { score: number | null; total_questions: number }[]).filter(
      (r) => typeof r.score === 'number' && r.total_questions >= 50,
    );
    return {
      best: full.length ? Math.round(Math.max(...full.map((r) => r.score as number)) * 100) : null,
      sittings: full.length,
    };
  } catch {
    return { best: null, sittings: 0 };
  }
}

export async function loadBankToday(): Promise<BankToday | null> {
  const ctx = await loadBankContext();
  if (!ctx) return null;
  const nowMs = Date.now();
  const passMark = Math.round(PASS_MARK * 100);

  const isToday = (ms: number) => todayInTimeZone(ctx.timeZone, new Date(ms)) === ctx.today;
  const todays = ctx.attempts.filter((a) => isToday(a.atMs));
  const earlier = ctx.attempts.filter((a) => !isToday(a.atMs));

  const reading = computeReading(ctx.sections, ctx.attempts, { asOfMs: nowMs });
  const before = computeReading(ctx.sections, earlier, { asOfMs: nowMs }).point;
  const trace = readingTrace(ctx.sections, ctx.attempts, nowMs, 7).map((p) => ({
    // The learner's own calendar day, not the server's.
    label: p.dayOffset === 0 ? 'Today' : DOW[new Date(`${todayInTimeZone(ctx.timeZone, new Date(nowMs + p.dayOffset * DAY_MS))}T00:00:00Z`).getUTCDay()]!,
    point: p.point,
  }));

  const seenBySection = new Map<string, Set<string>>();
  for (const a of ctx.attempts) {
    const s = seenBySection.get(a.sectionId) ?? new Set<string>();
    s.add(a.questionId);
    seenBySection.set(a.sectionId, s);
  }
  const est = new Map(reading.sections.map((e) => [e.id, e]));
  const sections: TodaySection[] = ctx.sections.map((s) => ({
    id: s.id,
    title: s.title,
    weightPct: Math.round(s.weight * 100),
    questions: s.questions.length,
    seen: Math.min(s.questions.length, seenBySection.get(s.id)?.size ?? 0),
    rate: est.get(s.id)?.rate ?? null,
    measured: est.get(s.id)?.measured ?? false,
  }));
  const totalQ = sections.reduce((n, s) => n + s.questions, 0);
  const seen = sections.reduce((n, s) => n + s.seen, 0);
  const fresh = Math.max(0, totalQ - seen);

  const today = {
    answered: todays.length,
    right: todays.filter((a) => a.correct).length,
    target: SET_RULES.TODAY_SIZE,
  };

  // Where today's set will aim: unmeasured first, then furthest below comfortable.
  const aim = [...sections]
    .sort((a, b) => {
      const score = (s: TodaySection) =>
        (s.weightPct / 100) * (!s.measured || s.rate === null ? 1 : Math.max(0.08, (SET_RULES.COMFORT - s.rate) / 100));
      return score(b) - score(a);
    })
    .slice(0, 2)
    .map((s) => s.title.replace(/^[A-Z0-9]+\.\s*/, ''));
  const leftToday = Math.max(5, today.target - today.answered);
  const dueInSet = Math.min(
    ctx.due.length,
    Math.round((SET_RULES.REVIEW_PER_SET * Math.min(SET_RULES.TODAY_SIZE, leftToday)) / SET_RULES.TODAY_SIZE),
  );

  let primary: TodayPrimary;
  if (!reading.measured) {
    primary = {
      kind: 'first',
      title: 'Take your first reading',
      detail: `${SET_RULES.FIRST_SIZE} questions from across Paper ${ctx.paperCode}, weighted like the real exam. No marking until you hand it in, so the number is real.`,
      href: '/bank/session?kind=first',
      minutes: 30,
    };
  } else if (today.answered >= today.target) {
    primary = {
      kind: 'done',
      title: 'Done for today',
      detail: `${today.answered} answered, ${today.right} right.`,
      href: '/bank/session?kind=today',
      minutes: 30,
    };
  } else {
    const left = leftToday;
    const parts = [
      dueInSet > 0 ? `${dueInSet} review${dueInSet === 1 ? '' : 's'} you're about to forget` : null,
      aim.length ? `then fresh questions on ${aim.join(' and ')}` : null,
    ].filter(Boolean);
    primary = {
      kind: 'today',
      title: today.answered > 0 ? `${left} to go today` : `Today's set: ${SET_RULES.TODAY_SIZE} questions`,
      detail: parts.length ? `${parts.join(', ')}.` : 'Fresh questions, weighted toward what needs it.',
      href: left < SET_RULES.TODAY_SIZE ? `/bank/session?kind=today&n=${left}` : '/bank/session?kind=today',
      minutes: Math.max(5, left),
    };
  }

  const daysToExam = ctx.examDate ? dayDiff(ctx.today, ctx.examDate) : null;
  const stuck =
    sections
      .filter((s) => s.measured && s.rate !== null && s.rate < passMark && (est.get(s.id)?.evidence ?? 0) >= 25)
      .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0))[0] ?? null;

  return {
    paperCode: ctx.paperCode,
    passMark,
    examDate: ctx.examDate,
    daysToExam,
    reading,
    before,
    trace,
    sections,
    totals: { questions: totalQ, seen, fresh, due: ctx.due.length },
    today,
    primary,
    pacePerDay: daysToExam && daysToExam > 0 ? Math.ceil(fresh / daysToExam) : null,
    mock: await mockStats(ctx),
    stuck,
  };
}
