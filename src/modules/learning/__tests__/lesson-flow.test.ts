import { describe, expect, it } from 'vitest';
import { buildLessonFlowFromMarkdown, drawMasteryRetrySet, teachChunkCount, type LessonFlow } from '../lesson-flow';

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
    // Mastery is reserved FIRST as the certification gate (~30% of the bank,
    // floored at MASTERY_MIN=3): a 5-question bank now certifies on 3, not on
    // the old floor(total/8)=0->1. The 2 remaining go to checks (need=2 concept
    // beats here); practice gets whatever is left after mastery + checks — 0 on
    // a bank this small, which is the correct trade (a real gate beats one
    // practice rep). A bigger bank restores practice (see the prose n=8 test).
    expect(flow.masteryQuestionIds.length).toBe(3);
    expect(flow.practiceQuestionIds.length).toBe(0);
    const checks = flow.steps.filter((s) => s.type === 'check');
    expect(checks.length).toBe(2);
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

  it('worked-example-before-any-calc-check: a check tagged to a RULE beat lands after the WORKED EXAMPLE that immediately follows it, not before (regression — real 3A1 "Elementary algebra" content, reported live: a check asked the exact worked-example problem before the worked example had rendered)', () => {
    // Verbatim live lesson body (topic 8f209f29, "Elementary algebra — simple
    // equations", slug 3a1-t1-a-lesson) and real question stems/tags from its
    // published question bank — this is the exact content the learner hit.
    const body =
      "Every formula you touch as a power engineer — heat balances, pump head, steam tables, code wall-thickness — is an equation with one unknown you must isolate and solve. Get the algebra wrong and the boiler relief setting, the makeup-water rate, or the safe shell thickness comes out wrong. The chief's rule: rearrange the formula *before* you plug in numbers. It makes errors easier to catch and keeps your units honest.\n\n**What an equation is.** An equation is a statement of equality: a quantity (or group of quantities) on the left equals a quantity on the right, joined by `=`. A **simple equation** has only one unknown. The cardinal rule is this: whatever arithmetic operation you perform on one side, you must perform identically on the other side, or the two sides are no longer equal. Add 2 to the left, add 2 to the right.\n\n**Transposing terms (addition and subtraction).** **Terms** are quantities separated by `+` or `-` signs. To move a term to the other side of the equation, transfer it and change its sign: `+` becomes `-`, and `-` becomes `+`.\n\n**Worked example — transposing a term.** Solve $0.004 + D = 0.0042$. Transpose the $0.004$ (it becomes $-0.004$): $D = 0.0042 - 0.004 = 0.0002$.\n\n**Transposing factors (multiplication and division).** When the unknown is tied up in multiplication or division, move the factor across the division line. A factor multiplying on one side moves to divide on the other side, and vice versa. This is the basis of **cross-multiplication**: in $\\frac{R_1}{R_2} = \\frac{R_3}{R_4}$, the bottom of each side moves diagonally to the top of the other side, giving $R_1 R_4 = R_2 R_3$.\n\n**Worked example — cross-multiply (combined-gas form).** Given $\\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2}$, find $T_2$ when $P_1 = 100$, $V_1 = 2$, $T_1 = 300$, $P_2 = 150$, $V_2 = 3$. Cross-multiply to isolate $T_2$:\n\n$$T_2 = \\frac{T_1 P_2 V_2}{P_1 V_1}$$\n\nSubstitute: $T_2 = \\frac{300 \\times 150 \\times 3}{100 \\times 2} = \\frac{135000}{200} = 675$.\n\n**When a term contains the unknown as a factor.** If the unknown is a *factor within a term*, isolate that whole term first (using the rule for terms), then isolate the factor. Do not split the factor out while the term is still buried.\n\n**Worked example — term with a factor.** Solve $7.5 = 36 - 4.5p$. You cannot move $4.5$ directly because $4.5p$ is a single term being subtracted. Transpose $36$ first, then divide: $4.5p = 36 - 7.5 = 28.5$, so $p = \\frac{28.5}{4.5} = 6.33$.\n\n**Equations with roots and powers.** To undo a square root, square both sides; to undo a square (the unknown is squared), take the square root of both sides. Whatever you do to one side, do to the other.\n\n**Worked example — roots and powers.** Solve $A^2 = 121$. Take the root of both sides: $A = \\sqrt{121} = 11$.\n\n**Worked example — chaining two techniques (factor, then root).** Real formulas often need two moves in one problem. In $A = \\pi r^2$, solve for $r$ when $A = 50.27$. First transpose the factor $\\pi$ to isolate the squared term:\n\n$$r^2 = \\frac{A}{\\pi} = \\frac{50.27}{3.1416} = 16.0$$\n\nThen take the square root of both sides to undo the power: $r = \\sqrt{16.0} = 4.0$. Notice the order — clear the factor first so the power stands alone, then undo the power. Reverse the order and you cannot isolate $r$.\n\n**Fractional equations.** Bring every fraction to the **least common denominator (LCD)**, then drop the common denominator, leaving whole numbers.\n\n**Worked example — fractions.** Solve $\\frac{x}{3} + \\frac{x}{6} = 5$. The LCD is 6: $\\frac{2x}{6} + \\frac{x}{6} = \\frac{30}{6}$, so $2x + x = 30$, giving $3x = 30$ and $x = 10$.\n\n**Common misconceptions and exam traps.** (1) Forgetting to change the sign when transposing a term — moving $+8$ across makes it $-8$, every time. (2) Half-transposing a term like $4.5p$ — isolate the whole term before splitting out the factor. (3) Doing the operation on only one side — the equality breaks instantly. (4) Substituting before rearranging — transpose symbolically first; it is cleaner and less error-prone, especially in multi-step thermodynamics and code calculations. (5) In a two-technique problem (factor then root), undoing the power before clearing the factor — clear the factor first.\n\nSource: PanGlobal Third Class, Part A1 (Applied Mathematics); SOPEEC 3rd Class Paper 3A1.";

    // Real question set from the live topic (10 questions — enough that the
    // partitioning floor realizes all of these as checks, matching production).
    const questions = [
      { id: '52b077e8', conceptTag: 'fractional-equations' },
      { id: '56596b39', conceptTag: 'transposing-factors-multiplication-and-division' },
      { id: 'a34323bf', conceptTag: 'equations-with-roots-and-powers' },
      { id: '5a5685e4', conceptTag: 'worked-example-chaining-two-techniques-factor-then-root' },
      { id: '0f450f79', conceptTag: 'transposing-factors-multiplication-and-division' },
      { id: 'cdd8e1a3', conceptTag: 'transposing-terms-addition-and-subtraction' },
      { id: 'c4e6d5f1', conceptTag: 'transposing-terms-addition-and-subtraction' },
      { id: 'a0897997', conceptTag: 'when-a-term-contains-the-unknown-as-a-factor' },
      { id: '84d91d02', conceptTag: 'transpose-product-formula' },
      { id: 'a7ec73ee', conceptTag: 'expand-brackets-solve' },
    ];
    const flow = buildLessonFlowFromMarkdown(body, 'Elementary algebra — simple equations', questions);
    const steps = flow.steps;
    const checks = steps.filter((s): s is Extract<(typeof steps)[number], { type: 'check' }> => s.type === 'check');

    // 0f450f79 ("Transpose F = (9/5)C + 32 to solve for C") is concept-tagged to
    // the "Transposing factors" RULE beat — but that rule beat is immediately
    // followed by "Worked example — cross-multiply", which demonstrates exactly
    // this kind of isolate-and-solve move. The check must land after the worked
    // example, not on the bare rule.
    const factorsCheck = checks.find((c) => c.questionId === '0f450f79')!;
    expect(factorsCheck).toBeTruthy();
    const fi = steps.findIndex((s) => s === factorsCheck);
    expect(steps[fi - 1]).toMatchObject({
      type: 'teach',
      heading: 'Worked example — cross-multiply (combined-gas form)',
      workedExample: true,
    });

    // a0897997 ("Solve 7.5 = 36 - 4.5p") is the reported failure shape exactly:
    // concept-tagged to "When a term contains the unknown as a factor" (the bare
    // rule), immediately followed by "Worked example — term with a factor" which
    // solves the identical problem shape. Must land after the worked example.
    const factorTermCheck = checks.find((c) => c.questionId === 'a0897997')!;
    expect(factorTermCheck).toBeTruthy();
    const ti = steps.findIndex((s) => s === factorTermCheck);
    expect(steps[ti - 1]).toMatchObject({
      type: 'teach',
      heading: 'Worked example — term with a factor',
      workedExample: true,
    });
  });

  it('mastery-gate SIZE regression (founder: "why is mastery only 2 questions?") — the real 3A1 elementary-algebra lesson (18-question bank, many beats) certifies on a substantial gate, not 2', () => {
    // Same live 3A1 body as the placement test above, with the ACTUAL served
    // bank size (18 questions). The OLD split routed this down the "thin" branch
    // (18 <= need+2) and floored mastery at floor(18/8) = 2 — a 2-question gate
    // that can't meaningfully certify mastery (the reported bug). Reserving the
    // mastery gate FIRST (~30% of the bank) yields round(18*0.3) = 5.
    const body =
      "Every formula you touch as a power engineer — heat balances, pump head, steam tables, code wall-thickness — is an equation with one unknown you must isolate and solve. Get the algebra wrong and the boiler relief setting, the makeup-water rate, or the safe shell thickness comes out wrong. The chief's rule: rearrange the formula *before* you plug in numbers. It makes errors easier to catch and keeps your units honest.\n\n**What an equation is.** An equation is a statement of equality: a quantity (or group of quantities) on the left equals a quantity on the right, joined by `=`. A **simple equation** has only one unknown. The cardinal rule is this: whatever arithmetic operation you perform on one side, you must perform identically on the other side, or the two sides are no longer equal. Add 2 to the left, add 2 to the right.\n\n**Transposing terms (addition and subtraction).** **Terms** are quantities separated by `+` or `-` signs. To move a term to the other side of the equation, transfer it and change its sign: `+` becomes `-`, and `-` becomes `+`.\n\n**Worked example — transposing a term.** Solve $0.004 + D = 0.0042$. Transpose the $0.004$ (it becomes $-0.004$): $D = 0.0042 - 0.004 = 0.0002$.\n\n**Transposing factors (multiplication and division).** When the unknown is tied up in multiplication or division, move the factor across the division line.\n\n**Worked example — cross-multiply (combined-gas form).** Given $\\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2}$, find $T_2$.\n\n**When a term contains the unknown as a factor.** If the unknown is a *factor within a term*, isolate that whole term first, then isolate the factor.\n\n**Worked example — term with a factor.** Solve $7.5 = 36 - 4.5p$. Transpose $36$ first, then divide.\n\n**Equations with roots and powers.** To undo a square root, square both sides; to undo a square, take the square root of both sides.\n\n**Worked example — roots and powers.** Solve $A^2 = 121$. Take the root of both sides: $A = 11$.\n\n**Fractional equations.** Bring every fraction to the least common denominator, then drop the common denominator.\n\n**Common misconceptions and exam traps.** (1) Forgetting to change the sign when transposing a term. (2) Half-transposing a term. (3) Doing the operation on only one side.\n\nSource: PanGlobal Third Class, Part A1; SOPEEC 3rd Class Paper 3A1.";
    const bank18 = Array.from({ length: 18 }, (_, i) => `q${i}`);
    const flow = buildLessonFlowFromMarkdown(body, 'Elementary algebra — simple equations', bank18);
    // The founder-reported defect: a 2-question gate. It must now be substantial.
    expect(flow.masteryQuestionIds.length).toBeGreaterThanOrEqual(4);
    // A well-stocked 18-question bank is NOT a thin-bank content signal.
    expect(flow.underQuestioned).toBe(false);
  });
});

