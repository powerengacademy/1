'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import type { TutorChatMessage, TutorCitation, TutorMode, TutorStreamEvent } from '@/contracts';
import { runOfflineCoach } from '@/modules/tutor/offline-coach';
import { clampTutorContext, type TutorContext } from '@/modules/tutor/context';
import type { TutorTopicOption } from '@/modules/tutor/topics';
import { reportError } from '@/lib/monitoring/report';
import { cn } from '@/lib/utils';
import { ReportProblem } from '@/components/feedback/report-problem';
import { renderInlineMd, TutorMarkdown } from './inline-md';
import {
  Button,
  ChatBubble,
  Input,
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
 * THE CHIEF'S ROOM (Direction A "Full Heat") — the crown jewel gets a room:
 * a cast-iron ChiefBand (persona plate, status lamp, quota instrument), amber/
 * danger annunciators, a paper work-surface log with a citation rail under the
 * Chief's answers, and a docked composer where Send is the ONE accent action.
 *
 * Engine-agnostic (CLAUDE.md §4.5): the same surface is driven by the live
 * Anthropic engine or the deterministic offline coach — the UI only knows the
 * TutorStreamEvent contract. ALL send/stream/fallback behavior is preserved
 * exactly from the previous composition; only the room around it changed.
 *
 * Hardening (no white screens): a streaming/API failure is announced as a calm
 * annunciator AND degrades to the SAME deterministic offline coach the server
 * uses, run in-browser. All failures are reported via reportError.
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

/**
 * How many log messages ride along as history per send. Mirrors the service's
 * MODEL_HISTORY_MESSAGE_LIMIT (24 = ~12 exchanges) and stays safely under the
 * TutorRequest wire cap of 40 — without this slice, a resumed thread plus a
 * long conversation would overflow the Zod cap and 400 the send.
 */
const MAX_SENT_HISTORY = 24;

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
  /** Grounding citations streamed for this (assistant) turn — arrive pre-token. */
  citations?: TutorCitation[];
}

