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
