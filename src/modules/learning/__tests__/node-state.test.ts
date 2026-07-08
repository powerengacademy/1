import { describe, expect, it } from 'vitest';
import { displayNodeState, NODE_STATE_LABEL, type NodeState } from '../node-state';

describe('displayNodeState', () => {
  it('overlays needs_review when servable + reviews are due (non-mastered states)', () => {
    expect(displayNodeState({ status: 'in_progress', dueReviewCount: 1, servable: true })).toBe(
      'needs_review',
    );
    expect(displayNodeState({ status: 'available', dueReviewCount: 1, servable: true })).toBe(
      'needs_review',
    );
  });

  it('a mastered node STAYS mastered even with reviews due (dues render as the pip, not a demotion)', () => {
    expect(displayNodeState({ status: 'mastered', dueReviewCount: 2, servable: true })).toBe(
      'mastered',
    );
  });

  it('passes the engine status through when nothing is due', () => {
    expect(displayNodeState({ status: 'mastered', dueReviewCount: 0, servable: true })).toBe(
      'mastered',
    );
    expect(displayNodeState({ status: 'available', dueReviewCount: 0, servable: true })).toBe(
      'available',
    );
    expect(displayNodeState({ status: 'in_progress', dueReviewCount: 0, servable: true })).toBe(
      'in_progress',
    );
  });

  it('never shows needs_review for not-yet-servable content (in preparation)', () => {
    expect(displayNodeState({ status: 'in_preparation', dueReviewCount: 5, servable: false })).toBe(
      'in_preparation',
    );
  });

  it('has a non-empty label for every state', () => {
    for (const k of Object.keys(NODE_STATE_LABEL) as NodeState[]) {
      expect(NODE_STATE_LABEL[k].length).toBeGreaterThan(0);
    }
  });
});
