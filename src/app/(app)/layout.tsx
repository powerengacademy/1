// KaTeX styles for every in-app math surface ($…$ / $$…$$): the lesson runner +
// reader (/learn), the tutor page, and the TutorSheet chat bubbles that can open
// from practice/lessons. Imported at the (app) boundary — NOT the root layout —
// so marketing pages don't pay for it.
import 'katex/dist/katex.min.css';
import { AppShell } from '@/components/shell';
import { SecurityHold } from '@/components/shell/security-hold';
import { isSupabaseConfigured } from '@/lib/env';
import { hasActiveHold } from '@/lib/security/account-integrity';
import { getUser } from '@/modules/auth';
import { redirect } from 'next/navigation';

/**
 * Authenticated app shell. Two gates (module B):
 *  1. Auth: no session -> /login.
 *  2. Account-integrity hard gate: a held account sees only the warning screen.
 * The guided funnel is NOT forced here — it's OPT-IN (reached via "start free" / a
 * paper / a Pass). A signed-in learner with no class/plan is routed by /academy (the
 * post-login landing) to the pricing CHOICE page, never trapped in onboarding. This
 * removed the /academy <-> /onboarding loop and stopped force-funnelling practice
 * subscribers / direct sign-ups. When Supabase is NOT configured both gates no-op.
 */
export default async function AppGroupLayout({ children }: { children: React.ReactNode }) {
  if (isSupabaseConfigured) {
    const user = await getUser();
    if (!user) redirect('/login');

    // Account-integrity hard gate: a held account (suspected sharing/abuse) sees
    // only the warning + self-clear/appeal screen, never app content.
    if (await hasActiveHold(user.id)) {
      return <SecurityHold />;
    }
  }
  return <AppShell>{children}</AppShell>;
}
