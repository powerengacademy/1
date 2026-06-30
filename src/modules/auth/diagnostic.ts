import type { ClassLevel } from '@/contracts';
import { clampMastery } from '@/contracts';

/**
 * In-memory diagnostic placement questions (CLAUDE.md §5.1).
 *
 * IMPORTANT (CLAUDE.md §4.4/§13): these are NEVER persisted to the questions
 * table and NEVER marked verified/human_verified. They exist only to drive a
 * short baseline placement step in onboarding. They are illustrative samples,
 * not safety-critical exam content. The only thing written to the DB is the
 * resulting per-topic baseline `mastery` rows for the signed-in user.
 *
 * `topicSlug` is a stable logical key for a syllabus topic. Because there is no
 * seeded catalog yet, onboarding maps these to real `topics.id` values when (and
 * only when) matching rows exist; missing topics are skipped gracefully.
 */
export interface DiagnosticQuestion {
  id: string;
  topicSlug: string;
  topicLabel: string;
  stem: string;
  options: string[];
  answerIndex: number;
  /** Why the correct answer is correct — shown as a teaching moment after any wrong answer. */
  explanation?: string;
  /** Per-option teaching note for common wrong choices (keyed by option index). */
  distractorNotes?: Record<number, string>;
}

export const DIAGNOSTIC_QUESTIONS: readonly DiagnosticQuestion[] = [
  {
    id: 'diag-boilers-1',
    topicSlug: 'boilers',
    topicLabel: 'Boilers',
    stem: 'What is the primary purpose of a boiler safety (relief) valve?',
    options: [
      'To raise the operating pressure of the boiler',
      'To relieve pressure above the maximum allowable working pressure',
      'To drain water from the boiler',
      'To measure steam temperature',
    ],
    answerIndex: 1,
    explanation:
      'A safety valve is the last line of defence against over-pressure. It opens automatically when pressure exceeds the MAWP and vents steam until pressure drops back to a safe level — protecting the boiler shell and connected piping from a catastrophic failure.',
    distractorNotes: {
      0: 'Safety valves release pressure — they never raise it. Confusing them with pressure regulators (which can hold a set point) is common, but a safety valve only opens when something has already gone wrong.',
      2: 'Draining water is the job of a blowdown or drain valve. A safety valve sits on the steam side and only handles pressure relief.',
      3: 'Temperature is measured by thermometers or thermocouples mounted separately. A safety valve has no sensing element for temperature — it responds purely to pressure.',
    },
  },
  {
    id: 'diag-boilers-2',
    topicSlug: 'boilers',
    topicLabel: 'Boilers',
    stem: 'A water gauge glass on a steam boiler primarily indicates:',
    options: [
      'Steam pressure',
      'Fuel level',
      'Boiler water level',
      'Flue gas temperature',
    ],
    answerIndex: 2,
    explanation:
      'The gauge glass is a direct sight-glass connected to the boiler shell at the normal water level. It lets the operator confirm that water covers the heating surfaces — the single most critical check during a shift. Running low on water is the leading cause of boiler explosions.',
    distractorNotes: {
      0: 'Steam pressure is read on a pressure gauge, not a sight glass. The two instruments look similar on a panel drawing, which is why this one trips people up.',
      1: 'Fuel level has no connection to the boiler vessel itself. On a fire-tube boiler the fuel is in a separate day tank or supply line.',
      3: 'Flue gas temperature is measured by a pyrometer or thermocouple in the stack or economiser outlet — completely separate from the water-side instruments.',
    },
  },
  {
    id: 'diag-thermo-1',
    topicSlug: 'thermodynamics',
    topicLabel: 'Thermodynamics',
    stem: 'Latent heat of vaporization is the heat required to:',
    options: [
      'Raise the temperature of water by one degree',
      'Change water to steam at constant temperature',
      'Compress a gas at constant volume',
      'Cool steam back to its saturation point',
    ],
    answerIndex: 1,
    explanation:
      'Latent heat is "hidden" heat — it changes the phase of a substance without changing its temperature. At 100 °C and atmospheric pressure, you can add 2,257 kJ/kg to water and its temperature stays at 100 °C until every last drop has turned to steam. This is why saturated steam carries so much more energy per kilogram than hot water at the same temperature.',
    distractorNotes: {
      0: 'Adding heat to raise temperature by one degree is sensible heat — you can sense it with a thermometer. Latent heat, by definition, produces no temperature rise.',
      2: 'Compressing a gas at constant volume is an isochoric process. It involves work and internal energy change, not a phase change — latent heat applies to boiling and condensing, not compression.',
      3: 'Cooling steam to saturation is the reverse process (condensation) and releases the same quantity of latent heat — it does not require it. Knowing the direction matters on the exam.',
    },
  },
  {
    id: 'diag-thermo-2',
    topicSlug: 'thermodynamics',
    topicLabel: 'Thermodynamics',
    stem: 'Which scale is an absolute temperature scale?',
    options: ['Celsius', 'Fahrenheit', 'Kelvin', 'Baumé'],
    answerIndex: 2,
    explanation:
      'An absolute scale has its zero at absolute zero — the point of zero molecular motion. Kelvin starts there (0 K = −273.15 °C), so temperature ratios are physically meaningful in thermodynamic equations like the ideal gas law (PV = nRT). Celsius and Fahrenheit use arbitrary reference points.',
    distractorNotes: {
      0: 'Celsius sets 0 at water\'s freezing point — a convenient chemical reference, but not an absolute physical one. You cannot use Celsius directly in PV = nRT.',
      1: 'Fahrenheit was originally anchored to a salt-ice mixture and a human body temperature. Neither reference point has thermodynamic significance.',
      3: 'Baumé is a hydrometer scale for measuring specific gravity of liquids (acids, sugar solutions). It has nothing to do with temperature.',
    },
  },
  {
    id: 'diag-safety-1',
    topicSlug: 'plant-safety',
    topicLabel: 'Plant Safety',
    stem: 'Before entering a boiler for internal inspection, you must first:',
    options: [
      'Increase the firing rate',
      'Lock out and tag out, then verify isolation and ventilation',
      'Open the main steam stop valve',
      'Raise the water level above normal',
    ],
    answerIndex: 1,
    explanation:
      'Lockout/tagout (LOTO) is a legal requirement under occupational health and safety codes across every Canadian jurisdiction. Every energy source — fuel, steam, electrical — must be positively isolated and locked before a person enters a confined space. Ventilation is required to purge combustion gases and confirm an oxygen-safe atmosphere.',
    distractorNotes: {
      0: 'Increasing the firing rate while preparing to enter is obviously dangerous, but this distractor exists because candidates sometimes conflate a "boiler pre-inspection check" with a "burner warmup procedure." Never fire up a boiler you are about to enter.',
      2: 'Opening the main steam stop valve would introduce live, pressurized steam into the vessel while someone is inside — a fatal mistake. All steam connections must be isolated and blinded.',
      3: 'Water level is irrelevant once the boiler is taken off-line for entry. Raising it does not address the actual hazards: residual pressure, toxic gases, and unexpected re-energization.',
    },
  },
  {
    id: 'diag-pumps-1',
    topicSlug: 'pumps',
    topicLabel: 'Pumps & Auxiliaries',
    stem: 'Cavitation in a centrifugal pump is most commonly caused by:',
    options: [
      'Excess discharge pressure',
      'Insufficient net positive suction head (NPSH)',
      'Over-lubrication of the bearings',
      'Too low a motor speed',
    ],
    answerIndex: 1,
    explanation:
      'Cavitation occurs when the local pressure at the pump impeller drops below the vapour pressure of the liquid, causing bubbles to form. When those bubbles collapse they generate micro-shockwaves that erode impeller metal rapidly. NPSH available (NPSHa) must always exceed NPSHr (required) by a safe margin. Common causes: high suction lift, a blocked strainer, or a liquid running too hot.',
    distractorNotes: {
      0: 'Excess discharge pressure causes high head, which reduces flow and can overload the motor — but cavitation forms on the low-pressure suction side of the impeller, not the discharge side.',
      2: 'Over-lubrication affects bearing temperatures and can contaminate the pumped fluid, but it has no influence on the fluid mechanics that produce cavitation.',
      3: 'Running too slowly reduces flow and increases back-pressure from a high static head, but it lowers the velocity and therefore raises suction pressure — actually reducing cavitation risk rather than causing it.',
    },
  },
] as const;

