import 'server-only';

import { serverEnv } from '@/lib/env.server';
import {
  EMBEDDING_DIM,
  buildEmbeddingRequest,
  parseEmbeddingResponse,
  type EmbeddingProvider,
} from './embeddings-core';

/**
 * Embedding client — the missing half of the RAG seam (CLAUDE.md §4.2).
 * Provider + model are config (env.server), never hardcoded; Anthropic has no
 * embeddings API, so grounding requires OPENAI_API_KEY or VOYAGE_API_KEY.
 *
 * Contract with the schema: kb_chunks.embedding and match_kb_chunks are
 * 1536-dim. Every returned vector is asserted against EMBEDDING_DIM so a
 * mis-configured model (e.g. a 1024-dim Voyage model) fails LOUDLY here
 * instead of poisoning the knowledge base with unsearchable rows.
 */

export { EMBEDDING_DIM } from './embeddings-core';

function apiKeyFor(provider: EmbeddingProvider): string | null {
  return provider === 'openai'
    ? (serverEnv.OPENAI_API_KEY ?? null)
    : (serverEnv.VOYAGE_API_KEY ?? null);
}

/** True when the configured provider has its key — grounding can be built. */
export function isEmbeddingConfigured(): boolean {
  return apiKeyFor(serverEnv.EMBEDDING_PROVIDER) !== null;
}

const BATCH_SIZE = 96;

/**
 * Embed a list of texts (ingestion path — failures are LOUD). Throws when the
 * provider is unconfigured, on any non-2xx response, and on dimension drift.
 */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const provider = serverEnv.EMBEDDING_PROVIDER;
  const key = apiKeyFor(provider);
  if (!key) {
    throw new Error(
      `Embeddings unconfigured: EMBEDDING_PROVIDER=${provider} needs ${
        provider === 'openai' ? 'OPENAI_API_KEY' : 'VOYAGE_API_KEY'
      }`,
    );
  }

  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const req = buildEmbeddingRequest(provider, serverEnv.EMBEDDING_MODEL, key, batch);
    const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body });
    if (!res.ok) {
      const snippet = (await res.text().catch(() => '')).slice(0, 300);
      throw new Error(`Embedding request failed (${res.status}): ${snippet}`);
    }
    const vectors = parseEmbeddingResponse(provider, (await res.json()) as unknown);
    if (vectors.length !== batch.length) {
      throw new Error(`Embedding count mismatch: sent ${batch.length}, got ${vectors.length}`);
    }
    for (const v of vectors) {
      if (v.length !== EMBEDDING_DIM) {
        throw new Error(
          `Embedding dimension ${v.length} != ${EMBEDDING_DIM} — model ${serverEnv.EMBEDDING_MODEL} is incompatible with the kb_chunks schema`,
        );
      }
      out.push(v);
    }
  }
  return out;
}

/**
 * Embed one query (per-turn tutor path — failures are QUIET). Returns null when
 * unconfigured or on any error so the tutor turn proceeds ungrounded rather
 * than breaking the conversation.
 */
export async function embedQuery(text: string): Promise<number[] | null> {
  if (!isEmbeddingConfigured()) return null;
  try {
    const [vec] = await embedTexts([text]);
    return vec ?? null;
  } catch {
    return null;
  }
}
