/**
 * Control-band model — the pure narrative logic for the dashboard's cast-iron
 * hero band (Direction A "Full Heat", founder-picked 2026-07-01).
 *
 * One rule: every headline is derived from real state and every state ends in
 * exactly one action. No pace forecasts we can't back — the band only claims
 * what the readiness engine actually knows.
 */

/** SOPEEC pass line — readiness scores are calibrated to the 100-mark paper. */
export const PASS_LINE = 65;

export interface ControlBandInput {
  /** No diagnostic yet and nothing practiced — the panel has no reading. */
  fresh: boolean;
  /** Canonical readiness (computeReadiness), 0–100. */
  readiness: number;
  /** The full exam-ready gate (objectives ≥ threshold AND timed mocks). */
  examReady: boolean;
  /** Days until the learner's exam; null when unset or in the past. */
  daysUntilExam: number | null;
  /** Count of weak-area alarms currently showing. */
  weakCount: number;
}

export type ControlBandState = 'fresh' | 'under' | 'above' | 'ready';

export interface ControlBandModel {
  state: ControlBandState;
  /** Headline as parts so the view can set the middle segment in forge accent. */
  headline: { lead: string; em: string | null; tail: string };
  sub: string;
  cta: { label: string; href: string };
  /** Offer the exam-date setter when no date is set (and there is work to do). */
  showSetDate: boolean;
}

export function controlBandModel(input: ControlBandInput): ControlBandModel {
  const { fresh, readiness, examReady, daysUntilExam, weakCount } = input;

  if (fresh) {
    return {
      state: 'fresh',
      headline: { lead: 'Your first reading is ', em: 'pending', tail: '.' },
      sub: 'The gauges read empty, not broken. One short placement and every dial on this panel comes alive.',
      cta: { label: 'Take your placement →', href: '/learn' },
      showSetDate: false,
    };
  }

  if (examReady) {
    return {
      state: 'ready',
      headline: { lead: 'Exam-ready. ', em: 'Keep the edge', tail: '.' },
      sub: 'Every gauge you need is over the line — proven under time. Keep your reviews warm until exam day; retention decays, readiness is maintained.',
      cta: { label: 'Keep it sharp — open your rounds', href: '/learn' },
      showSetDate: daysUntilExam === null,
    };
  }

  if (readiness >= PASS_LINE) {
    return {
      state: 'above',
      headline: { lead: "You're ", em: 'above the line', tail: ' — now prove it under time.' },
      sub: `The needle holds at ${Math.round(readiness)}. Exam-ready means holding it in timed simulation — your mock results move the gate.`,
      cta: { label: 'Run a timed simulation →', href: '/exam' },
      showSetDate: daysUntilExam === null,
    };
  }

  const gap = Math.max(1, PASS_LINE - Math.round(readiness));
  const marks = gap === 1 ? '1 mark' : `${gap} marks`;
  const lead = daysUntilExam !== null ? `${daysUntilExam} days out. You're ` : "You're ";
  const alarms =
    weakCount > 0
      ? `${weakCount} weak ${weakCount === 1 ? 'area is' : 'areas are'} holding the needle down. `
      : '';

  return {
    state: 'under',
    headline: { lead, em: marks, tail: ' under the line.' },
    sub: `${alarms}Clear today's session and your readiness re-reads tonight.`,
    cta: { label: "Go to today's session →", href: '/learn' },
    showSetDate: daysUntilExam === null,
  };
}
