import { NextResponse, type NextRequest } from 'next/server';
import { writeProgress } from '@/modules/coach-app/server';

/**
 * Last-chance save when the learner leaves the page (fetch keepalive from pagehide).
 * Normal saves go through the saveProgress server action; this mirrors it exactly.
 */
export async function PUT(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: 'invalid' }, { status: 400 });
  }
  const r = await writeProgress(body);
  const status = r.ok ? 200 : r.reason === 'conflict' ? 409 : r.reason === 'auth' ? 401 : r.reason === 'invalid' ? 400 : 500;
  return NextResponse.json(r.ok ? r : { ok: false, reason: r.reason }, { status });
}
