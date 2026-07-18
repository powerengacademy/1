import { describe, it, expect } from 'vitest';
import { buildSystemPrompt, renderGrounding } from '../prompts';
import type { TutorCitation } from '@/contracts';

const citation: TutorCitation = {
  kbChunkId: '00000000-0000-0000-0000-000000000001',
  title: 'Boiler Safety Valves',
  snippet: 'A safety valve protects against overpressure.',
};

describe('renderGrounding', () => {
  it('notes absence of grounding when no citations', () => {
    const out = renderGrounding([]);
    expect(out).toContain('none retrieved');
  });
  it('renders citation snippets as grounding context', () => {
    const out = renderGrounding([citation]);
    expect(out).toContain('Boiler Safety Valves');
    expect(out).toContain('overpressure');
  });
});

describe('buildSystemPrompt', () => {
  it('always includes the safety guardrails and SOPEEC deferral', () => {
    const sys = buildSystemPrompt([]);
    expect(sys).toContain('NEVER fabricate safety-critical facts');
    expect(sys).toContain('SOPEEC');
    expect(sys).toContain('REFUSE');
  });
  it('includes the assessment instruction', () => {
    expect(buildSystemPrompt([])).toContain('[[ASSESS:');
  });
  it('embeds retrieved grounding when present', () => {
    expect(buildSystemPrompt([citation])).toContain('Boiler Safety Valves');
  });
});

/**
 * Pedagogy governor contract (audit 2026-07-17: the Chief refused a direct
 * question twice in a row, then rejected a numerically correct answer). These
 * lock the load-bearing lines of the protocol so a future prompt edit cannot
 * silently reintroduce Socratic stonewalling.
 */
describe('pedagogy governor', () => {
  const sys = buildSystemPrompt([]);

  it('caps diagnostic probing at ONE before delivering what was asked', () => {
    expect(sys).toContain('AT MOST ONE short diagnostic probe');
    expect(sys).toContain('Never stack a second probe on the first');
  });

  it('never stonewalls a repeated direct request', () => {
    expect(sys).toContain(
      'when the learner repeats or rephrases a direct request, deliver immediately with zero probes',
    );
    expect(sys).toContain('Stonewalling a direct request is a protocol violation');
  });

  it('acknowledges a correct answer FIRST (within rounding), then refines', () => {
    expect(sys).toContain('numerically correct within rounding');
    expect(sys).toContain('FIRST sentence says so plainly');
    expect(sys).toContain('Never tell a learner with a correct answer to re-check their formula');
  });

  it('delivers worked examples fully, then quizzes back with ONE retrieval question', () => {
    expect(sys).toContain('every step on the table');
    expect(sys).toContain('exactly ONE retrieval question');
  });

  it('instructs $$...$$ math markup in both the formatting rule and the worked-example protocol', () => {
    // TUTOR_FORMATTING: the renderer's only math delimiter.
    expect(sys).toContain('double dollar signs');
    expect(sys).toContain('$$v^2 = u^2 + 2as$$');
    // TUTOR_PEDAGOGY: worked examples must actually use it.
    expect(sys).toContain('the governing formula wrapped in $$...$$ math');
  });
});
