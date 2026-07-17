import { describe, expect, it } from 'vitest';
import { safeHint, splitLeadingCitation } from '../lesson-hints';

/**
 * Real-corpus shapes: ~71% of live explanations open with "Source: PanGlobal …"
 * (useless as a hint) and ~23% of first sentences substantially state the
 * correct option (an answer leak). safeHint must survive both; the display
 * split must lead with teaching and keep the citation as a trailing footnote.
 */

describe('safeHint — never a citation, never the answer', () => {
  it('skips a leading "Source: PanGlobal …" sentence and returns the first teaching sentence', () => {
    const hint = safeHint(
      'Source: PanGlobal Fourth Class Ch.1. Consider what happens to pressure as temperature rises. The relief valve then lifts.',
      'The relief valve lifts',
    );
    expect(hint).toBe('Consider what happens to pressure as temperature rises.');
  });

  it('skips source-leaning openers in every corpus variant', () => {
    for (const citation of [
      "Source (Ch12 Objective 2, 'Atomic Mass'): 'Uranium has 92 protons.'",
      'Source Table 8 lists alcohols with Group Structure -OH.',
      "Source defines an isotope as 'any of two or more forms of an element.'",
      'Reference: PanGlobal Third Class Part A1.',
    ]) {
      const hint = safeHint(`${citation} Think about the proton count instead.`, 'Neutrons differ');
      expect(hint).toBe('Think about the proton count instead.');
    }
  });

  it('returns null when the explanation is ONLY a citation (hide the affordance, no useless hint)', () => {
    expect(safeHint('Source: PanGlobal Fourth Class Ch.9, Unit 2.', 'Anything')).toBeNull();
  });

  it('rejects a sentence that substantially states the correct option (>60% content-word overlap)', () => {
    const hint = safeHint(
      'Saturated hydrocarbons with a ring are called cycloalkanes or naphthenes. Count the carbon bonds to see why.',
      'Cycloalkanes or naphthenes',
    );
    // First sentence contains both content words of the option — leaked; the
    // second sentence is the first safe candidate.
    expect(hint).toBe('Count the carbon bonds to see why.');
  });

  it('returns null when EVERY sentence either cites or states the answer', () => {
    expect(
      safeHint(
        'Source: PanGlobal Ch.3. The answer is the gate valve. A gate valve is correct here.',
        'Gate valve',
      ),
    ).toBeNull();
  });

  it('overlap ignores stopwords — an option with no content words can never be "stated"', () => {
    const hint = safeHint(
      'All of the above and more besides. Recall the pressure-temperature relationship.',
      'All of the above',
    );
    // Every option token is a stopword — the overlap guard cannot fire, so the
    // first non-citation sentence is offered as-is.
    expect(hint).toBe('All of the above and more besides.');
  });

  it('a partial mention below the threshold is still allowed (hints may gesture at the topic)', () => {
    const hint = safeHint(
      'Think about which valve isolates flow during maintenance work.',
      'A gate valve with a rising stem and outside screw',
    );
    // Only 1 of the option's ~7 content words appears — well under 60%.
    expect(hint).toBe('Think about which valve isolates flow during maintenance work.');
  });
});

describe('splitLeadingCitation — teaching first, citation as a trailing footnote', () => {
  it('moves a leading "Source: …" sentence into the citation slot', () => {
    expect(
      splitLeadingCitation(
        'Source: PanGlobal Fourth Class Ch.1. The water cycle stores most water in oceans. Ice caps come second.',
      ),
    ).toEqual({
      body: 'The water cycle stores most water in oceans. Ice caps come second.',
      citation: 'Source: PanGlobal Fourth Class Ch.1.',
    });
  });

  it('moves a whole leading RUN of citation sentences', () => {
    expect(
      splitLeadingCitation('Source: PanGlobal Ch.2. Reference: SOPEEC syllabus 3A1. Steam expands when heated.'),
    ).toEqual({
      body: 'Steam expands when heated.',
      citation: 'Source: PanGlobal Ch.2. Reference: SOPEEC syllabus 3A1.',
    });
  });

  it('returns the explanation untouched when there is no leading citation', () => {
    const text = 'Steam expands when heated. Source pressure rises with it.';
    expect(splitLeadingCitation(text)).toEqual({ body: text, citation: null });
  });

  it('keeps a citation-ONLY explanation as the body (never an empty explanation)', () => {
    const text = 'Source: PanGlobal Fourth Class Ch.9, Unit 2.';
    expect(splitLeadingCitation(text)).toEqual({ body: text, citation: null });
  });

  it("leaves content-carrying source sentences in place — \"Source defines X as '…'\" teaches, so it stays", () => {
    const text = "Source defines an isotope as 'forms of an element with equal protons.' Neutron counts differ.";
    expect(splitLeadingCitation(text)).toEqual({ body: text, citation: null });
  });
});