describe('pedagogy engine fixes (audit-driven)', () => {
  it('P1 #6 — a check does not get spliced into the middle of a multi-chunk worked example whose continuation heading does not repeat "worked example" (real corpus shape: 3a2-t11-c)', () => {
    const body = `## Ladder logic rules
Contacts map to AND/OR/NOT.

## Worked example: a simple permissive rung
A permissive rung requires two contacts closed.

## The motor seal-in example
The seal-in contact holds the rung closed after release.

## Permissives
A permissive blocks a start until conditions are met.

Source: X.`;
    // Lead with fillers so the mastery gate (reserved FIRST, sliced from the
    // FRONT) consumes THEM, leaving the tagged q1 in the check pool — otherwise a
    // lone tagged question is siphoned into mastery before check placement runs, a
    // partition artifact unrelated to the check-splicing this test exercises. The
    // fillers are tagged to the LAST beat ("Permissives") so they resolve there
    // and never camp positionally on the seal-in beat q1 must advance onto.
    const flow = buildLessonFlowFromMarkdown(body, 'Control logic', [
      { id: 'f1', conceptTag: 'permissives' },
      { id: 'f2', conceptTag: 'permissives' },
      { id: 'f3', conceptTag: 'permissives' },
      { id: 'q1', conceptTag: 'ladder-logic-rules' },
    ]);
    const steps = flow.steps;
    const check = steps.find((s) => s.type === 'check' && (s as any).questionId === 'q1') as any;
    expect(check).toBeTruthy();
    const ci = steps.findIndex((s) => s === check);
    // Must land AFTER "The motor seal-in example" (the continuation), not
    // spliced between it and the "Worked example:" beat that precedes it.
    expect(steps[ci - 1]).toMatchObject({ heading: 'The motor seal-in example' });
  });

  it('P1 #7 — reteachHeading is never blank, even for a fully heading-less lesson', () => {
    const flow = buildLessonFlowFromMarkdown(
      'Para one has enough words to form a real intro chunk for this test case here.\n\nPara two also has enough words to become its own concept chunk for a check to land on.\n\nPara three rounds out the lesson with its own distinct idea and enough words.',
      'Some Objective Title',
      ['q1', 'q2', 'q3'],
    );
    const checks = flow.steps.filter((s) => s.type === 'check') as any[];
    expect(checks.length).toBeGreaterThanOrEqual(1);
    for (const c of checks) {
      expect(c.reteachHeading).toBeTruthy();
      expect(c.reteachHeading).not.toBe('');
    }
  });

  it('P1 #9 — the mastery gate is a substantial certification gate on a large, many-beat objective (not starved by per-beat checks)', () => {
    const headings = Array.from({ length: 12 }, (_, i) => `## Concept ${i + 1}\nSome real content about concept ${i + 1} that is long enough to stand as its own beat.`);
    const body = `## Overview\nWhy this matters on the plant floor.\n\n${headings.join('\n\n')}\n\nSource: X.`;
    // 30 questions, 12 concept beats: the OLD two-branch split gave checks
    // priority and left mastery = floor(30/8) = 3. Reserving mastery first now
    // yields a full MASTERY_TARGET gate of 6 while every beat still gets a check.
    const big = buildLessonFlowFromMarkdown(body, 'Big objective', Array.from({ length: 30 }, (_, i) => `q${i}`));
    expect(big.masteryQuestionIds.length).toBe(6);

    // The reported bug shape: an 18-question, many-beat bank. The old "thin"
    // branch (18 <= need+2) floored mastery at floor(18/8) = 2 — a 2-question
    // gate that can't certify. Reserving mastery first gives a 5-question gate
    // (round(18*0.3)=5) while checks still cover the beats.
    const eighteen = buildLessonFlowFromMarkdown(body, 'Big objective', Array.from({ length: 18 }, (_, i) => `q${i}`));
    expect(eighteen.masteryQuestionIds.length).toBeGreaterThanOrEqual(4);
    expect(eighteen.masteryQuestionIds.length).toBe(5);
  });

  it('P1 #9 — a genuinely tiny bank is unaffected (still floors at 1, never over-claims mastery slots it does not have)', () => {
    const flow = buildLessonFlowFromMarkdown(BODY, 'X', ['q1']);
    expect(flow.masteryQuestionIds.length).toBeLessThanOrEqual(1);
  });

  it('P1 #10 — untagged checks skew easier-first when questions carry difficultyValue', () => {
    const body = `## Overview
Intro to the topic.

## Concept A
First idea, plenty of words to stand as its own beat here.

## Concept B
Second idea, plenty of words to stand as its own beat here.

## Concept C
Third idea, plenty of words to stand as its own beat here.

Source: X.`;
    const questions = [
      { id: 'hard1', conceptTag: null, difficultyValue: 5 },
      { id: 'easy1', conceptTag: null, difficultyValue: 1 },
      { id: 'mid1', conceptTag: null, difficultyValue: 3 },
    ];
    const flow = buildLessonFlowFromMarkdown(body, 'X', questions);
    const checks = flow.steps.filter((s) => s.type === 'check') as any[];
    expect(checks.length).toBeGreaterThanOrEqual(1);
    // The first check to appear should not be the hardest item when an easier
    // one was also available untagged.
    const firstCheckDifficulty = checks[0]!.questionId;
    expect(firstCheckDifficulty).not.toBe('hard1');
  });

  it('audit round 2 — a bold lead-in between 70 and 100 chars still derives a heading and gets its own chunk', () => {
    const body = `Intro hook sentence here for the lesson.

**Worked example — predicting a new stretch from a known spring constant (a contrastive pair).** Given k = 200 N/m and a new load of 40 N, the stretch is 0.2 m.

**A short second beat.** Some more content here that stands well on its own with enough real words to clear the trivial-chunk merge floor and remain a distinct, separately headed beat in the final flow output.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s) => s.type === 'teach') as any[];
    const worked = teach.find((s) => s.heading.startsWith('Worked example — predicting'));
    expect(worked).toBeTruthy();
    expect(worked.workedExample).toBe(true);
    // The second beat is its own chunk, not silently merged into the first —
    // the old 70-char cap on splitOnLeadIns' lead-in detector meant a lead-in
    // just over cap wasn't recognized as starting a new chunk at all.
    expect(teach.some((s) => s.heading === 'A short second beat')).toBe(true);
  });

  it('audit round 4 (live trig lesson) — a bold lead-in between 100 and 150 chars still derives a heading and gets its own chunk', () => {
    const body = `Intro hook sentence here for the lesson.

**Finding an angle from a ratio — inverse functions versus reciprocal functions (a critical, commonly confused pair).** These are two entirely different operations that share similar-looking calculator keys, and mixing them up is one of the most common exam errors candidates make.

**A short second beat.** Some more content here that stands well on its own with enough real words to clear the trivial-chunk merge floor and remain a distinct, separately headed beat in the final flow output.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s) => s.type === 'teach') as any[];
    // Real corpus shape (3a1-t1-b "Trigonometry"): this exact 115-char lead-in
    // fell through the old 100-char cap — no heading derived, its content
    // silently absorbed into a neighbouring beat, leaving two questions
    // (secant's definition, sin^-1 vs csc) permanently untaggable and stuck on
    // positional placement (one landed at the very end of the lesson).
    const beat = teach.find((s) => s.heading.startsWith('Finding an angle from a ratio'));
    expect(beat).toBeTruthy();
    expect(teach.some((s) => s.heading === 'A short second beat')).toBe(true);
  });

  it('audit round 2 — a misconception phrase mid-lesson (not a trailing summary block) does not exclude that beat from check placement', () => {
    const body = `## Overview
Intro to the topic.

## Repair versus alteration
This is core teaching content. Getting this distinction wrong is a classic exam trap that catches many candidates every sitting, but the definitions themselves are the real content here.

## A later concept
More real teaching content that follows.

Source: X.`;
    // Lead with untagged fillers so the front-sliced mastery gate consumes them,
    // leaving the tagged q1 in the check pool (see the P1 #6 note above).
    const flow = buildLessonFlowFromMarkdown(body, 'X', [
      { id: 'f1', conceptTag: null },
      { id: 'f2', conceptTag: null },
      { id: 'f3', conceptTag: null },
      { id: 'q1', conceptTag: 'repair-versus-alteration' },
    ]);
    const check = flow.steps.find((s) => s.type === 'check' && (s as any).questionId === 'q1') as any;
    expect(check).toBeTruthy();
    // The concept-tagged check must land right after "Repair versus alteration"
    // — if that beat were wrongly excluded as a misconceptions block (because
    // "exam trap" appears mid-paragraph), the tag could never resolve there.
    expect(check.reteachHeading).toBe('Repair versus alteration');
  });

  it('audit round 2 — two questions sharing one concept tag both land at that beat instead of the second falling back to positional', () => {
    const body = `## Overview
Intro to the topic.

## Gate valve
A gate valve is for full isolation only.

## Globe valve
A globe valve throttles flow well.

Source: X.`;
    // Two filler (untagged) questions lead the array so the mastery/practice
    // partition (which slices from the FRONT) consumes them, not q1/q2 — with
    // only 2 total questions the thin-bank floor would otherwise siphon one
    // of the two gate-valve checks into mastery/practice before check
    // placement ever runs, which is a partition-math artifact unrelated to
    // what this test is actually checking.
    const flow = buildLessonFlowFromMarkdown(body, 'X', [
      { id: 'filler1', conceptTag: null },
      { id: 'filler2', conceptTag: null },
      { id: 'q1', conceptTag: 'gate-valve' },
      { id: 'q2', conceptTag: 'gate-valve' },
    ]);
    const checks = flow.steps.filter((s) => s.type === 'check') as any[];
    expect(checks.map((c) => c.questionId)).toEqual(expect.arrayContaining(['q1', 'q2']));
    expect(checks).toHaveLength(2);
    // Both checks land immediately after the SAME "Gate valve" beat, back to
    // back — neither is stranded on positional fallback.
    for (const c of checks) expect(c.reteachHeading).toBe('Gate valve');
    const gi = flow.steps.findIndex((s) => s === checks[0]);
    expect(flow.steps[gi - 1]).toMatchObject({ heading: 'Gate valve' });
  });

  it('audit round 3 (3B) — a bold lead-in between 70 and 100 chars starts its own chunk in a heading-less lesson, not merged into the preceding one', () => {
    // Real corpus shape (3b1-t14-a): a 73-char lead-in never started a new
    // chunk at all under the old 70-char hasLead cap, silently merging the
    // whole cascade-control section into the beat before it.
    const body = `Intro hook sentence here for this heading-less lesson to open on.

**Two-element control uses level feedback plus a steam-flow feedforward term.** This is the first real concept, with enough words to clear the merge floor on its own.

**Three-element cascade control — a worked scenario, not just a sentence.** This is the second real concept, again with enough words to clear the merge floor on its own and remain a fully distinct chunk rather than being folded back into the beat that came immediately before it in this short test lesson.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s) => s.type === 'teach') as any[];
    expect(teach.some((s) => s.heading === 'Two-element control uses level feedback plus a steam-flow feedforward term')).toBe(true);
    expect(teach.some((s) => s.heading.startsWith('Three-element cascade control'))).toBe(true);
  });

  it('live report (3a1-t1-a "8 steps not numbered") — a numbered list whose items open bold stays intact in one chunk', () => {
    const body = `Hook paragraph opening the lesson with plant-floor context for this fixture test.

**Apply an organized approach.** Every later chapter asks you to solve a multi-part numeric problem and present the answer clearly, so follow this method every time rather than only when a problem looks hard to you:

1. **Analyze the problem** — read carefully and note how the parts relate to each other.
2. **Determine the required units** for every answer the problem asks you to produce.
3. **Sketch the problem**, labelling every given measurement on the sketch itself.
4. **Write the base equations** with the unknown isolated, then solve showing every step.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', []);
    const teach = flow.steps.filter((s) => s.type === 'teach') as any[];
    // The list items must NOT become their own bold-lead-in chunks (the old
    // behaviour stranded each list marker at the tail of the previous piece —
    // "1." alone, then "**Analyze the problem**" opening the next chunk).
    expect(teach.some((s) => s.heading === 'Analyze the problem')).toBe(false);
    expect(teach.some((s) => s.heading === 'Determine the required units')).toBe(false);
    // All four markers survive, each directly attached to its own item text.
    const full = teach.map((s) => s.markdown).join('\n\n');
    for (const n of [1, 2, 3, 4]) {
      expect(full).toMatch(new RegExp(`${n}\\. \\*\\*`));
    }
    // And no stranded marker: a chunk never ENDS with a bare list number.
    for (const s of teach) {
      expect(/\n\s*\d{1,3}\.$/.test(s.markdown.trimEnd())).toBe(false);
    }
  });

  it('live report (trig 3a1-t1-b) — a check never splices between a beat and its own untitled continuation chunk', () => {
    // Real corpus shape: a long lead-in beat exceeds the chunk word budget, so
    // the paragraph WITHOUT a lead-in that follows it starts a new chunk with
    // heading '' — a CONTINUATION of the same authored idea. The user's check
    // ("definition of secant") was concept-tagged to the titled anchor, but the
    // content answering it (the reciprocal functions) lived in the '' chunk —
    // and rendered AFTER the question.
    const anchorFiller = Array.from(
      { length: 13 },
      (_, i) => `Filler sentence number ${i} pads this beat well past budget.`,
    ).join(' ');
    const body = `Hook paragraph opening the lesson with a plant-floor scenario for this fixture.

**The two function families.** ${anchorFiller}

The reciprocal functions answer a different question entirely: the secant of an angle is one over its cosine, the cosecant is one over its sine, and the cotangent is one over its tangent, so feeding in an angle returns a plain ratio rather than a degree measure.

**A separate closing idea.** This closing beat carries enough real words of its own content to stand as a distinct chunk and never be merged backward into the continuation chunk by the balance pass, keeping the fixture honest.

Source: X.`;
    const flow = buildLessonFlowFromMarkdown(body, 'X', [
      'filler-1', 'filler-2', 'filler-3',
      { id: 'q-secant', conceptTag: 'the-two-function-families' },
      'filler-4', 'filler-5',
    ]);
    const steps = flow.steps;
    const anchorIdx = steps.findIndex(
      (s) => s.type === 'teach' && s.heading === 'The two function families',
    );
    const contIdx = steps.findIndex(
      (s) => s.type === 'teach' && s.heading === '' && s.markdown.includes('secant'),
    );
    // Fixture validity: the split actually happened — the secant content is a
    // separate, untitled continuation chunk after the titled anchor.
    expect(anchorIdx).toBeGreaterThan(-1);
    expect(contIdx).toBeGreaterThan(anchorIdx);
    // The core regression: NOTHING (especially not a check) splices between the
    // anchor and its continuation, and the tagged check lands after the content
    // that answers it.
    expect(contIdx).toBe(anchorIdx + 1);
    const checkIdx = steps.findIndex((s) => s.type === 'check' && s.questionId === 'q-secant');
    if (checkIdx !== -1) {
      expect(checkIdx).toBeGreaterThan(contIdx);
      expect((steps[checkIdx] as any).reteachHeading).toBe('The two function families');
    } else {
      // If the partition ever routes q-secant out of the check pool the fixture
      // is no longer exercising the bug — fail loudly rather than pass vacuously.
      throw new Error('fixture drift: q-secant was not placed as a check');
    }
  });

  it('audit round 3 (3B) — a mid-lesson beat titled bare "Exam trap" that teaches new content is not excluded from check placement', () => {
    const body = `## Overview
Intro to the topic.

## Exam trap
This heading is a rhetorical title, but the beat itself teaches two genuinely new facts: the thermosyphon reversal rule and the reboiler level-duty mechanism, neither taught anywhere else.

## A later concept
More real teaching content that follows.

## Common misconceptions and exam traps
The real trailing summary block goes here.

Source: X.`;
    // Lead with untagged fillers so the front-sliced mastery gate consumes them,
    // leaving the tagged q1 in the check pool (see the P1 #6 note above).
    const flow = buildLessonFlowFromMarkdown(body, 'X', [
      { id: 'f1', conceptTag: null },
      { id: 'f2', conceptTag: null },
      { id: 'f3', conceptTag: null },
      { id: 'q1', conceptTag: 'exam-trap' },
    ]);
    const check = flow.steps.find((s) => s.type === 'check' && (s as any).questionId === 'q1') as any;
    expect(check).toBeTruthy();
    expect(check.reteachHeading).toBe('Exam trap');
    // The real trailing summary block is still correctly excluded.
    const summaryStep = flow.steps.find((s) => s.type === 'teach' && (s as any).heading.startsWith('Common misconceptions')) as any;
    expect(summaryStep.misconceptions).toBe(true);
  });
});

