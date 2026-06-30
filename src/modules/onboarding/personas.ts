import type { ClassLevel } from '@/contracts';

/**
 * @module modules/onboarding/personas
 * The "what brings you here?" persona model (the onboarding redesign brief,
 * PERSONA DETECT). Pure + dependency-light so it can be imported by client step
 * components AND unit-tested. The persona tailors motivational copy at three
 * beats — the welcome follow-up, the pathway reveal, and the paywall — without
 * ever changing the underlying engine math (which stays honest for everyone).
 */

export const PERSONAS = ['starting_out', 'leveling_up', 'retaking'] as const;
export type Persona = (typeof PERSONAS)[number];

export function isPersona(v: unknown): v is Persona {
  return typeof v === 'string' && (PERSONAS as readonly string[]).includes(v);
}

export interface PersonaOption {
  id: Persona;
  /** The choice label on the persona step. */
  label: string;
  /** One-line clarifier under the label. */
  blurb: string;
}

/** The three choices, ordered lowest→highest typical intent is intentional NOT
 * applied here — order is "where most people see themselves" for low friction. */
export const PERSONA_OPTIONS: readonly PersonaOption[] = [
  {
    id: 'starting_out',
    label: 'Starting out',
    blurb: 'New to power engineering — I want a clear path from the ground up.',
  },
  {
    id: 'leveling_up',
    label: 'Leveling up at work',
    blurb: "I'm working in a plant and want to climb to the next ticket.",
  },
  {
    id: 'retaking',
    label: 'Re-taking an exam',
    blurb: "I've sat this exam before — this time I want to KNOW I'm ready.",
  },
] as const;

export interface PersonaCopy {
  /** Shown right after we learn their name + persona (welcome follow-up). */
  welcomeFollowup: string;
  /** The framing headline used at the pathway reveal. */
  revealFraming: string;
  /** The paywall headline — persona-tailored "start your path". */
  paywallHeadline: string;
  /** A short paywall sub-line reinforcing the persona's core motivation. */
  paywallSubline: string;
}

/**
 * Persona-tailored copy. `firstName` and `className` are woven in so the journey
 * stays personal. Tone: a master instructor — motivating AND credible, never
 * bubbly. Re-takers get readiness / anti-gamble framing (highest intent);
 * levelers get advancement + efficiency; starters get reassurance + a clear path.
 */
export function personaCopy(persona: Persona, firstName: string, className: string): PersonaCopy {
  const name = firstName.trim() || 'there';
  switch (persona) {
    case 'retaking':
      return {
        welcomeFollowup: `Then let's settle it for good, ${name}. Most re-takes fail because the candidate *felt* ready instead of *knowing* it. We're going to fix that — you'll walk in certain.`,
        revealFraming: `No more gambling on a gut feeling, ${name}. Here is exactly where you stand and what closes the gap to your ${className}.`,
        paywallHeadline: `This time, walk in knowing you'll pass`,
        paywallSubline: `You've sat ${className} before. Commit now and we'll take you from "probably ready" to provably ready — every objective above the line, confirmed under the clock.`,
      };
    case 'leveling_up':
      return {
        welcomeFollowup: `Good — the ${className} is how you climb, ${name}. We'll build it around your shifts so studying fits the job instead of fighting it.`,
        revealFraming: `Here's the most efficient route to your ${className}, ${name} — focused on what the exam actually weights, not busywork.`,
        paywallHeadline: `Earn your ${className} without burning out`,
        paywallSubline: `Study smart around your shifts. Commit now and we'll keep you on the shortest honest path to the ticket that moves your career.`,
      };
    case 'starting_out':
    default:
      return {
        welcomeFollowup: `Welcome aboard, ${name}. You don't need to know any of this yet — that's the whole point. We build your foundation one solid step at a time.`,
        revealFraming: `Here's your path to your ${className}, ${name} — start to finish, one step at a time. You're not behind; you're at the start line.`,
        paywallHeadline: `Start your path to your ${className}`,
        paywallSubline: `From the first principle to the exam hall, we'll walk it with you. Commit now and never wonder "what do I study next?" again.`,
      };
  }
}

/** Class career framing — one line on what each ticket unlocks (CHOOSE CLASS). */
export const CLASS_CAREER_FRAMING: Record<ClassLevel, string> = {
  '5th': 'Your first ticket — operate small plants and step onto the career ladder.',
  '4th': 'The foundation ticket — operate and tend plants; the gateway to the trade.',
  '3rd': 'Take charge of mid-size plants — the climb where real responsibility starts.',
  '2nd': 'Run major plants and supervise crews — senior operating authority.',
  '1st': 'Chief engineer territory — the highest operating ticket in the trade.',
  refrigeration: 'Specialize in refrigeration systems — a focused, in-demand ticket.',
  compressor: 'Specialize in compressor operation — a focused specialty ticket.',
  special_boiler: 'Specialize in special boiler operation — a focused specialty ticket.',
};
