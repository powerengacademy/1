import 'server-only';
import type Stripe from 'stripe';
import { BANK_UPGRADE_CREDIT } from '@/contracts';
import { getStripe } from './stripe';
import { bankUpgradeCreditCad, isBankPriceKey } from './pricing';

/**
 * @module modules/payments/bank-credit
 * Question Bank → Academy upgrade credit. Sums what this Stripe customer actually PAID
 * for the bank (by price lookup_key) within the credit window, straight from Stripe's
 * invoices, never from anything the client sends. The amount is capped by
 * bankUpgradeCreditCad. Any Stripe failure yields 0: a missing credit is recoverable
 * by support, an over-credit is not.
 */

/** CAD paid for Question Bank lines on one invoice (0 if none / not CAD). */
export function bankPaidOnInvoice(invoice: Pick<Stripe.Invoice, 'currency' | 'lines' | 'amount_paid'>): number {
  if ((invoice.currency ?? '').toLowerCase() !== 'cad') return 0;
  let cents = 0;
  for (const line of invoice.lines?.data ?? []) {
    if (isBankPriceKey(line.price?.lookup_key ?? null)) cents += Math.max(0, line.amount ?? 0);
  }
  // Never credit more than the invoice actually collected (discounts, partial credit).
  return Math.min(cents, Math.max(0, invoice.amount_paid ?? 0)) / 100;
}

export async function computeBankUpgradeCredit(
  stripeCustomerId: string | null | undefined,
  now: Date = new Date(),
): Promise<number> {
  if (!stripeCustomerId) return 0;
  try {
    const stripe = getStripe();
    const since = Math.floor(now.getTime() / 1000) - BANK_UPGRADE_CREDIT.WINDOW_DAYS * 86_400;
    const invoices = await stripe.invoices.list({
      customer: stripeCustomerId,
      status: 'paid',
      created: { gte: since },
      limit: 24,
      expand: ['data.lines.data.price'],
    });
    return bankUpgradeCreditCad(invoices.data.map(bankPaidOnInvoice));
  } catch (err) {
    console.error('[payments/bank-credit] could not compute credit; defaulting to 0', err);
    return 0;
  }
}
