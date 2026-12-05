import { Archivo, Martian_Mono } from 'next/font/google';

/**
 * Logsheet type (docs/DESIGN_LOGSHEET.md): ONE industrial grotesque driven along its
 * width axis — condensed for big readings, normal for reading, expanded for
 * nameplate labels — plus a technical mono for every number a learner reads.
 */
export const lsSans = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-ls',
  display: 'swap',
});

export const lsMono = Martian_Mono({
  subsets: ['latin'],
  variable: '--font-ls-mono',
  display: 'swap',
});

/** Class string for a Logsheet root: font variables + the scoped token root. */
export const LS_ROOT = `ls ${lsSans.variable} ${lsMono.variable}`;
