/**
 * @module papers
 * Every SOPEEC paper the academy covers, 4th Class to 1st Class, and where each one stands:
 *  - native:      new-style content (taught point by point from the textbook), in the learner app
 *  - legacy:      the older bank content, served in the learner app until it gets the new treatment
 *  - development: listed in the catalog, no content yet
 * Pure data, safe on client and server. Content files live in modules/coach-app/data/<CODE>/.
 */
export type PaperStatus = 'native' | 'legacy' | 'development';
export type ClassLevel = '4th' | '3rd' | '2nd' | '1st';

export interface PaperInfo {
  /** SOPEEC code, upper case: '3A2'. URLs use it lower-cased. */
  code: string;
  classLevel: ClassLevel;
  /** What the paper covers, as the catalog shows it. Null where not yet written. */
  subject: string | null;
  status: PaperStatus;
}

export const CLASS_LABEL: Record<ClassLevel, string> = {
  '4th': '4th Class', '3rd': '3rd Class', '2nd': '2nd Class', '1st': '1st Class',
};

export const PAPERS: readonly PaperInfo[] = [
  { code: '4A', classLevel: '4th', subject: 'Applied mechanics, electrical & boilers', status: 'legacy' },
  { code: '4B', classLevel: '4th', subject: 'Boiler operations, refrigeration & HVAC', status: 'legacy' },
  { code: '3A1', classLevel: '3rd', subject: 'Mechanics & thermodynamics', status: 'legacy' },
  { code: '3A2', classLevel: '3rd', subject: 'Codes, fuels, piping & electrical', status: 'native' },
  { code: '3B1', classLevel: '3rd', subject: 'Boilers & pressure vessels', status: 'legacy' },
  { code: '3B2', classLevel: '3rd', subject: 'Prime movers, compressors & refrigeration', status: 'legacy' },
  ...(['2A1', '2A2', '2A3', '2B1', '2B2', '2B3'] as const).map((code) => ({ code, classLevel: '2nd' as const, subject: null, status: 'development' as const })),
  ...(['1A1', '1A2', '1A3', '1B1', '1B2', '1B3'] as const).map((code) => ({ code, classLevel: '1st' as const, subject: null, status: 'development' as const })),
];

const byCode = new Map(PAPERS.map((p) => [p.code, p]));

/** A paper by code, any case ('3a2' or '3A2'); undefined if it isn't one of ours. */
export function paperInfo(code: string): PaperInfo | undefined {
  return byCode.get(code.toUpperCase());
}

/** Papers with content in the learner app (native or legacy). */
export const isLive = (p: PaperInfo): boolean => p.status !== 'development';

export const CLASSES: readonly ClassLevel[] = ['4th', '3rd', '2nd', '1st'];
export const papersOfClass = (c: ClassLevel): PaperInfo[] => PAPERS.filter((p) => p.classLevel === c);
/** True when none of a class's papers have content yet (shown as one "in development" line). */
export const classInDevelopment = (c: ClassLevel): boolean => papersOfClass(c).every((p) => p.status === 'development');
/** "2A1, 2A2, 2A3, 2B1, 2B2 and 2B3" */
export function paperList(c: ClassLevel): string {
  const codes = papersOfClass(c).map((p) => p.code);
  return codes.length > 1 ? `${codes.slice(0, -1).join(', ')} and ${codes[codes.length - 1]}` : codes.join('');
}
