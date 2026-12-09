'use client';
/**
 * The course: every chapter of the paper, its weight on the exam and how far you are.
 * Without a Paper Pass, the first lesson of each chapter is open and the rest is a preview.
 */
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { chapterViews } from '../model';
import { useCoach } from '../provider';
import { useAccess } from '../access-context';
import { usePaper, useTo } from '../paper-provider';
import { FormatNote } from './paper-switcher';
import { PageHead } from './shell';

export function Course() {
  const to = useTo();
  const { course, chapterLessons } = usePaper();
  const { progress } = useCoach();
  const access = useAccess();
  const views = useMemo(() => chapterViews(progress), [progress]);
  const weight = useMemo(() => new Map(course.chapters.map((c) => [c.id, c.weight])), [course]);
  const learned = views.reduce((n, v) => n + v.learned, 0);
  const total = views.reduce((n, v) => n + v.total, 0);

  return (
    <div className="page">
      <PageHead title="Course" label={`${progress.paperId} · ${learned} of ${total} topics learned`} />
      <div className="stack-lg">
        <FormatNote />
        {!access.course ? (
          <Link href={to('/unlock')} className="card row upsell-row">
            <span className="grow">
              <span className="title">The first lesson of every chapter is free</span>
              <span className="sub">A Paper Pass opens all {course.chapters.length} chapters, with their chapter exams</span>
            </span>
            <ChevronRight className="chev" size={20} aria-hidden />
          </Link>
        ) : null}
        <section aria-labelledby="chs-h" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="chs-h">Chapters, with their share of the exam</h2>
          <div className="card rows" style={{ overflow: 'hidden' }}>
            {views.map((v) => {
              const lessons = chapterLessons(v.id);
              const open = lessons.filter((l) => access.lesson(l.id)).length;
              return (
                <Link key={v.id} href={to(`/chapters/${v.id}`)} className="row">
                  <span className="num" style={{ font: '700 15px/1 var(--data)', color: 'var(--ink-3)', width: 26 }}>{String(v.order).padStart(2, '0')}</span>
                  <span className="grow">
                    <span className="title">{v.title}</span>
                    <span className="path-bar" aria-hidden><i style={{ width: `${v.pct}%` }} /></span>
                    <span className="sub">
                      {v.learned} of {v.total} topics · {lessons.length} lesson{lessons.length === 1 ? '' : 's'}
                      {open < lessons.length ? ` (${open} free)` : ''}
                    </span>
                  </span>
                  <span className="chip chip-plain num">{Math.round(100 * (weight.get(v.id) ?? 0))}%</span>
                  <ChevronRight className="chev" size={20} aria-hidden />
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
