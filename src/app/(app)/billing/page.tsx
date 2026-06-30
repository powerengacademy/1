import { redirect } from 'next/navigation';

/**
 * Legacy /billing has been retired — /account now owns plan, course access, and
 * the Stripe portal (and renders friendly course names, not raw courseId UUIDs).
 * Anything still pointing here (old bookmarks, the previous Stripe success URL) is
 * forwarded to /account, preserving any ?checkout=success|cancelled query so the
 * post-checkout acknowledgement still shows. Page-level redirect matches this
 * codebase's convention (redirect() in a route component, no next.config block).
 */
export default function BillingPage({
  searchParams,
}: {
  searchParams?: { checkout?: string };
}) {
  const checkout = searchParams?.checkout;
  redirect(checkout ? `/account?checkout=${encodeURIComponent(checkout)}` : '/account');
}
