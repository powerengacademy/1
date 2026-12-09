import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE } from '@/contracts';
import { absoluteUrl } from '@/modules/marketing';
import { CLASSES, CLASS_LABEL, classInDevelopment, paperList, papersOfClass } from '@/modules/papers';
import { liveStats } from '@/modules/site/data';
import { NotifyForm } from '@/modules/site/components/notify-form';

export const revalidate = 3600;

const DESCRIPTION = 'Every power engineering paper from 4th Class to 1st: chapters, exam weights, lessons and question counts for 4A, 4B, 3A1, 3A2, 3B1 and 3B2.';
export const metadata: Metadata = {
  title: 'Courses: every paper, 4th to 1st Class',
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl('/courses') },
  openGraph: { title: `Courses · ${SITE.name}`, description: DESCRIPTION, url: absoluteUrl('/courses'), type: 'website' },
};

const ANCHOR: Record<string, string> = { '4th': 'fourth-class', '3rd': 'third-class', '2nd': 'second-class', '1st': 'first-class' };

export default async function Courses() {
  const stats = new Map((await liveStats()).map((s) => [s.code, s]));
  return (
    <div className="site-wrap">
      <header className="site-sec-head" style={{ paddingTop: 56, marginBottom: 40 }}>
        <p className="site-eyebrow">Courses</p>
        <h1 className="site-h1" style={{ fontSize: 'clamp(42px, 7vw, 72px)' }}>Every paper, 4th Class to 1st.</h1>
        <p className="site-lede">Each paper has its exam bank and its course. Open any paper free: the first lesson of every chapter and a 20-question sample mock.</p>
      </header>
      {CLASSES.map((c) => (
        <section key={c} id={ANCHOR[c]} className="cat-class" aria-labelledby={`h-${c}`}>
          <h2 className="site-h3" id={`h-${c}`}>{CLASS_LABEL[c]}</h2>
          {classInDevelopment(c) ? (
            <div className="card cat-dev">
              <p className="t-body"><b>{paperList(c)}</b> are in development. Leave your email and we’ll tell you when {CLASS_LABEL[c]} opens.</p>
              <NotifyForm source={`notify-${ANCHOR[c]}`} label="Tell me" />
            </div>
          ) : (
            <div className="cat-papers">
              {papersOfClass(c).map((p) => {
                const s = stats.get(p.code);
                return s ? (
                  <Link key={p.code} href={`/courses/${p.code.toLowerCase()}`} className="card cat-paper">
                    <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="cat-code">{p.code}</span>
                      {s.format === 'native' ? <span className="chip chip-act">Rebuilt</span> : null}
                    </span>
                    <span className="t-body" style={{ fontWeight: 600 }}>{p.subject}</span>
                    <span className="cat-meta">{s.chapters.length} chapters · {s.lessons} lessons · {s.questions.toLocaleString('en-CA')} questions</span>
                  </Link>
                ) : (
                  <div key={p.code} className="card cat-paper" aria-disabled="true" style={{ opacity: 0.62 }}>
                    <span className="cat-code">{p.code}</span>
                    <span className="t-body">In development</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
