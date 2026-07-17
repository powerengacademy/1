'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import type { ClassLevel, PaperCode } from '@/contracts';
import { PRICE_KEYS, TERMS_VERSION } from '@/contracts';
import { toast } from '@/components/ui';
import { trackEvent } from '@/lib/analytics/track-event';
import { paperPassPriceKey, type PricingPlan } from '@/modules/payments/pricing';
import type { DiagnosticAnswer } from '@/modules/auth/diagnostic';
import { GRIND_FLOOR_WEEKS, type Pace } from '../pacing';
import { getClassCurriculum } from '@/data/curriculum';
import type { Persona } from '../personas';
import type { RevealData } from '../reveal-data';
import { buildRevealFromAnswers } from '../reveal-client';
import { createAccountFromFunnel, type ActionState } from '../actions';
import { ExamSelectStep } from './steps/exam-select-step';
import { HookQuestionStep } from './steps/hook-question-step';
import { CalibrateStep } from './steps/calibrate-step';
import { AnalyzingStep } from './steps/analyzing-step';
import { RevealStep } from './steps/reveal-step';
import { PriceStep } from './steps/price-step';
import { EmailStep } from './steps/email-step';

/**
 * OnboardingFlow — single client orchestrator for the anonymous-first journey.
 *
 *   0. ExamSelectStep   — class + name (no account)
 *   1. HookQuestionStep — one real SOPEEC question
 *   2. CalibrateStep    — full diagnostic with progress bar
 *   3. AnalyzingStep    — wave animation → "Diagnostic complete." → CTA
 *   4. RevealStep       — horizontal route + pace slider (Fix 2/3/6)
 *   5. PriceStep        — two-card plan selection (Fix 4)
 *   6. EmailStep        — account creation (Fix 5)
 *
 * Diagnostic scores DO NOT affect the path (Fix 6). Everyone gets the same
 * curriculum in the same order. Account is created at the END.
 */

type Phase =
  | 'exam_select'
  | 'hook_question'
  | 'calibrate'
  | 'analyzing'
  | 'reveal'
  | 'price'
  | 'email';

export interface OnboardingFlowProps {
  initial: {
    firstName: string;
    persona: Persona | null;
    targetClass: ClassLevel | null;
    targetDate: string;
  };
  today: string;
  plans: PricingPlan[];
}

type PaperCodeOrNull = PaperCode | null;

const CLASS_LABEL: Record<ClassLevel, string> = {
  '5th': '5th Class',
  '4th': '4th Class',
  '3rd': '3rd Class',
  '2nd': '2nd Class',
  '1st': '1st Class',
  refrigeration: 'Refrigeration',
  compressor: 'Compressor',
  special_boiler: 'Special Boiler',
};

/**
 * The funnel ALWAYS begins at exam-select — even for a resumed authed-not-
 * onboarded learner with a saved target_class. The specific PAPER (paperCode) is
 * captured ONLY in exam-select and is REQUIRED for the paid Paper Pass / Stripe
 * checkout. The old shortcut to 'calibrate' skipped it, leaving paperCode null,
 * which silently dropped Paper-Pass buyers into /learn as FREE (the paid guard
 * needs paperCode). Their saved name/class/date pre-fill here, so resuming costs
 * only a tap to confirm the paper. (Fix 6.)
 */
function startPhase(): Phase {
  return 'exam_select';
}

/**
 * Funnel persistence — a refresh or accidental navigation must never destroy
 * up to seven steps of invested work (the exam runner already has resume; the
 * acquisition funnel deserves at least the same). sessionStorage scopes the
 * snapshot to the tab; the 24h freshness cap is belt-and-suspenders. The
 * reveal object is never persisted — it is rebuilt from the saved diagnostic
 * answers so restored state can't drift from what the answers actually say.
 */
const FUNNEL_STORAGE_KEY = 'pea.funnel.v1';

const PHASES: readonly Phase[] = [
  'exam_select',
  'hook_question',
  'calibrate',
  'analyzing',
  'reveal',
  'price',
  'email',
];

interface SavedFunnel {
  v: 1;
  phase: Phase;
  firstName: string;
  targetClass: ClassLevel | null;
  paperCode: PaperCodeOrNull;
  targetDate: string;
  hoursPerWeek: number;
  selectedPlan: 'free' | 'paid' | 'all_access';
  diagnosticRaw: string;
  ts: number;
}

