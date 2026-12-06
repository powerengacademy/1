import 'server-only';
import { cache } from 'react';
import type { Question } from '@/contracts';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { getProfile } from '@/modules/auth';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { getPublishedCourseByClass, listPapersForCourse } from '@/modules/catalog';
import { loadUnitOptions } from '@/modules/catalog/objective-groups';
import { sectionKeyFromTitle, sectionWeightFraction } from '@/modules/learning/weightings';
import { loadEntitlementSet } from '@/modules/payments/data';
import { loadQuestions } from '@/modules/practice/data/questions';
import { loadLearnerExposure, type LearnerExposure } from '@/modules/practice/data/exposure';
import type { ReadingAttempt } from './reading';

/**
 * @module modules/bank/context
 * Everything the Question Bank needs about ONE learner on ONE paper, read once per
 * request: the paper (from the bank subscription's scope, else the profile focus),
 * its sections with SOPEEC weights, the served questions, answer history (for the
 * reading), due reviews, and Cold Read exposure. Request-memoized (React cache) so
 * the console and the set builder share a single read.
 */

export interface BankSection {
  id: string;
  title: string;
  /** Exam weight, normalized over this paper's sections that have questions. */
  weight: number;
  questions: Question[];
}

export interface BankContext {
  userId: string;
  timeZone: string;
  today: string;
  courseId: string;
  paperId: string;
  paperCode: string;
  examDate: string | null;
  sections: BankSection[];
  sectionOfQuestion: Map<string, string>;
  attempts: ReadingAttempt[];
  /** Due review cards on this paper, most overdue first. */
  due: { questionId: string; dueDate: string }[];
  exposure: LearnerExposure;
}

async function resolvePaper(): Promise<{ courseId: string; paperId: string; paperCode: string } | null> {
  const [set, profile] = await Promise.all([loadEntitlementSet(), getProfile()]);
  let courseId = set.practiceScope?.courseId ?? null;
  if (!courseId && profile?.targetClass) {
    courseId = (await getPublishedCourseByClass(profile.targetClass))?.id ?? null;
  }
  if (!courseId) return null;
  const papers = await listPapersForCourse(courseId);
  const wanted = set.practiceScope?.paperId ?? profile?.targetPaper ?? null;
  const paper = papers.find((p) => p.id === wanted) ?? papers[0];
  return paper ? { courseId, paperId: paper.id, paperCode: paper.code } : null;
}

export const loadBankContext = cache(async (): Promise<BankContext | null> => {
  const user = await getCachedUser();
  if (!user) return null;
  const scope = await resolvePaper();
  if (!scope) return null;
  const supabase = createClient();

  const [units, profile, tzRaw] = await Promise.all([
    loadUnitOptions(scope.courseId),
    getProfile(),
    loadUserTimeZone(supabase, user.id),
  ]);
  const timeZone = resolveUserTimeZone(tzRaw);
  const today = todayInTimeZone(timeZone);
  const paperUnits = units.filter((u) => u.paperId === scope.paperId);
  const topicIds = paperUnits.flatMap((u) => u.topicIds);

  const [{ questions }, exposure, attemptsRes, dueRes] = await Promise.all([
    loadQuestions(scope.courseId, { topicIds }),
    loadLearnerExposure(),
    supabase
      .from('attempts')
      .select('question_id, is_correct, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8000),
    supabase
      .from('srs_cards')
      .select('question_id, due_date')
      .eq('user_id', user.id)
      .lte('due_date', today)
      .order('due_date', { ascending: true })
      .limit(2000),
  ]);

  const sectionOfTopic = new Map<string, string>();
  for (const u of paperUnits) for (const t of u.topicIds) sectionOfTopic.set(t, u.id);
  const sectionOfQuestion = new Map<string, string>();
  const bySection = new Map<string, Question[]>();
  for (const q of questions) {
    const s = sectionOfTopic.get(q.topicId);
    if (!s) continue;
    sectionOfQuestion.set(q.id, s);
    const list = bySection.get(s);
    if (list) list.push(q);
    else bySection.set(s, [q]);
  }

  const withQuestions = paperUnits.filter((u) => (bySection.get(u.id)?.length ?? 0) > 0);
  const rawWeight = (title: string) => {
    const key = sectionKeyFromTitle(title);
    return (key ? sectionWeightFraction(scope.paperCode, key) : null) ?? 1 / Math.max(1, withQuestions.length);
  };
  const totalRaw = withQuestions.reduce((s, u) => s + rawWeight(u.title), 0) || 1;
  const sections: BankSection[] = withQuestions.map((u) => ({
    id: u.id,
    title: u.title,
    weight: rawWeight(u.title) / totalRaw,
    questions: bySection.get(u.id) ?? [],
  }));

  const attempts: ReadingAttempt[] = [];
  for (const r of (attemptsRes.data ?? []) as { question_id: string; is_correct: boolean; created_at: string }[]) {
    const s = sectionOfQuestion.get(r.question_id);
    if (s) attempts.push({ questionId: r.question_id, sectionId: s, correct: r.is_correct, atMs: Date.parse(r.created_at) });
  }
  const due = ((dueRes.data ?? []) as { question_id: string; due_date: string }[])
    .filter((d) => sectionOfQuestion.has(d.question_id))
    .map((d) => ({ questionId: d.question_id, dueDate: d.due_date }));

  return {
    userId: user.id,
    timeZone,
    today,
    courseId: scope.courseId,
    paperId: scope.paperId,
    paperCode: scope.paperCode,
    examDate: profile?.examDate ?? null,
    sections,
    sectionOfQuestion,
    attempts,
    due,
    exposure,
  };
});
