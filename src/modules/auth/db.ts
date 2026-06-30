import type { Database } from '@/lib/supabase/database.types';

/**
 * Typed mutation helpers.
 *
 * The pinned @supabase/postgrest-js (2.108) collapses `.update()/.upsert()`
 * payload parameters to `never` against the project's generated `Database` type
 * (it predates the newer `__InternalSupabase` marker shape). We cannot modify
 * the shared `database.types.ts`, so we keep full type-safety on the PAYLOAD by
 * constraining it to the table's own `Update`/`Insert` row type, and isolate the
 * single unavoidable builder cast here (one place, no `any` leaking outward).
 *
 * The client param is a structural minimum (`{ from }`) so we don't have to pin
 * the multi-generic `SupabaseClient<...>` shape, which also drifts between
 * versions.
 */

type Tables = Database['public']['Tables'];
type TableName = keyof Tables;

type MutationResult = Promise<{ error: { message: string } | null }>;

interface MutableClient {
  from: (table: string) => {
    update: (v: unknown) => { eq: (c: string, v: string) => MutationResult };
    upsert: (r: unknown, o?: { onConflict?: string; ignoreDuplicates?: boolean }) => MutationResult;
    insert: (r: unknown) => MutationResult;
  };
}

/** A typed `.insert(rows)` that survives the postgrest `never` quirk. */
export function insertRows<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  rows: Tables[T]['Insert'][],
): MutationResult {
  const client = supabase as unknown as MutableClient;
  return client.from(table).insert(rows);
}

/** A typed `.update(...).eq(col, val)` that survives the postgrest `never` quirk. */
export function updateRow<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  values: Tables[T]['Update'],
  match: { column: keyof Tables[T]['Row'] & string; value: string },
): MutationResult {
  const client = supabase as unknown as MutableClient;
  return client.from(table).update(values).eq(match.column, match.value);
}

type Row<T extends TableName> = Tables[T]['Row'];

/**
 * A minimal typed read: select whole rows from `table`, optionally filtered by
 * `eq` and `in` clauses. Returns domain rows typed against the table's `Row`.
 * Isolates the builder so query-builder generic drift can't leak `never` into
 * callers. Returns `[]` on error.
 */
export async function selectRows<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  filters?: {
    eq?: { column: keyof Row<T> & string; value: string };
    in?: { column: keyof Row<T> & string; values: string[] };
  },
): Promise<Row<T>[]> {
  const client = supabase as unknown as {
    from: (table: string) => {
      select: (cols: string) => {
        eq: (c: string, v: string) => unknown;
        in: (c: string, v: string[]) => unknown;
        then: unknown;
      };
    };
  };
  let q = client.from(table).select('*') as {
    eq: (c: string, v: string) => typeof q;
    in: (c: string, v: string[]) => typeof q;
  } & PromiseLike<{ data: Row<T>[] | null; error: unknown }>;

  if (filters?.eq) q = q.eq(filters.eq.column, filters.eq.value);
  if (filters?.in) q = q.in(filters.in.column, filters.in.values);

  const { data, error } = await q;
  if (error || !data) return [];
  return data;
}

/** A typed `.upsert(rows, options)` that survives the postgrest `never` quirk. */
export function upsertRows<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  rows: Tables[T]['Insert'][],
  options?: { onConflict?: string; ignoreDuplicates?: boolean },
): MutationResult {
  const client = supabase as unknown as MutableClient;
  return client.from(table).upsert(rows, options);
}
