// Create / re-price the Stripe Prices the checkout resolves by lookup_key.
//
// Checkout calls stripe.prices.list({ lookup_keys: [key] }) at request time and FAILS
// CLOSED if the amount doesn't match src/contracts/constants.ts (PRICES_CAD). So the
// only Stripe setup needed is one active Price per key below, at that exact amount.
//
// DRY RUN BY DEFAULT — prints what it would do and changes nothing:
//   node scripts/setup-stripe-prices.mjs
// Apply for real:
//   node scripts/setup-stripe-prices.mjs --apply
//
// For a key that already exists at the WRONG amount (e.g. practice_monthly moving to $39),
// --apply creates a new Price on the same Product and moves the lookup_key to it
// (transfer_lookup_key). The old Price is left active, so existing subscribers stay on it
// (grandfathered) until you migrate them yourself in the dashboard.
//
// TEST FIRST: run against sk_test_..., verify a checkout, then run against sk_live_....
// corporate_seat is a custom/quote price you set per B2B deal in the dashboard.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Stripe = require('stripe');

const APPLY = process.argv.includes('--apply');

const env = {};
for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
}
if (!env.STRIPE_SECRET_KEY) {
  console.error('Missing STRIPE_SECRET_KEY in .env.local');
  process.exit(1);
}
const mode = env.STRIPE_SECRET_KEY.startsWith('sk_live_') ? 'LIVE' : 'TEST';
console.log(`Stripe mode: ${mode}${APPLY ? '' : '  (dry run: nothing will change; pass --apply)'}\n`);
const stripe = new Stripe(env.STRIPE_SECRET_KEY);

// unit_amount in cents (CAD). recurring null = one-time. Mirrors PRICES_CAD.
const PRICES = [
  { key: 'practice_monthly', name: 'Question Bank (monthly)', amount: 3900, recurring: { interval: 'month' } },
  {
    key: 'practice_quarterly',
    name: 'Question Bank: Exam Season (3 months)',
    amount: 9900,
    recurring: { interval: 'month', interval_count: 3 },
  },
  { key: 'paper_pass_4th', name: 'Academy: one paper (4th Class)', amount: 39900, recurring: null },
  { key: 'paper_pass_3rd', name: 'Academy: one paper (3rd Class)', amount: 44900, recurring: null },
  { key: 'class_pass_4th', name: 'Academy: whole class (4th Class)', amount: 69900, recurring: null },
  { key: 'class_pass_3rd', name: 'Academy: whole class (3rd Class)', amount: 149900, recurring: null },
];

const sameRecurring = (price, want) => {
  if (!want) return !price.recurring;
  return (
    price.recurring?.interval === want.interval &&
    (price.recurring?.interval_count ?? 1) === (want.interval_count ?? 1)
  );
};
const describe = (p) =>
  `$${(p.amount / 100).toFixed(0)} CAD ${p.recurring ? `every ${p.recurring.interval_count ?? 1} ${p.recurring.interval}(s)` : 'one-time'}`;

for (const p of PRICES) {
  const existing = (await stripe.prices.list({ lookup_keys: [p.key], active: true, limit: 1 })).data[0];
  if (existing && existing.unit_amount === p.amount && existing.currency === 'cad' && sameRecurring(existing, p.recurring)) {
    console.log(`ok       ${p.key} -> ${existing.id} (${describe(p)})`);
    continue;
  }
  const action = existing
    ? `re-price ${p.key}: ${existing.id} ($${(existing.unit_amount / 100).toFixed(0)}) -> new ${describe(p)}; old price stays for current subscribers`
    : `create   ${p.key} (${describe(p)})`;
  if (!APPLY) {
    console.log(`would ${action}`);
    continue;
  }
  const productId =
    typeof existing?.product === 'string'
      ? existing.product
      : (existing?.product?.id ?? (await stripe.products.create({ name: p.name })).id);
  const price = await stripe.prices.create({
    product: productId,
    currency: 'cad',
    unit_amount: p.amount,
    lookup_key: p.key,
    transfer_lookup_key: true,
    nickname: p.name,
    ...(p.recurring ? { recurring: p.recurring } : {}),
  });
  console.log(`done     ${action} -> ${price.id}`);
}

console.log(
  `\n${APPLY ? 'Done.' : 'Dry run complete.'} practice_paper_switch is retired (switching is free); you can archive it in the dashboard.`,
);
