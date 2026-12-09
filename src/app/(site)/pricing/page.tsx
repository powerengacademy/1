import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { BANK_UPGRADE_CREDIT, PRICES_CAD, SITE } from '@/contracts';
import { absoluteUrl } from '@/modules/marketing';
import { START_FREE } from '@/modules/site/components/chrome';

export const revalidate = 3600;

const DESCRIPTION = `The exam bank is $${PRICES_CAD.PRACTICE_MONTHLY} a month or $${PRICES_CAD.PRACTICE_QUARTERLY} for 3 months. A Paper Pass, the course plus the bank, is a single payment from $${PRICES_CAD.PAPER_PASS['4th']}. Start free.`;
export const metadata: Metadata = {
  title: 'Pricing',
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl('/pricing') },
  openGraph: { title: `Pricing · ${SITE.name}`, description: DESCRIPTION, url: absoluteUrl('/pricing'), type: 'website' },
};

export default function Pricing() {
  return (
    <div className="site-wrap">
      <header className="site-sec-head" style={{ paddingTop: 56, marginBottom: 36 }}>
        <p className="site-eyebrow">Pricing, in Canadian dollars</p>
        <h1 className="site-h1" style={{ fontSize: 'clamp(42px, 7vw, 72px)' }}>Pay for the paper you’re writing.</h1>
        <p className="site-lede">Every paper opens free: the first lesson of every chapter and a 20-question sample mock. Buy when you know it works for you.</p>
      </header>

      <div className="site-duo">
        <article className="card prod" aria-labelledby="b-h">
          <p className="t-label">Exam bank</p>
          <h2 className="site-h3" id="b-h">Practice for one paper</h2>
          <p className="prod-price"><b>${PRICES_CAD.PRACTICE_MONTHLY}</b><span>a month</span></p>
          <p className="prod-price" style={{ marginTop: -8 }}><b style={{ fontSize: 30 }}>${PRICES_CAD.PRACTICE_QUARTERLY}</b><span>for 3 months (${PRICES_CAD.PRACTICE_MONTHLY * 3} if paid monthly)</span></p>
          <ul className="unlock-list">
            {['Every question for the paper', 'Mock exams weighted by chapter, as many as you like', 'Practice by chapter', 'Wrong answers back in Review until they stick', 'Switch to another paper free; cancel any time'].map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}
          </ul>
        </article>
        <article className="card prod" aria-labelledby="p-h">
          <p className="t-label">Paper Pass</p>
          <h2 className="site-h3" id="p-h">The course and the bank for one paper</h2>
          <table className="price-table">
            <thead><tr><th scope="col">Paper</th><th scope="col">One time</th></tr></thead>
            <tbody>
              <tr><td>4th Class: 4A or 4B</td><td className="num">${PRICES_CAD.PAPER_PASS['4th']}</td></tr>
              <tr><td>3rd Class: 3A1, 3A2, 3B1 or 3B2</td><td className="num">${PRICES_CAD.PAPER_PASS['3rd']}</td></tr>
            </tbody>
          </table>
          <ul className="unlock-list">
            {['Every lesson, and a chapter exam for each chapter', 'Everything in the exam bank', 'Yours until you pass; no subscription', `Exam bank payments from the last ${BANK_UPGRADE_CREDIT.WINDOW_DAYS} days come off, up to $${BANK_UPGRADE_CREDIT.CAP_CAD}`].map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}
          </ul>
        </article>
      </div>

      <section className="site-sec" style={{ paddingTop: 48 }} aria-labelledby="how-h">
        <div className="card card-pad" style={{ display: 'grid', gap: 14, padding: 28 }}>
          <h2 className="site-h3" id="how-h">How buying works</h2>
          <p className="t-body">Open your paper free, then choose a plan from inside it. Payment is by Stripe. What you buy opens straight away, on every device you sign in on.</p>
          <div className="site-ctas"><Link href={START_FREE} className="btn btn-primary">Start free</Link><Link href="/courses" className="btn btn-quiet">See the papers</Link></div>
          <p className="t-small">Teams and employers: email <a href="mailto:teams@powerengacademy.com">teams@powerengacademy.com</a> for seats.</p>
        </div>
      </section>
    </div>
  );
}