export function OnboardingFlow({ initial, today, plans: _plans }: OnboardingFlowProps) {
  const router = useRouter();
  const [phase, setPhase] = React.useState<Phase>(startPhase);

  // Funnel state — held client-side until account creation
  const [firstName, setFirstName] = React.useState(initial.firstName);
  const [targetClass, setTargetClass] = React.useState<ClassLevel | null>(initial.targetClass);
  const [paperCode, setPaperCode] = React.useState<PaperCodeOrNull>(null);
  const [targetDate, setTargetDate] = React.useState<string>(initial.targetDate);
  const [hoursPerWeek, setHoursPerWeek] = React.useState<number>(7);
  const [selectedPlan, setSelectedPlan] = React.useState<'free' | 'paid' | 'all_access'>('free');
  const [diagnosticRaw, setDiagnosticRaw] = React.useState<string>('[]');
  const [reveal, setReveal] = React.useState<RevealData | null>(null);

  // Fix 3 + Fix 6: weeks derived from static curriculum hours (not diagnostic score)
  const weeksToReady = React.useMemo(() => {
    const tc = targetClass ?? '4th';
    const curriculum = getClassCurriculum(tc);
    const floor = GRIND_FLOOR_WEEKS[tc] ?? 8;
    return Math.max(floor, Math.ceil(curriculum.studyHours / hoursPerWeek));
  }, [targetClass, hoursPerWeek]);

  const targetClassName = targetClass ? (CLASS_LABEL[targetClass] ?? 'your ticket') : 'your ticket';

  // Funnel entered — fire once so the pre-auth acquisition funnel is computable
  // end to end. The anon_id keeps the chain together until funnel_account_created
  // (which also carries the anon_id, the join seam to the now-signed-in user).
  React.useEffect(() => {
    trackEvent('funnel_started');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // RESTORE (once, before the save effect below re-writes storage): pick the
  // learner up exactly where the tab left them. Corrupt/stale snapshots are
  // discarded — a broken restore must never be worse than starting fresh.
  const restoredRef = React.useRef(false);
  React.useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = window.sessionStorage.getItem(FUNNEL_STORAGE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw) as Partial<SavedFunnel>;
      if (s.v !== 1) return;
      if (typeof s.ts !== 'number' || Date.now() - s.ts > 24 * 3600 * 1000) return;
      // 'analyzing' auto-advances; resuming into it would replay the wave over
      // already-analyzed answers — land on the reveal instead.
      const resume: Phase | undefined =
        s.phase === 'analyzing' ? 'reveal' : PHASES.find((p) => p === s.phase);
      if (!resume || resume === 'exam_select') return;

      if (typeof s.firstName === 'string') setFirstName(s.firstName);
      if (typeof s.targetClass === 'string') setTargetClass(s.targetClass as ClassLevel);
      if (typeof s.paperCode === 'string') setPaperCode(s.paperCode as PaperCode);
      if (typeof s.targetDate === 'string') setTargetDate(s.targetDate);
      if (typeof s.hoursPerWeek === 'number') setHoursPerWeek(s.hoursPerWeek);
      if (s.selectedPlan === 'free' || s.selectedPlan === 'paid' || s.selectedPlan === 'all_access')
        setSelectedPlan(s.selectedPlan);
      const diag = typeof s.diagnosticRaw === 'string' ? s.diagnosticRaw : '[]';
      setDiagnosticRaw(diag);

      // Rebuild the reveal from the saved answers when resuming at/after it —
      // the reveal step renders nothing without its data.
      if (resume === 'reveal' || resume === 'price' || resume === 'email') {
        let answers: DiagnosticAnswer[] = [];
        try {
          const parsed: unknown = JSON.parse(diag);
          if (Array.isArray(parsed)) answers = parsed as DiagnosticAnswer[];
        } catch {
          /* unparseable answers → empty diagnostic reveal (generic path) */
        }
        setReveal(
          buildRevealFromAnswers({
            firstName: typeof s.firstName === 'string' ? s.firstName : '',
            persona: null,
            targetClass: (s.targetClass as ClassLevel) ?? '4th',
            targetDate: typeof s.targetDate === 'string' && s.targetDate ? s.targetDate : null,
            answers,
            today,
          }),
        );
      }
      setPhase(resume);
    } catch {
      /* private mode / corrupt JSON — start fresh */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // SAVE — snapshot every load-bearing field whenever it changes.
  React.useEffect(() => {
    try {
      const snapshot: SavedFunnel = {
        v: 1,
        phase,
        firstName,
        targetClass,
        paperCode,
        targetDate,
        hoursPerWeek,
        selectedPlan,
        diagnosticRaw,
        ts: Date.now(),
      };
      window.sessionStorage.setItem(FUNNEL_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      /* storage unavailable — the funnel still works, it just won't survive a refresh */
    }
  }, [phase, firstName, targetClass, paperCode, targetDate, hoursPerWeek, selectedPlan, diagnosticRaw]);

  // Step handlers

  const handleExamSelect = (cls: ClassLevel, paper: PaperCode, name: string, date: string): void => {
    setTargetClass(cls);
    setPaperCode(paper);
    setFirstName(name);
    if (date) setTargetDate(date);
    trackEvent('funnel_paper_selected', { paper, targetClass: cls });
    setPhase('hook_question');
  };

  const handleHookContinue = (): void => {
    trackEvent('funnel_hook_answered');
    setPhase('calibrate');
  };

  const handleCalibrateComplete = (answers: DiagnosticAnswer[]): void => {
    const raw = JSON.stringify(answers);
    setDiagnosticRaw(raw);
    // Fix 6: build reveal data from answers — diagnostic informs the object
    // but the path shown in RevealStep comes from static curriculum, not scores.
    const data = buildRevealFromAnswers({
      firstName,
      persona: null,
      targetClass: targetClass ?? '4th',
      targetDate: targetDate || null,
      answers,
      today,
    });
    setReveal(data);
    trackEvent('funnel_diagnostic_completed');
    setPhase('analyzing');
  };

  const handleAnalyzingDone = (): void => {
    trackEvent('funnel_path_revealed');
    setPhase('reveal');
  };

  const handleRevealContinue = (hours: number): void => {
    setHoursPerWeek(hours);
    trackEvent('funnel_pace_set', { hoursPerWeek: hours });
    trackEvent('funnel_price_viewed');
    setPhase('price');
  };

  const handleSelectPlan = (plan: 'free' | 'paid' | 'all_access'): void => {
    setSelectedPlan(plan);
    // The intent signal the funnel was blind to: free-vs-paid was invisible
    // between funnel_price_viewed and funnel_account_created.
    trackEvent('funnel_plan_selected', { plan });
    setPhase('email');
  };

  // Account creation
  const [accountPending, setAccountPending] = React.useState(false);
  const [accountError, setAccountError] = React.useState<string | undefined>();

  const handleCreateAccount = async (
    email: string,
    password: string,
    consent: boolean,
  ): Promise<boolean> => {
    setAccountPending(true);
    setAccountError(undefined);
    const form = new FormData();
    form.set('email', email);
    form.set('password', password);
    form.set('firstName', firstName);
    // The anonymous funnel has no persona step, so persona is usually null; preserve one
    // only if the learner set it earlier (authed-but-not-onboarded returning to the funnel).
    if (initial.persona) form.set('persona', initial.persona);
    if (targetClass) form.set('targetClass', targetClass);
    // Persist the chosen paper so the new account's path is scoped to it (not the
    // whole class). createAccountFromFunnel resolves the code to papers.id.
    if (paperCode) form.set('paperCode', paperCode);
    form.set('targetDate', targetDate);
    // Fix 4: persist the reveal slider's pace. Map weekly hours to the honest Pace
    // enum (>=9 hrs/wk reads as 'intense', otherwise 'sustainable') so
    // createAccountFromFunnel writes study_pace instead of null.
    const pace: Pace = hoursPerWeek >= 9 ? 'intense' : 'sustainable';
    form.set('pace', pace);
    form.set('diagnostic', diagnosticRaw);
    // Seed the new profile's day-boundary timezone from the device (validated
    // server-side; best-effort — the app shell re-syncs it on first load).
    try {
      form.set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
    } catch {
      /* Intl unavailable — the server keeps its UTC fallback */
    }
    if (consent) form.set('consent', 'true');
    try {
      const res: ActionState = await createAccountFromFunnel({ ok: true }, form);
      if (!res.ok) {
        setAccountError(res.error);
        return false;
      }
      // Funnel conversion endpoint — carries the anon_id (the join seam back to
      // the pre-auth chain) and now also attributes to the created user.
      trackEvent('funnel_account_created', { plan: selectedPlan });
      // The journey is complete — clear the resume snapshot so a future visit
      // to /onboarding starts a fresh funnel instead of resuming a finished one.
      try {
        window.sessionStorage.removeItem(FUNNEL_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      // Fix 6 (defense-in-depth): a paid selection MUST carry a paperCode for
      // checkout. The funnel always captures it in exam-select, so this is
      // unreachable — but if it ever isn't, never silently drop a Paper-Pass buyer
      // into a free account. Surface it; the account exists and they can upgrade.
      if (selectedPlan === 'paid' && targetClass && !paperCode) {
        toast.error(
          "We couldn't match your paper for checkout — start your Paper Pass anytime from your account.",
        );
      }
      // Paid path: the account now exists (and the learner is signed in), so kick
      // off Stripe checkout for their chosen Paper Pass and hand off to Stripe. If
      // payments aren't configured or checkout fails, they keep their free account
      // and land in the app — they can upgrade later (no dead end, no lost work).
      if (selectedPlan === 'paid' && targetClass && paperCode) {
        const priceKey = paperPassPriceKey(targetClass);
        if (priceKey) {
          try {
            const checkout = await fetch('/api/stripe/checkout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              // The learner agreed to the Terms at the account step (EmailStep gates on it).
              body: JSON.stringify({ priceKey, paperCode, agreedToTerms: true, termsVersion: TERMS_VERSION }),
            });
            const data = (await checkout.json()) as { url?: string; error?: string };
            if (checkout.ok && data.url) {
              window.location.assign(data.url);
              return true;
            }
            toast.error(
              data.error ?? 'Could not start checkout — you can upgrade anytime from your account.',
            );
          } catch {
            toast.error('Could not start checkout — you can upgrade anytime from your account.');
          }
        }
      }
      // All-Access path: a subscription needs no paper scope — same hand-off and
      // same graceful fallback (free account + upgrade later) as the Paper Pass.
      if (selectedPlan === 'all_access') {
        try {
          const checkout = await fetch('/api/stripe/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              priceKey: PRICE_KEYS.ALL_ACCESS_MONTHLY,
              agreedToTerms: true,
              termsVersion: TERMS_VERSION,
            }),
          });
          const data = (await checkout.json()) as { url?: string; error?: string };
          if (checkout.ok && data.url) {
            window.location.assign(data.url);
            return true;
          }
          toast.error(
            data.error ?? 'Could not start checkout — you can upgrade anytime from your account.',
          );
        } catch {
          toast.error('Could not start checkout — you can upgrade anytime from your account.');
        }
      }
      // Free path (or a paid checkout fell back): straight into the app, no verification wall.
      router.push('/learn');
      return true;
    } catch {
      setAccountError('Something went wrong. Please try again.');
      return false;
    } finally {
      setAccountPending(false);
    }
  };

  return (
    <div className="w-full">
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'exam_select' && (
          <ExamSelectStep
            key="exam_select"
            defaultPaper={paperCode}
            defaultName={firstName}
            defaultDate={targetDate}
            today={today}
            onSubmit={handleExamSelect}
            pending={false}
          />
        )}
        {phase === 'hook_question' && targetClass && (
          <HookQuestionStep
            key="hook_question"
            firstName={firstName}
            targetClass={targetClass}
            paperCode={paperCode}
            onContinue={handleHookContinue}
            onBack={() => setPhase('exam_select')}
            pending={false}
          />
        )}
        {phase === 'calibrate' && (
          <CalibrateStep
            key="calibrate"
            firstName={firstName}
            onComplete={handleCalibrateComplete}
            onBack={() => setPhase('hook_question')}
            pending={false}
          />
        )}
        {phase === 'analyzing' && (
          <AnalyzingStep
            key="analyzing"
            targetClassName={targetClassName}
            onDone={handleAnalyzingDone}
          />
        )}
        {phase === 'reveal' && reveal && (
          <RevealStep
            key="reveal"
            data={reveal}
            today={today}
            onContinue={handleRevealContinue}
          />
        )}
        {phase === 'price' && (
          <PriceStep
            key="price"
            weeksToReady={weeksToReady}
            targetClassName={targetClassName}
            targetClass={targetClass}
            paperCode={paperCode}
            onSelectPlan={handleSelectPlan}
          />
        )}
        {phase === 'email' && (
          <EmailStep
            key="email"
            plan={selectedPlan}
            onCreateAccount={handleCreateAccount}
            accountPending={accountPending}
            accountError={accountError}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
