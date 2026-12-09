import type { Metadata } from 'next';
import { Setup } from '@/modules/coach-app/screens/setup';

export const metadata: Metadata = { title: 'Your plan' };

export default function SetupPage() {
  return <Setup />;
}
