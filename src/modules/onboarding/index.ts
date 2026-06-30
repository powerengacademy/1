/**
 * @module modules/onboarding
 * The redesigned aspiration-funnel onboarding (the onboarding redesign brief).
 * A single, coherent emotional journey that WRAPS the existing diagnostic/engine
 * wiring (modules/auth + modules/learning) rather than forking it.
 *
 * This barrel exports only environment-agnostic logic (personas, pacing math,
 * schemas) so it is safe in client and server and in unit tests. Side-effecting
 * modules are imported directly:
 *   - './actions'   ('use server')
 *   - './components/*' ('use client')
 *   - './reveal-data' (server-only)
 */
export {
  PERSONAS,
  PERSONA_OPTIONS,
  CLASS_CAREER_FRAMING,
  personaCopy,
  isPersona,
  type Persona,
  type PersonaOption,
  type PersonaCopy,
} from './personas';
export {
  PACE_HOURS,
  PACES,
  GRIND_FLOOR_WEEKS,
  FULL_PREP_HOURS,
  READY_TARGET,
  isPace,
  addWeeksIso,
  daysBetween,
  remainingHours,
  estimatePace,
  computePacing,
  validateTargetDate,
  classWord,
  type Pace,
  type PaceEstimate,
  type PacingInput,
  type PacingResult,
  type DateVerdict,
} from './pacing';
export {
  Persona as PersonaSchema,
  StudyPace,
  nameStepSchema,
  personaStepSchema,
  classDateStepSchema,
  paceStepSchema,
  revealEmailSchema,
  createAccountSchema,
  targetDateSchema,
  type NameStepInput,
  type PersonaStepInput,
  type ClassDateStepInput,
  type PaceStepInput,
  type RevealEmailInput,
  type CreateAccountInput,
} from './schemas';
export {
  buildRevealFromAnswers,
  genericMilestones,
  type BuildRevealInput,
} from './reveal-client';
