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

  it('never splits a paragraph inside a $$...$$ math span, even across a decimal point', () => {
    // A decimal-heavy formula (9.81, 3.6) embedded in a paragraph long enough to
    // force a split. Before the fix, the "9." inside the formula could be read
    // as a sentence end, orphaning the $$ delimiters into two separate beats —
    // each then fails to parse as math and prints raw LaTeX source instead.
    const filler = Array.from({ length: 25 }, (_, i) => `Padding sentence number ${i} adds length here.`).join(' ');
    const formula =
      'An object dropped from rest falls under gravity. $$v^2 = u^2 + 2 \\times 9.81 \\times 20 = 392.4$$ Cross-check the result against the free-fall table before converting 90 km/h to 25 m/s using the factor 3.6.';
    const body = `Short hook sentence here.\n\n${filler} ${formula} ${filler}`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    expect(teachChunkCount(flow)).toBeGreaterThanOrEqual(2); // the split still happens…
    for (const step of teach) {
      const dollarCount = (step.markdown.match(/\$\$/g) ?? []).length;
      expect(dollarCount % 2).toBe(0); // …but never mid-formula: every beat is balanced.
    }
    // The formula itself survives intact in exactly one beat, not torn in half —
    // and not silently dropped, which the pre-fix sentence regex also did for any
    // span between two mid-number decimal points with no true sentence break.
    const withFormula = teach.filter((s) => s.markdown.includes('v^2 = u^2 + 2 \\times 9.81'));
    expect(withFormula).toHaveLength(1);
    expect(withFormula[0]!.markdown).toContain('= 392.4$$');
    // Nothing after the formula silently vanished either.
    const full = teach.map((s) => s.markdown).join(' ');
    expect(full).toContain('Cross-check the result against the free-fall table');
    expect(full).toContain('using the factor 3.6');
  });

  it('strips the derived title from the chunk body — the ONE sanctioned exception to verbatim source (audit 2026-07-17: every derived chunk title rendered twice)', () => {
    const flow = buildLessonFlowFromMarkdown(PROSE, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    const gate = teach.find((s) => s.heading === 'Gate valve');
    expect(gate).toBeTruthy();
    // The heading carries the title; the body no longer restates it.
    expect(gate!.markdown.startsWith('**Gate valve.**')).toBe(false);
    expect(gate!.markdown.startsWith('A gate valve is for full isolation')).toBe(true);
  });

  it('accuracy-safety: every beat body and heading remain verbatim source text — the strip removes the duplicated span only, nothing is reworded or lost', () => {
    const flow = buildLessonFlowFromMarkdown(PROSE, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    expect(teach.length).toBeGreaterThanOrEqual(2);
    for (const s of teach) {
      // Body: a contiguous, verbatim slice of the authored source.
      expect(PROSE).toContain(s.markdown);
      // Title: the stripped text IS the rendered heading — verbatim source too,
      // so heading + body together lose nothing.
      if (s.heading) expect(PROSE).toContain(s.heading);
    }
  });

  it('##-headed lessons keep their body verbatim — even a leading bold sentence identical to the ## heading is never stripped', () => {
    const body = `## Gate valve
**Gate valve.** A gate valve is for full isolation only, never a throttling valve on any line.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    const beat = teach.find((s) => s.heading === 'Gate valve');
    expect(beat).toBeTruthy();
    expect(beat!.markdown.startsWith('**Gate valve.**')).toBe(true);
  });

  it('never strips when the remainder would be empty — a bold-only chunk keeps its body untouched', () => {
    const body = `Hook paragraph opening this heading-less lesson with enough plant-floor context to stand alone.

**Keep the feedwater hot and the oxygen out at all times.**

**A separate closing idea.** This closing beat carries enough real words of its own content to stand as a distinct chunk and never be merged backward into the bold-only chunk by the balance pass, keeping this fixture honest about what it exercises.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    const boldOnly = teach.find((s) => s.heading === 'Keep the feedwater hot and the oxygen out at all times');
    expect(boldOnly).toBeTruthy();
    // Stripping would leave an empty beat — the body stays verbatim instead.
    expect(boldOnly!.markdown).toBe('**Keep the feedwater hot and the oxygen out at all times.**');
  });

  it('never strips unless the leading bold EQUALS the heading — a hoisted heading over different body text is left untouched (no fuzzy deletion)', () => {
    // Shape: a long lead-in-less paragraph fills the chunk budget (heading ''),
    // then a SHORT bold-led paragraph merges backward (balanceMerge), hoisting
    // its heading onto the merged chunk — whose body does NOT open with that
    // bold span. The strip must not fire anywhere inside it.
    const longPara = Array.from(
      { length: 13 },
      (_, i) => `Plain filler sentence number ${i} pads this untitled beat well past the chunk word budget.`,
    ).join(' ');
    const body = `Hook paragraph opening this heading-less lesson with enough plant-floor context to stand alone.

${longPara}

**The hoisted title.** Short tail here.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    const merged = teach.find((s) => s.heading === 'The hoisted title');
    expect(merged).toBeTruthy();
    // The body starts with the untitled filler (the long paragraph's later
    // half — the budget split lands mid-run), and the bold span survives
    // verbatim mid-body (it is the only surviving marker for that content).
    expect(merged!.markdown.startsWith('Plain filler sentence number')).toBe(true);
    expect(merged!.markdown).toContain('**The hoisted title.** Short tail here.');
  });

  it('strips a trailing em-dash/colon separator after the bold span, but never the sentence remainder', () => {
    const emDash = buildLessonFlowFromMarkdown(
      `Hook paragraph opening this heading-less lesson with enough plant-floor context to stand alone.

**Density** — the mass per unit volume of a substance, measured in kilograms per cubic metre for every liquid you will ever pump on shift.

Source: X.`,
      'X',
      [],
    );
    const densityBeat = emDash.steps.filter((s): s is TeachStep => s.type === 'teach').find((s) => s.heading === 'Density');
    expect(densityBeat).toBeTruthy();
    expect(densityBeat!.markdown.startsWith('the mass per unit volume of a substance')).toBe(true);

    const colon = buildLessonFlowFromMarkdown(
      `Hook paragraph opening this heading-less lesson with enough plant-floor context to stand alone.

**Remember**: the rule is to rearrange the formula symbolically before you ever substitute a single number into it on shift.

Source: X.`,
      'X',
      [],
    );
    const rememberBeat = colon.steps.filter((s): s is TeachStep => s.type === 'teach').find((s) => s.heading === 'Remember');
    expect(rememberBeat).toBeTruthy();
    expect(rememberBeat!.markdown.startsWith('the rule is to rearrange')).toBe(true);
  });

  it('never splits a paragraph inside a single-$ inline math span', () => {
    // Inline $f$/$N$-style math is the dominant form in the real bank (566 \frac
    // vs 222 $$ blocks) and was unprotected before this fix — a split here tears
    // the pair apart into two beats, each printing a lone unclosed "$" as raw text.
    const filler = Array.from({ length: 25 }, (_, i) => `Padding sentence number ${i} adds length here.`).join(' ');
    const formula =
      'The frequency $f$ relates to the number of poles $p$ and synchronous speed $N$ by the equation $$N = 120f/p$$. Rearranging for speed gives $N = 120f/p$ directly from the pole count.';
    const body = `Short hook sentence here.\n\n${filler} ${formula} ${filler}`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
    for (const step of teach) {
      const singleDollarCount = (step.markdown.match(/\$(?!\$)/g) ?? []).length;
      expect(singleDollarCount % 2).toBe(0); // every beat's single-$ delimiters stay paired
    }
    const full = teach.map((s) => s.markdown).join(' ');
    expect(full).toContain('$f$');
    expect(full).toContain('$N = 120f/p$');
  });
});
