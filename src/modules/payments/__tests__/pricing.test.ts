import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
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
  isAcademyPriceKey,
  isBankPriceKey,
  quoteBankPlans,
  seasonMonthlyEquivalent,
  bankUpgradeCreditCad,
} from '../pricing';
import { BANK_UPGRADE_CREDIT } from '@/contracts';
import { bankPaidOnInvoice } from '../bank-credit';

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

  it('the Question Bank is $39/mo, Exam Season $99 per 3 months; All-Access stays $109 (grandfathered)', () => {
    expect(PRICES_CAD.PRACTICE_MONTHLY).toBe(39);
    expect(PRICES_CAD.PRACTICE_QUARTERLY).toBe(99);
    expect(PRICES_CAD.PRACTICE_QUARTERLY_MONTHS).toBe(3);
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
  it('lists the bank-first ladder (Free / Bank / Exam Season / Academy paper / Academy class / Teams)', () => {
    expect(PRICING_PLANS.map((p) => p.id)).toEqual([
      'free',
      'bank_monthly',
      'bank_season',
      'paper_pass',
      'class_pass',
      'corporate',
    ]);
  });

  it('the Question Bank is the single highlighted hero and binds the monthly key', () => {
    const highlighted = PRICING_PLANS.filter((p) => p.highlighted);
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0]!.id).toBe('bank_monthly');
    expect(highlighted[0]!.priceKey).toBe(PRICE_KEYS.PRACTICE_MONTHLY);
    expect(highlighted[0]!.priceCad).toBe(39);
  });

  it('both bank plans are the practice tier, recurring subscriptions', () => {
    for (const id of ['bank_monthly', 'bank_season']) {
      const plan = PRICING_PLANS.find((p) => p.id === id)!;
      expect(plan.tier).toBe('practice');
      expect(plan.group).toBe('bank');
      expect(isRecurringPriceKey(plan.priceKey!)).toBe(true);
      expect(checkoutModeForPriceKey(plan.priceKey!)).toBe('subscription');
    }
  });

  it('Academy plans are one-time level passes priced per paper/class', () => {
    for (const id of ['paper_pass', 'class_pass']) {
      const plan = PRICING_PLANS.find((p) => p.id === id)!;
      expect(plan.tier).toBe('level_pass');
      expect(plan.group).toBe('academy');
      expect(plan.priceKey).toBeNull();
      expect(plan.priceFrom).toBe(true);
    }
  });

  it('the free plan has no price key and the teams plan is contact-sales', () => {
    const free = PRICING_PLANS.find((p) => p.tier === 'free')!;
    expect(free.priceKey).toBeNull();
    const corp = PRICING_PLANS.find((p) => p.tier === 'corporate')!;
    expect(corp.contactSales).toBe(true);
  });

  it('every plan that binds a price key uses a real one', () => {
    for (const plan of PRICING_PLANS) {
      if (plan.priceKey) expect(Object.values(PRICE_KEYS)).toContain(plan.priceKey);
    }
  });
});

describe('bank vs academy keys', () => {
  it('classifies keys', () => {
    expect(isBankPriceKey(PRICE_KEYS.PRACTICE_MONTHLY)).toBe(true);
    expect(isBankPriceKey(PRICE_KEYS.PRACTICE_QUARTERLY)).toBe(true);
    expect(isBankPriceKey(PRICE_KEYS.PAPER_PASS_3RD)).toBe(false);
    expect(isAcademyPriceKey(PRICE_KEYS.CLASS_PASS_4TH)).toBe(true);
    expect(isAcademyPriceKey(PRICE_KEYS.PRACTICE_MONTHLY)).toBe(false);
    expect(isAcademyPriceKey(null)).toBe(false);
    expect(tierForPriceKey(PRICE_KEYS.PRACTICE_QUARTERLY)).toBe('practice');
  });
});

describe('quoteBankPlans (recommend what is actually cheaper for this exam date)', () => {
  it('one month out: monthly wins ($39 < $99)', () => {
    const q = quoteBankPlans(20);
    expect(q.months).toBe(1);
    expect(q.recommended).toBe('monthly');
    expect(q.monthlyTotalCad).toBe(39);
  });

  it('two months out: monthly still wins ($78 < $99)', () => {
    expect(quoteBankPlans(50).recommended).toBe('monthly');
  });

  it('three months out: Exam Season wins and the saving is exact', () => {
    const q = quoteBankPlans(85);
    expect(q.months).toBe(3);
    expect(q.recommended).toBe('season');
    expect(q.savingsCad).toBe(39 * 3 - 99);
  });

  it('no exam date falls back to a 3-month horizon', () => {
    expect(quoteBankPlans(null).months).toBe(3);
    expect(quoteBankPlans(-5).months).toBe(3);
  });

  it('season monthly equivalent is $33', () => {
    expect(seasonMonthlyEquivalent()).toBe(33);
  });
});

describe('bank → Academy upgrade credit', () => {
  it('sums bank payments and caps at the published cap', () => {
    expect(bankUpgradeCreditCad([39, 39])).toBe(78);
    expect(bankUpgradeCreditCad([99, 39, 39])).toBe(BANK_UPGRADE_CREDIT.CAP_CAD);
    expect(bankUpgradeCreditCad([NaN, -10, 39])).toBe(39);
    expect(bankUpgradeCreditCad([])).toBe(0);
  });

  it('bankPaidOnInvoice counts only CAD bank lines, never more than was collected', () => {
    const inv = (currency: string, amount_paid: number, lines: [string | null, number][]) =>
      ({
        currency,
        amount_paid,
        lines: { data: lines.map(([lookup_key, amount]) => ({ amount, price: { lookup_key } })) },
      }) as unknown as Parameters<typeof bankPaidOnInvoice>[0];
    expect(bankPaidOnInvoice(inv('cad', 3900, [[PRICE_KEYS.PRACTICE_MONTHLY, 3900]]))).toBe(39);
    expect(bankPaidOnInvoice(inv('cad', 2000, [[PRICE_KEYS.PRACTICE_MONTHLY, 3900]]))).toBe(20);
    expect(bankPaidOnInvoice(inv('usd', 3900, [[PRICE_KEYS.PRACTICE_MONTHLY, 3900]]))).toBe(0);
    expect(bankPaidOnInvoice(inv('cad', 40000, [[PRICE_KEYS.PAPER_PASS_3RD, 40000]]))).toBe(0);
  });
});
