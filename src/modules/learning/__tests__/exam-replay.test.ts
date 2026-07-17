import { describe, expect, it } from 'vitest';
import { SAMPLE_QUESTIONS } from '@/modules/practice';
import { PASS_MARK, type ExamAnswer } from '@/contracts';
import { rebuildExamReplay, type StoredExamAttempt } from '../exam-replay';

// The sample bank ships real uuid ids, so its questions stand in for the
// trusted bank exactly as loadQuestions would return it.
const bank = SAMPLE_QUESTIONS.slice(0, 4);
const [q0, q1, q2, q3] = bank as [
  (typeof bank)[number],
  (typeof bank)[number],
  (typeof bank)[number],
  (typeof bank)[number],
];

const ATTEMPT_ID = '00000000-0000-4000-8000-00000000aa01';

function storedRow(overrides: Partial<StoredExamAttempt> = {}): StoredExamAttempt {
  const answers: ExamAnswer[] = [
    { questionId: q0.id, selectedIndex: q0.answerIndex }, // correct
    { questionId: q1.id, selectedIndex: (q1.answerIndex + 1) % q1.options.length }, // wrong
    { questionId: q2.id, selectedIndex: null }, // blank
  ];
  return {
    id: ATTEMPT_ID,
    totalQuestions: 3,
    correctCount: 1,
    score: 1 / 3,
    passMark: 0.65,
    passed: false,
    durationSeconds: 1200,
    answers,
    breakdown: [
      { topicId: q0.topicId, title: 'Topic', total: 3, correct: 1, score: 1 / 3 },
    ],
    ...overrides,
  };
}

describe('rebuildExamReplay', () => {
  it('rebuilds the review in the sat order with the key, explanations, and blanks omitted', () => {
    const replay = rebuildExamReplay(storedRow(), bank);
    expect(replay.questions.map((q) => q.id)).toEqual([q0.id, q1.id, q2.id]);
    expect(replay.answers[q0.id]).toBe(q0.answerIndex);
    expect(replay.answers[q2.id]).toBeUndefined(); // blank stays blank
    expect(replay.answerKey[q1.id]).toBe(q1.answerIndex);
    expect(replay.explanations[q0.id]).toBe(q0.explanation);
    expect(replay.unresolvedCount).toBe(0);
    // The public shape must never leak the key on the question objects themselves.
    expect(replay.questions[0]).not.toHaveProperty('answerIndex');
    expect(replay.questions[0]).not.toHaveProperty('explanation');
  });

  it('rebuilds the result from the trusted scalar columns', () => {
    const replay = rebuildExamReplay(storedRow(), bank);
    expect(replay.result).toMatchObject({
      examAttemptId: ATTEMPT_ID,
      total: 3,
      correct: 1,
      passMark: 0.65,
      passed: false,
      durationSeconds: 1200,
    });
    expect(replay.result.breakdown).toHaveLength(1);
  });

  it('counts retired questions and renders the rest', () => {
    const replay = rebuildExamReplay(storedRow(), [q0, q2]); // q1 retired from the bank
    expect(replay.unresolvedCount).toBe(1);
    expect(replay.questions.map((q) => q.id)).toEqual([q0.id, q2.id]);
    // The verdict still reflects the sitting as graded, not the shrunken join.
    expect(replay.result.total).toBe(3);
  });

  it('collapses duplicate stored answers to one review card', () => {
    const dup = storedRow();
    (dup.answers as ExamAnswer[]).push({ questionId: q0.id, selectedIndex: 0 });
    const replay = rebuildExamReplay(dup, bank);
    expect(replay.questions.filter((q) => q.id === q0.id)).toHaveLength(1);
  });

  it('degrades unparseable jsonb to an empty review without throwing', () => {
    const replay = rebuildExamReplay(
      storedRow({ answers: 'corrupt', breakdown: { not: 'an array' } }),
      bank,
    );
    expect(replay.questions).toEqual([]);
    expect(replay.unresolvedCount).toBe(0);
    expect(replay.result.breakdown).toEqual([]);
    expect(replay.result.total).toBe(3); // scalar verdict survives
  });

  it('fills score/passed/passMark from the row when derivable columns are null', () => {
    const replay = rebuildExamReplay(
      storedRow({ score: null, passed: null, passMark: null, correctCount: 2 }),
      bank,
    );
    expect(replay.result.score).toBeCloseTo(2 / 3);
    expect(replay.result.passMark).toBe(PASS_MARK);
    expect(replay.result.passed).toBe(2 / 3 >= PASS_MARK);
  });

  it('resolves nothing against an empty bank but keeps the graded verdict', () => {
    const replay = rebuildExamReplay(storedRow(), []);
    expect(replay.questions).toEqual([]);
    expect(replay.unresolvedCount).toBe(3);
    expect(replay.result.correct).toBe(1);
  });
});
