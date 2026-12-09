'use client';
/**
 * Today (founder direction 2026-12-07: the world's simplest LMS). One card: days to the target
 * date, the pace (topics a day to be ready, and today's count against it) and one button to
 * carry on learning. Then the chapters.
 */
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PASS, chapterExamInfo, chapterViews, daysUntil, fmtDate, fmtLong, greeting, nextLesson, studyMinutes, topicPace } from '../model';
import { useCoach } from '../provider';
import { Annunciator, ease } from '../ui';
import { PageHead } from './shell';
import { FormatNote, PaperSwitcher } from './paper-switcher';
import { useAccess } from '../access-context';
import { useTo, usePaper } from '../paper-provider';

const topics = (n: number) => `${n.toLocaleString('en-CA')} topic${n === 1 ? '' : 's'}`;

export function Today() {
  const { chapterTitle, course } = usePaper();
  const to = useTo();
  const { progress, name } = useCoach();
  const access = useAccess();
  const [now] = useState(() => Date.now());
  const v = useMemo(() => {
    const lesson = nextLesson(progress, access.lesson);
    // With every built lesson done, a chapter exam not yet passed is the next step.
    const examCh = lesson ? null : [...course.chapters].sort((a, b) => a.order - b.order).find((c) => {
      const e = chapterExamInfo(progress, c.id);
      return e.ready && (e.best === null || e.best < PASS);
    }) ?? null;
    return { lesson, examCh, chapters: chapterViews(progress), pace: topicPace(progress, now), minutes: studyMinutes(progress, now) };
  }, [progress, now, access]);
  const { lesson, examCh, chapters, pace, minutes } = v;

  const examAt = progress.state.examAt!;
  const days = Math.max(0, daysUntil(examAt, now));
  const target = pace?.perDay ?? 0;
  const done = pace?.learnedToday ?? 0;
  const onTrack = !!pace && pace.left === 0;
  const outOfBuilt = !!pace && pace.available === 0 && !onTrack;

  return (
    <div className="page page-wide">
      <PageHead label={fmtLong(now)} title={`${greeting(now)}${name ? `, ${name}` : ''}.`} right={<span className="mobile-only"><PaperSwitcher compact /></span>} />
      <FormatNote />
      <div className="today-grid">
        <section className="card today-panel" aria-labelledby="pace-h">
          <div className="tp-head">
            <span className="tp-days num">{days}</span>
            <span className="tp-when">
              <span className="tp-what">{days === 1 ? 'day' : 'days'} to your {progress.examBooked ? 'exam' : 'target date'}</span>
              <span className="t-small">{fmtDate(examAt)}</span>
            </span>
          </div>

          <div className="pace">
            <h2 className="pace-title" id="pace-h">
              {target ? <>Learn <b>{topics(target)}</b> a day to be ready</> : 'Every topic learned'}
            </h2>
            <div className="goal-row">
              <span className="goal-num num">{done}<small> of {target} today</small></span>
              {onTrack ? <span className="chip chip-ok"><CheckCircle2 size={15} aria-hidden /> On track</span>
                : <span className="chip chip-plain">{pace?.left ?? 0} to go</span>}
            </div>
            <div className="goal-bar" role="progressbar" aria-label="Topics learned today" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(done, target)}>
              <motion.i className={onTrack ? 'ok' : ''} initial={false} animate={{ width: `${Math.min(100, (100 * done) / Math.max(1, target))}%` }} transition={ease} />
            </div>
            <p className="t-small">
              {outOfBuilt ? `You’ve learned all ${pace!.built} topics built so far. More unlock as chapters are released. ` : ''}
              {minutes ? `${minutes} min studied today.` : ''}
            </p>
          </div>

          {lesson ? (
            <div className="next-up">
              <p className="t-label">{chapterTitle(lesson.lesson.chapterId)} · Lesson {lesson.lesson.order}</p>
              <p className="title">{lesson.lesson.title}</p>
              <Link href={to(`/session?lesson=${lesson.lesson.id}`)} className="btn btn-primary btn-block">{lesson.state === 'new' ? 'Start lesson' : 'Continue lesson'} <ArrowRight size={19} /></Link>
            </div>
          ) : examCh ? (
            <Link href={to(`/chapters/${examCh.id}#exam`)} className="btn btn-primary btn-block">Take the {examCh.title} chapter exam <ArrowRight size={19} /></Link>
          ) : null}
          {!access.course ? (
            <Link href={to('/unlock')} className="row upsell-row">
              <span className="grow">
                <span className="title">{lesson ? 'The first lesson of every chapter is free' : 'You’ve done every free lesson'}</span>
                <span className="sub">Unlock all {course.chapters.length} chapters of {progress.paperId}</span>
              </span>
              <ArrowRight size={19} aria-hidden />
            </Link>
          ) : null}
        </section>

        <section aria-labelledby="ch-h" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="ch-h">Chapters</h2>
          <Annunciator chapters={chapters} nextId={lesson?.lesson.chapterId ?? examCh?.id ?? null} />
        </section>
      </div>
    </div>
  );
}
