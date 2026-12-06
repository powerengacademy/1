import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { toPublicQuestions } from '@/modules/practice';
import { seededRng } from '@/modules/practice/exposure';
import { servingOptionOrder } from '@/lib/option-order';
import { loadBankContext } from '@/modules/bank/context';
import { computeReading } from '@/modules/bank/reading';
import { buildSet, type SetKind } from '@/modules/bank/sets';
import { SessionRunner, type SessionItem } from '@/components/logsheet/bank/session-runner';

export const metadata: Metadata = { title: 'Set · Question bank', robots: { index: false } };
export const dynamic = 'force-dynamic';

const KINDS: SetKind[] = ['first', 'today', 'section', 'mixed', 'review'];

/**
 * A SET: built server-side (fresh-first, reviews folded in, the answer key never
 * sent), then run by the focused SessionRunner. ?kind=first|today|section|mixed|review,
 * ?section=<id> for a section drill.
 */
export default async function BankSessionPage({
  searchParams,
}: {
  searchParams?: { kind?: string; section?: string; n?: string };
}) {
  const kind = (KINDS as string[]).includes(searchParams?.kind ?? '') ? (searchParams!.kind as SetKind) : 'today';
  const ctx = await loadBankContext();
  if (!ctx) redirect('/bank');

  const nowMs = Date.now();
  const reading = computeReading(ctx.sections, ctx.attempts, { asOfMs: nowMs });
  const serveKey = globalThis.crypto.randomUUID();
  const sectionId = typeof searchParams?.section === 'string' ? searchParams.section : undefined;

  const set = buildSet(
    kind,
    {
      sections: ctx.sections,
      estimates: reading.sections,
      due: ctx.due.map((d) => d.questionId),
      userId: ctx.userId,
      exposure: ctx.exposure.map,
      nowMs,
      rng: seededRng(serveKey),
    },
    { sectionId, size: kind === 'today' && searchParams?.n ? Number(searchParams.n) || undefined : undefined },
  );

  const publicQs = toPublicQuestions(set.map((s) => s.question));
  const items: SessionItem[] = set.map((s, i) => ({
    question: publicQs[i]!,
    order: servingOptionOrder(s.question, serveKey),
    sectionId: s.sectionId,
    sectionTitle: s.sectionTitle,
    review: s.review,
  }));

  const sectionTitle = ctx.sections.find((s) => s.id === sectionId)?.title;
  const title =
    kind === 'first'
      ? `First reading · Paper ${ctx.paperCode}`
      : kind === 'today'
        ? "Today's set"
        : kind === 'section'
          ? (sectionTitle ?? 'Section drill')
          : kind === 'review'
            ? 'Review'
            : `Mixed set · Paper ${ctx.paperCode}`;
  const againHref = `/bank/session?kind=${kind}${sectionId ? `&section=${encodeURIComponent(sectionId)}` : ''}`;

  return (
    <SessionRunner
      key={serveKey}
      title={title}
      items={items}
      deferFeedback={kind === 'first'}
      againHref={againHref}
      emptyMessage={
        kind === 'review'
          ? 'Nothing is due for review. Questions you miss come back here on a spaced schedule.'
          : undefined
      }
    />
  );
}
