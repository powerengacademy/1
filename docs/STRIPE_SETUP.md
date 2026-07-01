# Stripe setup — the one thing the founder provides for payments

> The app resolves the live Stripe **Price** by its **`lookup_key`** at checkout time. You never paste price IDs into code or env. You create a Price in the Stripe dashboard, set its `lookup_key` to the exact string below, and the app finds it. This file is the complete checklist.

## 1. Three secrets in `.env.local` (and in Vercel project env for production)

```
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...   (or pk_test_... while testing)
STRIPE_SECRET_KEY=sk_live_...                    (or sk_test_...)
STRIPE_WEBHOOK_SECRET=whsec_...                  (from the webhook endpoint you create in step 3)
```

## 2. Create these Prices (Products → Add product → add a Price → set its `lookup_key`)

All prices in **CAD**. Currency must match across a Checkout Session.

| Product (name it anything) | Price `lookup_key` | Amount | Billing |
|---|---|---|---|
| Paper Pass — 4th class | `paper_pass_4th` | **$399** | One-time |
| Paper Pass — 3rd class | `paper_pass_3rd` | **$449** | One-time |
| Class Pass — 4th class | `class_pass_4th` | **$699** | One-time |
| Class Pass — 3rd class | `class_pass_3rd` | **$1,499** | One-time |
| Practice Exam Subscription | `practice_monthly` | **$149** | Monthly |
| Teams (per seat) | `corporate_seat` | your volume price | Yearly |

The **Practice Exam Subscription** (`practice_monthly`) is product #2: the question bank + practice exams + simulator only — no guided lessons, no tutor. It's enforced server-side (its own `practice` tier + RLS), not just on the pricing page.

**Paper Pass note:** every 4th-class paper (4A, 4B) is $399 → one shared Price. Every 3rd-class paper (3A1/3A2/3B1/3B2) is $449 → one shared Price. The *specific* paper the engineer bought is recorded in checkout metadata and used to grant access to that paper only.

**Class Pass note:** Class Pass prices differ by class ($699 for 4th, $1,499 for 3rd). Stripe needs one Price per amount, so each class has its own key — `class_pass_4th` ($699) and `class_pass_3rd` ($1,499). Create both. The Class Pass grants the whole class (every paper in it); the Paper Pass grants exactly one paper.

To set a `lookup_key` you can use the dashboard (Price → ⋯ → Edit → Advanced) or the API:
```
stripe prices create --unit-amount 39900 --currency cad \
  --product <PRODUCT_ID> --lookup-key paper_pass_4th
```

## 3. Webhook endpoint

In Stripe → Developers → Webhooks → Add endpoint:
- URL: `https://powerengacademy.com/api/stripe/webhook`
- Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
- Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

## 4. Verify

With the env set, `isStripeConfigured()` returns true and `/api/stripe/checkout` builds a session. A test purchase in Stripe test mode should fire the webhook → grant the entitlement → unlock content. (E2E entitlement seeding for tests: `scripts/seed-e2e-entitlement.mjs`.)

> Nothing about prices is hardcoded in shipped copy — display prices come from `src/contracts/constants.ts` (`PRICES_CAD`). If you change a price, update it there and in Stripe so checkout and the page agree.
