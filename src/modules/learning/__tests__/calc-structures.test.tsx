import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { buildLessonFlowFromMarkdown, type TeachStep } from '../lesson-flow';
import { LessonRunner } from '../components/lesson-runner';
import type { LessonFlow } from '../lesson-flow';

// Same runner mocks as the mastery test (server actions + animation).
vi.mock('@/modules/practice/persistence', () => ({
  recordPracticeAnswer: vi.fn(async () => ({ ok: true })),
  recordMissedForReview: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/modules/learning/lesson-progress', () => ({
  saveLessonPosition: vi.fn(async () => ({ ok: true })),
  clearLessonPosition: vi.fn(async () => ({ ok: true })),
  reportLessonPositionRepair: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));
vi.mock('@/modules/tutor/components/tutor-sheet', () => ({
  TutorSheet: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: new Proxy({}, { get: (_t, tag: string) => ({ children, ...rest }: Record<string, unknown> & { children?: React.ReactNode }) => React.createElement(tag, stripMotion(rest), children) }),
  useReducedMotion: () => true,
}));
function stripMotion(p: Record<string, unknown>) {
  const { variants, initial, animate, exit, whileTap, whileHover, transition, layoutId, ...rest } = p;
  return rest;
}

// E1 refinement: the routing CONDITION (the threshold) is bolded, not just the
// outcome. Bold inside a "- " item is chunker-safe (the preceding char is "-", not
// sentence-ending punctuation), so the tree still stays in one beat — asserted below.
const TREE = `**Which family is it? Walk the tree before you compute.**
- Is it a blank dished head? -> PG-29.1 (use L and w; no E).
- Otherwise it is a cylinder — check the OD:
    - **OD ≤ 125 mm** (a tube) -> PG-27.2.1 (the 0.005D and e terms apply).
    - **OD > 125 mm** (drum, header or pipe) -> PG-27.2.2 (E and y apply).`;

const TABLE = `**Variable cheat-sheet — keep this open while you compute.**

| Symbol | Meaning | Where it comes from |
|---|---|---|
| P | pressure (MPa) | the MAWP |
| S | allowable stress | Table 1A |
| w | weld reduction | Table PG-26 (1.0 carbon steel) |`;

const ALGO = `**Head checks — run them in this exact order.**
1. PG-29.2: confirm L does not exceed the OD.
2. PG-29.5: if L < 80% of OD, recompute with L = 0.80 x OD.
3. PG-29.3: for a manhole > 150 mm, add the greater of 15% of t or 3.0 mm.
4. PG-29.6: confirm the head is not thinner than a seamless shell.`;

const MATH = `**Tube thickness formula.** The add-ons sit outside the fraction:

$$t = \\frac{PD}{2Sw + P} + 0.005D + e$$

Inline too: the base wall is $\\frac{PD}{2Sw + P}$.`;

function teachFlow(markdown: string): LessonFlow {
  return {
    orient: { outcome: 'X', hook: '' },
    steps: [{ type: 'teach', id: 't0', heading: '', markdown, workedExample: false, misconceptions: false }],
    practiceQuestionIds: [],
    masteryQuestionIds: [],
    sourceNote: null,
    underQuestioned: false,
  };
}

async function openTeach(markdown: string) {
  const user = userEvent.setup();
  render(
    <LessonRunner objectiveId="o" objectiveTitle="O" sectionTitle="S" hasLesson flow={teachFlow(markdown)} questionsById={{}} isSample />,
  );
  await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
}

describe('calc-lesson structures survive the chunker AND render', () => {
  it('decision tree (nested list) stays in ONE beat and renders as a nested list', async () => {
    // Chunker integrity: the whole tree lands in a single teach beat. The bold
    // lead-in becomes the beat HEADING and is stripped from the body (the one
    // sanctioned verbatim exception — see lesson-flow module doc), so the
    // learner never reads the title twice.
    const flow = buildLessonFlowFromMarkdown(`Intro hook sentence.\n\n${TREE}`, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    const treeBeat = teach.find((s) => s.heading.includes('Which family'));
    expect(treeBeat).toBeTruthy();
    expect(treeBeat!.markdown).not.toContain('Which family'); // title lives in the heading only
    // All four branches in the SAME beat (not fragmented across beats).
    expect(treeBeat!.markdown).toContain('PG-29.1');
    expect(treeBeat!.markdown).toContain('PG-27.2.1');
    expect(treeBeat!.markdown).toContain('PG-27.2.2');

    // Render integrity: it renders as an actual (nested) list with the branches,
    // and the bolded routing conditions render as <strong> (lead-in + 2 thresholds).
    await openTeach(TREE);
    const lists = document.querySelectorAll('ul');
    expect(lists.length).toBeGreaterThanOrEqual(2); // outer + nested
    expect(document.querySelectorAll('strong').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('OD ≤ 125 mm')).toBeInTheDocument(); // the bolded threshold
    expect(screen.getByText(/drum, header or pipe/i)).toBeInTheDocument();
  });

  it('algorithm box (ordered list) stays in one beat and renders as an ordered list', async () => {
    const flow = buildLessonFlowFromMarkdown(`Intro hook sentence.\n\n${ALGO}`, 'X', []);
    const beat = flow.steps.filter((s): s is TeachStep => s.type === 'teach').find((s) => s.heading.includes('exact order'));
    expect(beat).toBeTruthy();
    expect(beat!.markdown).not.toContain('exact order'); // derived title stripped from the body
    expect(beat!.markdown).toContain('PG-29.2');
    expect(beat!.markdown).toContain('PG-29.6');

    await openTeach(ALGO);
    expect(document.querySelectorAll('ol').length).toBeGreaterThanOrEqual(1);
    expect(document.querySelectorAll('ol > li').length).toBeGreaterThanOrEqual(4);
  });

  it('cheat-sheet markdown table stays in one beat AND renders styled (GFM)', async () => {
    // Chunker integrity: the lead-in titles the beat, the whole table is its
    // body. This is the audit's exact live shape ("Variable cheat-sheet — keep
    // this open while you compute" rendered as the heading AND the restated
    // bold first line): the derived title must appear ONCE — as the heading.
    const flow = buildLessonFlowFromMarkdown(`Intro hook sentence.\n\n${TABLE}`, 'X', []);
    const beat = flow.steps.filter((s): s is TeachStep => s.type === 'teach').find((s) => s.heading.includes('cheat-sheet'));
    expect(beat).toBeTruthy();
    expect(beat!.heading).toBe('Variable cheat-sheet — keep this open while you compute');
    expect(beat!.markdown).not.toContain('cheat-sheet'); // no duplicated title in the body
    expect(beat!.markdown).toContain('| Symbol |');
    expect(beat!.markdown).toContain('Table PG-26'); // last row in the same beat
    // Render integrity + styling.
    await openTeach(TABLE);
    const tables = document.querySelectorAll('table');
    expect(tables.length).toBe(1);
    expect(document.querySelectorAll('tbody tr').length).toBeGreaterThanOrEqual(3);
    expect(document.querySelectorAll('thead th').length).toBe(3);
    expect(screen.getByText(/Table PG-26/i)).toBeInTheDocument();
  });

  it('LaTeX math ($…$ and $$…$$) renders via KaTeX, NOT as raw \\frac source', async () => {
    // Chunker integrity: the display-math block stays in its beat.
    const flow = buildLessonFlowFromMarkdown(`Intro hook sentence.\n\n${MATH}`, 'X', []);
    const beat = flow.steps.filter((s): s is TeachStep => s.type === 'teach').find((s) => s.markdown.includes('add-ons'));
    expect(beat).toBeTruthy();
    expect(beat!.markdown).toContain('\\frac{PD}{2Sw + P}');

    await openTeach(MATH);
    // rehype-katex produced real KaTeX output (a .katex element), display + inline.
    expect(document.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    // KaTeX builds a real fraction structure (stacked numerator/denominator).
    expect(document.querySelector('.katex .frac-line, .katex .mfrac')).toBeTruthy();
    // The VISIBLE rendering (.katex-html) must NOT show the raw \frac command.
    // (KaTeX keeps the raw TeX only in a hidden MathML <annotation>, which is fine.)
    const visible = document.querySelector('.katex-html');
    expect(visible).toBeTruthy();
    expect(visible!.textContent ?? '').not.toContain('\\frac');
  });
});
