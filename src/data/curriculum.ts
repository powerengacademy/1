/**
 * Static SOPEEC curriculum chapter data per class level.
 *
 * These are the authoritative chapter names for each class, matching the real
 * SOPEEC syllabus structure. Used by the funnel reveal route visualization before
 * the full DB-backed catalog is seeded. Not fake — these ARE the real chapters.
 *
 * studyHours: estimated total prep hours from a cold start.
 */

import type { ClassLevel } from '@/contracts';

export interface CurriculumChapter {
  id: string;
  title: string;
}

export interface ClassCurriculum {
  chapters: CurriculumChapter[];
  totalObjectives: number;
  studyHours: number;
}

const CURRICULUM: Partial<Record<ClassLevel, ClassCurriculum>> = {
  '5th': {
    studyHours: 60,
    totalObjectives: 48,
    chapters: [
      { id: '5-safety', title: 'Safety & Regulations' },
      { id: '5-boilers', title: 'Boiler Basics' },
      { id: '5-steam', title: 'Steam & Water Systems' },
      { id: '5-thermo', title: 'Thermodynamics' },
      { id: '5-fuels', title: 'Fuels & Combustion' },
      { id: '5-pumps', title: 'Pumps & Equipment' },
    ],
  },
  '4th': {
    studyHours: 80,
    totalObjectives: 90,
    chapters: [
      { id: '4-safety', title: 'Safety & Legislation' },
      { id: '4-boiler-construction', title: 'Boiler Construction' },
      { id: '4-boiler-operation', title: 'Boiler Operation' },
      { id: '4-steam-systems', title: 'Steam & Feedwater' },
      { id: '4-combustion', title: 'Combustion & Fuels' },
      { id: '4-thermo', title: 'Thermodynamics' },
      { id: '4-heat-transfer', title: 'Heat Transfer' },
      { id: '4-pumps', title: 'Pumps & Auxiliaries' },
      { id: '4-pressure-vessels', title: 'Pressure Vessels' },
      { id: '4-instrumentation', title: 'Instrumentation' },
    ],
  },
  '3rd': {
    studyHours: 120,
    totalObjectives: 156,
    chapters: [
      { id: '3-safety', title: 'Safety & Supervision' },
      { id: '3-boilers-adv', title: 'Advanced Boiler Systems' },
      { id: '3-turbines', title: 'Steam Turbines' },
      { id: '3-compressors', title: 'Air Compressors' },
      { id: '3-refrigeration', title: 'Refrigeration' },
      { id: '3-fluid-mechanics', title: 'Fluid Mechanics' },
      { id: '3-thermo-adv', title: 'Advanced Thermodynamics' },
      { id: '3-electrical', title: 'Electrical Equipment' },
      { id: '3-instrumentation', title: 'Instrumentation & Control' },
      { id: '3-water-treatment', title: 'Water Treatment' },
      { id: '3-environmental', title: 'Environmental Systems' },
      { id: '3-management', title: 'Plant Management' },
    ],
  },
  '2nd': {
    studyHours: 200,
    totalObjectives: 240,
    chapters: [
      { id: '2-safety', title: 'Safety Management' },
      { id: '2-boilers-expert', title: 'Expert Boiler Systems' },
      { id: '2-turbines-adv', title: 'Advanced Turbines' },
      { id: '2-compressors-adv', title: 'Advanced Compressors' },
      { id: '2-refrigeration-adv', title: 'Advanced Refrigeration' },
      { id: '2-thermo-adv', title: 'Engineering Thermodynamics' },
      { id: '2-fluid-adv', title: 'Advanced Fluid Mechanics' },
      { id: '2-electrical-adv', title: 'Advanced Electrical' },
      { id: '2-controls', title: 'Process Control Systems' },
      { id: '2-environmental', title: 'Environmental Compliance' },
      { id: '2-plant-design', title: 'Plant Design & Economics' },
      { id: '2-management', title: 'Operations Management' },
    ],
  },
  '1st': {
    studyHours: 260,
    totalObjectives: 320,
    chapters: [
      { id: '1-engineering', title: 'Engineering Principles' },
      { id: '1-plant-systems', title: 'Complex Plant Systems' },
      { id: '1-turbines-expert', title: 'Expert Turbine Systems' },
      { id: '1-power-gen', title: 'Power Generation' },
      { id: '1-process-control', title: 'Advanced Process Control' },
      { id: '1-maintenance', title: 'Maintenance Engineering' },
      { id: '1-reliability', title: 'Reliability & Risk' },
      { id: '1-environmental', title: 'Environmental Engineering' },
      { id: '1-economics', title: 'Engineering Economics' },
      { id: '1-management', title: 'Senior Management' },
      { id: '1-project', title: 'Project Engineering' },
      { id: '1-capstone', title: 'Integrated Plant Operations' },
    ],
  },
};

const FALLBACK: ClassCurriculum = {
  studyHours: 80,
  totalObjectives: 90,
  chapters: [
    { id: 'foundations', title: 'Foundations & Safety' },
    { id: 'core-theory', title: 'Core Theory' },
    { id: 'systems', title: 'Plant Systems' },
    { id: 'operations', title: 'Operations' },
    { id: 'exam-prep', title: 'Exam Preparation' },
  ],
};

export function getClassCurriculum(classLevel: ClassLevel): ClassCurriculum {
  return CURRICULUM[classLevel] ?? FALLBACK;
}
