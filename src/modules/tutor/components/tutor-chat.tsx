'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import type { TutorChatMessage, TutorMode, TutorStreamEvent } from '@/contracts';
import { runOfflineCoach } from '@/modules/tutor/offline-coach';
import type { TutorTopicOption } from '@/modules/tutor/topics';
import { reportError } from '@/lib/monitoring/report';
import { cn } from '@/lib/utils';
import { ReportProblem } from '@/components/feedback/report-problem';
import {
  Button,
  Callout,
  ChatBubble,
  Input,
  SectionHeading,
  TypingIndicator,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  DURATION,
  EASE,
  listContainer,
  listItem,
  reduce,
  useReducedMotionSafe,
} from '@/components/ui';

/**
 * Engine-agnostic tutor chat (CLAUDE.md §4.5). The same surface is driven by
 * either the live Anthropic engine or the deterministic offline coach — the UI
 * only knows the TutorStreamEvent contract. A non-alarming banner appears when
 * the turn is served offline, with a retry affordance.
 *
 * Hardening (no white screens): a streaming/API failure is announced as a calm
 * error AND degrades to the SAME deterministic offline coach the server uses
 * (src/modules/tutor/offline-coach.ts), run in-browser so the learner keeps
 * drilling even with no network. All failures are reported via reportError; a
 * "Report a problem" affordance lets the learner flag a bad turn.
 */

/** Fallback topic options used ONLY when the learner has no current class yet
 * (no course resolved / Supabase unconfigured). topicKey feeds the offline sample
 * bank; these carry no real topicId, so the tutor grounds generically. When a
 * class IS resolved, the page passes the full per-class topic list instead and
 * each option carries the real topicId (QA #4). */
const FALLBACK_TOPIC_OPTIONS = [
  { key: 'boiler-safety', label: 'Boiler safety & controls' },
  { key: 'thermodynamics', label: 'Thermodynamics & steam' },
] as const;

/** Stable select value for the no-objective default (targeting is optional). */
const GENERAL_VALUE = '__general__';

/** A topic the learner can target: a stable select value, a label, the real
 * grounding topicId (null for the fallback list), the offline sample-bank key
 * (null for real class topics — the offline coach then uses its generic drill),
 * and an optional GROUP header ("Paper 4A · B2. Pumps and Compressors"). */
interface PickerOption {
  value: string;
  label: string;
  topicId: string | null;
  topicKey: string | null;
  group?: string;
}

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

function makeId(): string {
  return Math.random().toString(36).slice(2);
}

/**
 * A single chat message rising/fading in on send + receive (V2 §4 — "smooth
 * send/receive … messages fade/rise in", no hard pop). The user's turn and the
 * instructor's reply each animate as they enter the log.
 */
const messageMotion = {
  initial: { opacity: 0, y: 8 },
  enter: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE } },
} as const;

