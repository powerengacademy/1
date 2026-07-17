import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, SectionHeading } from '@/components/ui';
import { getLearningOverview } from '@/modules/learning/data';
import { getProfile } from '@/modules/auth';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { PassReportCard } from '@/modules/growth/components/pass-report-card';
import { SITE } from '@/contracts';
import { CertificatePrintButton } from './print-button';

export const metadata: Metadata = {
  title: 'Exam-ready certificate',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

/**
 * The finish line. When the learner is exam-ready (every objective solid + the required
 * timed mocks passed), this is their Certificate of Exam Preparation — printable — plus the
 * bridge to sitting the real provincial/SOPEEC exam and the pass-report capture (the
 * north-star). Before that, it shows the honest path to earning it.
 */
export default async function CertificatePage() {
  const [overview, profile] = await Promise.all([getLearningOverview(), getProfile()]);
  const r = overview.readiness;
  const name = profile?.firstName?.trim() || 'Power Engineer';
  const className = overview.course?.title
    ? overview.course.title
    : profile?.targetClass
      ? `${profile.targetClass} Class`
      : 'your class';
  const paperSuffix = overview.focusedPaperCode ? ` · Paper ${overview.focusedPaperCode}` : '';
  // The certificate is dated in the learner's own calendar (UTC until synced).
  const today = todayInTimeZone(resolveUserTimeZone(profile?.timezone));

  if (!r.ready) {
    const mocksLeft = Math.max(0, r.requiredMocks - r.qualifyingMocks);
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-10">
        <SectionHeading
          eyebrow="Your certificate"
          title="The finish line — not yet"
          sub="Your Exam-Ready Certificate unlocks when every objective is solid AND your timed mocks confirm it. Here is exactly what is left."
        />
        <Card padding="lg" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-label uppercase tracking-label text-text-muted">Readiness</span>
            <span className="font-mono text-readout font-bold text-accent">{r.score}%</span>
          </div>
          <ul className="flex flex-col gap-2 text-body text-text-secondary">
            <li>
              {r.noHoles
                ? '✓ Every objective is above the line — no holes.'
                : `${r.whatsLeft.length} objective${r.whatsLeft.length === 1 ? '' : 's'} still below 65% — close the heaviest first.`}
            </li>
            <li>
              {mocksLeft === 0
                ? '✓ Timed mocks passed.'
                : `${mocksLeft} more timed mock${mocksLeft === 1 ? '' : 's'} at 85%+ to prove it under the clock.`}
            </li>
          </ul>
          <Button asChild>
            <Link href="/learn">Back to your path →</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 py-10">
      <SectionHeading eyebrow="Exam-ready" title="You did it." sub="Every objective solid, your timed mocks passed. Here is your certificate." />

      {/* The certificate — print-friendly (a clean bordered card). */}
      <Card padding="lg" className="flex flex-col items-center gap-4 border-2 border-accent text-center">
        <span className="font-mono text-label uppercase tracking-label text-accent">
          Certificate of Exam Preparation
        </span>
        <p className="text-body text-text-secondary">This certifies that</p>
        <p className="font-serif text-display-2 font-bold text-text">{name}</p>
        <p className="max-w-prose text-body text-text-secondary">
          has completed Power Eng Academy&rsquo;s preparation program for{' '}
          <span className="font-semibold text-text">
            {className}
            {paperSuffix}
          </span>{' '}
          — clearing every objective above mastery and passing {r.qualifyingMocks} timed mock exam
          {r.qualifyingMocks === 1 ? '' : 's'} at 85% or higher.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-label text-text-muted">
          <span>Readiness {r.score}%</span>
          <span>Issued {today}</span>
        </div>
        <Badge tone="neutral">{SITE.notAffiliatedDisclaimer}</Badge>
        <div className="pt-2 print:hidden">
          <CertificatePrintButton />
        </div>
      </Card>

      {/* Bridge to the real exam. */}
      <Card padding="lg" className="flex flex-col gap-3 print:hidden">
        <h2 className="font-serif text-h4 font-semibold text-text">Now sit the real exam</h2>
        <p className="text-body text-text-secondary">
          This certificate reflects your readiness here — it is not the official ticket. Book your{' '}
          {className} exam with your provincial regulator (e.g. ABSA in Alberta, TSSA in Ontario,
          or your jurisdiction&rsquo;s authority). Keep your reviews sharp until exam day so what you
          proved here holds.
        </p>
        <Button asChild variant="ghost">
          <Link href="/review">Keep sharp with reviews →</Link>
        </Button>
      </Card>

      {/* North-star: capture the real outcome when they write it. */}
      <PassReportCard
        defaultClassLevel={profile?.targetClass ?? undefined}
        defaultExamDate={profile?.examDate ?? undefined}
      />
    </div>
  );
}
