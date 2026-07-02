import { describe, expect, it } from 'vitest';
import { controlBandModel, PASS_LINE } from '../control-band';

const base = { fresh: false, readiness: 61, examReady: false, daysUntilExam: 62, weakCount: 3 };

describe('controlBandModel', () => {
  it('fresh learner gets the pending-reading state and a placement action', () => {
    const m = controlBandModel({ ...base, fresh: true });
    expect(m.state).toBe('fresh');
    expect(m.cta.href).toBe('/learn');
    expect(m.showSetDate).toBe(false);
  });

  it('under the line narrates the gap in marks with the countdown lead', () => {
    const m = controlBandModel(base);
    expect(m.state).toBe('under');
    expect(m.headline.lead).toContain('62 days out');
    expect(m.headline.em).toBe(`${PASS_LINE - 61} marks`);
    expect(m.sub).toContain('3 weak areas are');
    expect(m.cta.href).toBe('/learn');
    expect(m.showSetDate).toBe(false);
  });

  it('uses singular grammar for a 1-mark gap and one weak area', () => {
    const m = controlBandModel({ ...base, readiness: 64, weakCount: 1 });
    expect(m.headline.em).toBe('1 mark');
    expect(m.sub).toContain('1 weak area is');
  });

  it('never claims a zero/negative gap below the line', () => {
    const m = controlBandModel({ ...base, readiness: 64.6 });
    expect(m.headline.em).toBe('1 mark');
  });

  it('omits the countdown lead and offers the date setter when no exam date', () => {
    const m = controlBandModel({ ...base, daysUntilExam: null });
    expect(m.headline.lead).toBe("You're ");
    expect(m.showSetDate).toBe(true);
  });

  it('above the line but not gate-ready routes to the simulator', () => {
    const m = controlBandModel({ ...base, readiness: 72 });
    expect(m.state).toBe('above');
    expect(m.cta.href).toBe('/exam');
  });

  it('exam-ready celebrates and routes to rounds', () => {
    const m = controlBandModel({ ...base, readiness: 81, examReady: true });
    expect(m.state).toBe('ready');
    expect(m.cta.href).toBe('/learn');
  });
});
