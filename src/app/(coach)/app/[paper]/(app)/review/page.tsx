import type { Metadata } from 'next';
import { Review } from '@/modules/coach-app/screens/review';

export const metadata: Metadata = { title: 'Review' };
export default function ReviewPage() {
  return <Review />;
}
