/**
 * @module contracts
 * The single source of truth for cross-module types, Zod schemas, domain
 * constants, and interface contracts. EVERY module imports its shared shapes
 * from here (`import { ... } from '@/contracts'`) so parallel teams never
 * collide. This module is dependency-free (only zod + siblings). If a contract
 * must change, change it HERE and notify dependents (see docs/ARCHITECTURE.md).
 */
export * from './constants';
export * from './enums';
export * from './entities';
export * from './flow-engine';
export * from './exam';
export * from './srs';
export * from './tutor';
export * from './mastery';
export * from './payments';
