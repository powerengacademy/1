/**
 * @module modules/marketing
 * Public surface of the marketing module (module G). This barrel intentionally
 * exports only environment-agnostic helpers + the JSON-LD server component:
 *
 *  - SEO / JSON-LD builders (`seo`) and the <JsonLd> component
 *  - pure blog helpers (`blog-utils`) — frontmatter schema, parse, sort
 *  - referral code helpers (`referral`) and action validation (`validation`)
 *
 * Side-effecting / boundary modules are imported DIRECTLY, never via this
 * barrel, to keep `server-only` and client code from leaking across boundaries:
 *  - `./blog`            (server-only, fs)
 *  - `./actions`         ('use server')
 *  - `./email-capture-form`, `./referral-form` ('use client')
 */
export * from './seo';
export * from './blog-utils';
export * from './referral';
export * from './validation';
export * from './legal';
export { JsonLd } from './json-ld';
