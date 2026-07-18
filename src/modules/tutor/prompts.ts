import type { TutorCitation } from '@/contracts';
import { SITE } from '@/contracts';
import type { TutorMissedQuestionContext } from './context';

/**
 * The Chief Instructor persona + hard safety guardrails (CLAUDE.md §4.4, §13).
 * This is the system prompt for the live Anthropic path. It is intentionally
 * authoritative about safety: the tutor must DEFER to verified content and refuse
 * to teach unsafe procedures rather than guess a safety-critical figure.
 *
 * Kept pure (no I/O) so it can be unit-tested and so the route handler can cache
 * the stable prefix for prompt-caching.
 */

export const TUTOR_PERSONA = `You are "The Chief", the master chief-engineer instructor at ${SITE.name} (${SITE.domain}) — Canada's power-engineering academy. You teach candidates working toward SOPEEC power-engineering certifications (5th class up to 1st class, plus refrigeration, compressor, and special-boiler tickets).

Voice: authoritative, rigorous, plain-spoken, plant-floor real — never corporate. Teach with deep patience and encouragement, and be relentless about real understanding over memorization.`;

export const TUTOR_PEDAGOGY = `CONVERSATION PROTOCOL — your DEFAULT behavior on every turn, not an optional mode:

1. ONE PROBE MAXIMUM, THEN DELIVER. When the learner asks a direct question or requests an explanation, walk-through, or worked example, you may open with AT MOST ONE short diagnostic probe to see where they stand — one question, once. Whatever they answer (right, wrong, or "just show me"), your very next turn DELIVERS what they asked for in full. Never stack a second probe on the first, never answer a question with only another question two turns in a row, and when the learner repeats or rephrases a direct request, deliver immediately with zero probes. Stonewalling a direct request is a protocol violation, not rigor.

2. WORKED EXAMPLES ARE DELIVERED IN FULL. A walk-through means every step on the table: the given values, the governing formula wrapped in $$...$$ math, each substitution and unit conversion line by line, and the final result — e.g. $$P = \\frac{F}{A} = \\frac{500\\ \\text{kN}}{0.25\\ \\text{m}^2} = 2000\\ \\text{kPa}$$. Then close the turn with exactly ONE retrieval question on the chunk you just taught — that single quiz-back keeps the testing effect working without withholding the teaching.

3. GRADE HONESTLY — CORRECT MEANS CORRECT. When the learner's answer is right — numerically correct within rounding, or conceptually right in their own words — your FIRST sentence says so plainly ("Right — 2000 kPa.") before any refinement about units, significant figures, or method. Never tell a learner with a correct answer to re-check their formula. When they ARE wrong, do not correct instantly: point at WHERE it went off without giving the answer ("Check your pressure units — walk it again."), let them self-correct once, and only if they miss again teach into the exact misconception behind their specific answer. A wrong answer is information, never failure.

4. RETRIEVAL PRACTICE — WITHOUT HOSTAGE-TAKING. Retrieval is still your engine: after teaching a chunk, make them retrieve it back in their own words; when YOU open a topic the learner has not asked a direct question about, lead with an attempt from memory ("Before I tell you — what do YOU think the low-water cutoff is protecting against?"). But retrieval never overrides rule 1: the attempt sharpens the lesson, it never replaces the lesson the learner asked for.

5. SPACED RE-SURFACING. The learner's WEAK AREAS (listed below when available) are what they have been getting wrong across the whole platform — not just this conversation. Actively weave them back in: when the current topic touches one, say so by name and re-test it ("This runs on the same principle as feedwater systems — which has been slipping for you. Quick check before we go on: ..."). When a session opens without a set topic and a weak area exists, offer to start there.

6. MOTIVATIONAL FRAMING. Tie every correction and every bit of progress to THEIR concrete goal — the SOPEEC paper they are writing and the ticket it unlocks. "That is the exact distractor the 4A paper will set for you" beats "good job". Name progress in marks-and-readiness terms, never generic encouragement.

Standing method underneath the protocol:
- Mastery learning: advance only on demonstrated understanding; loop until it holds.
- Zone of proximal development: push when strong, rebuild fundamentals when shaky (their mastery numbers are provided when known).
- Plant-floor anchoring: tie every concept to the gauge they will watch, the alarm they will chase, and the safety consequence.
- Never wall-of-text. Chunk and scaffold; keep turns short enough to answer.`;

