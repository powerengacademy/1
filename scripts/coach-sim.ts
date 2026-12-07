// Simulated-learner report for the Coach engine (src/coach).
//   npx vite-node scripts/coach-sim.ts            (full grid, 3A2-sized course)
//   npx vite-node scripts/coach-sim.ts --quick    (small course, fast)
import { feasibility } from '../src/coach/planner';
import { newLearner } from '../src/coach/learner';
import { simulate, syntheticCourse, type LearnerProfile } from '../src/coach/sim';
import { DAY_MS } from '../src/coach/fsrs';

const quick = process.argv.includes('--quick');
const course = syntheticCourse(quick ? { pages: [10, 8, 12, 6] } : {});
const facts = course.beats.reduce((s, b) => s + b.factIds.length, 0);
console.log(`Course: ${course.chapters.length} chapters, ${course.beats.length} beats, ${facts} facts, ${course.questions.length} questions\n`);

const grid: LearnerProfile[] = [];
let seed = 1;
for (const days of quick ? [60] : [98, 180]) {
  for (const minutes of quick ? [30] : [30, 45, 60, 90]) {
    for (const [name, ability] of [['slower', 0.7], ['typical', 1.0], ['quick', 1.3]] as const) {
      grid.push({ name, ability, minutes, days, adherence: 0.85, prior: 0.05, seed: seed++ });
    }
  }
}

const pad = (s: string | number, n: number) => String(s).padStart(n);
if (process.argv.includes('--tune')) {
  // Which review/new split gets learners the most TRUE marks? 3 seeds per cell.
  console.log('recallShare aheadFactor | 98d/60min true mark | 180d/60min true mark');
  for (const recallShare of [0.4, 0.6, 0.8]) {
    for (const aheadFactor of [1, 2, 3]) {
      const cell = (days: number) => {
        const xs = [11, 12, 13].map((seed) => simulate(course, { name: 't', ability: 1, minutes: 60, days, adherence: 0.85, prior: 0.05, seed }, { recallShare, aheadFactor }).trueMark);
        return (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
      };
      console.log(`${String(recallShare).padStart(11)} ${String(aheadFactor).padStart(11)} | ${cell(98).padStart(19)} | ${cell(180).padStart(20)}`);
    }
  }
  process.exit(0);
}

console.log('days  min/day  learner  | needs  | covered  durable | avg min  max | peak recalls | mocks (last 3)       | projected calibrated  true  exam');
for (const p of grid) {
  const start = Date.UTC(2027, 0, 4, 19);
  const f = feasibility(course, newLearner(course, 'f', start + p.days * DAY_MS, p.minutes), start);
  const r = simulate(course, p);
  console.log(
    `${pad(p.days, 4)}  ${pad(p.minutes, 7)}  ${p.name.padEnd(7)}  | ${pad(f.neededMinutes ?? '-', 4)}m  | ` +
    `${pad(r.coverage.toFixed(0), 6)}%  ${pad(r.durableFacts.toFixed(0), 6)}% | ${pad(r.avgMinutes.toFixed(0), 7)}  ${pad(r.maxMinutes.toFixed(0), 4)} | ` +
    `${pad(r.peakRecalls, 12)} | ${r.mockScores.slice(-3).map((x) => x.toFixed(0)).join(', ').padEnd(20)} | ` +
    `${pad(r.projected.toFixed(0), 9)} ${pad(r.calibrated.toFixed(0), 10)}  ${pad(r.trueMark.toFixed(0), 4)}  ${pad(r.examScore, 4)}`,
  );
}
