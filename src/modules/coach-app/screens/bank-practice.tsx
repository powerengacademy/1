'use client';
/**
 * Exam-bank practice: a set of questions from anywhere in a chapter, learned or not. Wrong
 * answers go to Review like any other; nothing here moves course progress on topics you
 * haven't learned in a lesson.
 */
import Link from 'next/link';
import { ChevronRight, Lock } from 'lucide-react';
import { useMemo } from 'react';
import { practiceQuestions } from '../model';
import { useCoach } from '../provider';
import { useAccess } from '../access-context';
import { usePaper, useTo } from '../paper-provider';
import { BANK_SET } from './session';

export function BankPractice() {
  const to = useTo();
  const { course } = usePaper();
  const { progress } = useCoach();
  const access = useAccess();
  const chapters = useMemo(() => [...course.chapters].sort((a, b) => a.order - b.order).map((c) => ({
    c, n: access.bank ? practiceQuestions(progress, c.id, { all: true }).length : 0,
  })), [course, progress, access.bank]);

  return (
    <section aria-labelledby="bp-h" style={{ display: 'grid', gap: 10 }}>
      <h2 className="t-label" id="bp-h">Practice by chapter</h2>
      {access.bank ? (
        <div className="card rows" style={{ overflow: 'hidden' }}>
          {chapters.filter(({ n }) => n > 0).map(({ c, n }) => (
            <Link key={c.id} href={to(`/session?practice=${c.id}&all=1`)} className="row">
              <span className="num" style={{ font: '700 15px/1 var(--data)', color: 'var(--ink-3)', width: 26 }}>{String(c.order).padStart(2, '0')}</span>
              <span className="grow"><span className="title">{c.title}</span><span className="sub">{n.toLocaleString('en-CA')} questions · {Math.min(BANK_SET, n)} a set, least seen first</span></span>
              <ChevronRight className="chev" size={20} aria-hidden />
            </Link>
          ))}
        </div>
      ) : (
        <Link href={to('/unlock')} className="card row" style={{ overflow: 'hidden' }}>
          <Lock size={18} color="var(--ink-3)" aria-hidden />
          <span className="grow"><span className="title">Every question, chapter by chapter</span><span className="sub">{course.questions.length.toLocaleString('en-CA')} questions in the exam bank</span></span>
          <ChevronRight className="chev" size={20} aria-hidden />
        </Link>
      )}
    </section>
  );
}
