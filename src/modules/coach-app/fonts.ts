import localFont from 'next/font/local';

/** The Control Room type: Barlow Semi Condensed (signage), Source Sans 3 (reading), Red Hat Mono (readings). */
const display = localFont({
  src: [
    { path: '../../fonts/barlow-semi-condensed-600.woff2', weight: '600', style: 'normal' },
    { path: '../../fonts/barlow-semi-condensed-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-cx-display',
  display: 'swap',
});
const body = localFont({ src: '../../fonts/source-sans-3-var.woff2', weight: '200 900', variable: '--font-cx-body', display: 'swap' });
const data = localFont({ src: '../../fonts/red-hat-mono-var.woff2', weight: '300 700', variable: '--font-cx-data', display: 'swap' });

export const CX_FONTS = `${display.variable} ${body.variable} ${data.variable}`;

/** Sets day or night shift before first paint (the learner's choice in the app, else the system's). */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('pea.coach.theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.getElementById('cx-root').setAttribute('data-theme',d?'dark':'light')}catch(e){}})()`;
