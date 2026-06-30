import type {
  MasteryDelta,
  TutorAssessment,
  TutorChatMessage,
  TutorResponse,
} from '@/contracts';
import { masteryDeltasFor } from './assessment';

/**
 * Deterministic offline coach (CLAUDE.md §4.5). When the Anthropic API is
 * unreachable or no key is configured, the tutor falls back to a drill driven by
 * a SMALL in-memory sample question bank with stored explanations. It speaks the
 * same TutorResponse contract and updates mastery through the same
 * assessment -> MasteryDelta pipeline.
 *
 * IMPORTANT (CLAUDE.md §4.4/§13): these samples are illustrative ORIGINAL
 * questions held only in memory. They are NEVER persisted and NEVER marked
 * verified/human_verified. The coach must not present them as authoritative
 * safety facts — it frames them as practice and defers to verified content.
 */

export interface SampleQuestion {
  id: string;
  /** ClassLevel-ish tag, kept loose since these are not DB-backed. */
  classLevel: string;
  topicKey: string;
  stem: string;
  options: string[];
  /** index into options */
  answerIndex: number;
  explanation: string;
}

/** A tiny illustrative bank — NOT persisted, NOT verified. Typed as a non-empty
 * tuple-ish array via the FALLBACK_QUESTION accessor below so index access is safe. */
export const SAMPLE_BANK: readonly SampleQuestion[] = [
  {
    id: 'oc-boiler-safety-1',
    classLevel: '4th',
    topicKey: 'boiler-safety',
    stem: 'What is the primary purpose of a boiler low-water fuel cutoff?',
    options: [
      'To increase steam pressure on demand',
      'To stop the burner when water drops below a safe level',
      'To vent excess pressure to atmosphere',
      'To pre-heat feedwater before it enters the drum',
    ],
    answerIndex: 1,
    explanation:
      'A low-water fuel cutoff shuts off the burner if the water level falls below a safe point, preventing the heating surfaces from being exposed and overheating — a serious safety hazard. Always confirm the exact setpoints and test interval against your verified course material and the SOPEEC syllabus.',
  },
  {
    id: 'oc-safety-valve-1',
    classLevel: '4th',
    topicKey: 'boiler-safety',
    stem: 'Why must a boiler safety (relief) valve never be gagged or blocked during operation?',
    options: [
      'It would reduce fuel efficiency',
      'It would prevent the valve from relieving overpressure, risking an explosion',
      'It makes the gauge glass harder to read',
      'It increases feedwater consumption',
    ],
    answerIndex: 1,
    explanation:
      'The safety valve is the last line of defence against overpressure. Gagging or blocking it defeats that protection and can lead to a catastrophic failure. This is a procedure you must never perform — refer to verified procedures for testing safety valves safely.',
  },
  {
    id: 'oc-thermo-1',
    classLevel: '3rd',
    topicKey: 'thermodynamics',
    stem: 'In a steam plant, what does "latent heat of vaporization" describe?',
    options: [
      'Heat that raises water temperature toward its boiling point',
      'Heat absorbed to convert water to steam at constant temperature',
      'Heat lost through the stack',
      'Heat stored in the refractory',
    ],
    answerIndex: 1,
    explanation:
      'Latent heat of vaporization is the energy absorbed to turn water into steam without a temperature change. On the plant floor this is why a small mass of steam carries a large amount of energy. Confirm exact values against verified steam tables.',
  },
];

/** A guaranteed-present fallback question (the bank is a non-empty literal). */
const FALLBACK_QUESTION: SampleQuestion = SAMPLE_BANK[0] ?? {
  id: 'oc-fallback',
  classLevel: '4th',
  topicKey: 'general',
  stem: 'Placeholder drill question.',
  options: ['A', 'B'],
  answerIndex: 0,
  explanation: 'Placeholder explanation. Confirm against verified material.',
};

/** Pick a sample question for the targeted topic, falling back to the bank head. */
export function pickQuestion(topicKey: string | null): SampleQuestion {
  if (topicKey) {
    const match = SAMPLE_BANK.find((q) => q.topicKey === topicKey);
    if (match) return match;
  }
  return FALLBACK_QUESTION;
}

/** The text of the correct option for a question (safe access). */
export function correctOptionText(question: SampleQuestion): string {
  return question.options[question.answerIndex] ?? '';
}

/** Letter for a 0-based option index (0 -> 'A'). */
export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/**
 * Grade a learner's answer against a sample question, deterministically.
 *
 * STRICT MCQ (CLAUDE.md §4.4/§13 safety): for multiple choice we accept ONLY an
 * explicit selection — an option LETTER (A–D, optionally with a trailing dot) or
 * a 1-based NUMBER — mapped to answerIndex. We do NOT do fuzzy substring matching:
 * a phrase like "an explosion" or "overpressure" is NOT a demonstrated selection,
 * and quoting the option text (or all options) must not pass. Accepting vague text
 * on a SAFETY question would falsely certify understanding the learner has not
 * shown. Returns 'correct' | 'incorrect' (no partial credit on MCQ).
 */
