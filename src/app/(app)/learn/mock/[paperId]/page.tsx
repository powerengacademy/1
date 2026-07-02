import { redirect } from 'next/navigation';

/** Merged into the ONE exam room — a per-paper sitting lives at /exam?paper=. */
export default function MockPaperPage({ params }: { params: { paperId: string } }) {
  redirect(`/exam?paper=${encodeURIComponent(params.paperId)}`);
}
