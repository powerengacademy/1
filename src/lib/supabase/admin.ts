import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import type { Database } from './database.types';

/**
 * Service-role Supabase client — BYPASSES Row-Level Security. Server-only.
 * Use ONLY for trusted server tasks: RAG embedding writes, admin/authoring,
 * webhook fulfilment. Never expose to the client and never use to serve
 * user-scoped reads that RLS should govern.
 */
/**
 * True when the service-role admin client can be built (URL + service key set).
 * Lets server code that writes RLS-protected tables (e.g. ai_usage metering)
 * degrade gracefully in keyless/CI environments instead of throwing.
 */
export function isAdminConfigured(): boolean {
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL && serverEnv.SUPABASE_SERVICE_ROLE_KEY);
}

export function createAdminClient() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'Admin client requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
    );
  }
  return createSupabaseClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    serverEnv.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
