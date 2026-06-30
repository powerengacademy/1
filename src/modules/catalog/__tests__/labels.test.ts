import { describe, expect, it } from 'vitest';
import { CLASS_LEVELS } from '@/contracts';
import {
  classLevelLabel,
  classLevelShort,
  studyHoursLabel,
  examQuestionsLabel,
} from '../labels';
import { courseJsonLd, catalogJsonLd } from '../seo';
import type { Course } from '@/contracts';

describe('classLevelLabel', () => {
  it('labels every class level in the ladder', () => {
    for (const level of CLASS_LEVELS) {
      expect(classLevelLabel(level)).toBeTruthy();
    }
    expect(classLevelLabel('3rd')).toBe('3rd Class');
    expect(classLevelLabel('refrigeration')).toBe('Refrigeration');
  });
});

describe('classLevelShort', () => {
  it('abbreviates specialty tickets', () => {
    expect(classLevelShort('refrigeration')).toBe('Refrig.');
    expect(classLevelShort('3rd')).toBe('3rd');
  });
});

describe('studyHoursLabel / examQuestionsLabel', () => {
  it('formats or falls back', () => {
    expect(studyHoursLabel(12)).toBe('12 h');
    expect(studyHoursLabel(null)).toBe('—');
    expect(studyHoursLabel(0)).toBe('—');
    expect(examQuestionsLabel(1)).toBe('1 question');
    expect(examQuestionsLabel(100)).toBe('100 questions');
    expect(examQuestionsLabel(null)).toBeNull();
  });
});

const course: Course = {
  id: '00000000-0000-0000-0000-000000000001',
  slug: '3rd-class',
  classLevel: '3rd',
  title: '3rd Class',
  subtitle: null,
  description: 'A course.',
  examQuestionCount: 100,
  passMark: 0.65,
  estStudyHours: 120,
  sortOrder: 0,
  status: 'published',
  locale: 'en',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

describe('JSON-LD builders', () => {
  it('builds schema.org Course with provider + url', () => {
    const ld = courseJsonLd(course);
    expect(ld['@type']).toBe('Course');
    expect(ld.name).toBe('3rd Class');
    expect(String(ld.url)).toContain('/courses/3rd-class');
  });

  it('builds an ItemList for the catalog', () => {
    const ld = catalogJsonLd([course]);
    expect(ld['@type']).toBe('ItemList');
    expect(Array.isArray(ld.itemListElement)).toBe(true);
  });
});
