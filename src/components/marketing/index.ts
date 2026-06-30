/**
 * @module components/marketing
 * Marketing-only presentational chrome (the public site's bright, expressive
 * identity). These live OUTSIDE the shared `ui`/`shell` libraries because they
 * encode brand-surface motion/identity, not reusable app primitives. They build
 * strictly on the shared design tokens + motion language.
 */
export { Reveal, RevealGroup } from './reveal';
export { HeroGauge } from './hero-gauge';
export { HeroEntrance } from './hero-entrance';
