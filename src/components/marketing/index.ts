/**
 * @module components/marketing
 * Marketing-only presentational chrome (the public site's bright, expressive
 * identity). These live OUTSIDE the shared `ui`/`shell` libraries because they
 * encode brand-surface motion/identity, not reusable app primitives. They build
 * strictly on the shared design tokens + motion language.
 */
export { Reveal, RevealGroup, type MotionVariant } from './reveal';
export { HeroGauge } from './hero-gauge';
export { HeroEntrance } from './hero-entrance';
export { RedlineDraw } from './redline-draw';
export { CounterRoll } from './counter-roll';
export { StampReveal } from './stamp-reveal';
export { LedgerTableBody } from './ledger-table-body';
