/**
 * A minimal configurable fake of the structural `{ from }` Supabase client the
 * db helpers (modules/auth/db) accept — enough to unit-test the persistence
 * write-path offline. Mirrors postgrest-js v2's cardinal behavior: it NEVER
 * rejects; every failure resolves to `{ error }`.
 */

export interface DbCall {
  table: string;
  op: 'insert' | 'upsert' | 'update';
  rows: unknown;
  /** The upsert options object (onConflict/ignoreDuplicates), when passed. */
  options?: unknown;
}

type FakeError = { message: string; code?: string } | null;

export interface FakeDbConfig {
  /** Resolve a `.select().eq()....maybeSingle()` read. Default: no row, no error. */
  single?: (table: string, filters: Record<string, unknown>) => {
    data: Record<string, unknown> | null;
    error: FakeError;
  };
  /** Resolve an awaited list select. Default: empty, no error. */
  list?: (table: string, filters: Record<string, unknown>) => {
    data: Record<string, unknown>[] | null;
    error: FakeError;
  };
  /** Resolve a mutation. Default: success. */
  mutate?: (call: DbCall) => { error: FakeError };
}

export function makeFakeDb(config: FakeDbConfig = {}) {
  const calls: DbCall[] = [];
  const client = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const mutate = (op: DbCall['op'], rows: unknown, options?: unknown) => {
        const call: DbCall = { table, op, rows, options };
        calls.push(call);
        return Promise.resolve((config.mutate ?? (() => ({ error: null })))(call));
      };
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: (c: string, v: unknown) => {
          filters[c] = v;
          return builder;
        },
        in: (c: string, v: unknown) => {
          filters[c] = v;
          return builder;
        },
        lte: (c: string, v: unknown) => {
          filters[`lte:${c}`] = v;
          return builder;
        },
        order: () => builder,
        maybeSingle: () =>
          Promise.resolve(
            (config.single ?? (() => ({ data: null, error: null })))(table, filters),
          ),
        insert: (rows: unknown) => mutate('insert', rows),
        upsert: (rows: unknown, options?: unknown) => mutate('upsert', rows, options),
        update: (rows: unknown) => ({ eq: () => mutate('update', rows) }),
        // Awaiting the builder itself resolves the list read (selectRows*).
        then: (
          onFulfilled?: (v: unknown) => unknown,
          onRejected?: (e: unknown) => unknown,
        ) =>
          Promise.resolve(
            (config.list ?? (() => ({ data: [], error: null })))(table, filters),
          ).then(onFulfilled, onRejected),
      };
      return builder;
    },
  };
  return { client, calls };
}
