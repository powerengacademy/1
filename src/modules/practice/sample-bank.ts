import type { Question } from '@/contracts';

/**
 * IN-MEMORY DEMO QUESTION BANK — NOT PERSISTED, NOT VERIFIED.
 *
 * There is no seeded content in the DB yet (CLAUDE.md §13). To make the practice
 * / exam / review flows demonstrable, this module ships a tiny set of original,
 * SOPEEC-flavored sample questions held purely in memory. They are deliberately
 * marked `verificationStatus: 'draft'` and `status: 'draft'` — NOTHING here is
 * verified, and none of it is ever written to the database (CLAUDE.md §4.4/§13).
 *
 * The real empty-DB path is handled separately by the data layer; these samples
 * exist only so the UI flow can be exercised before the verified bank lands.
 */

const NOW = '2026-01-01T00:00:00.000Z';

// Deterministic, clearly-synthetic UUIDs (all-zero prefix) so nothing collides
// with real DB rows yet they still satisfy the Uuid contract.
const COURSE_ID = '00000000-0000-4000-8000-0000000000c0';
const TOPIC_THERMO = '00000000-0000-4000-8000-000000000071';
const TOPIC_BOILERS = '00000000-0000-4000-8000-000000000072';
const TOPIC_SAFETY = '00000000-0000-4000-8000-000000000073';

export const SAMPLE_TOPIC_TITLES: Record<string, string> = {
  [TOPIC_THERMO]: 'Thermodynamics',
  [TOPIC_BOILERS]: 'Boiler Operation',
  [TOPIC_SAFETY]: 'Plant Safety',
};

function q(
  idSuffix: string,
  topicId: string,
  stem: string,
  options: string[],
  answerIndex: number,
  explanation: string,
  difficultyValue: 1 | 2 | 3 | 4 | 5,
): Question {
  const difficulty = difficultyValue <= 2 ? 'easy' : difficultyValue >= 4 ? 'hard' : 'medium';
  return {
    id: `00000000-0000-4000-8000-0000000000${idSuffix.padStart(2, '0')}`,
    topicId,
    courseId: COURSE_ID,
    classLevel: '4th',
    stem,
    options,
    answerIndex,
    explanation,
    difficulty,
    difficultyValue,
    tags: [],
    // Explicitly UNVERIFIED demo content — never promote to a verified state.
    verificationStatus: 'draft',
    verifiedBy: null,
    verifiedAt: null,
    authorId: null,
    status: 'draft',
    locale: 'en',
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export const SAMPLE_QUESTIONS: Question[] = [
  q(
    '01',
    TOPIC_THERMO,
    'Saturated steam is best described as steam that is:',
    [
      'Heated above its boiling point at the given pressure',
      'At the temperature of vaporization for its pressure, with no superheat',
      'Mixed with liquid water droplets in suspension',
      'Cooled below its condensation point',
    ],
    1,
    'Saturated steam exists at the saturation temperature corresponding to its pressure. It carries no superheat; adding heat at constant pressure would superheat it, removing heat would begin condensation.',
    2,
  ),
  q(
    '02',
    TOPIC_THERMO,
    'Latent heat of vaporization is the energy required to:',
    [
      'Raise water temperature by one degree',
      'Convert saturated water to saturated steam at constant temperature',
      'Superheat steam past saturation',
      'Compress steam adiabatically',
    ],
    1,
    'Latent heat is absorbed at constant temperature during the phase change from saturated water to saturated steam — no temperature rise occurs while the phase change is in progress.',
    3,
  ),
  q(
    '03',
    TOPIC_BOILERS,
    'The primary purpose of a boiler water level gauge glass is to:',
    [
      'Indicate steam pressure',
      'Show the actual water level in the boiler drum',
      'Measure feedwater flow rate',
      'Display flue gas temperature',
    ],
    1,
    'The gauge glass gives the operator a direct visual indication of the water level in the steam/water drum — a primary safety reference. It must be blown down regularly to confirm a true reading.',
    1,
  ),
  q(
    '04',
    TOPIC_BOILERS,
    'A primary reason for performing a boiler bottom blowdown is to:',
    [
      'Increase steam superheat',
      'Remove accumulated sludge and sediment from the lowest point',
      'Raise drum pressure quickly',
      'Test the safety valve lift pressure',
    ],
    1,
    'Bottom (mud-drum) blowdown removes sludge and heavy sediment that settle at the lowest point of the boiler, controlling deposits that impair heat transfer and circulation.',
    3,
  ),
  q(
    '05',
    TOPIC_SAFETY,
    'If the gauge glass suddenly shows no visible water (a high or low reading is unclear), the operator should FIRST:',
    [
      'Increase the firing rate',
      'Perform a gauge-glass blowdown test to confirm a true reading',
      'Open the main steam stop valve',
      'Add chemical treatment to the feedwater',
    ],
    1,
    'A lost or doubtful gauge-glass reading must be confirmed by blowing down the gauge glass to verify whether the level is genuinely lost. Acting on an unverified reading (e.g. firing harder on a possible low-water condition) is dangerous.',
    4,
  ),
  q(
    '06',
    TOPIC_SAFETY,
    'The function of a boiler safety (relief) valve is to:',
    [
      'Maintain a constant water level',
      'Relieve pressure automatically above the set point to prevent overpressure',
      'Control combustion air',
      'Indicate steam temperature',
    ],
    1,
    "The safety valve is the boiler's last line of overpressure protection: it lifts automatically once pressure reaches the set point, discharging steam to keep pressure within safe limits.",
    2,
  ),
];
