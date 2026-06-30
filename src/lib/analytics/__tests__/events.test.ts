import { describe, expect, it } from 'vitest';
import { ANALYTICS_EVENTS, isAnalyticsEvent } from '../events';

describe('analytics event taxonomy', () => {
  it('has no duplicate event names', () => {
    expect(new Set(ANALYTICS_EVENTS).size).toBe(ANALYTICS_EVENTS.length);
  });

  it('isAnalyticsEvent accepts known events and rejects rogue ones', () => {
    expect(isAnalyticsEvent('checkout_succeeded')).toBe(true);
    expect(isAnalyticsEvent('signup_completed')).toBe(true);
    expect(isAnalyticsEvent('not_a_real_event')).toBe(false);
    expect(isAnalyticsEvent('')).toBe(false);
    expect(isAnalyticsEvent(null)).toBe(false);
    expect(isAnalyticsEvent(42)).toBe(false);
  });

  it('covers the full revenue funnel (the dashboard depends on these)', () => {
    for (const e of [
      'funnel_started',
      'funnel_paper_selected',
      'funnel_account_created',
      'signup_completed',
      'checkout_started',
      'checkout_succeeded',
      'lesson_completed',
      'mastery_passed',
      'exam_submitted',
      'pass_reported',
    ]) {
      expect(isAnalyticsEvent(e)).toBe(true);
    }
  });
});
