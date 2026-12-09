import type { Metadata } from 'next';
import { Unlock } from '@/modules/coach-app/screens/unlock';

export const metadata: Metadata = { title: 'Unlock' };
export default function UnlockPage() {
  return <Unlock />;
}
