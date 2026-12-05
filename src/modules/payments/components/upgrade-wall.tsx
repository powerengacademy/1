import Link from 'next/link';
import { Button, Card, Container } from '@/components/ui';
import { PRICES_CAD } from '@/contracts';

/**
 * The paywall interstitial shown when a free learner reaches a paid feature.
 * Server component (no client JS). Bank-first framing: what the Question Bank
 * includes and what it costs, a single primary CTA to /upgrade, and a
 * non-shaming way back to the free experience.
 */
export function UpgradeWall({
  feature,
  reason,
}: {
  feature: string;
  reason?: string;
}) {
  return (
    <Container as="section" className="py-12">
      <Card variant="feature" padding="lg" className="mx-auto flex max-w-xl flex-col items-start gap-4">
        <h1 className="font-serif text-display-2 font-semibold text-text">{feature}</h1>
        <p className="text-body text-text-secondary">
          {reason ??
            'This is part of the Question Bank: every verified question for your paper, timed mocks, and a readiness number that trusts first-time answers over repeats.'}
        </p>
        <p className="font-mono text-[13px] tabular-nums text-text-muted">
          ${PRICES_CAD.PRACTICE_MONTHLY}/month · switch papers free · cancel from your account
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild size="lg">
            <Link href="/upgrade">See the bank</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/learn">Keep studying free</Link>
          </Button>
        </div>
      </Card>
    </Container>
  );
}
