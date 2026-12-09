'use client';
/**
 * What buying adds to this paper, at the published prices, and the way to buy it
 * (spec 2026-12-08 §4). Reached from every locked lesson, the sample mock's end and the
 * exam bank. Checkout returns to the paper, which opens as soon as the payment lands.
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import { BANK_UPGRADE_CREDIT, PRICES_CAD, PRICE_KEYS, TERMS_VERSION } from '@/contracts';
import { CLASS_LABEL, paperInfo } from '@/modules/papers';
import { useAccess } from '../access-context';
import { usePaper, useTo } from '../paper-provider';
import { PageHead } from './shell';

type Buy = 'practice_monthly' | 'practice_quarterly' | 'paper_pass';

export function Unlock() {
  const to = useTo();
  const paper = usePaper();
  const access = useAccess();
  const info = paperInfo(paper.paperId)!;
  const cancelled = useSearchParams()?.get('checkout') === 'cancelled';
  const [agreed, setAgreed] = useState(false);
  // Buy buttons stay live; a click before the box is ticked says so and moves to the box.
  const [askConsent, setAskConsent] = useState(false);
  const consentBox = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<Buy | null>(null);
  const [error, setError] = useState<string | null>(null);

  const passKey = info.classLevel === '4th' ? PRICE_KEYS.PAPER_PASS_4TH : PRICE_KEYS.PAPER_PASS_3RD;
  const passPrice = PRICES_CAD.PAPER_PASS[info.classLevel as keyof typeof PRICES_CAD.PAPER_PASS];
  const nLessons = paper.lessons.length;
  const nTopics = paper.course.beats.length.toLocaleString('en-CA');
  const nQuestions = paper.course.questions.length.toLocaleString('en-CA');

  const buy = async (what: Buy) => {
    if (busy) return;
    if (!agreed) {
      setAskConsent(true);
      consentBox.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      consentBox.current?.focus({ preventScroll: true });
      return;
    }
    setBusy(what);
    setError(null);
    try {
      const priceKey = what === 'paper_pass' ? passKey : what === 'practice_monthly' ? PRICE_KEYS.PRACTICE_MONTHLY : PRICE_KEYS.PRACTICE_QUARTERLY;
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ priceKey, paperCode: paper.paperId, agreedToTerms: true, termsVersion: TERMS_VERSION, returnTo: 'app' }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; message?: string };
      if (!res.ok || !data.url) throw new Error(data.message ?? data.error ?? 'Checkout could not start.');
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Checkout could not start.');
      setBusy(null);
    }
  };

  if (access.all) {
    return (
      <div className="page">
        <PageHead title={`${paper.paperId} is fully open`} label="Your plan" />
        <p className="t-body">Every lesson, every question and every mock in {paper.paperId} is yours.</p>
        <Link href={to()} className="btn btn-primary" style={{ marginTop: 18 }}>Back to Today</Link>
      </div>
    );
  }

  const bankItems = [`All ${nQuestions} questions`, 'Mock exams weighted like the real paper, as many as you like', 'Practice by chapter', 'Every wrong answer back in Review until it sticks'];
  const passItems = [`Every lesson: ${nLessons} lessons, ${nTopics} topics`, 'Chapter exams', 'Everything in the exam bank', 'Yours until you pass'];

  return (
    <div className="page">
      <Link href={to()} className="btn-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', marginLeft: -6 }}><ArrowLeft size={18} /> Today</Link>
      <PageHead title={`Unlock ${paper.paperId}`} label={`${CLASS_LABEL[info.classLevel]} · ${info.subject ?? ''}`} />
      <div className="stack-lg">
        {cancelled ? <p className="format-note t-small" role="status">Checkout cancelled. Nothing was charged.</p> : null}

        <div className={`consent-box ${askConsent && !agreed ? 'ask' : ''}`}>
          <label className="consent">
            <input ref={consentBox} type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked) setAskConsent(false); }}
              aria-describedby={askConsent && !agreed ? 'consent-ask' : undefined} />
            <span>I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a> and <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span>
          </label>
          {askConsent && !agreed ? <p id="consent-ask" className="t-small" role="alert" style={{ color: 'var(--bad)', margin: 0 }}>Tick the box to agree, then choose your plan again.</p> : null}
        </div>

        {!access.bank ? (
          <section className="card card-pad unlock-card" aria-labelledby="bank-h">
            <p className="t-label">Exam bank</p>
            <h2 className="t-title" id="bank-h">Practise until the paper feels easy</h2>
            <ul className="unlock-list">{bankItems.map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}</ul>
            <div className="unlock-buy">
              <button type="button" className="btn btn-primary btn-block" disabled={!!busy} onClick={() => void buy('practice_quarterly')}>
                {busy === 'practice_quarterly' ? <span className="spin" /> : null}${PRICES_CAD.PRACTICE_QUARTERLY} for 3 months
              </button>
              <button type="button" className="btn btn-quiet btn-block" disabled={!!busy} onClick={() => void buy('practice_monthly')}>
                {busy === 'practice_monthly' ? <span className="spin" /> : null}${PRICES_CAD.PRACTICE_MONTHLY} a month
              </button>
            </div>
            <p className="t-small">One paper at a time; switch papers free. Cancel any time. Prices in CAD.</p>
          </section>
        ) : null}

        <section className="card card-pad unlock-card" aria-labelledby="pass-h">
          <p className="t-label">Paper Pass</p>
          <h2 className="t-title" id="pass-h">The whole course for {paper.paperId}</h2>
          <ul className="unlock-list">{passItems.map((t) => <li key={t}><Check size={17} aria-hidden /> {t}</li>)}</ul>
          <button type="button" className="btn btn-primary btn-block" disabled={!!busy} onClick={() => void buy('paper_pass')}>
            {busy === 'paper_pass' ? <span className="spin" /> : null}${passPrice}, one time
          </button>
          <p className="t-small">
            {access.bank
              ? `What you paid for the exam bank in the last ${BANK_UPGRADE_CREDIT.WINDOW_DAYS} days comes off, up to $${BANK_UPGRADE_CREDIT.CAP_CAD}, and the bank subscription stops at the end of its period.`
              : 'No subscription. Prices in CAD.'}
          </p>
        </section>

        {error ? <p className="t-small" role="alert" style={{ color: 'var(--bad)' }}>{error}</p> : null}
        <p className="t-small">Power Eng Academy is independent and not affiliated with any provincial authority or SOPEEC. Lessons and questions are drafts until a certified power engineer reviews them.</p>
      </div>
    </div>
  );
}

/** A locked lesson, mock or practice set: says what it is and where unlocking it is. */
export function Locked({ title, body }: { title: string; body: string }) {
  const to = useTo();
  return (
    <div className="card card-pad locked" style={{ display: 'grid', gap: 10 }}>
      <p className="t-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} aria-hidden /> Locked</p>
      <h2 className="t-title" style={{ fontSize: 22 }}>{title}</h2>
      <p className="t-body">{body}</p>
      <Link href={to('/unlock')} className="btn btn-primary btn-block">See what unlocks it</Link>
    </div>
  );
}
