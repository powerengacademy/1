import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { isStripeConfigured } from '@/modules/payments/stripe';
import {
  createBillingPortalSession,
  BillingPortalError,
} from '@/modules/payments/portal';

/**
 * POST /api/stripe/portal — create a Stripe Billing Portal session for the
 * signed-in user and return its hosted URL for client-side redirect. The portal
 * is the STANDARD, safe cancel path: Stripe hosts the UI; any cancellation flows
 * back through our existing webhook, so this route does NOT touch entitlement
 * enforcement or grant access.
 *
 * Guarded so empty/no-key environments degrade gracefully:
 *  - Stripe unconfigured        -> 503 with a clear "billing isn't configured" message.
 *  - Not signed in              -> 401.
 *  - No Stripe customer on file -> 409 with a "nothing to manage yet" message.
 * Stripe is touched lazily (never at build time).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Billing isn't configured yet. Please try again later." },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: 'You must be signed in to manage billing.' },
      { status: 401 },
    );
  }

  // Find the user's Stripe customer id (their own row, under RLS).
  // See note in modules/payments/data.ts: filtered queries mis-infer to `never`
  // under postgrest-js 2.108, so we re-apply the generated Row type.
  const { data: subData } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .not('stripe_customer_id', 'is', null)
    .limit(1)
    .maybeSingle();
  const sub = subData as Database['public']['Tables']['subscriptions']['Row'] | null;

  if (!sub?.stripe_customer_id) {
    return NextResponse.json(
      { error: 'No active billing to manage yet. Choose a plan to get started.' },
      { status: 409 },
    );
  }

  const origin = req.nextUrl.origin;
  // The bank's account page asks to come back to itself; anything else -> /account.
  const body = (await req.json().catch(() => null)) as { returnTo?: unknown } | null;
  const returnPath = body?.returnTo === 'bank' ? '/bank/account' : '/account';

  try {
    const { url } = await createBillingPortalSession({
      customerId: sub.stripe_customer_id,
      returnUrl: `${origin}${returnPath}`,
    });
    return NextResponse.json({ url });
  } catch (err) {
    if (err instanceof BillingPortalError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('[stripe/portal] failed to create portal session', err);
    return NextResponse.json({ error: 'Could not open the billing portal.' }, { status: 500 });
  }
}
