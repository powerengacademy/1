import { Card, Badge, Button, Callout } from '@/components/ui';
import { setSiteLockdown, getSiteLockState } from '@/modules/admin/actions';

const inputClass =
  'h-11 rounded-lg border border-border bg-surface-1 px-3 text-body text-text outline-none focus-visible:ring-2 focus-visible:ring-accent';

/**
 * Admin "emergency stop" (0028). Takes the public site offline instantly (no
 * redeploy) and restores it. Admin-only data flows through the server actions,
 * which re-check the admin role before the service-role write.
 */
export async function EmergencyStop() {
  const state = await getSiteLockState();
  if (!state) return null;

  return (
    <Card padding="lg" className="flex flex-col gap-4 border-danger-border">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-h3 font-semibold text-text">Emergency stop</h2>
        <Badge tone={state.publicAccess ? 'live' : 'fault'}>
          {state.publicAccess ? 'Site is LIVE' : 'Site is OFFLINE'}
        </Badge>
      </div>
      <p className="text-body text-text-secondary">
        Instantly take the public site offline (a maintenance page) with no redeploy. You keep access
        via <span className="font-mono">/login</span> and this dashboard. Set a bypass password to
        turn the lock into a private password wall instead of a hard maintenance page (the wall needs{' '}
        <span className="font-mono">SITE_LOCK_SECRET</span> set in the environment).
      </p>

      {state.publicAccess ? (
        <form action={setSiteLockdown} className="flex flex-col gap-3">
          <input type="hidden" name="action" value="lock" />
          <input
            name="message"
            maxLength={500}
            placeholder="Maintenance message shown to visitors (optional)"
            className={inputClass}
          />
          <input
            name="password"
            type="text"
            autoComplete="off"
            placeholder="Bypass password (optional — blank = hard maintenance for everyone)"
            className={inputClass}
          />
          <Button type="submit" className="bg-danger hover:bg-danger/90">
            Take the site offline
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <Callout tone="fault" role="status">
            The public site is OFFLINE.{' '}
            {state.hasBypass
              ? 'A bypass password is set (password-wall mode).'
              : 'No bypass password — hard maintenance for everyone but admins.'}
          </Callout>
          <form action={setSiteLockdown}>
            <input type="hidden" name="action" value="unlock" />
            <Button type="submit">Bring the site back online</Button>
          </form>
        </div>
      )}
    </Card>
  );
}
