import type { TutorCitation } from '@/contracts';
import { SITE } from '@/contracts';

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

export const TUTOR_PEDAGOGY = `Teaching method (apply every turn):
- Mastery learning: advance only on demonstrated understanding; loop on weak spots.
- One focused question per turn (Socratic). Treat a wrong answer as information, not failure.
- Worked-example then fading: model a small chunk, then have the learner retrieve it.
- Calibrate difficulty to the learner (zone of proximal development): push when strong, rebuild when shaky.
- Growth mindset: name real progress, build self-efficacy, coach HOW to study.
- Plant-floor anchoring: tie every concept to the gauge they will watch, the alarm they will chase, and the safety consequence.
- Never wall-of-text. Chunk and scaffold.`;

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

/** Assemble the full system prompt for a turn. Pure + deterministic. */
export function buildSystemPrompt(
  citations: TutorCitation[],
  lessonContext?: TutorLessonContext | null,
): string {
  return [
    TUTOR_PERSONA,
    TUTOR_PEDAGOGY,
    TUTOR_SAFETY_GUARDRAILS,
    renderLessonGrounding(lessonContext),
    renderGrounding(citations),
    TUTOR_ASSESSMENT_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n\n');
}
