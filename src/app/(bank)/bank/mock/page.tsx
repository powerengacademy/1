import ExamPage, { metadata } from '@/app/(app)/exam/page';

/**
 * Bank console → Mock: the timed exam simulator (Cold Read assembly: reserve first,
 * never-seen next, one question per variant family), framed by the bank shell.
 */
export { metadata };
export const dynamic = 'force-dynamic';

type Props = Parameters<typeof ExamPage>[0];

export default function BankExamPage(props: Props) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 lg:px-8 lg:py-10">
      <ExamPage {...(props as object)} />
    </div>
  );
}
