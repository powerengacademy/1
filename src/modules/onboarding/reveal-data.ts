import 'server-only';
import type { ClassLevel } from '@/contracts';
import { getProfile } from '@/modules/auth';
import { getLearningOverview } from '@/modules/learning/data';
import { getDashboardData } from '@/modules/dashboard';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { scoreDiagnostic, type DiagnosticAnswer } from '@/modules/auth/diagnostic';
import { computePacing, type PacingResult, type Pace, isPace } from './pacing';
import { isPersona, type Persona } from './personas';
import { milestonesFromDiagnostic } from './reveal-client';

/**
 * @module modules/onboarding/reveal-data (server-only)
 * Assembles the REAL data for the pathway reveal from the engine — readiness,
 * strong/weak areas, the milestone path, and honest pacing. It NEVER fabricates
 * numbers: readiness comes from computeReadiness via getLearningOverview (when a
 * catalog is seeded) and falls back to the diagnostic baseline average otherwise,
 * so the reveal is always honest and always renders.
 */

export interface RevealMilestone {
  id: string;
  /** "chapter" | "chapter_exam" | "mock" | "ready" — drives the icon + label. */
  kind: 'chapter' | 'chapter_exam' | 'mock' | 'ready';
  title: string;
  /** Optional weight hint (real exam weighting share, %) for chapter milestones. */
  weightPct?: number;
}

export interface RevealArea {
  title: string;
  mastery: number;
}

export interface RevealData {
  firstName: string;
  persona: Persona | null;
  targetClass: ClassLevel;
  className: string;
  targetDate: string | null;
  /** Committed pace if already chosen. */
  pace: Pace | null;
  /** Starting readiness 0-100 — the honest "you're at ~X%". */
  readiness: number;
  /** Strongest areas (for "strong in A"). */
  strong: RevealArea[];
  /** Weakest areas (for "we'll focus on B"). */
  weak: RevealArea[];
  /** The drawn path: chapters → chapter exams → mocks → exam-ready. */
  milestones: RevealMilestone[];
  /** Both honest paces, intense first. */
  pacing: PacingResult;
  /** True when there is no seeded catalog yet (reveal uses diagnostic baseline). */
  awaitingContent: boolean;
}

const CLASS_LABEL: Record<ClassLevel, string> = {
  '5th': '5th Class',
  '4th': '4th Class',
  '3rd': '3rd Class',
  '2nd': '2nd Class',
  '1st': '1st Class',
  refrigeration: 'Refrigeration',
  compressor: 'Compressor',
  special_boiler: 'Special Boiler',
};

/** Build milestones from the engine path (real sections + weightings). */
function milestonesFromOverview(
  sections: Awaited<ReturnType<typeof getLearningOverview>>['path']['sections'],
): RevealMilestone[] {
  const out: RevealMilestone[] = [];
  // Group chapters; after every ~3 chapters insert a checkpoint exam to pace it.
  sections.forEach((s, i) => {
    out.push({ id: `chapter-${s.sectionId}`, kind: 'chapter', title: s.title });
    out.push({
      id: `chapterexam-${s.sectionId}`,
      kind: 'chapter_exam',
      title: `${shortTitle(s.title)} chapter exam`,
    });
    if ((i + 1) % 3 === 0 && i < sections.length - 1) {
      out.push({ id: `mock-${i}`, kind: 'mock', title: 'Timed mock exam' });
    }
  });
  out.push({ id: 'mock-final-1', kind: 'mock', title: 'Full timed mock exam' });
  out.push({ id: 'mock-final-2', kind: 'mock', title: 'Second timed mock — prove it' });
  out.push({ id: 'ready', kind: 'ready', title: 'Exam-ready' });
  return out;
}

function shortTitle(title: string): string {
  // Strip a leading "K. " / "13. " section key for a cleaner milestone label.
  return title.replace(/^\s*[A-Za-z0-9]+\.\s*/, '').trim() || title;
}

/**
 * Compute the reveal payload. `diagnosticRaw` (the just-submitted answers JSON)
 * lets us show a baseline immediately even before mastery rows propagate or when
 * the catalog isn't seeded — so the reveal is honest and never empty.
 */
export async function getRevealData(diagnosticRaw?: string): Promise<RevealData> {
  const profile = await getProfile();
  const targetClass = (profile?.targetClass ?? '4th') as ClassLevel;
  const persona = isPersona(profile?.persona) ? (profile!.persona as Persona) : null;
  const pace = isPace(profile?.studyPace) ? (profile!.studyPace as Pace) : null;
  const firstName = (profile?.firstName ?? '').trim();
  const targetDate = profile?.examDate ?? null;
  // The learner's calendar day (stored timezone; UTC until synced) anchors the
  // honest pacing math.
  const today = todayInTimeZone(resolveUserTimeZone(profile?.timezone));

  const [overview, dashboard] = await Promise.all([getLearningOverview(), getDashboardData()]);

  // Strong/weak areas + readiness from the engine when content exists.
  let readiness: number;
  let strong: RevealArea[] = [];
  let weak: RevealArea[] = [];
  let milestones: RevealMilestone[];
  const awaitingContent = overview.path.awaitingContent;

  if (!awaitingContent && overview.path.sections.length > 0) {
    readiness = Math.round(overview.readiness.score);
    const objectives = overview.path.sections.flatMap((s) =>
      s.objectives.map((o) => ({ title: o.title, mastery: o.mastery })),
    );
    const sorted = [...objectives].sort((a, b) => b.mastery - a.mastery);
    strong = sorted.filter((o) => o.mastery > 0).slice(0, 3);
    weak = [...objectives].sort((a, b) => a.mastery - b.mastery).slice(0, 3);
    milestones = milestonesFromOverview(overview.path.sections);
  } else {
    // No seeded catalog — derive an honest baseline from the diagnostic itself.
    const baselines = diagnosticRaw ? scoreDiagnostic(parseAnswers(diagnosticRaw)) : [];
    if (baselines.length > 0) {
      readiness = Math.round(baselines.reduce((s, b) => s + b.score, 0) / baselines.length);
      const sorted = [...baselines].sort((a, b) => b.score - a.score);
      strong = sorted
        .filter((b) => b.score >= 75)
        .slice(0, 3)
        .map((b) => ({ title: b.topicLabel, mastery: b.score }));
      weak = [...baselines]
        .sort((a, b) => a.score - b.score)
        .filter((b) => b.score < 75)
        .slice(0, 3)
        .map((b) => ({ title: b.topicLabel, mastery: b.score }));
    } else {
      readiness = Math.round(dashboard.learnerState.averageMastery);
    }
    milestones = milestonesFromDiagnostic(baselines);
  }

  const pacing = computePacing({ classLevel: targetClass, readiness, from: today });

  return {
    firstName,
    persona,
    targetClass,
    className: CLASS_LABEL[targetClass],
    targetDate,
    pace,
    readiness,
    strong,
    weak,
    milestones,
    pacing,
    awaitingContent,
  };
}

function parseAnswers(raw: string): DiagnosticAnswer[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (a): a is DiagnosticAnswer =>
          typeof a === 'object' &&
          a !== null &&
          typeof (a as DiagnosticAnswer).questionId === 'string' &&
          typeof (a as DiagnosticAnswer).selectedIndex === 'number',
      )
      .map((a) => ({ questionId: a.questionId, selectedIndex: a.selectedIndex }));
  } catch {
    return [];
  }
}
