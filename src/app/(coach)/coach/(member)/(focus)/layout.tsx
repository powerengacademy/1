import { SetupGate } from '@/modules/coach-app/screens/shell';

export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return <SetupGate>{children}</SetupGate>;
}
