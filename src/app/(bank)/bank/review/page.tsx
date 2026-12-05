import ReviewPage, { metadata } from '@/app/(app)/review/page';

/**
 * Bank console → Review: the SM-2 due queue, framed by the bank shell.
 */
export { metadata };
export const dynamic = 'force-dynamic';

export default function BankReviewPage() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 lg:px-8 lg:py-10">
      <ReviewPage />
    </div>
  );
}
