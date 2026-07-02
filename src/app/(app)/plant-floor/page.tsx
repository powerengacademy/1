import type { Metadata } from 'next';
import Link from 'next/link';
import { EmailCaptureForm } from '@/modules/marketing/email-capture-form';

export const metadata: Metadata = { title: 'The Plant Floor' };
export const dynamic = 'force-dynamic';

/** The three doors — split from the standing description; open loops the
 *  visitor can anticipate. No fabricated numbers, no launch dates. */
const DOORS = [
  {
    label: 'Q&A with the Chief',
    desc: "The best questions and the Chief's answers become a searchable knowledge base.",
  },
  {
    label: 'Exam-sprint cohorts',
    desc: 'Learners writing the same paper on the same sitting date, with a shared countdown.',
  },
  {
    label: 'Office hours & check-ins',
    desc: 'Weekly office hours with the Chief, plus accountability check-ins.',
  },
] as const;

/**
 * The Plant Floor — a bespoke LOCKED ROOM (Direction A), not a generic
 * coming-soon: an honest in-the-forge stamp, the three door plates, and one
 * real action — the source-tagged notify capture.
 */
export default function PlantFloorPage() {
  return (
    <section className="py-8">
      <div className="relative overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-16 h-[40vh] w-[40vh] rounded-full bg-accent/12 blur-[120px]"
        />
        <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center lg:p-12">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-mono text-micro uppercase tracking-label text-on-iron">
                <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                In the forge — soon
              </span>
              <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
                <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
                Community — The Plant Floor
              </p>
            </div>
            <h1 className="mt-5 max-w-[20ch] font-serif text-display-2 font-semibold leading-tight text-on-iron [text-wrap:balance]">
              The Plant Floor opens{' '}
              <em className="not-italic text-accent-bright">as the class fills</em>.
            </h1>
            <p className="mt-3 max-w-[52ch] text-body-lg text-on-iron-muted">
              Not a cold forum — a working floor, run the way a good plant runs.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {DOORS.map((door) => (
                <div key={door.label} className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-4">
                  <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                    {door.label}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-on-iron">{door.desc}</p>
                </div>
              ))}
            </div>
          </div>
          {/* THE one action — a raised paper dock (thumb zone on mobile). */}
          <div className="rounded-xl bg-surface-1 p-5 text-text shadow-lg">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-text-muted">
              Be first through the door
            </h2>
            <EmailCaptureForm source="plant-floor" ctaLabel="Notify me" className="mt-3" />
            <p className="mt-1 font-mono text-xs leading-relaxed text-text-secondary">
              We&apos;ll email you the day the doors open.
            </p>
            <Link
              href="/learn"
              className="mt-3 inline-flex min-h-[44px] items-center font-medium text-accent underline underline-offset-4"
            >
              Back to your rounds →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
