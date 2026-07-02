/**
 * @module modules/tutor/embeddings-core (CLIENT-SAFE PURE CORE — no secrets)
 * Pure request-building and response-parsing for the embedding providers, kept
 * dependency- and IO-free so they are unit-testable. The server-only wrapper
 * (embeddings.ts) owns keys, fetch, batching, and dimension enforcement.
 */

export type EmbeddingProvider = 'openai' | 'voyage';

/** The dimension the kb_chunks schema + match_kb_chunks RPC are built for. */
export const EMBEDDING_DIM = 1536;

export interface EmbeddingRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export function buildEmbeddingRequest(
  provider: EmbeddingProvider,
  model: string,
  apiKey: string,
  texts: string[],
): EmbeddingRequest {
  if (provider === 'voyage') {
    return {
      url: 'https://api.voyageai.com/v1/embeddings',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, input: texts }),
    };
  }
  return {
    url: 'https://api.openai.com/v1/embeddings',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, input: texts }),
  };
}

interface ProviderDatum {
  embedding?: unknown;
  index?: unknown;
}

/**
 * Both providers return { data: [{ embedding, index }] }. Order is restored by
 * `index` when present (OpenAI documents it; Voyage mirrors the shape) so a
 * re-ordered payload can never silently mis-align text→vector.
 */
export function parseEmbeddingResponse(provider: EmbeddingProvider, payload: unknown): number[][] {
  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data)) {
    throw new Error(`Malformed ${provider} embedding response: missing data[]`);
  }
  const rows: Array<{ index: number; embedding: number[] }> = data.map((d, i) => {
    const datum = d as ProviderDatum;
    const embedding = datum.embedding;
    if (!Array.isArray(embedding) || embedding.some((n) => typeof n !== 'number')) {
      throw new Error(`Malformed ${provider} embedding response: data[${i}].embedding`);
    }
    const index = typeof datum.index === 'number' ? datum.index : i;
    return { index, embedding: embedding as number[] };
  });
  rows.sort((a, b) => a.index - b.index);
  return rows.map((r) => r.embedding);
}
