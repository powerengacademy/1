import { redirect } from 'next/navigation';

/**
 * The mock room merged into the ONE exam room (founder: sim vs mock was
 * redundant). /exam owns paper selection, the briefing, the timed run, and —
 * since the grader now derives the paper server-side — the qualifying-mock
 * credit toward the exam-ready gate.
 */
export default function MockIndexPage() {
  redirect('/exam');
}
