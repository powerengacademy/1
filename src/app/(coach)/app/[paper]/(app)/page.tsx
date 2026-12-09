import type { Metadata } from 'next';
import { Today } from '@/modules/coach-app/screens/today';

export const metadata: Metadata = { title: 'Today' };
export default function TodayPage() {
  return <Today />;
}
