import { describe, it, expect } from 'vitest';
import { buildPassReportInsert } from '../pass-report';

const UID = '11111111-1111-1111-1111-111111111111';

describe('buildPassReportInsert', () => {
  it('builds a minimal valid report (class + passed) with nulls for the rest', () => {
    const r = buildPassReportInsert(UID, { classLevel: '4th', passed: 'true' });
    expect(r).toEqual({
      ok: true,
      value: {
        user_id: UID,
        class_level: '4th',
        passed: true,
        exam_date: null,
        score: null,
        jurisdiction: null,
        notes: null,
      },
    });
  });

  it('coerces the radio string "false" to a real boolean', () => {
    const r = buildPassReportInsert(UID, { classLevel: '3rd', passed: 'false' });
    expect(r.ok && r.value.passed).toBe(false);
  });

  it('keeps the full set of optional fields when provided', () => {
    const r = buildPassReportInsert(UID, {
      classLevel: '3rd',
      passed: true,
      examDate: '2026-09-15',
      score: '72',
      jurisdiction: 'Alberta',
      notes: 'Boiler section was tough.',
    });
    expect(r).toMatchObject({
      ok: true,
      value: { exam_date: '2026-09-15', score: 72, jurisdiction: 'Alberta' },
    });
  });

  it('treats empty-string optionals as null (not 0 / not "")', () => {
    const r = buildPassReportInsert(UID, {
      classLevel: '4th',
      passed: 'true',
      examDate: '',
      score: '',
      jurisdiction: '',
      notes: '',
    });
    expect(r).toMatchObject({ ok: true, value: { exam_date: null, score: null, jurisdiction: null, notes: null } });
  });

  it('NEVER emits a verified flag (honesty moat — DB default false stands)', () => {
    const r = buildPassReportInsert(UID, { classLevel: '4th', passed: 'true' });
    expect(r.ok && 'verified' in r.value).toBe(false);
  });

  it('rejects a missing user id', () => {
    expect(buildPassReportInsert('', { classLevel: '4th', passed: 'true' })).toEqual({
      ok: false,
      error: 'You must be signed in to report a result.',
    });
  });

  it('rejects an unknown class level', () => {
    const r = buildPassReportInsert(UID, { classLevel: '9th', passed: 'true' });
    expect(r.ok).toBe(false);
  });

  it('rejects an out-of-range score', () => {
    const r = buildPassReportInsert(UID, { classLevel: '4th', passed: 'true', score: '150' });
    expect(r.ok).toBe(false);
  });

  it('rejects a malformed exam date', () => {
    const r = buildPassReportInsert(UID, { classLevel: '4th', passed: 'true', examDate: 'Sept 9' });
    expect(r.ok).toBe(false);
  });
});
