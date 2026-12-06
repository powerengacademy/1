import localFont from 'next/font/local';

/**
 * Logsheet type (docs/DESIGN_LOGSHEET.md): ONE industrial grotesque driven along its
 * width axis — condensed for big readings, normal for reading, expanded for
 * nameplate labels — plus a technical mono for every number a learner reads.
 *
 * SELF-HOSTED (src/fonts, latin subset, SIL OFL): builds must not depend on
 * Google Fonts answering — a bad response from it failed two production deploys.
 */
export const lsSans = localFont({
  src: '../../fonts/archivo-100-900.woff2',
  weight: '100 900',
  style: 'normal',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
  variable: '--font-ls',
  display: 'swap',
});

export const lsMono = localFont({
  src: '../../fonts/martian-mono-100-800.woff2',
  weight: '100 800',
  style: 'normal',
  variable: '--font-ls-mono',
  display: 'swap',
});

/** Class string for a Logsheet root: font variables + the scoped token root. */
export const LS_ROOT = `ls ${lsSans.variable} ${lsMono.variable}`;
