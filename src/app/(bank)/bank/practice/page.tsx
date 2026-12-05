import PracticePage, { metadata } from '@/app/(app)/practice/page';

/**
 * Bank console → Practice. The same adaptive engine as /practice (Cold Read memory,
 * per-serving option order, weak-first ZPD), framed by the bank shell.
 */
export { metadata };
export const dynamic = 'force-dynamic';

type Props = Parameters<typeof PracticePage>[0];

export default function BankPracticePage(props: Props) {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 lg:px-8 lg:py-10">
      <PracticePage {...(props as object)} />
    </div>
  );
}
