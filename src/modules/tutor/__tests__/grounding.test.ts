import { describe, expect, it } from 'vitest';
import { buildSystemPrompt, renderLessonGrounding } from '../prompts';

describe('tutor lesson grounding', () => {
  it('injects the lesson + mastery calibration into the system prompt', () => {
    const ctx = { title: 'Boiler safety valves', sectionTitle: 'Boilers', body: 'A relief valve protects the boiler from overpressure.', masteryScore: 40 };
    const sys = buildSystemPrompt([], ctx);
    expect(sys).toContain('CURRENT LESSON');
    expect(sys).toContain('Boiler safety valves');
    expect(sys).toContain('relief valve protects the boiler');
    expect(sys).toContain('40/100');
  });

  it('omits grounding when there is no lesson context', () => {
    expect(renderLessonGrounding(null)).toBeNull();
    expect(buildSystemPrompt([])).not.toContain('CURRENT LESSON');
  });
});
