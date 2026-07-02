import { describe, expect, it } from 'vitest';
import { PRICE_KEYS, PRICES_CAD } from '@/contracts';
import {
  PRICING_PLANS,
  PRICE_KEY_TO_TIER,
  tierForPriceKey,
  isRecurringPriceKey,
  checkoutModeForPriceKey,
  classPassPrice,
  classPassPriceKey,
  classPassSavingsVsIncumbent,
  paperPassPrice,
  paperPassPriceKey,
  CLASS_PASS_LEVELS,
  INCUMBENT_PRICE_PER_PAPER_CAD,
  INCUMBENT_THIRD_CLASS_CAD,
} from '../pricing';

describe('price key -> tier mapping', () => {
  it('maps every PRICE_KEYS value', () => {
    expect(tierForPriceKey(PRICE_KEYS.PAPER_PASS_4TH)).toBe('level_pass');
    expect(tierForPriceKey(PRICE_KEYS.PAPER_PASS_3RD)).toBe('level_pass');
    expect(tierForPriceKey(PRICE_KEYS.PRACTICE_MONTHLY)).toBe('practice');
    expect(tierForPriceKey(PRICE_KEYS.CLASS_PASS_4TH)).toBe('level_pass');
    expect(tierForPriceKey(PRICE_KEYS.CLASS_PASS_3RD)).toBe('level_pass');
    expect(tierForPriceKey(PRICE_KEYS.CORPORATE_SEAT)).toBe('corporate');
  });

  it('never elevates on an unknown or empty key', () => {
    expect(tierForPriceKey('totally_unknown')).toBe('free');
    expect(tierForPriceKey(null)).toBe('free');
    expect(tierForPriceKey(undefined)).toBe('free');
  });

  it('covers all keys in PRICE_KEY_TO_TIER', () => {
    for (const key of Object.values(PRICE_KEYS)) {
      expect(PRICE_KEY_TO_TIER[key]).toBeDefined();
    }
  });
});

describe('recurring vs one-time', () => {
  it('treats paper + class passes as one-time payments', () => {
    expect(isRecurringPriceKey(PRICE_KEYS.CLASS_PASS_4TH)).toBe(false);
    expect(checkoutModeForPriceKey(PRICE_KEYS.CLASS_PASS_3RD)).toBe('payment');
    expect(isRecurringPriceKey(PRICE_KEYS.PAPER_PASS_4TH)).toBe(false);
    expect(checkoutModeForPriceKey(PRICE_KEYS.PAPER_PASS_3RD)).toBe('payment');
  });
  it('treats subscriptions as recurring', () => {
    expect(isRecurringPriceKey(PRICE_KEYS.PRACTICE_MONTHLY)).toBe(true);
    expect(checkoutModeForPriceKey(PRICE_KEYS.PRACTICE_MONTHLY)).toBe('subscription');
    expect(checkoutModeForPriceKey(PRICE_KEYS.CORPORATE_SEAT)).toBe('subscription');
  });
});

describe('paper-pass prices (the headline)', () => {
  it('match the published per-class Paper Pass ladder', () => {
    expect(paperPassPrice('4th')).toBe(399);
    expect(paperPassPrice('3rd')).toBe(449);
    expect(paperPassPrice('5th')).toBe(349);
  });

  it('resolves a Stripe price key for the classes sold per-paper today', () => {
    expect(paperPassPriceKey('4th')).toBe(PRICE_KEYS.PAPER_PASS_4TH);
    expect(paperPassPriceKey('3rd')).toBe(PRICE_KEYS.PAPER_PASS_3RD);
    // 5th / 2nd / 1st papers are not sold per-paper yet → no key.
    expect(paperPassPriceKey('5th')).toBeNull();
    expect(paperPassPriceKey('2nd')).toBeNull();
  });

  it('a Paper Pass undercuts the incumbent per-paper price (~$600+)', () => {
    expect(paperPassPrice('4th')!).toBeLessThan(INCUMBENT_PRICE_PER_PAPER_CAD);
    expect(paperPassPrice('3rd')!).toBeLessThan(INCUMBENT_PRICE_PER_PAPER_CAD);
  });
});

describe('class-pass prices (own the whole class)', () => {
  it('match the published per-class ladder', () => {
    expect(classPassPrice('5th')).toBe(349);
    expect(classPassPrice('4th')).toBe(699);
    expect(classPassPrice('3rd')).toBe(1499);
    expect(classPassPrice('2nd')).toBe(1899);
    expect(classPassPrice('1st')).toBe(2199);
  });

  it('increase monotonically up the ladder', () => {
    const prices = CLASS_PASS_LEVELS.map(classPassPrice);
    for (let i = 1; i < prices.length; i++) {
      expect(prices[i]!).toBeGreaterThan(prices[i - 1]!);
    }
  });

  it('a Class Pass is cheaper than buying its papers one at a time', () => {
    // 4th = 2 papers; 3rd = 4 papers. Bundle must beat the a-la-carte sum.
    expect(classPassPrice('4th')).toBeLessThan(paperPassPrice('4th')! * 2);
    expect(classPassPrice('3rd')).toBeLessThan(paperPassPrice('3rd')! * 4);
  });

  it('resolves a distinct Stripe price key per class sold today', () => {
    expect(classPassPriceKey('4th')).toBe(PRICE_KEYS.CLASS_PASS_4TH);
    expect(classPassPriceKey('3rd')).toBe(PRICE_KEYS.CLASS_PASS_3RD);
    // The per-class keys differ so each class is charged its own amount.
    expect(classPassPriceKey('4th')).not.toBe(classPassPriceKey('3rd'));
    // 5th / 2nd / 1st classes are not sold yet → no key.
    expect(classPassPriceKey('5th')).toBeNull();
    expect(classPassPriceKey('1st')).toBeNull();
  });

  it('the Practice Exam Subscription is $69/mo and All-Access is $109/mo', () => {
    expect(PRICES_CAD.PRACTICE_MONTHLY).toBe(69);
    expect(PRICES_CAD.ALL_ACCESS_MONTHLY).toBe(109);
  });
});

