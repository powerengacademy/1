import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';
import typography from '@tailwindcss/typography';

/**
 * Power Eng Academy design tokens — FORGE "Instrument Bench" system. Semantic
 * colors resolve to CSS variables in src/app/globals.css (single source of
 * truth). Display type is a nameplate grotesque (Archivo) for HEADLINES; UI + body
 * reading is sans (Inter); data/readouts are mono (IBM Plex Mono) tabular figures.
 * See docs/ARCHITECTURE.md, "Design system".
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        surface: {
          1: 'var(--color-surface-1)',
          2: 'var(--color-surface-2)',
          3: 'var(--color-surface-3)',
          bezel: 'var(--color-surface-bezel)',
        },
        border: {
          DEFAULT: 'var(--color-border)',
          strong: 'var(--color-border-strong)',
          accent: 'var(--color-border-accent)',
        },
        text: {
          DEFAULT: 'var(--color-text)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
          'on-accent': 'var(--color-text-on-accent)',
        },
        // NOTE: colours used with a Tailwind /opacity modifier are declared with the
        // channel form `rgb(var(--x-rgb) / <alpha-value>)` so BOTH solid (`bg-accent`)
        // and translucent (`bg-accent/10`) resolve. A bare hex var can't take an alpha,
        // which silently produced invalid CSS (fills/scrims/tints rendered nothing).
        accent: {
          DEFAULT: 'rgb(var(--color-accent-rgb) / <alpha-value>)',
          hover: 'rgb(var(--color-accent-hover-rgb) / <alpha-value>)',
          bright: 'rgb(var(--color-accent-bright-rgb) / <alpha-value>)',
          soft: 'var(--color-accent-soft)',
          line: 'var(--color-border-accent)',
        },
        success: {
          DEFAULT: 'rgb(var(--color-success-rgb) / <alpha-value>)',
          soft: 'var(--color-success-soft)',
          border: 'var(--color-success-border)',
          text: 'var(--color-success-text)',
        },
        warning: {
          DEFAULT: 'rgb(var(--color-warning-rgb) / <alpha-value>)',
          soft: 'var(--color-warning-soft)',
          border: 'var(--color-warning-border)',
          text: 'var(--color-warning-text)',
        },
        danger: {
          DEFAULT: 'rgb(var(--color-danger-rgb) / <alpha-value>)',
          soft: 'var(--color-danger-soft)',
          border: 'var(--color-danger-border)',
          text: 'var(--color-danger-text)',
        },
        // Trust (deep teal) — the competence/credibility cue for credential surfaces
        // ONLY (pass-rate + audit counts, the guarantee, "not affiliated" transparency,
        // verification framing). A trust accent, NOT a second brand accent or a state:
        // `-text` for light/paper, `-on-iron` for the dark chrome ground. Both AA-verified.
        trust: {
          DEFAULT: 'rgb(var(--color-trust-rgb) / <alpha-value>)',
          soft: 'var(--color-trust-soft)',
          border: 'var(--color-trust-border)',
          text: 'var(--color-trust-text)',
          'on-iron': 'rgb(var(--color-trust-on-iron-rgb) / <alpha-value>)',
        },
        // Cast-iron chrome — the "instrument housing" (Control Rail, hero bands, /exam).
        iron: {
          DEFAULT: 'rgb(var(--color-iron-rgb) / <alpha-value>)',
          800: 'rgb(var(--color-iron-800-rgb) / <alpha-value>)',
          700: 'rgb(var(--color-iron-700-rgb) / <alpha-value>)',
        },
        'on-iron': {
          DEFAULT: 'rgb(var(--color-on-iron-rgb) / <alpha-value>)',
          muted: 'rgb(var(--color-on-iron-muted-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        // Display headings: the nameplate grotesque (Archivo).
        serif: ['var(--font-serif)', 'system-ui', 'sans-serif'],
        // Legacy alias used across components for display headings.
        saira: ['var(--font-serif)', 'system-ui', 'sans-serif'],
        // UI + body reading.
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        // Data / instrument readouts (IBM Plex Mono; tabular figures in globals.css).
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        // Display / headlines — serif.
        // Per Part 0.3 exact scale: Display-1 28px mobile / 40px desktop,
        // Display-2 22px / 30px, Card-h3 18px / 20px.
        'display-1': ['clamp(28px,5vw,40px)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-2': ['clamp(22px,3.5vw,30px)', { lineHeight: '1.15', letterSpacing: '-0.015em' }],
        'course-h1': ['clamp(28px,4.5vw,44px)', { lineHeight: '1.08', letterSpacing: '-0.015em' }],
        'card-h3': ['clamp(18px,2.2vw,20px)', { lineHeight: '1.25', letterSpacing: '-0.01em' }],
        // h3 — sans 600 (per V2 §2).
        h3: ['20px', { lineHeight: '1.3', letterSpacing: '-0.01em' }],
        'big-stat': ['64px', { lineHeight: '1' }],
        // Reading body — lessons are body-lg (18px / 1.7); UI body is 16px.
        sub: ['18px', { lineHeight: '1.6' }],
        'body-lg': ['18px', { lineHeight: '1.7' }],
        body: ['16px', { lineHeight: '1.6' }],
        'body-sm': ['14px', { lineHeight: '1.6' }],
        chat: ['16px', { lineHeight: '1.6' }],
        // Mono readouts (numbers / scores / gauges).
        readout: ['clamp(20px,2.4vw,32px)', { lineHeight: '1' }],
        // Eyebrow — mono, tracked.
        eyebrow: ['12px', { lineHeight: '1', letterSpacing: '0.16em' }],
        label: ['11px', { lineHeight: '1', letterSpacing: '0.12em' }],
        micro: ['11px', { lineHeight: '1', letterSpacing: '0.1em' }],
      },
      letterSpacing: {
        tightish: '-0.01em',
        btn: '0',
        logo: '-0.01em',
        label: '0.12em',
        wide: '0.12em',
        wider: '0.16em',
        eyebrow: '0.16em',
      },
      lineHeight: { tight: '1.04', snug: '1.12', body: '1.6', relaxed: '1.7' },
      borderRadius: {
        // V2 friendlier scale: sm8 · md12 · lg16 (cards) · xl20 · pill.
        xs: '6px',
        sm: '8px',
        btn: '10px', // inputs / buttons (Part 0.4)
        md: '12px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
        pill: '9999px',
      },
      boxShadow: {
        // V2 soft cool-tinted shadows.
        card: 'var(--shadow-card)',
        raised: 'var(--shadow-raised)',
        accent: 'var(--shadow-accent)',
        // Legacy aliases mapped onto the new soft shadows.
        panel: 'var(--shadow-card)',
        soft: 'var(--shadow-card)',
      },
      maxWidth: { content: 'var(--maxw)', prose: '68ch' },
      backdropBlur: { nav: '8px' },
      transitionDuration: {
        // V2 motion durations.
        fast: '140ms',
        DEFAULT: '220ms',
        med: '220ms',
        slow: '420ms',
      },
      transitionTimingFunction: { standard: 'var(--ease)', ease: 'var(--ease)' },
      ringColor: { DEFAULT: 'var(--color-accent)' },
      keyframes: {
        fade: {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'none' },
        },
        // Opacity-only fade — for elements whose transform is load-bearing
        // (fixed overlays, edge sheets). `fade` would stomp their transform.
        'fade-plain': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        // Centered-dialog entrance: the translate(-50%,-50%) centering MUST
        // live inside the keyframe — an animation's transform overrides the
        // utility class for its duration, which popped dialogs in off-center.
        'pop-center': {
          from: { opacity: '0', transform: 'translate(-50%, -50%) scale(0.97)' },
          to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
        },
        bob: {
          '0%,60%,100%': { opacity: '.3', transform: 'translateY(0)' },
          '30%': { opacity: '1', transform: 'translateY(-3px)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'slide-up': {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
      },
      animation: {
        fade: 'fade .42s var(--ease)',
        'fade-plain': 'fade-plain .32s var(--ease)',
        'pop-center': 'pop-center .28s var(--ease)',
        bob: 'bob 1.2s infinite ease-in-out',
        shimmer: 'shimmer 1.6s infinite',
        'slide-up': 'slide-up .32s var(--ease)',
      },
      spacing: {
        // 8px grid plus the half-steps the components already use.
        '4.5': '18px',
        '5.5': '22px',
        '6.5': '26px',
        '7.5': '30px',
        '8.5': '34px',
        '9.5': '38px',
        '11.5': '46px',
        '13.5': '54px',
      },
      backgroundImage: {
        // FORGE panels: warm bezel highlight → FACE; forge-soft tint (no cool/indigo).
        'panel-metal': 'linear-gradient(180deg, var(--color-surface-bezel), var(--color-surface-1))',
        'panel-amber': 'linear-gradient(180deg, var(--color-accent-soft), var(--color-surface-1))',
        'amber-sheen': 'linear-gradient(180deg, var(--color-text), var(--color-accent))',
        progress: 'linear-gradient(90deg, var(--color-accent), var(--color-success))',
        // Indigo->emerald "toward mastery" fill, and the skeleton shimmer sweep.
        shimmer:
          'linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent)',
      },
    },
  },
  plugins: [animate, typography],
};

export default config;