export interface DiagnosticAnswer {
  questionId: string;
  selectedIndex: number;
}

export interface TopicBaseline {
  topicSlug: string;
  topicLabel: string;
  correct: number;
  total: number;
  /** 0-100 baseline mastery score for the topic. */
  score: number;
}

/** True if the chosen index is the correct answer for the given question. */
export function isCorrect(question: DiagnosticQuestion, selectedIndex: number): boolean {
  return question.answerIndex === selectedIndex;
}

/**
 * Score a set of diagnostic answers into per-topic baseline mastery (0-100).
 * Pure + deterministic so it can be unit-tested without a DB. Unanswered or
 * unknown question ids are ignored. Returns one entry per topic that had at
 * least one answered question.
 */
export function scoreDiagnostic(answers: readonly DiagnosticAnswer[]): TopicBaseline[] {
  const byId = new Map(DIAGNOSTIC_QUESTIONS.map((q) => [q.id, q]));
  const acc = new Map<string, { label: string; correct: number; total: number }>();

  for (const ans of answers) {
    const q = byId.get(ans.questionId);
    if (!q) continue;
    const entry = acc.get(q.topicSlug) ?? { label: q.topicLabel, correct: 0, total: 0 };
    entry.total += 1;
    if (isCorrect(q, ans.selectedIndex)) entry.correct += 1;
    acc.set(q.topicSlug, entry);
  }

  return Array.from(acc.entries()).map(([topicSlug, { label, correct, total }]) => ({
    topicSlug,
    topicLabel: label,
    correct,
    total,
    score: clampMastery(total === 0 ? 0 : Math.round((correct / total) * 100)),
  }));
}

/** The distinct topic slugs covered by the diagnostic, in first-seen order. */
export function diagnosticTopicSlugs(): string[] {
  const seen: string[] = [];
  for (const q of DIAGNOSTIC_QUESTIONS) {
    if (!seen.includes(q.topicSlug)) seen.push(q.topicSlug);
  }
  return seen;
}

/** Class levels offered in onboarding, with human labels. */
export const CLASS_LEVEL_LABELS: Record<ClassLevel, string> = {
  '5th': '5th Class',
  '4th': '4th Class',
  '3rd': '3rd Class',
  '2nd': '2nd Class',
  '1st': '1st Class',
  refrigeration: 'Refrigeration',
  compressor: 'Compressor',
  special_boiler: 'Special Boiler',
};
