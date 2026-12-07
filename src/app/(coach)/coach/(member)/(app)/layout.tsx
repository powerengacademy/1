import { SetupGate, Shell } from '@/modules/coach-app/screens/shell';

// Setup is enforced on the client by SetupGate (it renders nothing until a plan exists).
// Not a server redirect: the router caches that, and it went stale the moment setup finished.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SetupGate>
      <Shell>{children}</Shell>
    </SetupGate>
  );
}