describe('incumbent value anchor (3rd Class)', () => {
  // The anchor is competing prep providers' per-paper material price (~$600+),
  // NOT a government exam fee, and is deliberately conservative. Fix #3.
  it('uses the sourced, conservative ~$600/paper → ~$2,400 full-class anchor', () => {
    expect(INCUMBENT_PRICE_PER_PAPER_CAD).toBe(600);
    expect(INCUMBENT_THIRD_CLASS_CAD).toBe(2400);
    // ~4 papers × per-paper is the stated basis; keep them internally consistent.
    expect(INCUMBENT_THIRD_CLASS_CAD).toBe(INCUMBENT_PRICE_PER_PAPER_CAD * 4);
    // Never re-introduce the inaccurate $850/$3,400 "exam paper fee" figures.
    expect(INCUMBENT_PRICE_PER_PAPER_CAD).not.toBe(850);
    expect(INCUMBENT_THIRD_CLASS_CAD).not.toBe(3400);
  });

  it('a 3rd-class pass undercuts the incumbent and the saving is real', () => {
    const s = classPassSavingsVsIncumbent('3rd', INCUMBENT_THIRD_CLASS_CAD);
    expect(s.ours).toBe(1499);
    expect(s.incumbent).toBe(2400);
    expect(s.saved).toBe(901);
    expect(s.percent).toBe(38);
    expect(s.percent).toBeLessThanOrEqual(100);
  });
});

describe('PRICING_PLANS catalog', () => {
  it('lists the full ladder (Free / Paper Pass / Class Pass / Practice / All-Access / Teams)', () => {
    const ids = PRICING_PLANS.map((p) => p.id);
    expect(ids).toEqual([
      'free',
      'paper_pass',
      'class_pass',
      'practice_sub',
      'all_access',
      'corporate',
    ]);
  });

  it('All-Access maps to the all_access tier, is recurring, and keeps the guarantee exclusive', () => {
    const allAccess = PRICING_PLANS.find((p) => p.id === 'all_access')!;
    expect(allAccess.tier).toBe('all_access');
    expect(allAccess.priceKey).toBe(PRICE_KEYS.ALL_ACCESS_MONTHLY);
    expect(allAccess.priceCad).toBe(PRICES_CAD.ALL_ACCESS_MONTHLY);
    expect(allAccess.highlighted).toBe(false);
    expect(tierForPriceKey(PRICE_KEYS.ALL_ACCESS_MONTHLY)).toBe('all_access');
    expect(isRecurringPriceKey(PRICE_KEYS.ALL_ACCESS_MONTHLY)).toBe(true);
    expect(checkoutModeForPriceKey(PRICE_KEYS.ALL_ACCESS_MONTHLY)).toBe('subscription');
    // The access-until-you-pass guarantee stays exclusive to the Passes.
    const excluded = allAccess.features.filter((f) => !f.included).map((f) => f.text);
    expect(excluded.some((t) => t.toLowerCase().includes('guarantee'))).toBe(true);
  });

  it('the Practice Subscription is its own tier and excludes lessons + tutor', () => {
    const practice = PRICING_PLANS.find((p) => p.id === 'practice_sub')!;
    expect(practice.tier).toBe('practice');
    expect(practice.priceKey).toBe(PRICE_KEYS.PRACTICE_MONTHLY);
    const excluded = practice.features.filter((f) => !f.included).map((f) => f.text);
    expect(excluded).toContain('Guided lessons');
    expect(excluded).toContain('The tutor');
  });

  it('the free plan has no price key and the teams plan is contact-sales', () => {
    const free = PRICING_PLANS.find((p) => p.tier === 'free')!;
    expect(free.priceKey).toBeNull();
    const corp = PRICING_PLANS.find((p) => p.tier === 'corporate')!;
    expect(corp.contactSales).toBe(true);
  });

  it('every plan that binds a price key uses a real one', () => {
    for (const plan of PRICING_PLANS) {
      if (plan.priceKey) {
        expect(Object.values(PRICE_KEYS)).toContain(plan.priceKey);
      }
    }
  });

  it('the Paper Pass is the single highlighted hero (priced per paper, so it binds no single key)', () => {
    const highlighted = PRICING_PLANS.filter((p) => p.highlighted);
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0]!.id).toBe('paper_pass');
    expect(highlighted[0]!.priceKey).toBeNull();
    expect(highlighted[0]!.priceFrom).toBe(true);
  });
});