describe('drawMasteryRetrySet — a retry is a fresh test, not a memory replay', () => {
  const baseFlow = (partial: Partial<LessonFlow>): LessonFlow => ({
    orient: { outcome: 'X', hook: '' },
    steps: [],
    practiceQuestionIds: [],
    masteryQuestionIds: [],
    sourceNote: null,
    underQuestioned: false,
    ...partial,
  });
  const check = (questionId: string, i: number) => ({
    type: 'check' as const,
    id: `check-${i}`,
    questionId,
    reteachHeading: 'H',
  });

  it('prefers servable bank questions the flow never surfaced (unplaced spares) over anything seen', () => {
    const flow = baseFlow({
      masteryQuestionIds: ['m1', 'm2'],
      practiceQuestionIds: ['p1'],
      steps: [check('c1', 0)],
    });
    const servable = new Set(['m1', 'm2', 'p1', 'c1', 'x1', 'x2']);
    expect(drawMasteryRetrySet(flow, servable, new Set(['m1', 'm2']))).toEqual(['x1', 'x2']);
  });

  it('falls back to placed checks (seen longest ago) then practice when no unsurfaced questions exist', () => {
    const flow = baseFlow({
      masteryQuestionIds: ['m1', 'm2'],
      practiceQuestionIds: ['p1'],
      steps: [check('c1', 0)],
    });
    const servable = new Set(['m1', 'm2', 'p1', 'c1']);
    expect(drawMasteryRetrySet(flow, servable, new Set(['m1', 'm2']))).toEqual(['c1', 'p1']);
  });

  it('reuses previously-used mastery items ONLY when the bank is exhausted (original order)', () => {
    const flow = baseFlow({ masteryQuestionIds: ['m1', 'm2'] });
    const servable = new Set(['m1', 'm2']);
    expect(drawMasteryRetrySet(flow, servable, new Set(['m1', 'm2']))).toEqual(['m1', 'm2']);
  });

  it('a second retry keeps rotating: the first retry draw joins usedMasteryIds and is avoided next', () => {
    const flow = baseFlow({
      masteryQuestionIds: ['m1', 'm2'],
      practiceQuestionIds: ['p1', 'p2'],
    });
    const servable = new Set(['m1', 'm2', 'p1', 'p2', 'x1']);
    const used = new Set(['m1', 'm2']);
    const first = drawMasteryRetrySet(flow, servable, used);
    expect(first).toEqual(['x1', 'p1']); // tier 1 spare, then tier 2 practice
    for (const id of first) used.add(id);
    // Next retry: p2 is the only untouched question; the rest must be reuse.
    const second = drawMasteryRetrySet(flow, servable, used);
    expect(second[0]).toBe('p2');
    expect(second).toHaveLength(2);
    expect(second[1]).toBe('m1'); // exhausted -> original mastery order
  });

  it('the draw size matches the SERVABLE original mastery set (pass bar stays comparable)', () => {
    const flow = baseFlow({ masteryQuestionIds: ['m1', 'm2', 'm3'], practiceQuestionIds: ['p1'] });
    // m3 has no loaded Question row — the current attempt runs 2 questions, so the retry draws 2.
    const servable = new Set(['m1', 'm2', 'p1', 'x1', 'x2', 'x3']);
    expect(drawMasteryRetrySet(flow, servable, new Set(['m1', 'm2']))).toHaveLength(2);
  });

  it('never draws a non-servable id and returns [] when no mastery question is servable', () => {
    const flow = baseFlow({ masteryQuestionIds: ['m1', 'm2'], practiceQuestionIds: ['p1'] });
    expect(drawMasteryRetrySet(flow, new Set(['p1']), new Set())).toEqual([]);
    const some = drawMasteryRetrySet(flow, new Set(['m1', 'p1']), new Set(['m1']));
    expect(some).toEqual(['p1']);
  });
});

