import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { TutorCitation } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';

/**
 * RAG grounding (CLAUDE.md §4.2). Retrieves verified knowledge-base chunks via
 * the `match_kb_chunks` Postgres RPC (pgvector similarity search) and maps them
 * to TutorCitation. The RPC is the integration seam owned by the content
 * pipeline (Phase 4); this module degrades gracefully to NO citations when:
 *   - the RPC is not yet present in the schema,
 *   - embeddings cannot be produced (no embedding key configured),
 *   - the KB is empty (no seeded content yet).
 * Returning [] keeps the tutor safe: the system prompt instructs it to teach
 * generally and defer to verified material when grounding is thin.
 *
 * CONTRACT GAP: `match_kb_chunks` is not present in database.types.ts
 * (Functions is typed as `never`), so the RPC call is made through a
 * minimally-typed escape hatch rather than `any`. See contractGaps.
 */

/** Shape we expect each row of the match_kb_chunks RPC to return. */
interface KbMatchRow {
  id: string;
  title: string | null;
  content: string;
  similarity?: number;
}

/** Narrowing guard for the loosely-typed RPC payload. */
function isKbMatchRow(value: unknown): value is KbMatchRow {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && typeof row.content === 'string';
}

/** Trim a chunk to a snippet suitable for a citation panel. */
function toSnippet(content: string, max = 320): string {
  const clean = content.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export interface RetrieveOptions {
  /** Optional pre-computed query embedding (1536-dim). Omit to skip retrieval. */
  embedding?: number[] | null;
  topicId?: string | null;
  courseId?: string | null;
  matchCount?: number;
  matchThreshold?: number;
}

/**
 * Retrieve grounding citations for a query embedding. Always resolves (never
 * throws) — on any failure it returns an empty citation list so the tutor turn
 * can proceed ungrounded.
 */
export async function retrieveCitations(
  supabase: SupabaseClient<Database>,
  options: RetrieveOptions,
): Promise<TutorCitation[]> {
  const { embedding, topicId, courseId, matchCount = 5, matchThreshold = 0.5 } = options;

  // No embedding -> no vector search possible. Degrade to ungrounded.
  if (!embedding || embedding.length === 0) return [];

  try {
    // The RPC is not in the generated Functions type (Functions: never), so we
    // reach it through an untyped view of the client without using `any`.
    const rpcClient = supabase as unknown as {
      rpc: (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: unknown }>;
    };

    const { data, error } = await rpcClient.rpc('match_kb_chunks', {
      query_embedding: embedding,
      match_count: matchCount,
      match_threshold: matchThreshold,
      filter_topic_id: topicId ?? null,
      filter_course_id: courseId ?? null,
    });

    if (error || !Array.isArray(data)) return [];

    return data.filter(isKbMatchRow).map((row) => ({
      kbChunkId: row.id,
      title: row.title ?? null,
      snippet: toSnippet(row.content),
    }));
  } catch {
    return [];
  }
}
