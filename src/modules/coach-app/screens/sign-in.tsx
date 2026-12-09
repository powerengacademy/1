'use client';
/**
 * Sign in / create account / email link / reset, on one screen. The panel on the left
 * (top on phones) is the product itself: an annunciator lighting up chapter by chapter.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Eye, EyeOff, MailCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { coachEmailLink, coachGoogle, coachResetPassword, coachSignIn, coachSignUp, type AuthResult } from '../actions';
import { Mark, ease, spring } from '../ui';

type Mode = 'signin' | 'create' | 'link' | 'reset';
type Tone = '' | 'part' | 'ok' | 'warn';

const TITLES: Record<Mode, string> = {
  signin: 'Welcome back',
  create: 'Create your account',
  link: 'Sign in with an email link',
  reset: 'Reset your password',
};

/** The chapters the illustration shows (3A2's): sign-in sits outside any one paper. */
const HERO_CHAPTERS = ['Legislation & codes', 'ASME Sec I calcs', 'Fuels & combustion', 'Piping', 'Traps & insulation', 'Valves',
  'DC machines', 'AC theory & machines', 'AC systems', 'Electrical calcs', 'Control loops', 'Instruments', 'DCS & logic',
  'Safety management', 'Fire protection'].map((title, i) => ({ id: `ch${i + 1}`, order: i + 1, title }));

/** A demonstration of the panel filling in (illustration, not anyone's data). */
function HeroPanel() {
  const reduce = useReducedMotion();
  const chapters = HERO_CHAPTERS;
  // Starts at 0 on the server and the client alike (reduced motion is only known in the
  // browser), then shows the still picture or starts the loop once mounted.
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduce) { setStep(9); return; }
    const t = setInterval(() => setStep((s) => (s >= 15 ? 0 : s + 1)), 900);
    return () => clearInterval(t);
  }, [reduce]);
  const tone = (i: number): Tone => (i < step - 2 ? 'ok' : i === step - 2 ? 'warn' : i < step ? 'part' : '');
  return (
    <>
    <ol className="strip" aria-hidden>
      {chapters.map((c, i) => <li key={c.id} className={tone(i)} />)}
    </ol>
    <ol className="annun" aria-hidden style={{ maxWidth: 560 }}>
      {chapters.map((c, i) => (
        <li key={c.id} style={{ listStyle: 'none' }}>
          <motion.div className={`win ${tone(i)}`} layout transition={ease}>
            <span className="n"><span>{String(c.order).padStart(2, '0')}</span></span>
            <span className="t">{c.title}</span>
            <span className="v"><span>{tone(i) === 'ok' ? '100%' : tone(i) ? `${Math.min(95, 30 + i * 9)}%` : '—'}</span></span>
          </motion.div>
        </li>
      ))}
    </ol>
    </>
  );
}

function GoogleG() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.29A7.19 7.19 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-quiet btn-block" type="submit" disabled={pending}>
      {pending ? <span className="spin" /> : <GoogleG />} Continue with Google
    </button>
  );
}

