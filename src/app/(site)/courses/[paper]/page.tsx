import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BANK_UPGRADE_CREDIT, PRICES_CAD, SITE } from '@/contracts';
import { JsonLd, absoluteUrl } from '@/modules/marketing';
import { CLASS_LABEL, PAPERS } from '@/modules/papers';
import { paperStats } from '@/modules/site/data';

export const revalidate = 3600;

/** The old per-class course pages (/courses/third-class) now live on the catalog. */
const OLD_CLASS_PAGES: Record<string, string> = { 'fourth-class': 'fourth-class', 'third-class': 'third-class' };

export function generateStaticParams() {
  return PAPERS.filter((p) => p.status !== 'development').map((p) => ({ paper: p.code.toLowerCase() }));
}

export async function generateMetadata({ params }: { params: { paper: string } }): Promise<Metadata> {
  const s = await paperStats(params.paper);
  if (!s) return { title: 'Paper not found' };
  const description = `${s.code}, ${s.subject}: ${s.chapters.length} chapters, ${s.lessons} lessons and ${s.questions.toLocaleString('en-CA')} exam-style questions, with mock exams weighted by chapter.`;
  const url = absoluteUrl(`/courses/${s.code.toLowerCase()}`);
  return { title: `${s.code} ${s.subject}: exam bank and course`, description, alternates: { canonical: url }, openGraph: { title: `${s.code} · ${SITE.name}`, description, url, type: 'website' } };
}

export default async function PaperPage({ params }: { params: { paper: string } }) {
  if (OLD_CLASS_PAGES[params.paper]) permanentRedirect(`/courses#${OLD_CLASS_PAGES[params.paper]}`);
  if (params.paper !== params.paper.toLowerCase()) permanentRedirect(`/courses/${params.paper.toLowerCase()}`);
  const s = await paperStats(params.paper);
  if (!s) notFound();
  const app = `/app/${s.code.toLowerCase()}`;
  const start = `/coach/sign-in?mode=create&next=${encodeURIComponent(app)}`;
  const unlock = `/coach/sign-in?mode=create&next=${encodeURIComponent(`${app}/unlock`)}`;
  const pass = PRICES_CAD.PAPER_PASS[s.classLevel as keyof typeof PRICES_CAD.PAPER_PASS];
  const maxW = Math.max(...s.chapters.map((c) => c.weight));

  return (
    <div className="site-wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Course', name: `${s.code} ${s.subject}`,
        description: `${CLASS_LABEL[s.classLevel]} power engineering, paper ${s.code}: lessons, exam bank and mock exams.`,
        provider: { '@type': 'Organization', name: SITE.name, sameAs: absoluteUrl('/') },
        offers: [
          { '@type': 'Offer', category: 'Exam bank', price: PRICES_CAD.PRACTICE_MONTHLY, priceCurrency: 'CAD' },
          { '@type': 'Offer', category: 'Paper Pass', price: pass, priceCurrency: 'CAD' },
        ],
      }} />
      <div style={{ paddingTop: 28 }}>
        <Link href="/courses" className="btn-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', marginLeft: -6 }}><ArrowLeft size={18} aria-hidden /> Courses</Link>
      </div>
      <header className="site-sec-head" style={{ paddingTop: 18 }}>
        <p className="site-eyebrow">{CLASS_LABEL[s.classLevel]} · paper {s.code}</p>
        <h1 className="site-h1" style={{ fontSize: 'clamp(44px, 7vw, 76px)' }}>{s.code}: {s.subject}</h1>
        <p className="site-lede">
          {s.format === 'native'
            ? 'Rebuilt point by point: every topic in the book taught in short steps and checked straight away.'
            : 'Taught from our earlier lessons and question bank while it is rebuilt point by point.'}
        </p>
        <div className="site-ctas" style={{ marginTop: 6 }}>
          <Link href={start} className="btn btn-primary">Open {s.code} free <ArrowRight size={19} aria-hidden /></Link>
          <a href="#plans" className="btn btn-quiet">Plans and prices</a>
        </div>
      </header>

      <dl className="pp-stats">
        {[[s.chapters.length, 'chapters'], [s.lessons, 'lessons'], [s.topics.toLocaleString('en-CA'), 'topics taught'], [s.questions.toLocaleString('en-CA'), 'questions']].map(([n, l]) => (
          <div key={l} className="card"><dt>{n}</dt><dd>{l}</dd></div>
        ))}
      </dl>

      <section className="site-sec" aria-labelledby="ch-h" style={{ paddingTop: 56 }}>
        <div className="site-sec-head">
          <h2 className="site-h2" id="ch-h">The chapters, by their share of the exam</h2>
          <p className="site-lede">A mock draws its 100 questions in these shares. The first lesson of every chapter is free.</p>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {s.chapters.map((c) => (
            <div key={c.id} className="pp-ch">
              <span className="num">{String(c.order).padStart(2, '0')}</span>
              <span className="t">{c.title}</span>
              <span className="w">{Math.round(c.weight * 100)}%</span>
              <span className="bar" aria-hidden><i style={{ width: `${(100 * c.weight) / maxW}%` }} /></span>
              <span className="sub">{c.lessons} lessons · {c.questions.toLocaleString('en-CA')} questions{c.freeLesson ? ` · Free: ${c.freeLesson}` : ''}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="site-sec" id="plans" aria-labelledby="plans-h" style={{ paddingTop: 56, scrollMarginTop: 80 }}>
        <div className="site-sec-head"><h2 className="site-h2" id="plans-h">Plans for {s.code}</h2></div>
        <div className="site-duo">
          <article className="card prod" aria-labelledby="pb-h">
            <p className="t-label">Exam bank</p>
            <h3 className="site-h3" id="pb-h">Practise {s.code}</h3>
            <p className="prod-price"><b>${PRICES_CAD.PRACTICE_MONTHLY}</b><span>a month, or ${PRICES_CAD.PRACTICE_QUARTERLY} for 3 months</span></p>
            <ul className="unlock-list">
              {[`All ${s.questions.toLocaleString('en-CA')} questions`, 'Mock exams weighted by chapter, fresh every time', 'Practice by chapter', 'Wrong answers back in Review until they stick'].map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}
            </ul>
            <div className="prod-foot"><Link href={unlock} className="btn btn-primary btn-block">Get the exam bank</Link><p className="t-small">Cancel any time. Switch papers free.</p></div>
          </article>
          <article className="card prod" aria-labelledby="pc-h">
            <p className="t-label">Course · Paper Pass</p>
            <h3 className="site-h3" id="pc-h">Learn {s.code}, start to finish</h3>
            <p className="prod-price"><b>${pass}</b><span>one time, until you pass</span></p>
            <ul className="unlock-list">
              {[`All ${s.lessons} lessons, ${s.topics.toLocaleString('en-CA')} topics`, 'A chapter exam for each chapter', 'Everything in the exam bank', 'No subscription'].map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}
            </ul>
            <div className="prod-foot"><Link href={unlock} className="btn btn-primary btn-block">Get the Paper Pass</Link><p className="t-small">Paid for the exam bank in the last {BANK_UPGRADE_CREDIT.WINDOW_DAYS} days? Up to ${BANK_UPGRADE_CREDIT.CAP_CAD} of it comes off.</p></div>
          </article>
        </div>
      </section>
    </div>
  );
}
