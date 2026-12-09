import { redirect } from 'next/navigation';

/**
 * The every-question run was retired (founder direction 2026-12-07): misses are redone from
 * Review and the mock exam is the real 100-question paper. Old links land on Review.
 */
export default function RunPage({ params }: { params: { paper: string } }) {
  redirect(`/app/${params.paper}/review`);
}
