import Link from 'next/link';
import { Badge, Button, Card, Container, Eyebrow } from '@/components/ui';

/**
 * The paywall interstitial shown when a free learner reaches a paid feature.
 * Server component (no client JS). Honest framing — what the full platform
 * includes + the "access until you pass" guarantee — with a single primary CTA to
 * pricing and a non-shaming way back to the free experience.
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
        <Eyebrow>Part of the full platform</Eyebrow>
        <h1 className="font-serif text-display-2 font-semibold text-text">{feature}</h1>
        <p className="text-body text-text-secondary">
          {reason ?? 'This is part of the full academy. Get it to study toward your ticket with everything the platform offers.'}
        </p>
        <Badge tone="amber">Access until you pass — no clock, no paying twice</Badge>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild size="lg">
            <Link href="/upgrade">See plans</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/learn">Keep studying free</Link>
          </Button>
        </div>
      </Card>
    </Container>
  );
}
