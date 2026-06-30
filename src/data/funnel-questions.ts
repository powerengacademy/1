/**
 * Funnel hook questions — one SOPEEC-style question per exam paper, shown as an
 * intrigue hook before the diagnostic ("try a real exam question first").
 *
 * IMPORTANT: these are ILLUSTRATIVE SAMPLES marked needs_human_verification.
 * They are NEVER written to the questions table and must not be used as study
 * material without professional review. See CLAUDE.md §13 (safety accuracy).
 */

import type { ClassLevel } from '@/contracts';

export type FunnelPaper = '4A' | '4B' | '3A1' | '3A2' | '3B1' | '3B2';

export interface FunnelQuestion {
  paper: FunnelPaper;
  classLevel: ClassLevel;
  stem: string;
  options: readonly string[];
  answerIndex: number;
  explanation: string;
  /** Why each common wrong choice is wrong (keyed by option index). */
  distractorNotes: Record<number, string>;
}

export const FUNNEL_QUESTIONS: Record<FunnelPaper, FunnelQuestion> = {
  '4A': {
    paper: '4A',
    classLevel: '4th',
    stem: 'A boiler safety valve fails to reseat after lifting. The most likely cause is:',
    options: [
      'Boiler operating pressure is too low',
      'The valve disc or seat is damaged or fouled',
      'The spring tension is set too high',
      'There is insufficient steam volume in the drum',
    ],
    answerIndex: 1,
    explanation:
      'A safety valve that simmers or fails to reseat cleanly typically has a damaged or fouled disc/seat — debris or corrosion prevents a tight seal once the disc returns. Spring tension affects set pressure, not reseating.',
    distractorNotes: {
      0: 'Low operating pressure would keep the valve firmly closed — it would never have lifted in the first place. The question states the valve already lifted and then failed to close.',
      2: 'Spring tension controls the set (opening) pressure. A too-high spring setting means the valve opens at a higher pressure; it does not cause it to stay open once pressure drops back.',
      3: 'Steam volume in the drum influences pressure stability, but the reseating problem is mechanical — it happens at the disc and seat contact surface.',
    },
  },
  '4B': {
    paper: '4B',
    classLevel: '4th',
    stem: 'In a two-element feedwater control system, the two measured variables are:',
    options: [
      'Drum pressure and feedwater temperature',
      'Steam flow and drum pressure',
      'Drum level and steam flow',
      'Feedwater flow and drum temperature',
    ],
    answerIndex: 2,
    explanation:
      'Two-element control uses drum level (the controlled variable) and steam flow (the feedforward signal) to anticipate load changes before the drum level responds — giving faster, more stable control than single-element.',
    distractorNotes: {
      0: 'Drum pressure and feedwater temperature are monitored for safety and efficiency, but they are not the two control inputs for a feedwater level controller. The controller\'s job is to maintain drum level.',
      1: 'Steam flow is one of the two correct elements, but drum pressure is not the other. Drum pressure is relatively constant during normal operation and doesn\'t directly drive the feedwater valve.',
      3: 'Feedwater flow is used in three-element control (the third element beyond drum level and steam flow) — not two-element. Drum temperature is not a standard control element for feedwater.',
    },
  },
  '3A1': {
    paper: '3A1',
    classLevel: '3rd',
    stem: 'The critical speed of a steam turbine rotor is the rotational speed at which:',
    options: [
      'Maximum steam throughput is reached',
      'The governor initiates an emergency shutdown',
      'The shaft speed coincides with a natural frequency of the rotor system',
      'Bearing oil pressure equals the steam chest pressure',
    ],
    answerIndex: 2,
    explanation:
      'Critical speed is when the shaft rotational speed matches a natural (resonant) frequency of the rotor assembly. Passing through it quickly is standard practice; dwelling near critical speed causes dangerous vibration.',
    distractorNotes: {
      0: 'Maximum steam throughput is a flow and valve characteristic, not a mechanical resonance property. A turbine can be at maximum throughput at many speeds depending on load.',
      1: 'The governor does not target critical speed specifically — it monitors overspeed. The two concepts are independent: critical speed is a mechanical property; the governor trip is a control setting.',
      3: 'Bearing oil pressure and steam chest pressure are monitored for lubrication and leakage, but their equality has no defined physical significance related to shaft dynamics.',
    },
  },
  '3A2': {
    paper: '3A2',
    classLevel: '3rd',
    stem: 'The stoichiometric air-to-fuel mass ratio for complete combustion of natural gas (methane) is approximately:',
    options: ['9.5 : 1', '13.2 : 1', '17.2 : 1', '21.0 : 1'],
    answerIndex: 2,
    explanation:
      'Methane combustion: CH₄ + 2O₂ → CO₂ + 2H₂O. The theoretical air requirement is ≈17.2 kg air per kg methane. Excess air above this ratio ensures complete combustion and prevents CO formation.',
    distractorNotes: {
      0: '9.5:1 is the stoichiometric ratio for gasoline (petrol) — a common mix-up between automotive and industrial combustion contexts. Methane\'s higher hydrogen content requires more oxygen per unit mass.',
      1: '13.2:1 is not a standard stoichiometric figure for any common fuel. It lies between diesel (~14.5:1) and gasoline (9.5:1) — picking a plausible-looking middle number is a common exam trap.',
      3: '21.0:1 is approximately the stoichiometric ratio for hydrogen gas, not methane. Hydrogen burns with only water as a product and requires proportionally more air per kilogram.',
    },
  },
  '3B1': {
    paper: '3B1',
    classLevel: '3rd',
    stem: 'In a standard vapour-compression refrigeration cycle, refrigerant exits the condenser as:',
    options: [
      'Superheated vapour',
      'Saturated vapour at condensing pressure',
      'A mixture of liquid and vapour',
      'Subcooled liquid',
    ],
    answerIndex: 3,
    explanation:
      'An efficient condenser subcools the liquid refrigerant below its saturation temperature, ensuring no flash vapour enters the expansion device — maximising refrigerating effect and protecting the system.',
    distractorNotes: {
      0: 'Superheated vapour is what exits the compressor and enters the condenser inlet. By the time refrigerant leaves the condenser, the superheat and latent heat have been rejected to the cooling medium.',
      1: 'Saturated vapour at condensing pressure is the state at the start of condensation, not the end. A condenser that stopped here would be delivering two-phase flow to the expansion device, which damages it.',
      2: 'A liquid-vapour mixture mid-condenser is the state partway through the phase change. Reaching the condenser outlet still in two-phase condition means the condenser is undersized or the cooling water is too warm.',
    },
  },
  '3B2': {
    paper: '3B2',
    classLevel: '3rd',
    stem: 'The primary purpose of inter-stage cooling in a multistage reciprocating compressor is:',
    options: [
      'To increase the gas volume entering the next stage',
      'To reduce compression work and prevent excessive discharge temperature',
      'To remove moisture that could freeze the inlet valves',
      'To raise the gas temperature for better piston ring sealing',
    ],
    answerIndex: 1,
    explanation:
      'Intercooling reduces gas temperature between stages, keeping compression closer to isothermal — which requires the least work. It also prevents overheating that damages valves, seals, and lubrication oil.',
    distractorNotes: {
      0: 'Cooling the gas actually decreases volume (Charles\'s law). Intercooling makes the gas denser so the next stage handles the same mass in a smaller volume — which reduces the work for that stage, but the gas volume entering the next cylinder is smaller, not larger.',
      2: 'Moisture removal (via a knock-out drum after the intercooler) is a useful side-effect of intercooling, not its primary purpose. On dry gas service there may be no moisture at all, yet intercooling is still essential for reducing work and temperature.',
      3: 'Piston rings seal better at operating temperatures determined by cylinder design, not by artificially raising inter-stage gas temperature. Increasing temperature between stages would increase the work of the next stage — the opposite of good engineering.',
    },
  },
};

/** Return the most relevant funnel question for a given class level. */
export function getFunnelQuestion(classLevel: ClassLevel): FunnelQuestion {
  switch (classLevel) {
    case '5th':
    case '4th':
      return FUNNEL_QUESTIONS['4A'];
    case '3rd':
    case '2nd':
    case '1st':
      return FUNNEL_QUESTIONS['3A1'];
    default:
      return FUNNEL_QUESTIONS['4A'];
  }
}
