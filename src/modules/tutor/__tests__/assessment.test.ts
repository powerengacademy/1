import { describe, it, expect } from 'vitest';
import { parseAssessment, masteryDeltasFor, ASSESSMENT_DELTA } from '../assessment';

describe('parseAssessment', () => {
  it('extracts a correct tag and strips it from the text', () => {
    const { text, assessment } = parseAssessment('Great work.\n[[ASSESS: correct]]');
    expect(text).toBe('Great work.');
    expect(assessment).toBe('correct');
  });

  it('parses partial and incorrect tags case-insensitively', () => {
    expect(parseAssessment('x [[ASSESS: partial]]').assessment).toBe('partial');
    expect(parseAssessment('x [[assess: INCORRECT]]').assessment).toBe('incorrect');
  });

  it('treats "none" as no assessment', () => {
    const { assessment } = parseAssessment('Here is the answer.\n[[ASSESS: none]]');
    expect(assessment).toBeNull();
  });

  it('returns null assessment when no tag present', () => {
    const { text, assessment } = parseAssessment('Just a reply.');
    expect(text).toBe('Just a reply.');
    expect(assessment).toBeNull();
  });
});

describe('masteryDeltasFor', () => {
  it('returns a single delta for the targeted topic on a scored assessment', () => {
    expect(masteryDeltasFor('correct', 't1')).toEqual([
      { topicId: 't1', delta: ASSESSMENT_DELTA.correct },
    ]);
  });

  it('rewards correct, lightly rewards partial, penalizes incorrect', () => {
    expect(ASSESSMENT_DELTA.correct).toBeGreaterThan(ASSESSMENT_DELTA.partial);
    expect(ASSESSMENT_DELTA.partial).toBeGreaterThan(0);
    expect(ASSESSMENT_DELTA.incorrect).toBeLessThan(0);
  });

  it('returns no deltas without a topic or assessment', () => {
    expect(masteryDeltasFor('correct', null)).toEqual([]);
    expect(masteryDeltasFor(null, 't1')).toEqual([]);
  });
});
