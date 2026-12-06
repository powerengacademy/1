import { redirect } from 'next/navigation';

/** Bank → Review: straight into the due queue (the session shows an empty state when nothing is due). */
export const dynamic = 'force-dynamic';

export default function BankReviewPage() {
  redirect('/bank/session?kind=review');
}
