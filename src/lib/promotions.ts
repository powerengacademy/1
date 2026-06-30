interface Promotion {
  code: string;
  discountType: 'percentage' | 'fixed_monthly';
  discountValue: number;
  validUntil: Date | null;
  maxUses: number | null;
  description: string;
}

const ACTIVE_PROMOTIONS: Promotion[] = [
  {
    code: 'POWER30',
    discountType: 'percentage',
    discountValue: 30,
    validUntil: null,
    maxUses: null,
    description: 'Standard 30% first month discount',
  },
  {
    code: 'PE50',
    discountType: 'fixed_monthly',
    discountValue: 50,
    validUntil: null,
    maxUses: null,
    description: '$50 off first month — for PE community posts',
  },
  {
    code: 'BETA2025',
    discountType: 'percentage',
    discountValue: 40,
    validUntil: new Date('2025-12-31'),
    maxUses: 50,
    description: '40% off for beta launch — limited to 50 uses',
  },
];

export function validatePromoCode(code: string): Promotion | null {
  const promo = ACTIVE_PROMOTIONS.find((p) => p.code === code.toUpperCase());
  if (!promo) return null;
  if (promo.validUntil && new Date() > promo.validUntil) return null;
  return promo;
}

export function applyDiscount(basePrice: number, promo: Promotion): number {
  if (promo.discountType === 'percentage') {
    return Math.round(basePrice * (1 - promo.discountValue / 100));
  }
  return Math.max(0, basePrice - promo.discountValue);
}

export type { Promotion };
