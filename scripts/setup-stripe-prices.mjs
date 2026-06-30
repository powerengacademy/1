// Create the Stripe Products + Prices the checkout resolves by lookup_key.
//
// Checkout calls stripe.prices.list({ lookup_keys: [key] }) at request time, so the ONLY
// Stripe setup needed is: one Price per key below, with that exact lookup_key. This script
// creates them idempotently (skips any lookup_key that already exists).
//
// TEST FIRST: put your TEST secret key (sk_test_...) in .env.local as STRIPE_SECRET_KEY and
// run this; verify a checkout; then swap to the LIVE key (sk_live_...) and run it again.
//
//   node scripts/setup-stripe-prices.mjs
//
// Amounts are sourced from src/contracts/constants.ts (PRICES_CAD). corporate_seat is
// intentionally omitted — it's a custom/quote price you set per B2B deal in the dashboard.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Stripe = require('stripe');

const env = {};
for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/); if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
}
if (!env.STRIPE_SECRET_KEY) { console.error('Missing STRIPE_SECRET_KEY in .env.local'); process.exit(1); }
const mode = env.STRIPE_SECRET_KEY.startsWith('sk_live_') ? 'LIVE' : 'TEST';
console.log(`Stripe mode: ${mode}`);
const stripe = new Stripe(env.STRIPE_SECRET_KEY);

// unit_amount is in cents (CAD). recurring null = one-time.
const PRICES = [
  { key: 'paper_pass_4th', name: 'Paper Pass — 4th Class', amount: 39900, recurring: null },
  { key: 'paper_pass_3rd', name: 'Paper Pass — 3rd Class', amount: 44900, recurring: null },
  { key: 'class_pass_4th', name: 'Class Pass — 4th Class', amount: 69900, recurring: null },
  { key: 'class_pass_3rd', name: 'Class Pass — 3rd Class', amount: 149900, recurring: null },
  { key: 'practice_monthly', name: 'Practice Exam Subscription', amount: 14900, recurring: { interval: 'month' } },
  { key: 'practice_paper_switch', name: 'Practice — switch paper', amount: 4900, recurring: null },
];

for (const p of PRICES) {
  const existing = await stripe.prices.list({ lookup_keys: [p.key], active: true, limit: 1 });
  if (existing.data.length) { console.log(`exists  ${p.key} -> ${existing.data[0].id}`); continue; }
  const product = await stripe.products.create({ name: p.name });
  const price = await stripe.prices.create({
    product: product.id,
    currency: 'cad',
    unit_amount: p.amount,
    lookup_key: p.key,
    transfer_lookup_key: true,
    ...(p.recurring ? { recurring: p.recurring } : {}),
  });
  console.log(`created ${p.key} -> ${price.id}  ($${(p.amount / 100).toFixed(0)} CAD${p.recurring ? '/mo' : ' one-time'})`);
}
console.log('Done. Reminder: corporate_seat is a custom price — add it manually if/when you sell seats.');
