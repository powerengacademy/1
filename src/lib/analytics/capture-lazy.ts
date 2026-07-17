import type { CaptureInput } from './capture';

/**
 * @module lib/analytics/capture-lazy (server)
 * Fire-and-forget bridge to captureServerEvent for modules that must stay
 * importable OUTSIDE the Next server graph (modules/practice/persistence-db and
 * its 'use server' actions are exercised directly by vitest, where ./capture's
 * `import 'server-only'` throws at load). The static import here is TYPE-ONLY;
 * ./capture is pulled in lazily at call time and EVERY failure — including the
 * import itself — is swallowed, so analytics can never fail (or fail to load
 * inside) a learner-facing persistence path. Under vitest the lazy import
 * rejects, which also guarantees tests never write analytics rows.
 *
 * The await inside is deliberate: on serverless an un-awaited insert can be
 * frozen with the lambda, silently dropping the event — callers await this
 * (it is total: it never throws) so delivery completes before the response.
 */
export async function captureServerEventLazy(input: CaptureInput): Promise<void> {
  try {
    const { captureServerEvent } = await import('./capture');
    await captureServerEvent(input);
  } catch {
    // Best-effort by contract — never let analytics surface into the action.
  }
}
