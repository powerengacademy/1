import { describe, it, expect } from 'vitest';
import {
  APP_NAV,
  BOTTOM_NAV,
  BOTTOM_NAV_MORE,
  BOTTOM_NAV_PRIMARY,
  MARKETING_NAV,
  navForTier,
  type NavItem,
} from '../nav-config';
import { NAV_ICONS } from '../nav-icons';

/**
 * Guards the server→client boundary class of bug: the nav config is passed from
 * Server Components into Client Components as props, so it must contain ONLY
 * serializable values. A function value (e.g. a Lucide icon component) would
 * throw "Functions cannot be passed directly to Client Components" at runtime.
 * Icons are referenced by string key and resolved via NAV_ICONS in client code.
 */
const CONFIGS: Record<string, NavItem[]> = {
  APP_NAV,
  MARKETING_NAV,
  BOTTOM_NAV,
  BOTTOM_NAV_PRIMARY,
  BOTTOM_NAV_MORE,
};

describe('nav config is safe to cross the server→client boundary', () => {
  for (const [name, items] of Object.entries(CONFIGS)) {
    it(`${name} holds only serializable values (no functions)`, () => {
      for (const item of items) {
        for (const value of Object.values(item)) {
          expect(typeof value).not.toBe('function');
        }
        expect(typeof item.label).toBe('string');
        expect(item.href.startsWith('/')).toBe(true);
        expect(typeof item.iconKey).toBe('string');
      }
      // Round-trips cleanly — exactly what RSC serialization does at the boundary.
      expect(() => JSON.stringify(items)).not.toThrow();
      expect(JSON.parse(JSON.stringify(items))).toEqual(items);
    });

    it(`${name} iconKeys all resolve in the icon registry`, () => {
      for (const item of items) {
        expect(item.iconKey in NAV_ICONS).toBe(true);
        expect(NAV_ICONS[item.iconKey]).toBeTruthy();
      }
    });
  }
});

/**
 * Locks the COLLAPSED nav contract (Stage 5): FOUR class-scoped primaries on both
 * the desktop top bar and the mobile thumb arc (Learn / Practice / Review / Tutor);
 * Progress (dashboard), the public Courses catalog, and the full Exam Sim move to
 * the account menu + the mobile "More" sheet. Every destination stays reachable;
 * the top bar surfaces one obvious set (Hick's Law). Assertions are EXACT (toEqual,
 * not arrayContaining) — tightened so a regression that re-bloats the bar fails.
 */
describe('collapsed authed nav contract', () => {
  const href = (items: NavItem[]) => items.map((i) => i.href);
  const PRIMARIES = ['/learn', '/practice', '/review', '/tutor'];

  it('desktop top bar is EXACTLY the four class-scoped primaries', () => {
    expect(href(APP_NAV)).toEqual(PRIMARIES);
  });

  it('the top bar does NOT re-bloat with Progress / Courses / Exam Sim', () => {
    const bar = new Set(href(APP_NAV));
    for (const h of ['/dashboard', '/curriculum', '/exam']) expect(bar.has(h)).toBe(false);
  });

  it('the mobile primary bar mirrors the top bar exactly (and stays a 4-target budget)', () => {
    expect(href(BOTTOM_NAV_PRIMARY)).toEqual(PRIMARIES);
    expect(BOTTOM_NAV_PRIMARY.length).toBe(4);
  });

  it('the More sheet surfaces EXACTLY the off-bar destinations', () => {
    // In-app /curriculum (the syllabus), NOT the public /courses marketing catalog —
    // the app must not eject a logged-in learner into the marketing site.
    expect(href(BOTTOM_NAV_MORE)).toEqual([
      '/curriculum',
      '/exam',
      '/bench',
      '/plant-floor',
      '/dashboard',
      '/account',
    ]);
  });

  it('every destination stays reachable on mobile (primaries + overflow)', () => {
    const reachable = new Set(href(BOTTOM_NAV));
    for (const h of ['/learn', '/practice', '/review', '/tutor', '/curriculum', '/exam', '/bench', '/plant-floor', '/dashboard', '/account']) {
      expect(reachable.has(h)).toBe(true);
    }
  });

  it('does not duplicate a destination across the primary bar and the More sheet', () => {
    const primary = new Set(href(BOTTOM_NAV_PRIMARY));
    for (const h of href(BOTTOM_NAV_MORE)) {
      expect(primary.has(h)).toBe(false);
    }
  });

  it('BOTTOM_NAV is exactly the primaries followed by the overflow set', () => {
    expect(href(BOTTOM_NAV)).toEqual([...href(BOTTOM_NAV_PRIMARY), ...href(BOTTOM_NAV_MORE)]);
  });

  it('has no duplicate hrefs across the full mobile set', () => {
    const all = href(BOTTOM_NAV);
    expect(new Set(all).size).toBe(all.length);
  });
});

/**
 * Tier-aware nav (launch fix): the bars derive from the resolved plan so a learner
 * is never funnelled into a surface they don't own. 'full' must be byte-for-byte
 * the existing collapsed nav (no regression for paid / all-access users); the
 * limited tiers reorder by ownership and tag the rest as upgrade entries.
 */
describe('navForTier — plan-aware navigation', () => {
  const href = (items: NavItem[]) => items.map((i) => i.href);
  const lockedHrefs = (items: NavItem[]) =>
    items.filter((i) => i.access === 'locked').map((i) => i.href);

  it('full tier is the unchanged four primaries + the unchanged overflow', () => {
    const nav = navForTier('full');
    expect(href(nav.primary)).toEqual(href(APP_NAV));
    expect(href(nav.primary)).toEqual(href(BOTTOM_NAV_PRIMARY));
    expect(href(nav.more)).toEqual(href(BOTTOM_NAV_MORE));
    // No locks/upgrades anywhere for a full-access learner.
    expect([...nav.primary, ...nav.more].every((i) => i.access === undefined)).toBe(true);
  });

  it('practice promotes Practice + Exam Sim and frames Learn / Tutor as upgrades', () => {
    const nav = navForTier('practice');
    const primary = href(nav.primary);
    expect(primary).toContain('/practice');
    expect(primary).toContain('/exam');
    // Learn is a locked primary; the tutor is a locked overflow entry.
    expect(lockedHrefs(nav.primary)).toContain('/learn');
    expect(lockedHrefs(nav.more)).toContain('/tutor');
    expect(nav.primary.length).toBe(4);
  });

  it('free locks the paid surfaces INCLUDING the tutor (free = first lesson only)', () => {
    const nav = navForTier('free');
    expect(lockedHrefs(nav.primary)).toEqual(
      expect.arrayContaining(['/practice', '/review', '/tutor']),
    );
    const tutor = nav.primary.find((i) => i.href === '/tutor');
    expect(tutor?.access).toBe('locked');
    expect(nav.primary.length).toBe(4);
  });

  it('every tier-filtered item stays serializable and resolves an icon', () => {
    for (const tier of ['full', 'practice', 'free'] as const) {
      const nav = navForTier(tier);
      for (const item of [...nav.primary, ...nav.more]) {
        expect(typeof item.label).toBe('string');
        expect(item.href.startsWith('/')).toBe(true);
        expect(item.iconKey in NAV_ICONS).toBe(true);
        for (const value of Object.values(item)) expect(typeof value).not.toBe('function');
      }
    }
  });
});