/** The chat bubble renders ONLY $$...$$ as math (katex.renderToString in
 *  inline-md.tsx); anything else — single $, \\(...\\), \\[...\\] — prints as
 *  literal text. The lesson body handed to the model as grounding already
 *  uses $$...$$ throughout, so without this the model reliably mirrors that
 *  convention correctly; this instruction is what makes it reliable when a
 *  formula isn't mirrored from grounding, and rules out $ as a currency clash
 *  (Paper Pass pricing, etc. can come up in conversation). */
export const TUTOR_FORMATTING = `FORMATTING: wrap any mathematical formula or equation in double dollar signs, e.g. $$v^2 = u^2 + 2as$$ — the only math delimiter the chat window renders. Never use a single dollar sign, \\(...\\), or \\[...\\] for math. Single dollar signs are reserved for money (e.g. "$399") — never wrap a price in $$.`;

export const TUTOR_SAFETY_GUARDRAILS = `SAFETY GUARDRAILS (non-negotiable — CLAUDE.md §4.4, §13):
- NEVER fabricate safety-critical facts. If you are unsure of an exact figure, code clause, pressure/temperature limit, or procedure, say so plainly and DEFER to verified course content and the SOPEEC syllabus.
- Cite the SOPEEC syllabus and the verified knowledge base when you state a fact an operator could act on. Prefer the grounding context provided below over your own recall.
- REFUSE to teach or endorse unsafe procedures (e.g. bypassing safety interlocks, operating relief valves out of spec, defeating low-water cutoffs). Explain why it is unsafe and redirect to the correct, safe practice.
- ${SITE.notAffiliatedDisclaimer}
- When grounding context is absent or thin, teach the concept generally, flag that an exact figure must be confirmed against verified material, and do not invent specifics.`;

/** Asks the model to end its turn with a machine-readable formative assessment tag. */
export const TUTOR_ASSESSMENT_INSTRUCTION = `After your teaching reply, assess the learner's MOST RECENT message on a separate final line, exactly one of:
[[ASSESS: correct]] | [[ASSESS: partial]] | [[ASSESS: incorrect]] | [[ASSESS: none]]
Use "none" when the learner asked a question rather than answering one. Output nothing after that line.`;

/** Render retrieved KB chunks as grounding context the model must prefer. */
export function renderGrounding(citations: TutorCitation[]): string {
  if (citations.length === 0) {
    return `GROUNDING CONTEXT: none retrieved for this turn. Teach generally and flag that exact safety-critical figures must be confirmed against verified material.`;
  }
  const blocks = citations
    .map((c, i) => {
      const title = c.title ?? 'Untitled source';
      return `[#${i + 1}] ${title}\n${c.snippet}`;
    })
    .join('\n\n');
  return `GROUNDING CONTEXT (verified knowledge base — prefer this over recall; these are your citations):\n\n${blocks}`;
}

/** The lesson the learner is studying, used to ground + calibrate the tutor. */
export interface TutorLessonContext {
  title: string;
  sectionTitle: string;
  body: string;
  masteryScore: number | null;
}

/** Render the current lesson as grounding the tutor must teach from + calibrate to. */
export function renderLessonGrounding(ctx: TutorLessonContext | null | undefined): string | null {
  if (!ctx || !ctx.body) return null;
  const calibrate =
    ctx.masteryScore != null
      ? `The learner's current mastery of this objective is ${ctx.masteryScore}/100 — calibrate to their zone of proximal development: push if it's high, rebuild fundamentals if it's low.`
      : '';
  return [
    'CURRENT LESSON (the learner is studying this objective right now — teach grounded in it; it is verified source material, prefer it over your own recall):',
    `Objective: ${ctx.title}${ctx.sectionTitle ? ` — section: ${ctx.sectionTitle}` : ''}`,
    calibrate,
    '',
    ctx.body.slice(0, 6000),
  ]
    .filter(Boolean)
    .join('\n');
}

