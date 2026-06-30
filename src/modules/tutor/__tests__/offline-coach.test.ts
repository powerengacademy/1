import { describe, it, expect } from 'vitest';
import {
  gradeAnswer,
  pickQuestion,
  optionLetter,
  formatQuestion,
  findPosedQuestion,
  runOfflineCoach,
  SAMPLE_BANK,
} from '../offline-coach';

const boilerQ = SAMPLE_BANK.find((q) => q.topicKey === 'boiler-safety')!;
// The SECOND boiler-safety entry (safety/relief valve) — distinct from the one
// pickQuestion('boiler-safety') returns, so it surfaces the posed-vs-graded bug.
const valveQ = SAMPLE_BANK.find((q) => q.id === 'oc-safety-valve-1')!;
const thermoQ = SAMPLE_BANK.find((q) => q.topicKey === 'thermodynamics')!;

describe('optionLetter', () => {
  it('maps 0-based index to letters', () => {
    expect(optionLetter(0)).toBe('A');
    expect(optionLetter(1)).toBe('B');
    expect(optionLetter(3)).toBe('D');
  });
});

describe('pickQuestion', () => {
  it('returns a question for a known topic key', () => {
    expect(pickQuestion('thermodynamics').topicKey).toBe('thermodynamics');
  });
  it('falls back to the first sample for an unknown topic', () => {
    expect(pickQuestion('nonexistent')).toBe(SAMPLE_BANK[0]);
  });
});

describe('gradeAnswer — STRICT MCQ (fix #5)', () => {
  it('accepts the correct option letter (with or without a trailing dot)', () => {
    expect(gradeAnswer(boilerQ, optionLetter(boilerQ.answerIndex))).toBe('correct');
    expect(gradeAnswer(boilerQ, `${optionLetter(boilerQ.answerIndex)}.`)).toBe('correct');
  });
  it('accepts a 1-based number (with or without a trailing paren)', () => {
    expect(gradeAnswer(boilerQ, String(boilerQ.answerIndex + 1))).toBe('correct');
    expect(gradeAnswer(boilerQ, `${boilerQ.answerIndex + 1})`)).toBe('correct');
  });
  it('marks a wrong letter incorrect', () => {
    const wrong = optionLetter((boilerQ.answerIndex + 1) % boilerQ.options.length);
    expect(gradeAnswer(boilerQ, wrong)).toBe('incorrect');
  });
  it('marks a wrong number incorrect', () => {
    expect(gradeAnswer(boilerQ, String(((boilerQ.answerIndex + 1) % boilerQ.options.length) + 1))).toBe(
      'incorrect',
    );
  });
  it('marks empty input incorrect', () => {
    expect(gradeAnswer(boilerQ, '   ')).toBe('incorrect');
  });

  // The dropped fuzzy-substring rules (fix #5): vague text must NOT pass a safety
  // MCQ. Previously "an explosion"/"overpressure" / quoting the option text passed.
  it('does NOT accept a fuzzy phrase that is a substring of the correct option', () => {
    // valveQ correct option: "...relieving overpressure, risking an explosion"
    expect(gradeAnswer(valveQ, 'an explosion')).toBe('incorrect');
    expect(gradeAnswer(valveQ, 'overpressure')).toBe('incorrect');
  });
  it('does NOT accept quoting the full correct option text', () => {
    expect(gradeAnswer(valveQ, valveQ.options[valveQ.answerIndex]!)).toBe('incorrect');
  });
  it('does NOT accept "all of the above"-style dodges', () => {
    expect(gradeAnswer(valveQ, 'all of the above')).toBe('incorrect');
  });
});

describe('findPosedQuestion (fix #4)', () => {
  it('recovers the EXACT question posed in the last assistant message', () => {
    const history = [
      { role: 'user' as const, content: 'quiz me' },
      { role: 'assistant' as const, content: formatQuestion(valveQ) },
    ];
    expect(findPosedQuestion(history)?.id).toBe(valveQ.id);
  });
  it('when a turn graded one question and posed another, returns the POSED one', () => {
    // A grade+pose assistant message contains two stems; we grade the newly posed.
    const content = `Correct.\n\n${boilerQ.explanation}\n\nNext one:\n\n${formatQuestion(valveQ)}`;
    const history = [{ role: 'assistant' as const, content }];
    expect(findPosedQuestion(history)?.id).toBe(valveQ.id);
  });
  it('returns null on the first turn (no assistant question yet)', () => {
    expect(findPosedQuestion([{ role: 'user', content: 'hi' }])).toBeNull();
  });
});

