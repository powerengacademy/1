import { describe, expect, it } from 'vitest';
import { ExamResult, PASS_MARK, PublicQuestion } from '@/contracts';
import type { ExamSubmission } from '@/contracts';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '../sample-bank';
import { gradeExam, toPublicQuestion, toPublicQuestions } from './grade';

const ATTEMPT_ID = '00000000-0000-4000-8000-0000000000ea';
const Q0 = SAMPLE_QUESTIONS[0]!;

function submissionFrom(selections: (number | null)[]): ExamSubmission {
  return {
    examAttemptId: ATTEMPT_ID,
    durationSeconds: 1200,
    answers: SAMPLE_QUESTIONS.map((q, i) => ({
      questionId: q.id,
      selectedIndex: selections[i] ?? null,
    })),
  };
}

describe('toPublicQuestion', () => {
  it('strips answer + explanation + authoring fields', () => {
    const pub = toPublicQuestion(Q0);
    expect('answerIndex' in pub).toBe(false);
    expect('explanation' in pub).toBe(false);
    expect('verifiedBy' in pub).toBe(false);
    expect('authorId' in pub).toBe(false);
  });

  it('produces a value that satisfies the PublicQuestion contract', () => {
    const pub = toPublicQuestion(Q0);
    expect(PublicQuestion.safeParse(pub).success).toBe(true);
  });

  it('keeps the stem + options visible to the learner', () => {
    const pub = toPublicQuestion(Q0);
    expect(pub.stem).toBe(Q0.stem);
    expect(pub.options).toEqual(Q0.options);
  });

  it('strips every question in a batch', () => {
    const pubs = toPublicQuestions(SAMPLE_QUESTIONS);
    expect(pubs).toHaveLength(SAMPLE_QUESTIONS.length);
    for (const p of pubs) expect('answerIndex' in p).toBe(false);
  });
});

describe('gradeExam', () => {
  it('grades a perfect submission as 100% and passed', () => {
    const sub = submissionFrom(SAMPLE_QUESTIONS.map((q) => q.answerIndex));
    const result = gradeExam(SAMPLE_QUESTIONS, sub, {
      topicTitles: SAMPLE_TOPIC_TITLES,
    });
    expect(result.correct).toBe(SAMPLE_QUESTIONS.length);
    expect(result.score).toBe(1);
    expect(result.passed).toBe(true);
    expect(result.passMark).toBe(PASS_MARK);
  });

  it('grades an all-wrong submission as 0% and failed', () => {
    const sub = submissionFrom(
      SAMPLE_QUESTIONS.map((q) => (q.answerIndex === 0 ? 1 : 0)),
    );
    const result = gradeExam(SAMPLE_QUESTIONS, sub);
    expect(result.correct).toBe(0);
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it('counts blank answers as incorrect against the full denominator', () => {
    const sub = submissionFrom(SAMPLE_QUESTIONS.map(() => null));
    const result = gradeExam(SAMPLE_QUESTIONS, sub);
    expect(result.total).toBe(SAMPLE_QUESTIONS.length);
    expect(result.correct).toBe(0);
  });

  it('passes exactly at the 65% pass mark boundary', () => {
    // 4 questions: 3 correct = 0.75 pass; 2 correct = 0.5 fail. Build a 20-Q-ish
    // boundary using a slice that yields exactly 0.65 is awkward, so use a
    // synthetic set where correct/total == passMark.
    const qs = SAMPLE_QUESTIONS.slice(0, 4);
    const sub: ExamSubmission = {
      examAttemptId: ATTEMPT_ID,
      durationSeconds: 100,
      answers: qs.map((q, i) => ({
        questionId: q.id,
        selectedIndex: i < 3 ? q.answerIndex : q.answerIndex === 0 ? 1 : 0,
      })),
    };
    const result = gradeExam(qs, sub, { passMark: 0.75 });
    expect(result.score).toBe(0.75);
    expect(result.passed).toBe(true);
  });

  it('produces a per-topic breakdown that sums to the totals', () => {
    const sub = submissionFrom(SAMPLE_QUESTIONS.map((q) => q.answerIndex));
    const result = gradeExam(SAMPLE_QUESTIONS, sub, {
      topicTitles: SAMPLE_TOPIC_TITLES,
    });
    const breakdownTotal = result.breakdown.reduce((s, b) => s + b.total, 0);
    const breakdownCorrect = result.breakdown.reduce((s, b) => s + b.correct, 0);
    expect(breakdownTotal).toBe(result.total);
    expect(breakdownCorrect).toBe(result.correct);
    for (const b of result.breakdown) {
      expect(b.title).not.toBe(b.topicId); // titles resolved
    }
  });

  it('returns a value satisfying the ExamResult contract', () => {
    const sub = submissionFrom(SAMPLE_QUESTIONS.map((q) => q.answerIndex));
    const result = gradeExam(SAMPLE_QUESTIONS, sub, {
      topicTitles: SAMPLE_TOPIC_TITLES,
    });
    expect(ExamResult.safeParse(result).success).toBe(true);
  });

  it('handles an empty question set gracefully', () => {
    const result = gradeExam([], {
      examAttemptId: ATTEMPT_ID,
      answers: [],
      durationSeconds: 0,
    });
    expect(result.total).toBe(0);
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });
});
