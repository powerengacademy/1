import { describe, expect, it } from 'vitest';
import {
  ANALYTICS_EVENTS,
  SERVER_AUTHORITATIVE_EVENTS,
  isAnalyticsEvent,
  isServerAuthoritativeEvent,
} from '../events';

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

  // Audit P1: the public /api/analytics bridge must reject server-authoritative
  // events. These two guards must exhaustively partition the taxonomy so a NEWLY
  // added event can't silently default to client-trusted (revenue/outcome forge).
  describe('server-authoritative classification', () => {
    it('every server-authoritative event is a known event', () => {
      for (const e of SERVER_AUTHORITATIVE_EVENTS) {
        expect(isAnalyticsEvent(e)).toBe(true);
        expect(isServerAuthoritativeEvent(e)).toBe(true);
      }
    });

    it('flags the forge-able revenue/identity/outcome events as server-only', () => {
      for (const e of ['checkout_succeeded', 'signup_completed', 'tutor_message_sent', 'pass_reported']) {
        expect(isServerAuthoritativeEvent(e)).toBe(true);
      }
    });

    it('leaves genuine client engagement events emittable', () => {
      for (const e of ['funnel_started', 'lesson_completed', 'mastery_passed', 'practice_answered', 'exam_started']) {
        expect(isServerAuthoritativeEvent(e)).toBe(false);
      }
    });

    it('does NOT treat a rogue name as server-authoritative', () => {
      expect(isServerAuthoritativeEvent('not_a_real_event')).toBe(false);
    });
  });
});