export function TutorChat({
  initialTopicId = null,
  initialTopicTitle = null,
  topics = [],
  embedded = false,
}: {
  initialTopicId?: string | null;
  initialTopicTitle?: string | null;
  /** Every targetable unit in the learner's current class (QA #4). When empty,
   * the picker falls back to the built-in generic options. */
  topics?: TutorTopicOption[];
  /** Render bare for a slide-over panel: no page Container/heading; fills height. */
  embedded?: boolean;
} = {}) {
  const reduced = useReducedMotionSafe();

  // The picker lists the learner's current-class units (real topicIds) when the
  // page supplied them; otherwise it degrades to the built-in generic options so
  // it never crashes / empties when there is no course yet.
  //
  // TARGETING IS OPTIONAL (founder): the Chief teaches fine without an objective
  // — picking one only sharpens grounding. "General coaching" leads the list and
  // is the DEFAULT, so a learner is never forced through a 100-option dropdown
  // just to ask a question.
  const options: PickerOption[] = React.useMemo(
    () =>
      topics.length > 0
        ? [
            { value: GENERAL_VALUE, label: 'General coaching — any topic', topicId: null, topicKey: null },
            ...topics.map((t) => ({
              value: t.id,
              label: t.title,
              topicId: t.id,
              topicKey: null,
              group: t.group,
            })),
          ]
        : FALLBACK_TOPIC_OPTIONS.map((t) => ({
            value: t.key,
            label: t.label,
            topicId: null,
            topicKey: t.key,
          })),
    [topics],
  );

  const [messages, setMessages] = React.useState<UiMessage[]>([]);
  const [draft, setDraft] = React.useState('');
  const [selectedValue, setSelectedValue] = React.useState<string>(options[0]?.value ?? '');
  const selected = React.useMemo(
    () => options.find((o) => o.value === selectedValue) ?? options[0] ?? null,
    [options, selectedValue],
  );

  // The grounding topicId + offline-bank key for the active turn: a pre-selected
  // lesson (?topic) pins initialTopicId; otherwise the learner's picked option.
  const activeTopicId = initialTopicId ?? selected?.topicId ?? null;
  const activeTopicKey = initialTopicId ? null : (selected?.topicKey ?? null);
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<TutorMode | null>(null);
  const [streaming, setStreaming] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [lastSubmitted, setLastSubmitted] = React.useState<string | null>(null);
  const [quota, setQuota] = React.useState<{ used: number; cap: number } | null>(null);
  const [capHit, setCapHit] = React.useState(false);
  // Set when the API blocks this tier from the tutor (403 practice_excluded) — shows
  // the upgrade path instead of falling through to the offline coach.
  const [upgradeMsg, setUpgradeMsg] = React.useState<string | null>(null);

  const logRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages, streaming]);

  /**
   * Degrade to the deterministic offline coach in-browser when the live engine
   * is unreachable (fetch threw / non-OK response). This surfaces the SAME coach
   * the server falls back to — we never rebuild it — so a dropped connection
   * still gives the learner a graded drill instead of a dead end.
   */
  const runOfflineFallback = React.useCallback(
    (text: string, assistantId: string, history: TutorChatMessage[]) => {
      try {
        const response = runOfflineCoach({
          sessionId: sessionId ?? makeId(),
          message: text,
          history,
          topicKey: activeTopicKey,
          topicId: activeTopicId,
        });
        setMode('offline_coach');
        setSessionId(response.sessionId);
        // The calm offline banner now communicates the degraded state, so clear
        // the transient fault alert to avoid stacking two banners.
        setErrorMsg(null);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: response.content } : m)),
        );
        return true;
      } catch (err) {
        reportError(err, { boundary: 'tutor-chat/offline-fallback' });
        return false;
      }
    },
    [sessionId, activeTopicKey, activeTopicId],
  );

  const send = React.useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;

      setErrorMsg(null);
      setLastSubmitted(trimmed);

      const history: TutorChatMessage[] = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const userMsg: UiMessage = { id: makeId(), role: 'user', content: trimmed };
      const assistantId = makeId();
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: 'assistant', content: '' },
      ]);
      setDraft('');
      setStreaming(true);

      // `received` flips when the live stream emits a token; `handled` flips once
      // the offline fallback has already filled (or cleared) the pending bubble,
      // so the finally-block degrade never double-runs.
      let received = false;
      let handled = false;

      try {
        const res = await fetch('/api/tutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            courseId: null,
            topicId: activeTopicId,
            message: trimmed,
            history,
          }),
        });

        if (!res.ok || !res.body) {
          const body = !res.ok
            ? ((await res.json().catch(() => null)) as
                | { error?: string; limitReached?: boolean; upgrade?: boolean }
                | null)
            : null;
          if (res.status === 429 && body?.limitReached) {
            setCapHit(true);
            setErrorMsg(body.error ?? 'Daily message limit reached. Resets daily.');
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            handled = true;
            return;
          }
          if (body?.upgrade) {
            // A TIER block (e.g. practice_excluded): the tutor is part of the full
            // platform. Show the upgrade path — do NOT fall through to the offline
            // coach (that would hand a practice user a working tutor surrogate).
            setUpgradeMsg(
              body.error ??
                'Your instructor is part of the full platform. Get a Paper Pass to study with the tutor.',
            );
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            handled = true;
            return;
          }
          if (res.status === 403) {
            // A held/paused account (no upgrade flag) — route to resolve, never upsell.
            setErrorMsg(
              body?.error ?? 'Your account is paused for review — visit your account to resolve it.',
            );
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            handled = true;
            return;
          }
          if (res.status === 429) {
            // A burst rate-limit (NOT the daily cap — that returned above with
            // limitReached). Transient: show a calm retry and do NOT fall through
            // to the offline coach (the live tutor is fine, we just hit a throttle).
            const retryAfter = res.headers.get('retry-after');
            const secs = retryAfter ? Number.parseInt(retryAfter, 10) : NaN;
            setErrorMsg(
              body?.error ??
                (Number.isFinite(secs) && secs > 0
                  ? `Too many messages — try again in ${secs} second${secs === 1 ? '' : 's'}.`
                  : 'Too many messages — try again in a few seconds.'),
            );
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            handled = true;
            return;
          }
          if (res.status === 503) {
            // Fail-closed / instructor briefly unavailable (retryable). Honest
            // transient message + retry; never the offline coach, which would
            // misrepresent a momentary outage as a no-network degrade.
            setErrorMsg(
              body?.error ?? 'The instructor is briefly unavailable — try again in a moment.',
            );
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            handled = true;
            return;
          }
          throw new Error(`Tutor request failed (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const apply = (event: TutorStreamEvent) => {
          switch (event.type) {
            case 'mode':
              setMode(event.value);
              break;
            case 'token':
              received = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + event.value } : m,
                ),
              );
              break;
            case 'error':
              setErrorMsg(event.message);
              break;
            case 'done':
              setSessionId(event.sessionId);
              break;
            case 'quota':
              setQuota({ used: event.used, cap: event.cap });
              break;
            // 'assessment' and 'citation' are consumed server-side for mastery /
            // grounding; the chat surface does not need to render them inline.
            default:
              break;
          }
        };

        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const json = line.slice(5).trim();
            if (!json) continue;
            try {
              apply(JSON.parse(json) as TutorStreamEvent);
            } catch {
              // ignore malformed frame
            }
          }
        }
      } catch (err) {
        reportError(err, { boundary: 'tutor-chat/send' });
        // The live engine is unreachable. Surface the deterministic offline
        // coach so the learner keeps drilling, and explain the degraded mode.
        handled = true;
        const degraded = runOfflineFallback(trimmed, assistantId, history);
        if (!degraded) {
          setErrorMsg('Could not reach the instructor, and the offline coach is unavailable.');
          // Leave no empty assistant bubble dangling.
          setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        }
      } finally {
        setStreaming(false);
        // Stream opened cleanly but yielded no tokens (e.g. a mid-flight drop or a
        // done-only frame): degrade so the learner is never left with a blank
        // assistant bubble. `handled` guards against re-running after the catch.
        if (!received && !handled) {
          const ok = runOfflineFallback(trimmed, assistantId, history);
          if (!ok) setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        }
        // Return focus to the input so keyboard users can continue immediately.
        inputRef.current?.focus();
      }
    },
    [messages, sessionId, streaming, activeTopicId, runOfflineFallback],
  );

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send(draft);
  };

  const retry = () => {
    if (lastSubmitted) void send(lastSubmitted);
  };

  // No label when General coaching is active — the ready-state then reads
  // simply "Ready when you are." instead of naming a pseudo-objective.
  const topicLabel =
    initialTopicTitle ??
    (selected && selected.value !== GENERAL_VALUE ? selected.label : null);
  // Objective titles are full sentences and often already end in a period
  // ("...solve simple linear problems involving these terms.") — appending
  // another one produced a visible ".." double-period in the ready-state copy.
  const topicLabelHasPeriod = topicLabel != null && topicLabel.endsWith('.');

  const body = (
    <>
      {!embedded && (
        <motion.div variants={reduced ? reduce(listItem) : listItem}>
          <SectionHeading
            as="h1"
            eyebrow="Your Instructor"
            title="The Chief"
            sub="Objective-targeted coaching with plant-floor anchoring. Ask a question or answer the drill."
          />
        </motion.div>
      )}

      <motion.div
        className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface-2 px-4 py-2.5"
        variants={reduced ? reduce(listItem) : listItem}
      >
        <label
          // Only reference the Select when it actually renders — with a pinned
          // topic the control is a static <span>, so a htmlFor would dangle.
          htmlFor={initialTopicId ? undefined : 'tutor-topic'}
          className="font-mono text-micro uppercase tracking-wide text-text-muted"
        >
          Objective · optional
        </label>
        {initialTopicId ? (
          // Objective is fixed by the lesson that linked here ("Ask the Chief").
          // Show the fixed label whenever a topic is pinned — even without a title —
          // so the picker never appears inert (changing it would be a silent no-op,
          // since grounding stays on the pinned objective).
          <span
            className="min-w-0 max-w-full truncate text-body font-medium text-text"
            title={initialTopicTitle ?? 'this lesson'}
          >
            {initialTopicTitle ?? 'this lesson'}
          </span>
        ) : (
          <Select value={selectedValue} onValueChange={setSelectedValue}>
            <SelectTrigger
              id="tutor-topic"
              className="w-full min-w-0 max-w-xs bg-surface-1"
              aria-label="Target an objective (optional)"
            >
              <SelectValue placeholder="General coaching — any topic" />
            </SelectTrigger>
            <SelectContent>
              {/* Ungrouped leads (General coaching / fallback options); class
                  objectives group under "Paper · PanGlobal section" headers so a
                  bare title is never ambiguous across a whole class. */}
              {options
                .filter((t) => !t.group)
                .map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              {Array.from(
                options.reduce((m, t) => {
                  if (!t.group) return m;
                  const list = m.get(t.group) ?? [];
                  list.push(t);
                  m.set(t.group, list);
                  return m;
                }, new Map<string, PickerOption[]>()),
              ).map(([group, items]) => (
                <SelectGroup key={group}>
                  <SelectLabel>{group}</SelectLabel>
                  {items.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        )}
      </motion.div>

      {/* Calm, non-alarming banners — they ease in rather than pop (V2 §4). */}
      <AnimatePresence initial={false}>
        {mode === 'offline_coach' && (
          <motion.div
            key="offline-banner"
            variants={reduced ? reduce(listItem) : listItem}
            initial="initial"
            animate="enter"
            exit="exit"
          >
            <Callout tone="neutral" role="status">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Offline practice mode — same coaching, drilling from sample questions while the
                  live instructor is unavailable.
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={retry}
                  disabled={streaming || !lastSubmitted}
                >
                  Retry live
                </Button>
              </div>
            </Callout>
          </motion.div>
        )}

        {upgradeMsg && (
          <motion.div
            key="upgrade-banner"
            variants={reduced ? reduce(listItem) : listItem}
            initial="initial"
            animate="enter"
            exit="exit"
          >
            <Callout tone="amber" role="status">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{upgradeMsg}</span>
                <Button asChild size="sm">
                  <Link href="/upgrade">See plans</Link>
                </Button>
              </div>
            </Callout>
          </motion.div>
        )}

        {capHit && errorMsg && (
          <motion.div
            key="cap-banner"
            variants={reduced ? reduce(listItem) : listItem}
            initial="initial"
            animate="enter"
            exit="exit"
          >
            <Callout tone="fault" role="alert">
              <span>{errorMsg}</span>
            </Callout>
          </motion.div>
        )}

        {!capHit && errorMsg && (
          <motion.div
            key="error-banner"
            variants={reduced ? reduce(listItem) : listItem}
            initial="initial"
            animate="enter"
            exit="exit"
          >
            <Callout tone="fault" role="alert">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{errorMsg}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={retry}
                  disabled={streaming || !lastSubmitted}
                >
                  Retry
                </Button>
              </div>
            </Callout>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        ref={logRef}
        role="log"
        // Silence the per-token flood while streaming (aria-live would otherwise
        // announce every partial chunk); restore polite once the turn completes.
        aria-live={streaming ? 'off' : 'polite'}
        aria-atomic="false"
        aria-busy={streaming || undefined}
        aria-label="Tutor conversation"
        variants={reduced ? reduce(listItem) : listItem}
        className={cn(
          'flex flex-col gap-3.5 overflow-y-auto rounded-lg border border-border bg-surface-1 p-5 shadow-card',
          embedded ? 'min-h-0 flex-1' : 'max-h-[55vh] min-h-[240px]',
        )}
      >
        {messages.length === 0 ? (
          <motion.div
            className="m-auto max-w-prose text-center"
            variants={reduced ? reduce(listItem) : listItem}
            initial="initial"
            animate="enter"
          >
            <p className="text-body text-text-secondary">
              {topicLabel ? (
                <>
                  Ready when you are on{' '}
                  <span className="font-medium text-text">
                    {topicLabel}
                    {topicLabelHasPeriod ? '' : '.'}
                  </span>
                </>
              ) : (
                'Ready when you are.'
              )}
            </p>
            {/* Quick-start actions — the empty state used to INSTRUCT ("just say
                quiz me") instead of offering a button. One tap starts the session;
                each chip sends a real first message through the normal pipeline. */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {(topicLabel
                ? [
                    { label: 'Quiz me', message: 'Quiz me — one question at a time.' },
                    { label: 'Teach me this from the top', message: 'Teach me this objective from the top, one chunk at a time.' },
                    { label: 'Show me a worked example', message: 'Walk me through a worked example on this objective, step by step.' },
                  ]
                : [
                    { label: 'Quiz me', message: 'Quiz me — one question at a time.' },
                    { label: 'What should I work on next?', message: 'Based on my progress, what should I work on next — and why?' },
                    { label: 'Explain a concept', message: 'I want you to explain a concept to me. Ask me which one.' },
                  ]
              ).map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => void send(chip.message)}
                  disabled={streaming || capHit}
                  className="inline-flex min-h-[44px] items-center rounded-pill border border-accent-line bg-accent-soft px-4 text-body-sm font-medium text-accent transition-colors duration-fast hover:border-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-body-sm text-text-muted">Or type any question below.</p>
          </motion.div>
        ) : (
          // Each turn fades/rises in as it lands (smooth send + receive).
          <AnimatePresence initial={false}>
            {messages.map((m) => (
              <motion.div
                key={m.id}
                variants={reduced ? reduce(messageMotion) : messageMotion}
                initial="initial"
                animate="enter"
              >
                <ChatBubble role={m.role}>
                  {m.content ||
                    (m.role === 'assistant' && streaming ? <TypingIndicator /> : '')}
                </ChatBubble>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </motion.div>

      <motion.form
        onSubmit={onSubmit}
        className="flex items-start gap-2.5"
        variants={reduced ? reduce(listItem) : listItem}
      >
        <div className="flex-1">
          {/* Placeholder kept short enough to never clip inside a narrow mobile input —
              the longer "or answer the drill" framing already lives in the copy above. */}
          <Input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={capHit ? 'Daily limit reached — resets daily' : 'Ask a question…'}
            aria-label="Message the instructor"
            enterKeyHint="send"
            autoComplete="off"
            disabled={streaming || capHit}
            className="w-full"
          />
        </div>
        <Button type="submit" disabled={streaming || capHit || draft.trim().length === 0}>
          {streaming ? 'Sending…' : 'Send'}
        </Button>
      </motion.form>

      <div className="flex items-center justify-between">
        <ReportProblem kind="other" itemRef={activeTopicId ?? selectedValue} label="Report a problem" />
        {quota && (
          <p className="font-mono text-[12px] text-text-muted" aria-live="polite">
            {quota.cap - quota.used} / {quota.cap} messages remaining today
          </p>
        )}
      </div>
    </>
  );

  return embedded ? (
    <motion.div
      className="flex h-full min-h-0 flex-col gap-4"
      variants={reduced ? reduce(listContainer) : listContainer}
      initial="initial"
      animate="enter"
    >
      {body}
    </motion.div>
  ) : (
    <div className="py-6">
      <motion.div
        className="flex flex-col gap-5"
        variants={reduced ? reduce(listContainer) : listContainer}
        initial="initial"
        animate="enter"
      >
        {body}
      </motion.div>
    </div>
  );
}
