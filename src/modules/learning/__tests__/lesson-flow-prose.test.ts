import { describe, expect, it } from 'vitest';
import { buildLessonFlowFromMarkdown, teachChunkCount, type TeachStep } from '../lesson-flow';

/**
 * Regression for the review-driven prose improvements: heading-less lessons get
 * titles from bold lead-ins, oversized paragraphs are split to a word budget,
 * misconceptions are detected from content, and checks are spread (not bunched).
 */
const PROSE = `On the plant floor, the valve you pick decides whether you can isolate a line or throttle it, and getting it wrong wastes energy or wrecks the seat.

**Gate valve.** A gate valve is for full isolation — fully open or fully closed. Using it part-open wire-draws the seat and ruins it, so it is never a throttling valve.

**Globe valve.** A globe valve throttles flow well because the disc meets the seat parallel to flow, giving fine control across the whole travel of the stem.

**Butterfly valve.** A butterfly valve is compact and quick to operate with a quarter turn, common on large low-pressure lines where space and weight matter.

A common mistake is to throttle with a gate valve; do not confuse isolation duty with throttling duty.

Source: PanGlobal 4th Class, Part A.`;

describe('prose lesson flow', () => {
  it('titles chunks from bold lead-ins, leaves the hook untitled, detects misconceptions', () => {
    const flow = buildLessonFlowFromMarkdown(PROSE, 'Describe valve types and selection', [
      'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8',
    ]);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    expect(teach[0]!.heading).toBe(''); // the hook paragraph stays untitled
    const headings = teach.map((s) => s.heading);
    expect(headings).toContain('Gate valve'); // verbatim from the bold lead-in
    expect(teach.some((s) => s.misconceptions)).toBe(true); // "common mistake / do not confuse"
    expect(flow.sourceNote).toMatch(/PanGlobal/);
  });

  it('spreads checks and floors mastery/practice', () => {
    const flow = buildLessonFlowFromMarkdown(PROSE, 'X', ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']);
    expect(flow.masteryQuestionIds.length).toBeGreaterThanOrEqual(2);
    expect(flow.practiceQuestionIds.length).toBeGreaterThanOrEqual(1);
    expect(flow.steps.some((s) => s.type === 'check')).toBe(true);
  });

  it('splits an oversized paragraph to a word budget instead of one wall-of-text chunk', () => {
    const big = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} explains a distinct idea clearly.`).join(' ');
    const flow = buildLessonFlowFromMarkdown(`Short hook sentence here.\n\n${big}`, 'X', []);
    expect(teachChunkCount(flow)).toBeGreaterThanOrEqual(3);
  });
});