/** `google`: offer Google only when it's switched on in Supabase (lib/supabase/providers). */
export function SignIn({ next, oauthError, create = false, google = false }: { next?: string; oauthError?: boolean; create?: boolean; google?: boolean }) {
  const [mode, setMode] = useState<Mode>(create ? 'create' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(oauthError ? { ok: false, error: 'Google sign-in didn’t finish. Try again, or use your email.' } : null);
  const [pending, setPending] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    setResult((r) => (r && !r.ok && oauthError && mode === 'signin' ? r : null));
    // Move focus when the learner switches mode, not on arrival (it would pop a phone keyboard).
    if (mounted.current) first.current?.focus({ preventScroll: true });
    mounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on mode change only
  }, [mode]);

  const fieldError = (f: 'email' | 'password' | 'name') => (result && !result.ok && result.field === f ? result.error : null);
  const formError = result && !result.ok && !result.field ? result.error : null;
  const done = result && result.ok && result.message;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    // Empty fields are caught here, instantly; the server checks everything else.
    const missing: AuthResult | null =
      mode === 'create' && !name.trim() ? { ok: false, field: 'name', error: 'Tell us your first name' }
      : !email.trim() ? { ok: false, field: 'email', error: 'Enter your email' }
      : (mode === 'signin' || mode === 'create') && !password ? { ok: false, field: 'password', error: mode === 'create' ? 'Choose a password: at least 8 characters' : 'Enter your password' }
      : null;
    if (missing) {
      setResult(missing);
      return;
    }
    setPending(true);
    setResult(null);
    void (async () => {
      let r: AuthResult | undefined;
      try {
        if (mode === 'signin') r = await coachSignIn({ email, password, next });
        else if (mode === 'create') r = await coachSignUp({ name, email, password, next });
        else if (mode === 'link') r = await coachEmailLink({ email });
        else r = await coachResetPassword({ email });
      } catch {
        r = { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' };
      }
      // A successful sign-in navigates away; keep the spinner until it does.
      if (r) {
        setResult(r);
        setPending(false);
      }
    })();
  };

  const switchTo = (m: Mode) => {
    setMode(m);
    setPassword('');
    setShow(false);
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Mark size={32} />
          <span style={{ font: '700 17px/1 var(--display)', letterSpacing: '.02em' }}>Power Eng Academy</span>
        </div>
        <div style={{ display: 'grid', gap: 22 }}>
          <h1 className="claim">Learn the whole book. Keep it until exam day.</h1>
          <p className="sub">Short lessons, a question straight after each one, and every topic brought back just before you’d forget it. Exams are built from questions you’ve never seen.</p>
          <HeroPanel />
        </div>
        <p className="sub disclaim">Independent study app. Not affiliated with SOPEEC or any provincial authority.</p>
      </section>

      <section className="auth-form">
        <div className="inner">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={ease} style={{ display: 'grid', gap: 16 }}>
              {mode !== 'signin' ? (
                <button type="button" className="btn-text" onClick={() => switchTo('signin')} style={{ justifySelf: 'start', display: 'inline-flex', alignItems: 'center', gap: 6, border: 0, padding: 0, minHeight: 32 }}>
                  <ArrowLeft size={18} /> Sign in
                </button>
              ) : null}
              <h2 className="t-title">{TITLES[mode]}</h2>

              {done ? (
                <motion.div className="note-ok" role="status" initial={{ scale: 0.98, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} style={{ display: 'flex', gap: 10 }}>
                  <MailCheck size={20} style={{ flex: 'none', marginTop: 1 }} />
                  <span>{result.message}</span>
                </motion.div>
              ) : (
                <>
                  {mode === 'signin' || mode === 'create' ? (
                    google ? (
                      <>
                        <form action={coachGoogle.bind(null, next)}>
                          <GoogleButton />
                        </form>
                        <div className="or">or with email</div>
                      </>
                    ) : null
                  ) : (
                    <p className="t-small" style={{ fontSize: 16 }}>
                      {mode === 'link' ? 'We’ll email you a link that signs you in on this device. No password needed.' : 'We’ll email you a link to choose a new password.'}
                    </p>
                  )}

                  <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
                    {mode === 'create' ? (
                      <div className="field">
                        <label htmlFor="cx-name">First name</label>
                        <input ref={first} id="cx-name" className="input" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!fieldError('name')} aria-describedby={fieldError('name') ? 'cx-name-err' : undefined} />
                        {fieldError('name') ? <p id="cx-name-err" className="err"><AlertCircle size={16} />{fieldError('name')}</p> : null}
                      </div>
                    ) : null}
                    <div className="field">
                      <label htmlFor="cx-email">Email</label>
                      <input ref={mode === 'create' ? undefined : first} id="cx-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!fieldError('email')} aria-describedby={fieldError('email') ? 'cx-email-err' : undefined} />
                      {fieldError('email') ? <p id="cx-email-err" className="err"><AlertCircle size={16} />{fieldError('email')}</p> : null}
                    </div>
                    {mode === 'signin' || mode === 'create' ? (
                      <div className="field">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <label htmlFor="cx-pw" style={{ font: '600 14.5px/1.2 var(--body)', color: 'var(--ink-2)' }}>Password</label>
                          {mode === 'signin' ? <button type="button" className="btn-text" style={{ minHeight: 24, fontSize: 14.5, padding: 0, border: 0 }} onClick={() => switchTo('reset')}>Forgot it?</button> : null}
                        </div>
                        <div className="input-wrap">
                          <input id="cx-pw" className="input" type={show ? 'text' : 'password'} autoComplete={mode === 'create' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!fieldError('password')} aria-describedby={fieldError('password') ? 'cx-pw-err' : mode === 'create' ? 'cx-pw-hint' : undefined} />
                          <button type="button" className="icon-btn" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow((s) => !s)}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
                        </div>
                        {fieldError('password') ? <p id="cx-pw-err" className="err"><AlertCircle size={16} />{fieldError('password')}</p> : mode === 'create' ? <p id="cx-pw-hint" className="t-small">At least 8 characters.</p> : null}
                      </div>
                    ) : null}
                    {formError ? <p className="err" role="alert"><AlertCircle size={16} />{formError}</p> : null}
                    <button className="btn btn-primary btn-block" type="submit" disabled={pending} style={{ marginTop: 4 }}>
                      {pending ? <span className="spin" /> : null}
                      {mode === 'signin' ? 'Sign in' : mode === 'create' ? 'Create account' : mode === 'link' ? 'Email me a link' : 'Send reset link'}
                    </button>
                  </form>
                </>
              )}

              <div style={{ display: 'grid', gap: 2, justifyItems: 'start', marginTop: 4 }}>
                {mode === 'signin' ? (
                  <>
                    <button type="button" className="btn-text" style={{ border: 0, padding: 0 }} onClick={() => switchTo('create')}>New here? Create an account</button>
                    <button type="button" className="btn-text" style={{ border: 0, padding: 0, color: 'var(--ink-2)' }} onClick={() => switchTo('link')}>Email me a sign-in link instead</button>
                  </>
                ) : mode === 'create' ? (
                  <p className="t-small">By creating an account you agree to the <a href="/terms" style={{ color: 'var(--act)' }}>terms</a> and <a href="/privacy" style={{ color: 'var(--act)' }}>privacy policy</a>.</p>
                ) : null}
              </div>
            </motion.div>
          </AnimatePresence>
          <p className="t-small auth-foot">Independent study app. Not affiliated with SOPEEC or any provincial authority.</p>
        </div>
      </section>
    </div>
  );
}
