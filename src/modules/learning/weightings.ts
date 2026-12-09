/**
 * @module modules/learning/weightings
 * The authentic per-topic exam weightings contract (CLAUDE.md §5.5, §5.8). Mock
 * exams sample each section in proportion to how many of the paper's 100
 * questions actually come from it, so a simulation mirrors the real paper.
 *
 * THIS MODULE OWNS THE CONTRACT. The numbers below were researched from official
 * SOPEEC / ABSA breakdowns cross-checked with the published per-topic counts at
 * powerengineering101.com and the TSSA/SOPEEC Certification & Examination Guides
 * (June 2021). Two small sections (3A1 Applied Mathematics, 3A2 Code
 * Calculations) are flagged "estimated" in their notes — honestly, not as
 * official numbers. Where a paper is missing, callers fall back to equal-by-
 * objective so mock assembly still works.
 */

export type WeightConfidence = 'high' | 'medium' | 'estimated';

export interface PaperWeighting {
  /** Total questions on the paper (normalized to 100 for SOPEEC MC papers). */
  total: number;
  /** sectionKey (the leading token of a section title, e.g. "K", "B1", "13") -> question count. */
  sections: Record<string, number>;
  confidence: WeightConfidence;
  sources: string[];
  note?: string;
}

/** Real weightings, keyed by paper code. Section counts sum to 100 per paper. */
export const EXAM_WEIGHTINGS: Record<string, PaperWeighting> = {
  '4A': {
    total: 100,
    sections: { A: 7, B: 10, C: 4, D: 10, E: 6, F: 7, G: 7, H: 7, I: 10, J: 2, K: 15, L: 15 },
    confidence: 'high',
    sources: [
      'https://powerengineering101.com/power-engineering-exam-breakdowns/',
      'https://www.absa.ca/media/1143/ab-054_4th_class_syllabus_new.pdf',
    ],
    note: 'Boilers (K) + Boiler Systems (L) dominate at 15 each; Chem/Thermo (B), Plant/Fire Safety (D), Instrumentation (I) = 10 each.',
  },
  '4B': {
    total: 100,
    sections: { B1: 6, B2: 10, B3: 10, B4: 14, B5: 10, B6: 10, B7: 7, B8: 3, B9: 14, B10: 7, B11: 7, B12: 2 },
    confidence: 'high',
    sources: [
      'https://powerengineering101.com/power-engineering-exam-breakdowns/',
      'https://www.absa.ca/media/1143/ab-054_4th_class_syllabus_new.pdf',
    ],
    note: 'Boiler Operations (B4) and Refrigeration (B9) heaviest at 14 each.',
  },
  '3A1': {
    total: 100,
    sections: { '1': 4, '2': 23, '3': 54, '4': 19 },
    confidence: 'medium',
    sources: [
      'https://powerengineering101.com/power-engineering-exam-breakdowns/',
      'https://www.absa.ca/media/1144/ab-053_3rd_class_syllabus.pdf',
    ],
    note: 'Thermodynamics (3) dominates at 54. Applied Mathematics (1)=4 is an estimated split (PE101 folds math into calculation items).',
  },
  '3A2': {
    total: 100,
    sections: { '5': 5, '6': 3, '7': 19, '8': 14, '9': 21, '10': 6, '11': 26, '12': 6 },
    confidence: 'medium',
    sources: [
      'https://powerengineering101.com/power-engineering-exam-breakdowns/',
      'https://www.absa.ca/media/1144/ab-053_3rd_class_syllabus.pdf',
    ],
    note: 'SOPEEC publishes no per-section split; these are the published Power Engineering 101 counts (Fuels 9 + Flue gas 10 = 19; Controls 13 + DCS 13 = 26). Codes & Legislation 8 is split 5/3 between legislation (5) and Section I calcs (6) by textbook pages: estimated.',
  },
  '3B1': {
    total: 100,
    sections: { '13': 43, '14': 7, '15': 17, '16': 13, '17': 10, '18': 10 },
    confidence: 'high',
    sources: [
      'https://powerengineering101.com/power-engineering-exam-breakdowns/',
      'https://www.absa.ca/media/1144/ab-053_3rd_class_syllabus.pdf',
    ],
    note: 'Boilers (13)=43 encompasses classification, construction, heat-transfer, HP fittings, fuel/draft/flue-gas.',
  },
  '3B2': {
    total: 100,
    sections: { '19': 31, '20': 7, '21': 21, '22': 25, '23': 6, '24': 3, '25': 7 },
    confidence: 'high',
    sources: [
      'https://powerengineering101.com/power-engineering-exam-breakdowns/',
      'https://www.absa.ca/media/1144/ab-053_3rd_class_syllabus.pdf',
    ],
    note: 'Prime Movers (19)=31 largest; Refrigeration (22)=25 + Compressors (21)=21 ~ half the paper.',
  },
};

export function paperWeighting(paperCode: string): PaperWeighting | null {
  return EXAM_WEIGHTINGS[paperCode] ?? null;
}

/** A section's share of its paper as a fraction (0..1), or null if unknown. */
export function sectionWeightFraction(paperCode: string, sectionKey: string): number | null {
  const p = EXAM_WEIGHTINGS[paperCode];
  if (!p || p.total <= 0) return null;
  const count = p.sections[sectionKey];
  if (count == null) return null;
  return count / p.total;
}

/** Parse the leading section key from a title like "K. Boilers" or "13. Boilers" -> "K"/"13". */
export function sectionKeyFromTitle(title: string): string | null {
  const m = title.match(/^\s*([A-Za-z0-9]+)\s*\.\s/);
  return m?.[1] ?? null;
}