describe('formatQuestion', () => {
  it('renders the stem and lettered options', () => {
    const out = formatQuestion(boilerQ);
    expect(out).toContain(boilerQ.stem);
    expect(out).toContain('A.');
    expect(out).toContain('Reply with the letter');
  });
});

describe('runOfflineCoach', () => {
  it('poses a question on the first turn with no grading', () => {
    const res = runOfflineCoach({
      sessionId: 's1',
      message: 'quiz me',
      history: [],
      topicKey: 'boiler-safety',
      topicId: 't1',
    });
    expect(res.mode).toBe('offline_coach');
    expect(res.assessment).toBeNull();
    expect(res.masteryDeltas).toEqual([]);
    expect(res.tokensUsed).toBe(0);
    expect(res.content).toContain(boilerQ.stem);
  });

  it('grades a correct answer and emits a positive mastery delta', () => {
    const res = runOfflineCoach({
      sessionId: 's1',
      message: optionLetter(boilerQ.answerIndex),
      history: [
        { role: 'assistant', content: formatQuestion(boilerQ) },
      ],
      topicKey: 'boiler-safety',
      topicId: 't1',
    });
    expect(res.assessment).toBe('correct');
    expect(res.masteryDeltas).toHaveLength(1);
    expect(res.masteryDeltas[0]!.delta).toBeGreaterThan(0);
    expect(res.content).toContain('Correct');
    expect(res.content).toContain(boilerQ.explanation);
  });

  // REGRESSION (fix #4): when the question DISPLAYED last turn is NOT the topic's
  // first bank entry, we must grade the DISPLAYED question — not re-pick the first
  // one (which would mark a right answer wrong and "correct" it with the wrong
  // safety explanation). Pose valveQ, answer it correctly → must be 'correct' and
  // explained with valveQ's explanation, never boilerQ's.
  it('grades the POSED question, not a re-picked first entry (safety mismatch)', () => {
    const res = runOfflineCoach({
      sessionId: 's1',
      message: optionLetter(valveQ.answerIndex),
      history: [{ role: 'assistant', content: formatQuestion(valveQ) }],
      topicKey: 'boiler-safety', // pickQuestion would return the low-water-cutoff Q
      topicId: 't1',
    });
    expect(res.assessment).toBe('correct');
    expect(res.masteryDeltas[0]!.delta).toBeGreaterThan(0);
    expect(res.content).toContain(valveQ.explanation);
    expect(res.content).not.toContain(boilerQ.explanation);
  });

  it('grades a question from another topic correctly when it is the posed one', () => {
    const res = runOfflineCoach({
      sessionId: 's1',
      message: optionLetter(thermoQ.answerIndex),
      history: [{ role: 'assistant', content: formatQuestion(thermoQ) }],
      topicKey: 'boiler-safety', // mismatched topicKey must NOT override the posed Q
      topicId: 't1',
    });
    expect(res.assessment).toBe('correct');
    expect(res.content).toContain(thermoQ.explanation);
  });

  it('grades a wrong answer, explains, and penalizes mastery', () => {
    const wrong = optionLetter((boilerQ.answerIndex + 1) % boilerQ.options.length);
    const res = runOfflineCoach({
      sessionId: 's1',
      message: wrong,
      history: [{ role: 'assistant', content: formatQuestion(boilerQ) }],
      topicKey: 'boiler-safety',
      topicId: 't1',
    });
    expect(res.assessment).toBe('incorrect');
    expect(res.masteryDeltas[0]!.delta).toBeLessThan(0);
  });

  it('does not emit deltas without a topicId', () => {
    const res = runOfflineCoach({
      sessionId: 's1',
      message: optionLetter(boilerQ.answerIndex),
      history: [{ role: 'assistant', content: formatQuestion(boilerQ) }],
      topicKey: 'boiler-safety',
      topicId: null,
    });
    expect(res.masteryDeltas).toEqual([]);
  });
});
