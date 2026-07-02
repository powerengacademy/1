import { describe, expect, it } from 'vitest';
import {
  buildEmbeddingRequest,
  parseEmbeddingResponse,
  EMBEDDING_DIM,
} from '../embeddings-core';

describe('buildEmbeddingRequest', () => {
  it('targets the right endpoint per provider with bearer auth', () => {
    const openai = buildEmbeddingRequest('openai', 'text-embedding-3-small', 'k1', ['a']);
    expect(openai.url).toContain('api.openai.com');
    expect(openai.headers.Authorization).toBe('Bearer k1');
    expect(JSON.parse(openai.body)).toEqual({ model: 'text-embedding-3-small', input: ['a'] });

    const voyage = buildEmbeddingRequest('voyage', 'voyage-3-large', 'k2', ['a', 'b']);
    expect(voyage.url).toContain('api.voyageai.com');
    expect(JSON.parse(voyage.body).input).toEqual(['a', 'b']);
  });
});

describe('parseEmbeddingResponse', () => {
  it('extracts vectors in payload order', () => {
    const out = parseEmbeddingResponse('openai', {
      data: [
        { index: 0, embedding: [1, 2] },
        { index: 1, embedding: [3, 4] },
      ],
    });
    expect(out).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('restores order by index when the payload is shuffled', () => {
    const out = parseEmbeddingResponse('openai', {
      data: [
        { index: 1, embedding: [3] },
        { index: 0, embedding: [1] },
      ],
    });
    expect(out).toEqual([[1], [3]]);
  });

  it('tolerates a missing index (voyage-style) by falling back to position', () => {
    const out = parseEmbeddingResponse('voyage', { data: [{ embedding: [9] }, { embedding: [8] }] });
    expect(out).toEqual([[9], [8]]);
  });

  it('throws on malformed payloads', () => {
    expect(() => parseEmbeddingResponse('openai', {})).toThrow(/missing data/);
    expect(() => parseEmbeddingResponse('openai', { data: [{ embedding: 'no' }] })).toThrow(
      /embedding/,
    );
    expect(() => parseEmbeddingResponse('openai', { data: [{ embedding: [1, 'x'] }] })).toThrow(
      /embedding/,
    );
  });

  it('documents the schema dimension contract', () => {
    expect(EMBEDDING_DIM).toBe(1536);
  });
});
