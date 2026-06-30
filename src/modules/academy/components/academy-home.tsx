import Link from 'next/link';
import { Badge, Button, Card, ProgressBar, SectionHeading } from '@/components/ui';
import { classHomeHref, type EnrolledClass } from '../select';

/**
 * My Academy — the enrolled-classes home, shown when a learner has more than one
 * class (single-class learners pass straight through to their class home). Each
 * card is the entry point into that class.
 */
export function AcademyHome({ classes }: { classes: EnrolledClass[] }) {
  return (
    <section className="flex flex-col gap-8 py-10">
      <SectionHeading
        as="h1"
        eyebrow="My Academy"
        title="Your classes"
        sub="Pick up where you left off, or keep climbing toward your next ticket."
      />
      <ul className="grid gap-5 sm:grid-cols-2">
        {classes.map((c) => (
          <li key={c.classLevel} className="h-full">
            <Card padding="lg" className="flex h-full flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-serif text-h3 font-semibold text-text">{c.title}</h2>
                {c.isActive && (
                  <Badge tone="amber" mono>
                    ACTIVE
                  </Badge>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-label text-text-secondary">
                  <span className="font-mono uppercase tracking-label">Mastery</span>
                  <span className="font-mono text-text">{c.progressPct}%</span>
                </div>
                <ProgressBar value={c.progressPct} label={`${c.title} mastery`} gradient />
              </div>
              {c.examDate && (
                <p className="font-mono text-label uppercase tracking-label text-text-muted">
                  Exam target: {c.examDate}
                </p>
              )}
              <Button asChild className="mt-auto min-h-[44px]">
                <Link href={classHomeHref(c)}>Enter class</Link>
              </Button>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