interface TutorQuotaState {
  used: number;
  cap: number;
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
  initialTopicSection = null,
  topics = [],
  embedded = false,
  roomLabel = null,
  initialQuota = null,
  weakAreas = [],
  context = null,
  resume = true,
}: {
  initialTopicId?: string | null;
  initialTopicTitle?: string | null;
  /** The pinned objective's parent section title (band context chip). */
  initialTopicSection?: string | null;
  /** Every targetable unit in the learner's current class (QA #4). When empty,
   * the picker falls back to the built-in generic options. */
  topics?: TutorTopicOption[];
  /** Render bare for a slide-over panel: no page band; fills height. */
  embedded?: boolean;
  /** Band eyebrow context, e.g. "4th Class". */
  roomLabel?: string | null;
  /** Server-seeded daily quota (display only; the route enforces). */
  initialQuota?: TutorQuotaState | null;
  /** The learner's weakest objectives with real signal (server-derived from
   *  mastery — deterministic, no LLM turn spent). The Chief opens with them. */
  weakAreas?: { topicId: string; title: string; mastery: number; section: string | null }[];
  /** Lesson carry-in (missed question or confused beat): rides along on the
   *  FIRST exchange of this mount so the Chief opens on the question the learner
   *  just missed, or re-teaches the beat they're stuck on (route-validated
   *  server-side; see modules/tutor/context.ts). */
  context?: TutorContext | null;
  /** Resume the persisted (user, topic) session on mount. Default on; tests and
   *  ephemeral embeds can opt out. */
  resume?: boolean;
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
  // Latest committed log, readable from stable callbacks: `send` builds its
  // history from this ref instead of closing over `messages`, so its identity
  // (and the memoized Composer beneath it) survives every streamed flush.
  const messagesRef = React.useRef<UiMessage[]>(messages);
  React.useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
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
  // Server-seeded so the meter reads before the first send; the route's quota
  // event then keeps it live (both mean "consumed so far" — monotonic).
  const [quota, setQuota] = React.useState<TutorQuotaState | null>(initialQuota ?? null);
  const [capHit, setCapHit] = React.useState(false);
  // Set when the API blocks this tier from the tutor (403 practice_excluded) — shows
  // the upgrade path instead of falling through to the offline coach.
  const [upgradeMsg, setUpgradeMsg] = React.useState<string | null>(null);
  // "Start my own chat" — dismisses the Chief's weak-area briefing for the
  // standard quick starts (the briefing itself costs no tutor turn).
  const [ownChat, setOwnChat] = React.useState(false);
  // SESSION RESUME: how many leading log messages came from the persisted
  // session (they render under a quiet "picking up where you left off" divider).
  const [resumedCount, setResumedCount] = React.useState(0);
  // MISSED-QUESTION CARRY-IN: pending until an exchange completes — the first
  // send of this mount forwards it so the Chief opens on the missed question.
  // Clamped to the wire caps up front: an oversize question degrades to a
  // truncated context instead of 400-ing the learner's first send.
  const contextPendingRef = React.useRef<TutorContext | null>(
    context ? clampTutorContext(context) : null,
  );

  // Load the active (user, topic) session once per mount and seed the log with
  // its recent messages — the Chief remembers. Best-effort: any failure (signed
  // out, no session, network) just opens a fresh room. Topic is captured at
  // mount: the resumable thread belongs to the objective this surface opened on.
  const resumeTopicRef = React.useRef<string | null>(initialTopicId ?? null);
  React.useEffect(() => {
    if (!resume) return;
    let cancelled = false;
    void (async () => {
      try {
        const topic = resumeTopicRef.current;
        const res = await fetch(`/api/tutor${topic ? `?topic=${encodeURIComponent(topic)}` : ''}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          sessionId: string | null;
          messages: { role: 'user' | 'assistant'; content: string }[];
        };
        if (cancelled || !data.sessionId) return;
        if (!Array.isArray(data.messages) || data.messages.length === 0) return;
        // Never clobber a conversation the learner already started while the
        // resume read was in flight.
        if (messagesRef.current.length > 0) return;
        setSessionId(data.sessionId);
        setResumedCount(data.messages.length);
        setMessages(
          data.messages
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .map((m) => ({ id: makeId(), role: m.role, content: String(m.content ?? '') })),
        );
      } catch {
        // Resume is best-effort; a failed load is a fresh room, never an error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [resume]);

  const logRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  // Imperative bridge into the isolated Composer (draft state lives there so a
  // keystroke re-renders only the input row): `send` still clears the draft at
  // exactly the point it used to call setDraft('').
  const composerRef = React.useRef<ComposerHandle>(null);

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
        // The offline exchange landed — the carry-in has been superseded by the
        // conversation itself (the deterministic coach can't use it anyway).
        contextPendingRef.current = null;
        // The calm offline annunciator now communicates the degraded state, so
        // clear the transient fault alert to avoid stacking two banners.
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

      // Cap outgoing history (resumed threads would otherwise overflow the
      // TutorRequest wire cap of 40 and fail validation server-side).
      const history: TutorChatMessage[] = messagesRef.current.slice(-MAX_SENT_HISTORY).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      // Missed-question carry-in rides along until an exchange completes.
      const carriedContext = contextPendingRef.current;

      const userMsg: UiMessage = { id: makeId(), role: 'user', content: trimmed };
      const assistantId = makeId();
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: 'assistant', content: '' },
      ]);
      composerRef.current?.clear();
      setStreaming(true);

      // `received` flips when the live stream emits a token; `handled` flips once
      // the offline fallback has already filled (or cleared) the pending bubble,
      // so the finally-block degrade never double-runs.
      let received = false;
      let handled = false;

      // STREAM BATCHING: tokens accumulate here and land in ONE state commit per
      // animation frame instead of one per network chunk. rAF (over a fixed
      // interval) because it batches every chunk that arrives within a frame,
      // aligns commits with paint — never more than one log re-render per
      // displayed frame, and it back-pressures naturally when a mid-range phone's
      // frames run long — and goes idle the instant the stream pauses (no timer
      // churn, no added first-token latency). `drainTokens` lands the tail
      // synchronously at stream end / error, so the final content is never left
      // waiting on a frame (e.g. a backgrounded tab throttling rAF).
      let pendingTokens = '';
      let cancelFlush: (() => void) | null = null;
      const flushTokens = () => {
        if (!pendingTokens) return;
        const chunk = pendingTokens;
        pendingTokens = '';
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
        );
      };
      const scheduleFlush = () => {
        if (cancelFlush) return;
        if (typeof requestAnimationFrame === 'function') {
          const id = requestAnimationFrame(() => {
            cancelFlush = null;
            flushTokens();
          });
          cancelFlush = () => cancelAnimationFrame(id);
        } else {
          // No rAF (non-browser runtime): a short timeout keeps the same batching.
          const id = setTimeout(() => {
            cancelFlush = null;
            flushTokens();
          }, 50);
          cancelFlush = () => clearTimeout(id);
        }
      };
      const drainTokens = () => {
        if (cancelFlush) {
          cancelFlush();
          cancelFlush = null;
        }
        flushTokens();
      };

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
            ...(carriedContext ? { context: carriedContext } : {}),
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
              // A replying line is a working line: the first token of this
              // exchange clears any fault banner left by an earlier failed
              // turn, so ANN-04 can never sit above a working conversation
              // (audit #1 — stale fault). An 'error' frame arriving AFTER
              // tokens still sets the banner: that turn genuinely broke.
              if (!received) setErrorMsg(null);
              received = true;
              pendingTokens += event.value;
              scheduleFlush();
              break;
            case 'error':
              setErrorMsg(event.message);
              break;
            case 'done':
              setSessionId(event.sessionId);
              // The exchange landed: the missed-question context has been
              // consumed (the conversation is now the fresher context).
              contextPendingRef.current = null;
              // Terminal success — no fault may outlive a completed turn. The
              // server never emits 'done' after 'error' (both stream paths end
              // the turn at the error), so this cannot mask a real fault.
              setErrorMsg(null);
              break;
            case 'quota':
              setQuota({ used: event.used, cap: event.cap });
              break;
            case 'citation':
              // Citations arrive BEFORE tokens on the live path (service yields
              // them first) — pin them to the pending assistant bubble so the
              // rail shows while the Chief thinks. Dedupe by chunk id.
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        citations: [
                          ...(m.citations ?? []).filter(
                            (c) => c.kbChunkId !== event.value.kbChunkId,
                          ),
                          event.value,
                        ],
                      }
                    : m,
                ),
              );
              break;
            // 'assessment' is consumed server-side for mastery.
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
        // Stream complete: land any tokens still waiting on a frame.
        drainTokens();
      } catch (err) {
        reportError(err, { boundary: 'tutor-chat/send' });
        // Land what already streamed before the fallback overwrites the bubble
        // (a queued flush must never append stale tokens AFTER the coach's reply).
        drainTokens();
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
        // Safety net: no pending flush may outlive the turn (no-op when the
        // try/catch paths already drained).
        drainTokens();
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
    [sessionId, streaming, activeTopicId, runOfflineFallback],
  );

  const retry = () => {
    if (lastSubmitted) void send(lastSubmitted);
  };

  // The carry-in kind drives the greeting copy: a missed check opens on the
  // problem; a confused beat opens on "let me re-teach this".
  const isMissed = context?.kind === 'missed-question';
  const isConfusedBeat = context?.kind === 'confused-beat';

  // No label when General coaching is active — the greeting then reads as the
  // open room instead of naming a pseudo-objective.
  const topicLabel =
    initialTopicTitle ??
    (selected && selected.value !== GENERAL_VALUE ? selected.label : null);
  // Objective titles are full sentences and often already end in a period
  // ("...solve simple linear problems involving these terms.") — appending
  // another one produced a visible ".." double-period in the greeting copy.
  const topicLabelHasPeriod = topicLabel != null && topicLabel.endsWith('.');

  const remaining = quota ? Math.max(0, quota.cap - quota.used) : null;

  // Persona status lamp — priority: cap → replying → offline → on duty.
  const status = capHit
    ? { label: 'CAP REACHED — BACK TOMORROW', dot: 'bg-danger' }
    : streaming
      ? { label: 'REPLYING…', dot: 'bg-accent-bright animate-pulse motion-reduce:animate-none' }
      : mode === 'offline_coach'
        ? { label: 'OFFLINE COACH', dot: 'bg-warning' }
        : { label: 'ON DUTY', dot: 'bg-success' };

  const picker = initialTopicId ? null : (
    <div className="min-w-0">
      <label
        htmlFor="tutor-topic"
        className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-iron-muted"
      >
        Objective · optional
      </label>
      <div className="mt-1.5">
        <Select value={selectedValue} onValueChange={setSelectedValue}>
          <SelectTrigger
            id="tutor-topic"
            className="h-11 w-full min-w-0 max-w-full border-on-iron/20 bg-on-iron/5 text-on-iron sm:max-w-md [&_svg]:text-on-iron-muted"
            aria-label="Select a topic — sharpen the Chief's grounding (optional)"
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
      </div>
    </div>
  );

  const annunciators = (
    <AnimatePresence initial={false}>
      {mode === 'offline_coach' && (
        <motion.div
          key="offline-banner"
          variants={reduced ? reduce(listItem) : listItem}
          initial="initial"
          animate="enter"
          exit="exit"
        >
          <Annunciator
            code="ANN-01 · OFFLINE COACH"
            tone="warning"
            role="status"
            action={
              <Button variant="ghost" size="sm" onClick={retry} disabled={streaming || !lastSubmitted}>
                Retry live
              </Button>
            }
          >
            Live line is down — same coaching, drilling from sample questions until it&apos;s back.
          </Annunciator>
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
          <Annunciator
            code="ANN-02 · PLAN"
            tone="warning"
            role="status"
            action={
              <Button asChild size="sm">
                <Link href="/upgrade">See plans</Link>
              </Button>
            }
          >
            {upgradeMsg}
          </Annunciator>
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
          <Annunciator code="ANN-03 · DAILY CAP" tone="danger" role="alert">
            {errorMsg}{' '}
            <span className="ml-2 font-mono text-[11px] uppercase tracking-[0.12em] text-danger-text">
              Resets 00:00 UTC
            </span>
          </Annunciator>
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
          <Annunciator
            code="ANN-04 · FAULT"
            tone="danger"
            role="alert"
            action={
              <Button variant="ghost" size="sm" onClick={retry} disabled={streaming || !lastSubmitted}>
                Retry
              </Button>
            }
          >
            {errorMsg}
          </Annunciator>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const log = (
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
      // Standalone page: min-h ~65-70dvh — the visible chat box is roughly
      // DOUBLE its old height (founder); long logs still scroll internally
      // past the minimum. Embedded overlay: NO viewport-based minimum — the
      // pop-over is a fixed-height panel, so the log must stay `min-h-0 flex-1`
      // and scroll internally; a 65dvh floor pushed the docked composer below
      // the panel's viewport once the thread grew (audit #2 — a thumb user
      // had to scroll to type). The composer row stays flex-none after the
      // log, pinned to the panel bottom above the iOS safe-area padding.
      // `overscroll-contain`: the log's scroll never chains into the lesson
      // behind the non-modal overlay (reaching the log's end must not start
      // scrolling the page underneath).
      className={cn(
        'flex flex-1 flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface-1 p-4 shadow-card sm:p-6',
        embedded ? 'min-h-0 rounded-xl p-3 shadow-none sm:p-4' : 'min-h-[65dvh] lg:min-h-[70dvh]',
      )}
    >
      {messages.length === 0 ? (
        // my-auto: the staffed greeting centers in the room instead of
        // stranding at the top of a tall blank card (founder UI report).
        <motion.div
          variants={reduced ? reduce(listItem) : listItem}
          initial="initial"
          animate="enter"
          className="my-auto"
        >
          {weakAreas.length > 0 && !ownChat && !topicLabel ? (
            <>
              {/* THE CHIEF'S BRIEFING — he read the logbook before you walked
                  in. Deterministic (real mastery data), costs no tutor turn;
                  "Continue" spends the first turn on exactly these gaps. */}
              <ChatBubble role="assistant" avatarLabel="CH">
                I went over your logbook before you walked in.{' '}
                {weakAreas.length === 1 ? 'One area keeps' : `${weakAreas.length} areas keep`}{' '}
                slipping:{' '}
                {weakAreas.map((w, i) => (
                  <span key={w.topicId}>
                    <span className="font-medium">{w.title}</span>
                    {` — ${Math.round(w.mastery)}%`}
                    {i < weakAreas.length - 1 ? ', ' : '. '}
                  </span>
                ))}
                That&apos;s where your marks are leaking. Want to work{' '}
                {weakAreas.length === 1 ? 'it' : 'them'} with me, one at a time?
              </ChatBubble>
              <div className="mt-4 flex flex-wrap items-center gap-3 pl-[40px]">
                <Button
                  type="button"
                  disabled={streaming || capHit}
                  onClick={() =>
                    void send(
                      `Coach me on my weak areas — ${weakAreas
                        .map((w) => w.title)
                        .join('; ')}. Take them one at a time: quiz me, and teach into every miss.`,
                    )
                  }
                >
                  Continue — reinforce these
                </Button>
                <button
                  type="button"
                  onClick={() => setOwnChat(true)}
                  className="inline-flex min-h-[44px] items-center rounded-btn px-3 text-[14px] font-medium text-text-secondary underline underline-offset-4 transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Start my own chat
                </button>
              </div>
            </>
          ) : (
            <>
          {/* THE STAFFED ROOM — a real greeting from the Chief, never a dead panel. */}
          <ChatBubble role="assistant" avatarLabel="CH">
            {isMissed ? (
              // The learner arrived from a MISSED CHECK: the Chief already has
              // the question (carried on the first exchange) — say so, so the
              // room opens on the problem instead of a cold greeting.
              <>
                I saw the one you just missed
                {topicLabel ? (
                  <>
                    {' '}
                    on{' '}
                    <span className="font-medium">
                      &ldquo;{topicLabel}
                      {topicLabelHasPeriod ? '' : '.'}&rdquo;
                    </span>
                  </>
                ) : null}{' '}
                — I&apos;ve got it on my desk. Want me to walk you through where it went sideways?
              </>
            ) : isConfusedBeat ? (
              // The learner tapped "I don't understand this" on a lesson beat:
              // the Chief has the exact chunk carried in — open on re-teaching it
              // a different way, not a cold greeting.
              <>
                No problem — that part
                {topicLabel ? (
                  <>
                    {' '}
                    of{' '}
                    <span className="font-medium">
                      &ldquo;{topicLabel}
                      {topicLabelHasPeriod ? '' : '.'}&rdquo;
                    </span>
                  </>
                ) : null}{' '}
                trips a lot of people up. Let me come at it from a different angle. Ready?
              </>
            ) : topicLabel ? (
              <>
                You&apos;re on{' '}
                <span className="font-medium">
                  &ldquo;{topicLabel}
                  {topicLabelHasPeriod ? '' : '.'}&rdquo;
                </span>{' '}
                — I&apos;ve got the lesson open on my side. Ask me anything in it, or take the
                drill.
              </>
            ) : (
              <>
                Room&apos;s open. Ask me anything in your class — or pick an objective above and
                I&apos;ll ground every answer in that lesson.
              </>
            )}
          </ChatBubble>
          <div className="mt-4 pl-[40px]">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
              Quick starts
            </p>
            {/* The floating overlay is ~26rem wide even on desktop — three
                columns crush the chip labels there, so embedded stacks them. */}
            <div className={cn('mt-2 grid gap-2', !embedded && 'sm:grid-cols-3')}>
              {(isMissed
                ? [
                    { kicker: 'Unstick', label: 'Walk me through the one I missed', message: 'Walk me through the question I just missed — show me where my thinking went wrong.' },
                    { kicker: 'Teach', label: 'Reteach the idea behind it', message: 'Reteach the concept behind the question I just missed, one chunk at a time.' },
                    { kicker: 'Drill', label: 'Quiz me on it after', message: 'Once we have covered the question I missed, quiz me with a similar one.' },
                  ]
                : isConfusedBeat
                ? [
                    { kicker: 'Reteach', label: 'Explain this a different way', message: "I just read this part of the lesson and it didn't click. Re-teach it from scratch, a different way, with a plain-language analogy and a worked example." },
                    { kicker: 'Example', label: 'Show me a worked example', message: 'Show me a concrete, worked example of the idea in the part I got stuck on — with real numbers, step by step.' },
                    { kicker: 'Why', label: 'Why does this matter?', message: 'Why does the concept in this part actually matter on the plant floor and on the exam?' },
                  ]
                : topicLabel
                ? [
                    { kicker: 'Drill', label: 'Quiz me', message: 'Quiz me — one question at a time.' },
                    { kicker: 'Teach', label: 'Teach me this from the top', message: 'Teach me this objective from the top, one chunk at a time.' },
                    { kicker: 'Example', label: 'Show me a worked example', message: 'Walk me through a worked example on this objective, step by step.' },
                  ]
                : [
                    { kicker: 'Drill', label: 'Quiz me', message: 'Quiz me — one question at a time.' },
                    { kicker: 'Plan', label: 'What should I work on next?', message: 'Based on my progress, what should I work on next — and why?' },
                    { kicker: 'Explain', label: 'Explain a concept', message: 'I want you to explain a concept to me. Ask me which one.' },
                  ]
              ).map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => void send(chip.message)}
                  disabled={streaming || capHit}
                  className="flex min-h-[44px] flex-col items-start gap-0.5 rounded-lg border border-border bg-surface-2 px-4 py-3 text-left shadow-card transition-colors duration-fast hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 disabled:pointer-events-none disabled:opacity-50"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
                    {chip.kicker}
                  </span>
                  <span className="text-[14px] font-semibold text-text">{chip.label}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-text-muted">
              Or type below — the Chief cites its sources.
            </p>
          </div>
            </>
          )}
        </motion.div>
      ) : (
        // Each turn fades/rises in as it lands (smooth send + receive).
        // Memoized bubbles + stable ids: during a stream, only the ONE bubble
        // whose content grows re-renders — settled turns keep their KaTeX tree.
        <AnimatePresence initial={false}>
          {messages.flatMap((m, i) => {
            // The ONE actively-streaming bubble: the last message, assistant,
            // while the stream is open. It renders through the lightweight,
            // streaming-safe path (inline math only); every settled message
            // renders through the full markdown pipeline (headers/lists/math).
            const isStreamingBubble =
              streaming && m.role === 'assistant' && i === messages.length - 1;
            const nodes: React.ReactNode[] = [
              <MessageBubble
                key={m.id}
                role={m.role}
                content={m.content}
                citations={m.citations}
                pending={streaming && m.content === ''}
                streaming={isStreamingBubble}
                reduced={reduced}
              />,
            ];
            // Quiet seam between the resumed thread and today's continuation.
            if (resumedCount > 0 && i === resumedCount - 1) {
              nodes.push(<ResumeDivider key="resume-divider" />);
            }
            return nodes;
          })}
        </AnimatePresence>
      )}
    </motion.div>
  );

  const composer = (
    <Composer
      ref={composerRef}
      inputRef={inputRef}
      onSend={send}
      streaming={streaming}
      capHit={capHit}
      reduced={reduced}
    />
  );

  const contractLine = (
    <motion.div
      className="flex flex-none flex-wrap items-center justify-between gap-2"
      variants={reduced ? reduce(listItem) : listItem}
    >
      <ReportProblem kind="other" itemRef={activeTopicId ?? selectedValue} label="Report a problem" />
      {/* The band's meter/strip owns the quota readout — this line only speaks
          up when fuel runs LOW (was a triplicate "60 of 60" on every view). */}
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted" aria-live="polite">
        {quota && remaining !== null && remaining / quota.cap <= 0.2
          ? `${remaining} of ${quota.cap} turns left today`
          : 'Grounded in the verified bank'}
      </p>
    </motion.div>
  );

  if (embedded) {
    // ChiefOverlay variant (the floating pop-over): no band, no viewport-height
    // calc — a slim status strip carries the working state (the overlay header
    // already carries the CH plate + title, so no duplicate persona chrome).
    // flex-1 (not h-full): size to the space REMAINING under the overlay header,
    // so the docked composer lands exactly at the panel's bottom edge instead
    // of 100%-of-panel pushing it past the fold (audit #2).
    return (
      <motion.div
        className="flex min-h-0 flex-1 flex-col gap-3"
        variants={reduced ? reduce(listContainer) : listContainer}
        initial="initial"
        animate="enter"
      >
        <motion.div
          className="flex flex-none items-center justify-between gap-3 rounded-lg bg-iron px-3 py-2 text-on-iron"
          variants={reduced ? reduce(listItem) : listItem}
        >
          <p
            role="status"
            aria-live="polite"
            className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-on-iron-muted"
          >
            <span aria-hidden="true" className={cn('h-2 w-2 flex-none rounded-full', status.dot)} />
            <span className="truncate text-on-iron">{status.label}</span>
          </p>
          {quota && (
            <p className="font-mono text-[10px] text-on-iron-muted">
              Turns <span className="text-on-iron">{remaining}/{quota.cap}</span>
            </p>
          )}
        </motion.div>
        {annunciators}
        {log}
        {composer}
        {contractLine}
      </motion.div>
    );
  }

  return (
    <motion.div
      // The room frame: band fixed, log is the only internal scroller (flow
      // protection — chrome stays put, the work scrolls). 7rem = ContextBar 48
      // + main pt-32 + immersive pb-32; 4rem at lg where the ContextBar is gone.
      // The room is no longer viewport-LOCKED (founder: the chat window must be
      // nearly twice as tall on mobile and web): the frame fills at least the
      // viewport and grows with the log's own minimum below; the page scrolls.
      className="flex min-h-[calc(100dvh-7rem)] flex-col gap-3.5 lg:min-h-[calc(100dvh-4rem)]"
      variants={reduced ? reduce(listContainer) : listContainer}
      initial="initial"
      animate="enter"
    >
      <motion.div variants={reduced ? reduce(listItem) : listItem} className="flex-none">
        <ChiefBand
          roomLabel={roomLabel}
          status={status}
          quota={quota}
          remaining={remaining}
          mode={mode}
          initialTopicId={initialTopicId}
          initialTopicTitle={initialTopicTitle}
          initialTopicSection={initialTopicSection}
          picker={picker}
          // Chrome recedes while working: once the conversation starts, the
          // band collapses to a slim strip and the chat owns the viewport.
          compact={messages.length > 0}
        />
      </motion.div>
      <div className="flex flex-none flex-col gap-2">{annunciators}</div>
      {log}
      {composer}
      {contractLine}
    </motion.div>
  );
}

/* ------------------------------------------------------------------------- */

/**
 * One settled or streaming turn in the log. React.memo + scalar props means a
 * parent re-render (a streamed flush, a status flip, a quota tick) touches ONLY
 * the bubble whose own props changed — on a math-heavy session that turns
 * O(messages × math blocks) KaTeX re-renders per flush into O(1). The
 * markdown/KaTeX parse itself is useMemo'd on the message content, so even a
 * real re-render (e.g. `pending` flipping) never re-runs KaTeX for free.
 *
 * `citations` identity is stable for settled turns (the streaming reducer maps
 * untouched messages through by reference), so the shallow compare holds.
 *
 * Exported for the render-count regression test only — not part of the module's
 * public surface.
 */
export const MessageBubble = React.memo(function MessageBubble({
  role,
  content,
  citations,
  pending,
  streaming = false,
  reduced,
}: {
  role: 'user' | 'assistant';
  content: string;
  citations?: TutorCitation[];
  /** True only while this turn's stream is open and no token has landed yet. */
  pending: boolean;
  /**
   * True only for the ONE bubble still receiving tokens. It picks the light,
   * streaming-safe renderer (inline math, no O(n²) whole-doc markdown re-parse);
   * every settled bubble gets the full react-markdown pipeline. In the memo key
   * below so a bubble correctly re-renders — swapping renderers — the instant it
   * settles.
   */
  streaming?: boolean;
  reduced: boolean;
}) {
  const rendered = React.useMemo(
    () =>
      role === 'assistant' && content
        ? streaming
          ? renderInlineMd(content)
          : <TutorMarkdown text={content} />
        : null,
    [role, content, streaming],
  );
  return (
    <motion.div
      variants={reduced ? reduce(messageMotion) : messageMotion}
      initial="initial"
      animate="enter"
      // Measure control: bubbles cap at ~75-85% width so 1080px never
      // reads as a skinny full-width line.
      className={cn(role === 'user' ? 'lg:pl-[25%]' : 'lg:pr-[15%]')}
    >
      <ChatBubble role={role} avatarLabel={role === 'assistant' ? 'CH' : undefined}>
        {content
          ? role === 'assistant'
            ? rendered
            : content
          : role === 'assistant' && pending
            ? <TypingIndicator />
            : ''}
      </ChatBubble>
      {role === 'assistant' && (citations?.length ?? 0) > 0 && (
        <CitationRail citations={citations!} pending={pending} />
      )}
    </motion.div>
  );
});

/**
 * The quiet seam under a resumed thread: everything above it was loaded from the
 * persisted session (the Chief remembers); everything below is this sitting.
 */
function ResumeDivider() {
  return (
    <div role="separator" aria-label="Earlier conversation ends here" className="flex items-center gap-3 py-1">
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
        Earlier — picking up where you left off
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  );
}

/** Imperative surface the chat exposes to its parent: clear-on-send only. */
interface ComposerHandle {
  clear: () => void;
}

/**
 * The docked input row, owning the draft state. Isolating it means a keystroke
 * re-renders this row alone — never the log, never a KaTeX tree. The parent
 * clears the draft through the ref at the same point it used to setDraft('')
 * (so quick-start chips and retry still clear a half-typed draft only when a
 * send actually proceeds). Behavior, copy, and a11y attributes are unchanged.
 */
const Composer = React.memo(
  React.forwardRef<
    ComposerHandle,
    {
      onSend: (text: string) => void | Promise<void>;
      streaming: boolean;
      capHit: boolean;
      reduced: boolean;
      inputRef: React.RefObject<HTMLInputElement>;
    }
  >(function Composer({ onSend, streaming, capHit, reduced, inputRef }, ref) {
    const [draft, setDraft] = React.useState('');
    React.useImperativeHandle(ref, () => ({ clear: () => setDraft('') }), []);
    return (
      <motion.form
        onSubmit={(e) => {
          e.preventDefault();
          void onSend(draft);
        }}
        className="flex flex-none items-end gap-2 rounded-xl border border-border bg-surface-1 p-2 shadow-lg"
        variants={reduced ? reduce(listItem) : listItem}
      >
        <div className="min-w-0 flex-1">
          {/* Placeholder kept short enough to never clip inside a narrow mobile input. */}
          <Input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={capHit ? 'Daily limit reached — resets daily' : 'Ask a question…'}
            aria-label="Message the instructor"
            enterKeyHint="send"
            autoComplete="off"
            disabled={streaming || capHit}
            className="min-h-[44px] w-full border-transparent bg-surface-2"
          />
        </div>
        <Button type="submit" size="lg" disabled={streaming || capHit || draft.trim().length === 0}>
          {streaming ? 'Sending…' : 'Send'}
        </Button>
      </motion.form>
    );
  }),
);

/* ------------------------------------------------------------------------- */

/** The room's cast-iron header — persona plate, narrative, quota instrument.
 *  `compact` (conversation live): a slim one-row strip — the chat is the page. */
function ChiefBand({
  roomLabel,
  status,
  quota,
  remaining,
  mode,
  initialTopicId,
  initialTopicTitle,
  initialTopicSection,
  picker,
  compact = false,
}: {
  roomLabel: string | null;
  status: { label: string; dot: string };
  quota: TutorQuotaState | null;
  remaining: number | null;
  mode: TutorMode | null;
  initialTopicId: string | null;
  initialTopicTitle: string | null;
  initialTopicSection: string | null;
  picker: React.ReactNode;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <section
        aria-labelledby="chief-band-heading"
        className="flex-none overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
          <h1
            id="chief-band-heading"
            className="flex items-center gap-2.5 font-serif text-[15px] font-semibold text-on-iron"
          >
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            The Chief is <em className="not-italic text-accent-bright">on duty</em>.
          </h1>
          <p className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
            <span role="status" aria-live="polite" className="flex items-center gap-1.5">
              <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', status.dot)} />
              {status.label}
            </span>
            {quota && (
              <span>
                Turns{' '}
                <b className="font-semibold normal-case tracking-normal text-on-iron">
                  {remaining} / {quota.cap}
                </b>
              </span>
            )}
          </p>
        </div>
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div
            className="h-full bg-accent-bright"
            style={{ width: `${quota && remaining !== null ? Math.round((remaining / quota.cap) * 100) : 0}%` }}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="chief-band-heading"
      className="flex-none overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
    >
      {/* COMPACT band (founder: the chat window was tiny — the conversation is
          the page; the band is a strip, not a hero). One dense row: persona
          chip + headline + objective/picker + quota. */}
      <div className="p-4 md:p-5">
        <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          The Chief&apos;s room{roomLabel ? ` — ${roomLabel}` : ''}
        </p>

        <div className="mt-3 grid items-center gap-x-6 gap-y-3 lg:grid-cols-[auto_minmax(0,1fr)_260px]">
          {/* PERSONA CHIP — compact raised-paper instrument. Hidden on phones:
              the eyebrow + headline already carry the identity, and every band
              pixel comes straight out of the chat window (founder). */}
          <div className="hidden w-fit items-center gap-3 rounded-xl bg-surface-1 px-3.5 py-2.5 text-text shadow-lg sm:flex">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-accent-line bg-accent-soft font-serif text-sm font-bold text-accent-hover"
            >
              CH
            </div>
            <div>
              <p className="font-serif text-[16px] font-semibold leading-tight text-text">
                The Chief
              </p>
              <p
                role="status"
                aria-live="polite"
                className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary"
              >
                <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', status.dot)} />{' '}
                {status.label}
              </p>
            </div>
          </div>

          {/* HEADLINE + context, one compact block. */}
          <div className="min-w-0">
            <h1
              id="chief-band-heading"
              className="font-serif text-[20px] font-semibold leading-tight tracking-tight text-on-iron sm:text-[22px]"
            >
              The Chief is <em className="not-italic text-accent-bright">on duty</em>.
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {initialTopicId ? (
                <>
                  <span className="inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-md border border-on-iron/15 bg-on-iron/5 px-3 py-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-iron-muted">
                      Objective
                    </span>
                    <span
                      className="truncate text-[13.5px] font-medium text-on-iron"
                      title={initialTopicTitle ?? 'this lesson'}
                    >
                      {initialTopicTitle ?? 'this lesson'}
                    </span>
                  </span>
                  {initialTopicSection && (
                    <span className="inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-md border border-on-iron/15 bg-on-iron/5 px-3 py-1.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-iron-muted">
                        Section
                      </span>
                      <span className="truncate text-[13.5px] font-medium text-on-iron">
                        {initialTopicSection}
                      </span>
                    </span>
                  )}
                </>
              ) : (
                picker
              )}
            </div>
          </div>

          {/* QUOTA METER — the day's fuel, compact desktop panel. */}
          <div
            className="hidden rounded-xl border border-on-iron/15 bg-on-iron/5 px-3.5 py-3 lg:block"
            title={quota ? 'Resets 00:00 UTC' : 'Calibrates on your first message'}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                Turns left today
              </h2>
              {quota ? (
                <p className="font-mono text-lg font-semibold leading-none text-on-iron">
                  {remaining}
                  <span className="text-[13px] text-on-iron-muted"> / {quota.cap}</span>
                </p>
              ) : (
                <p className="font-mono text-lg font-semibold leading-none text-on-iron-muted">—</p>
              )}
            </div>
            <div aria-hidden="true" className="mt-2 flex gap-1">
              {Array.from({ length: 12 }, (_, i) => {
                const filled = quota && remaining !== null ? Math.round((remaining / quota.cap) * 12) : 0;
                const low = quota && remaining !== null && remaining / quota.cap <= 0.15;
                return (
                  <span
                    key={i}
                    className={cn(
                      'h-1.5 flex-1 rounded-sm',
                      i < filled ? (low ? 'bg-warning' : 'bg-accent-bright') : 'bg-on-iron/15',
                    )}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-1">
        <div className="px-5 py-3">
          <dt className="sr-only">Mode</dt>
          <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
            Mode{' '}
            <b className="font-semibold normal-case tracking-normal text-on-iron">
              {mode === 'offline_coach' ? 'Offline coach' : mode === 'live' ? 'Live' : 'Standing by'}
            </b>
          </dd>
        </div>
        <div className="border-l border-on-iron/10 px-5 py-3 lg:hidden">
          <dt className="sr-only">Turns left</dt>
          <dd className="whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
            Turns{' '}
            <b className="font-semibold normal-case tracking-normal text-on-iron">
              {quota ? `${remaining}/${quota.cap}` : '—'}
            </b>
          </dd>
        </div>
      </dl>
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div
          className="h-full bg-accent-bright"
          style={{ width: `${quota && remaining !== null ? Math.round((remaining / quota.cap) * 100) : 0}%` }}
        />
      </div>
    </section>
  );
}

/** Amber/danger alarm tile — the mockup's annunciator language, on paper. */
function Annunciator({
  code,
  tone,
  role,
  action,
  children,
}: {
  code: string;
  tone: 'warning' | 'danger';
  role: 'status' | 'alert';
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      role={role}
      className={cn(
        'rounded-lg border border-l-4 p-3.5',
        tone === 'warning'
          ? 'border-warning-border border-l-warning bg-warning-soft'
          : 'border-danger-border border-l-danger bg-danger-soft',
      )}
    >
      <p
        className={cn(
          'flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em]',
          tone === 'warning' ? 'text-warning-text' : 'text-danger-text',
        )}
      >
        {code}
        <span
          aria-hidden="true"
          className={cn(
            'h-2 w-2 rounded-full animate-pulse motion-reduce:animate-none',
            tone === 'warning' ? 'bg-warning' : 'bg-danger',
          )}
        />
      </p>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3 text-[14px] leading-relaxed text-text">
        <span>{children}</span>
        {action}
      </div>
    </div>
  );
}

/** Grounding sources under a Chief bubble — snippet disclosure chips.
 *  (TutorCitation carries no lesson link today; when the contract gains one,
 *  the same chip becomes a Link — never a dead href until then.) */
function CitationRail({ citations, pending }: { citations: TutorCitation[]; pending?: boolean }) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = citations.find((c) => c.kbChunkId === openId) ?? null;
  return (
    <div className="mt-1.5 pl-[40px]">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
        {pending ? 'Pulling from the verified bank…' : 'Sources · verified bank'}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {citations.map((c) => (
          <button
            key={c.kbChunkId}
            type="button"
            aria-expanded={openId === c.kbChunkId}
            onClick={() => setOpenId((v) => (v === c.kbChunkId ? null : c.kbChunkId))}
            className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-[12.5px] font-medium text-text-secondary transition-colors duration-fast hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
          >
            <span aria-hidden="true" className="font-mono text-accent">
              §
            </span>
            <span className="max-w-[220px] truncate">{c.title ?? 'Verified reference'}</span>
            <span className="rounded-sm border border-border px-1 font-mono text-[9px] uppercase tracking-[0.12em] text-text-muted">
              KB
            </span>
          </button>
        ))}
      </div>
      {open && (
        <div className="mt-2 rounded-md border border-border bg-surface-2 p-3 text-[13px] leading-relaxed text-text-secondary">
          {open.snippet}
        </div>
      )}
    </div>
  );
}
