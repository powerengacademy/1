import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { PRICES_CAD, SITE } from '@/contracts';
import { JsonLd, absoluteUrl, faqPageJsonLd, organizationJsonLd, websiteJsonLd } from '@/modules/marketing';
import { liveStats, sampleQuestion } from '@/modules/site/data';
import { HOME_FAQ } from '@/modules/site/faq';
import { BoardLegend, PaperBoard } from '@/modules/site/components/paper-board';
import { TryQuestion } from '@/modules/site/components/try-question';
import { START_FREE } from '@/modules/site/components/chrome';

export const revalidate = 3600;

const DESCRIPTION = 'An exam bank and a full course for every 4th and 3rd Class power engineering paper. Mock exams weighted by chapter, lessons that teach the book, wrong answers brought back until they stick.';

export const metadata: Metadata = {
  title: { absolute: `${SITE.name} · Power engineering exam bank and courses` },
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl('/') },
  openGraph: { title: `${SITE.name} · Exam bank and courses`, description: DESCRIPTION, url: absoluteUrl('/'), siteName: SITE.name, type: 'website' },
};

export default async function Home() {
  const [stats, sample] = await Promise.all([liveStats(), sampleQuestion('3A2')]);
  const total = stats.reduce((n, s) => n + s.questions, 0).toLocaleString('en-CA');
  const a2 = stats.find((s) => s.code === '3A2');
  const passFrom = Math.min(PRICES_CAD.PAPER_PASS['4th'], PRICES_CAD.PAPER_PASS['3rd']);

  return (
    <>
      <JsonLd data={[organizationJsonLd(), websiteJsonLd(), faqPageJsonLd(HOME_FAQ.map((f) => ({ question: f.q, answer: f.a })))]} />

      <section className="site-wrap site-hero" aria-labelledby="hero-h">
        <div className="site-hero-copy">
          <p className="site-eyebrow">Power engineering certificates · 4th to 1st Class</p>
          <h1 className="site-h1" id="hero-h">Practise the paper. Learn the book.</h1>
          <p className="site-lede">{total} exam-style questions and a full course for every 4th and 3rd Class paper. 2nd and 1st Class are in development.</p>
          <div className="site-ctas">
            <Link href={START_FREE} className="btn btn-primary">Start free <ArrowRight size={19} aria-hidden /></Link>
            <Link href="/courses" className="btn btn-quiet">See the papers</Link>
          </div>
          <p className="t-small">Free: the first lesson of every chapter, and a 20-question sample mock for each paper.</p>
        </div>
        <div>
          <PaperBoard stats={stats} />
          <BoardLegend />
        </div>
      </section>

      <section className="site-wrap site-sec" aria-labelledby="duo-h">
        <div className="site-sec-head">
          <p className="site-eyebrow">Two ways to prepare</p>
          <h2 className="site-h2" id="duo-h">Practise with the bank, or learn it all with the course.</h2>
        </div>
        <div className="site-duo">
          <article className="card prod" aria-labelledby="bank-h">
            <p className="t-label">Exam bank</p>
            <h3 className="site-h3" id="bank-h">Every question for your paper, and the mocks</h3>
            <p className="prod-price"><b>${PRICES_CAD.PRACTICE_MONTHLY}</b><span>a month, or ${PRICES_CAD.PRACTICE_QUARTERLY} for 3 months</span></p>
            <ul className="unlock-list">
              {['Mock exams weighted by chapter, as many as you like', 'Practice by chapter, least-seen questions first', 'Every wrong answer back in Review until it sticks', 'One paper at a time; switch papers free'].map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}
            </ul>
            <div className="prod-foot">
              <Link href={START_FREE} className="btn btn-primary btn-block">Try the free sample mock</Link>
            </div>
          </article>
          <article className="card prod" aria-labelledby="course-h">
            <p className="t-label">Course · Paper Pass</p>
            <h3 className="site-h3" id="course-h">The whole book, taught and checked, plus the bank</h3>
            <p className="prod-price"><b>${passFrom}</b><span>one time, from; until you pass</span></p>
            <ul className="unlock-list">
              {['Short lessons that teach every topic, in book order', 'A question straight after each topic', 'A chapter exam to close each chapter', 'Everything in the exam bank'].map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}
            </ul>
            <div className="prod-foot">
              <Link href={START_FREE} className="btn btn-quiet btn-block">Start the free lessons</Link>
              <p className="t-small">3A2 is rebuilt point by point; the other papers teach from our earlier lessons while they’re rebuilt.</p>
            </div>
          </article>
        </div>
      </section>

      {sample ? (
        <section className="site-wrap site-sec site-try" aria-labelledby="try-h">
          <div className="site-sec-head">
            <p className="site-eyebrow">Try one</p>
            <h2 className="site-h2" id="try-h">A question from the 3A2 sample mock.</h2>
            <p className="site-lede">Every question explains its answer. The ones you miss come back the next day, then 3 days later, then a week, until you’ve had them right three times running.</p>
          </div>
          <TryQuestion q={sample} cta={START_FREE} />
        </section>
      ) : null}

      {a2 ? (
        <section className="site-wrap site-sec" aria-labelledby="mock-h">
          <div className="site-sec-head">
            <p className="site-eyebrow">The mock exam</p>
            <h2 className="site-h2" id="mock-h">Built like the paper, and honest about what it measures.</h2>
          </div>
          <div className="card site-mock">
            <p className="t-label">3A2: {a2.chapters.length} chapters, each at its share of the 100 marks</p>
            <div className="paper" role="img" aria-label={a2.chapters.map((c) => `${c.title} ${Math.round(c.weight * 100)}`).join(', ')}>
              {a2.chapters.map((c) => <i key={c.id} className="on" style={{ flexGrow: c.weight }} title={`${c.title}: ${Math.round(c.weight * 100)}`} />)}
            </div>
            <dl className="site-facts">
              <div><dt>100</dt><dd>questions, chapters weighted by their marks</dd></div>
              <div><dt>180 min</dt><dd>on the clock, which keeps running if you leave</dd></div>
              <div><dt>65%</dt><dd>passes. No answers until you submit</dd></div>
              <div><dt>0</dt><dd>effect on your course progress. A mock measures; it never teaches or unteaches</dd></div>
            </dl>
          </div>
        </section>
      ) : null}

      <section className="site-wrap site-sec" aria-labelledby="faq-h">
        <div className="site-sec-head">
          <h2 className="site-h2" id="faq-h">Questions</h2>
        </div>
        <div className="faq">
          {HOME_FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q} <ChevronDown size={20} aria-hidden /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="site-wrap site-sec" aria-labelledby="end-h">
        <div className="card card-pad" style={{ display: 'grid', gap: 16, padding: 28 }}>
          <h2 className="site-h2" id="end-h">Open your paper.</h2>
          <p className="site-lede">Make an account, pick your paper and set your exam date. The first lesson of every chapter is waiting.</p>
          <div className="site-ctas"><Link href={START_FREE} className="btn btn-primary">Start free <ArrowRight size={19} aria-hidden /></Link></div>
        </div>
      </section>
    </>
  );
}
