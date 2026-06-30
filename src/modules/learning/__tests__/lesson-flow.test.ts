import { describe, expect, it } from 'vitest';
import { buildLessonFlowFromMarkdown, teachChunkCount } from '../lesson-flow';

const BODY = `## Why this matters on the plant floor
A relief valve protects the boiler. This is the hook.

## What an equation is
An equation balances two sides.

## Worked example
Solve x + 2 = 5, so x = 3.

## Common misconceptions and exam traps
Do not forget to transpose.

Source: PanGlobal Third Class, Part A1; SOPEEC 3rd Class Paper 3A1.`;

describe('buildLessonFlowFromMarkdown', () => {
  it('chunks by ## heading, orients from the objective + intro, extracts the source note', () => {
    const flow = buildLessonFlowFromMarkdown(BODY, 'Solve simple equations', ['q1', 'q2', 'q3', 'q4', 'q5']);
    expect(flow.orient.outcome).toBe('Solve simple equations');
    expect(flow.orient.hook).toMatch(/relief valve/i);
    expect(flow.sourceNote).toMatch(/^Source: PanGlobal/);
    expect(teachChunkCount(flow)).toBe(4);
    const headings = flow.steps.filter((s) => s.type === 'teach').map((s: any) => s.heading);
    expect(headings[0]).toMatch(/Why this matters/);
    // misconceptions + worked-example flags
    const misc = flow.steps.find((s) => s.type === 'teach' && (s as any).misconceptions);
    expect(misc).toBeTruthy();
    const we = flow.steps.find((s) => s.type === 'teach' && (s as any).workedExample);
    expect(we).toBeTruthy();
  });

  it('interleaves checks after concept chunks and partitions practice/mastery', () => {
    const flow = buildLessonFlowFromMarkdown(BODY, 'X', ['q1', 'q2', 'q3', 'q4', 'q5']);
    expect(flow.masteryQuestionIds.length).toBeGreaterThanOrEqual(1);
    expect(flow.practiceQuestionIds.length).toBeGreaterThanOrEqual(1);
    const checks = flow.steps.filter((s) => s.type === 'check');
    expect(checks.length).toBeGreaterThanOrEqual(1);
    // no check immediately after the intro (first step is the intro teach chunk)
    expect(flow.steps[0]!.type).toBe('teach');
    expect(flow.steps[1]!.type).toBe('teach'); // intro has no check right after
    // every check references a real id, none reused across buckets
    const used = new Set([...flow.masteryQuestionIds, ...flow.practiceQuestionIds, ...checks.map((c: any) => c.questionId)]);
    expect(used.size).toBe(5);
  });

  it('handles no questions and no headings gracefully', () => {
    const empty = buildLessonFlowFromMarkdown(BODY, 'X', []);
    expect(empty.steps.some((s) => s.type === 'check')).toBe(false);
    const plain = buildLessonFlowFromMarkdown('Para one.\n\nPara two.\n\nPara three.', 'X', []);
    expect(teachChunkCount(plain)).toBeGreaterThanOrEqual(1);
  });
});

describe('Stage-1 engine fixes', () => {
  it('S4 — ORIENT renders the AUTHORED outcome distinct from the title, falling back to the title', () => {
    const withOutcome = buildLessonFlowFromMarkdown(BODY, 'Solve simple equations', ['q1'], {
      outcome: 'transpose terms and solve a one-step equation',
    });
    expect(withOutcome.orient.outcome).toBe('transpose terms and solve a one-step equation');
    // No authored outcome → graceful fallback to the title (so the runner hides it).
    const fallback = buildLessonFlowFromMarkdown(BODY, 'Solve simple equations', ['q1']);
    expect(fallback.orient.outcome).toBe('Solve simple equations');
    // Blank/whitespace outcome also falls back.
    const blank = buildLessonFlowFromMarkdown(BODY, 'Solve simple equations', ['q1'], { outcome: '   ' });
    expect(blank.orient.outcome).toBe('Solve simple equations');
  });

  it('S2 — the worked-example badge is driven by an AUTHORED marker, not by numbers', () => {
    const body = `## Why it matters
A relief valve protects the boiler.

## Compute the area
The area is 2 x 3 = 6 m2 at a pressure of 200 kPa, raising the load by 1.3 each time.

## Worked example
Given d = 10 and t = 2, then x = 5.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'T', []);
    const teach = flow.steps.filter((s) => s.type === 'teach') as any[];
    const compute = teach.find((s) => s.heading === 'Compute the area');
    const worked = teach.find((s) => s.heading === 'Worked example');
    // Numbers + operators but NO marker → NOT badged (the old hasCalculation regex
    // would have wrongly badged this).
    expect(compute.workedExample).toBe(false);
    // Authored "Worked example" heading → badged.
    expect(worked.workedExample).toBe(true);

    // The explicit comment marker also drives the badge (Stage 2/3 authoring contract).
    const marked = buildLessonFlowFromMarkdown(
      `## Why it matters\nHook here.\n\n## Step it out\n<!-- worked-example -->\nGiven P = 100, t = 2, then x = 50.\n\nSource: X.`,
      'T',
      [],
    );
    const step = (marked.steps.filter((s) => s.type === 'teach') as any[]).find((s) => s.heading === 'Step it out');
    expect(step.workedExample).toBe(true);
  });

  it('S3 — a concept-tagged check lands after its matching beat with an accurate re-read pointer', () => {
    const body = `## Why valves matter
Pick the wrong valve and you wreck the seat.

## Gate valve
A gate valve is for full isolation only.

## Globe valve
A globe valve throttles flow well.

## Common misconceptions and exam traps
Do not throttle with a gate valve.

Source: X.`;
    // Order so the LAST two questions (the checks) are the concept-tagged ones.
    const flow = buildLessonFlowFromMarkdown(body, 'Valves', [
      { id: 'm1', conceptTag: null },
      { id: 'm2', conceptTag: null },
      { id: 'p1', conceptTag: null },
      { id: 'qgate', conceptTag: 'gate-valve' },
      { id: 'qglobe', conceptTag: 'globe-valve' },
    ]);
    const checks = flow.steps.filter((s) => s.type === 'check') as any[];
    const gate = checks.find((c) => c.questionId === 'qgate');
    const globe = checks.find((c) => c.questionId === 'qglobe');
    expect(gate).toBeTruthy();
    expect(globe).toBeTruthy();
    // The re-read pointer names the beat that teaches the tested concept.
    expect(gate.reteachHeading).toBe('Gate valve');
    expect(globe.reteachHeading).toBe('Globe valve');
    // …and the check physically sits right after that concept beat.
    const gi = flow.steps.findIndex((s) => s === gate);
    expect(flow.steps[gi - 1]).toMatchObject({ type: 'teach', heading: 'Gate valve' });
    const xi = flow.steps.findIndex((s) => s === globe);
    expect(flow.steps[xi - 1]).toMatchObject({ type: 'teach', heading: 'Globe valve' });
  });

  it('S3 — untagged questions still place positionally (back-compat) and carry a reteach heading', () => {
    const flow = buildLessonFlowFromMarkdown(BODY, 'X', ['q1', 'q2', 'q3', 'q4', 'q5']);
    const checks = flow.steps.filter((s) => s.type === 'check') as any[];
    expect(checks.length).toBeGreaterThanOrEqual(1);
    // Every check carries the heading of the beat it follows (non-empty for headed lessons).
    for (const c of checks) expect(typeof c.reteachHeading).toBe('string');
  });
});