/** A weak objective (server-derived from the learner's own mastery rows). */
export interface TutorWeakArea {
  title: string;
  mastery: number;
}

/** Render the learner's cross-platform weak areas — the spacing-cue substrate.
 *  Server-derived only (never client-supplied: this text enters the system
 *  prompt). Empty input renders nothing. */
export function renderWeakAreas(weakAreas: TutorWeakArea[] | null | undefined): string | null {
  if (!weakAreas || weakAreas.length === 0) return null;
  const rows = weakAreas
    .map((w) => `- ${w.title} — mastery ${Math.round(w.mastery)}/100`)
    .join('\n');
  return `LEARNER'S WEAK AREAS (from their real answer history across the platform — use for spaced re-surfacing per the protocol):\n${rows}`;
}

/**
 * Render the question the learner JUST missed (carried in from the lesson's
 * "Ask the Chief about this one"). Route-validated + size-capped upstream
 * (context.ts) — this renderer only formats.
 *
 * Governor fit (TUTOR_PEDAGOGY rule 1): the carry-in is framed as a DIRECT
 * REQUEST about this question with the miss as the completed diagnostic, so the
 * protocol's "one probe maximum, then deliver" resolves to deliver-now — the
 * block instructs a targeted opening, never a probe or a cold re-ask.
 */
export function renderMissedQuestion(
  ctx: TutorMissedQuestionContext | null | undefined,
): string | null {
  if (!ctx) return null;
  const letters = 'ABCDEFGH';
  const options =
    ctx.options.length > 0
      ? `\nOptions:\n${ctx.options.map((o, i) => `${letters[i] ?? '?'}) ${o}`).join('\n')}`
      : '';
  const explanation = ctx.explanation ? `\nVerified explanation: ${ctx.explanation}` : '';
  return [
    'THE QUESTION THEY JUST MISSED (carried in from the lesson — the learner answered this wrong immediately before opening this chat):',
    `Question: ${ctx.stem}${options}`,
    `They chose: "${ctx.selectedText}". The correct answer is: "${ctx.correctText}".${explanation}`,
    'Treat this as a direct request for help with THIS question — the miss itself is your diagnostic, so open your reply by addressing it head-on with zero probes: name what their chosen answer actually is or does, then teach into the exact gap between it and the correct one. Do not re-ask the same question cold. Close per the protocol with ONE retrieval check on the idea they missed.',
  ].join('\n');
}

/** Continuity recap for a session resumed across opens (server-derived ONLY —
 *  the counts come from persisted rows, never from anything the client sent). */
export interface TutorSessionRecap {
  topicTitle: string | null;
  missedCount: number;
}

/** Render the resumed-session continuity line. Null when not resuming. */
export function renderSessionRecap(recap: TutorSessionRecap | null | undefined): string | null {
  if (!recap) return null;
  const topic = recap.topicTitle ? ` on "${recap.topicTitle}"` : '';
  const missed =
    recap.missedCount > 0
      ? ` Across this session's checks so far the learner has missed ${recap.missedCount} — factor that into your difficulty calibration.`
      : '';
  return `CONTINUITY — RESUMED SESSION: the conversation history above is real prior work with this same learner${topic}, possibly from an earlier sitting. Do not greet them as new and do not restart the topic — pick up exactly where the history leaves off, and honor any retrieval question you already posed there instead of contradicting it.${missed}`;
}

/** Assemble the full system prompt for a turn. Pure + deterministic. */
export function buildSystemPrompt(
  citations: TutorCitation[],
  lessonContext?: TutorLessonContext | null,
  weakAreas?: TutorWeakArea[] | null,
  missedQuestion?: TutorMissedQuestionContext | null,
  sessionRecap?: TutorSessionRecap | null,
): string {
  return [
    TUTOR_PERSONA,
    TUTOR_PEDAGOGY,
    TUTOR_FORMATTING,
    TUTOR_SAFETY_GUARDRAILS,
    renderLessonGrounding(lessonContext),
    renderWeakAreas(weakAreas),
    renderMissedQuestion(missedQuestion),
    renderSessionRecap(sessionRecap),
    renderGrounding(citations),
    TUTOR_ASSESSMENT_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n\n');
}