export function gradeAnswer(question: SampleQuestion, answer: string): TutorAssessment {
  const normalized = answer.trim().toLowerCase();
  if (normalized.length === 0) return 'incorrect';

  // Strip a single trailing punctuation mark (e.g. "b." / "2)") then match exactly.
  const cleaned = normalized.replace(/[.)]$/, '').trim();

  // Letter selection: must be a single A–Z letter mapping to the correct index.
  if (/^[a-z]$/.test(cleaned)) {
    const idx = cleaned.charCodeAt(0) - 97; // 'a' -> 0
    return idx === question.answerIndex ? 'correct' : 'incorrect';
  }

  // Number selection: a 1-based option number mapping to the correct index.
  if (/^\d+$/.test(cleaned)) {
    const idx = Number.parseInt(cleaned, 10) - 1;
    return idx === question.answerIndex ? 'correct' : 'incorrect';
  }

  // Anything else (free text, quoted option text, "all of the above", …) is NOT a
  // demonstrated selection on a multiple-choice safety drill.
  return 'incorrect';
}

/** Format a question as a prompt the chat UI can render. */
export function formatQuestion(question: SampleQuestion): string {
  const opts = question.options
    .map((opt, i) => `${optionLetter(i)}. ${opt}`)
    .join('\n');
  return `${question.stem}\n\n${opts}\n\nReply with the letter of your answer.`;
}

/**
 * Recover the EXACT question that was last posed to the learner by matching the
 * most recent assistant message against the bank stems. This is the heart of the
 * grade-the-posed-question fix: each turn re-derived pickQuestion(topicKey) (the
 * topic's FIRST entry) even though the prior turn may have displayed a DIFFERENT
 * question — so the question shown ≠ the question graded, "correcting" a right
 * answer with unrelated info (a safety mismatch). We grade the posed object.
 *
 * Returns null when no prior assistant question is found (first turn).
 */
export function findPosedQuestion(history: TutorChatMessage[]): SampleQuestion | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m?.role !== 'assistant') continue;
    const content = m.content;
    // The posed question's stem appears verbatim in the assistant message. Match
    // the LAST stem present (a turn that grades+poses contains two stems — the
    // explained one and the newly posed one; the newly posed is what we grade next).
    let best: { question: SampleQuestion; at: number } | null = null;
    for (const q of SAMPLE_BANK) {
      const at = content.lastIndexOf(q.stem);
      if (at >= 0 && (!best || at > best.at)) best = { question: q, at };
    }
    if (best) return best.question;
    return null; // most recent assistant msg had no recognizable question
  }
  return null;
}

interface OfflineCoachInput {
  sessionId: string;
  message: string;
  history: TutorChatMessage[];
  topicKey: string | null;
  topicId: string | null;
}

/**
 * Drive one offline-coach turn deterministically.
 *
 * Turn shape:
 *  - First turn (no prior assistant question): pose a drill question. No grading.
 *  - Subsequent turn: grade the learner's answer to the previously posed question,
 *    explain, update mastery via the shared pipeline, then pose the next question.
 */
export function runOfflineCoach(input: OfflineCoachInput): TutorResponse {
  const { sessionId, message, history, topicKey, topicId } = input;

  // Grade against the question ACTUALLY posed last turn (recovered from history),
  // NOT a freshly re-picked one — so posed and graded are always the same object.
  const posed = findPosedQuestion(history);

  if (!posed || message.trim().length === 0) {
    const opening = pickQuestion(topicKey);
    const content = [
      "The live tutor is briefly unreachable — I'll drill you from a sample question bank meanwhile. Let's go.",
      '',
      formatQuestion(opening),
    ].join('\n');
    return {
      sessionId,
      content,
      assessment: null,
      citations: [],
      masteryDeltas: [],
      mode: 'offline_coach',
      tokensUsed: 0,
    };
  }

  const assessment = gradeAnswer(posed, message);
  const verdict =
    assessment === 'correct'
      ? 'Correct — well reasoned.'
      : `Not quite. The answer is ${optionLetter(posed.answerIndex)}: ${correctOptionText(posed)}.`;

  // Pose the next distinct question to keep the loop moving (distinct from the one
  // just graded — never re-pose the same item back-to-back).
  const next = SAMPLE_BANK.find((q) => q.id !== posed.id) ?? posed;

  const content = [
    verdict,
    '',
    posed.explanation, // explanation belongs to the GRADED question, not a re-pick
    '',
    'Next one:',
    '',
    formatQuestion(next),
  ].join('\n');

  const masteryDeltas: MasteryDelta[] = masteryDeltasFor(assessment, topicId);

  return {
    sessionId,
    content,
    assessment,
    citations: [],
    masteryDeltas,
    mode: 'offline_coach',
    tokensUsed: 0,
  };
}