describe('underQuestioned — a content-triage signal, not a constant', () => {
  // Six well-fed concept beats; each carries enough words to survive chunk merging.
  const SENTENCE =
    'The idea in this beat carries enough words to stand as its own teaching chunk without being merged into a neighbouring chunk by the splitter. ';
  const sixBeatBody = [
    'A learner-facing intro paragraph that sets the scene for this objective on the plant floor.',
    ...Array.from({ length: 6 }, (_, i) => `## Beat ${i + 1}\n${SENTENCE.repeat(3)}`),
  ].join('\n\n');

  it('does not flag a rich bank that meets the ~75% check target (the 95-question objective)', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `q${i}`);
    expect(buildLessonFlowFromMarkdown(sixBeatBody, 'X', ids).underQuestioned).toBe(false);
  });

  it('does not flag a modest bank that still covers the beats (old definition flagged 227/227)', () => {
    const ids = Array.from({ length: 8 }, (_, i) => `q${i}`);
    expect(buildLessonFlowFromMarkdown(sixBeatBody, 'X', ids).underQuestioned).toBe(false);
  });

  it('flags a bank too thin to hit the check target on the same body', () => {
    expect(buildLessonFlowFromMarkdown(sixBeatBody, 'X', ['q1', 'q2', 'q3']).underQuestioned).toBe(true);
  });
});
