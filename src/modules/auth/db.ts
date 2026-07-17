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
 * FAILURE CONTRACT: postgrest-js v2 never rejects — even a network failure
 * resolves to `{ error }`. So every helper here that performs a WRITE (and the
 * `*Strict` reads) THROWS `DbError` on `{ error }`; a discarded
 * `await insertRows(...)` therefore propagates into the caller's try/catch
 * instead of silently losing the write. The tolerant `selectRows` (returns `[]`
 * on error) remains ONLY for display-degradation reads — never use it for a
 * read whose result feeds a write.
 *
 * The client param is a structural minimum (`{ from }`) so we don't have to pin
 * the multi-generic `SupabaseClient<...>` shape, which also drifts between
 * versions.
 */

type Tables = Database['public']['Tables'];
type TableName = keyof Tables;

type PostgrestErrorShape = { message: string; code?: string };

/**
 * Thrown when PostgREST reports a failure on a mutation or strict read. Carries
 * the SQLSTATE `code` (e.g. '23505' unique violation) for the rare caller with
 * a deliberate duplicate-as-success path.
 */
export class DbError extends Error {
  code?: string;
  constructor(op: string, error: { message?: string; code?: string }) {
    super(`${op}: ${error?.message ?? 'unknown error'}`);
    this.name = 'DbError';
    this.code = error?.code;
  }
}

type MutationResult = Promise<{ error: { message: string } | null }>;
type RawMutationResult = Promise<{ error: PostgrestErrorShape | null }>;

interface MutableClient {
  from: (table: string) => {
    update: (v: unknown) => { eq: (c: string, v: string) => RawMutationResult };
    upsert: (r: unknown, o?: { onConflict?: string; ignoreDuplicates?: boolean }) => RawMutationResult;
    insert: (r: unknown) => RawMutationResult;
  };
}

/** A typed `.insert(rows)` that survives the postgrest `never` quirk.
 *  Throws `DbError` on failure; resolves `{ error: null }` on success. */
export async function insertRows<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  rows: Tables[T]['Insert'][],
): MutationResult {
  const client = supabase as unknown as MutableClient;
  const { error } = await client.from(table).insert(rows);
  if (error) throw new DbError(`insert ${table}`, error);
  return { error: null };
}

/** A typed `.update(...).eq(col, val)` that survives the postgrest `never` quirk.
 *  Throws `DbError` on failure; resolves `{ error: null }` on success. */
export async function updateRow<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  values: Tables[T]['Update'],
  match: { column: keyof Tables[T]['Row'] & string; value: string },
): MutationResult {
  const client = supabase as unknown as MutableClient;
  const { error } = await client.from(table).update(values).eq(match.column, match.value);
  if (error) throw new DbError(`update ${table}`, error);
  return { error: null };
}

type Row<T extends TableName> = Tables[T]['Row'];

type SelectFilters<T extends TableName> = {
  eq?: { column: keyof Row<T> & string; value: string };
  in?: { column: keyof Row<T> & string; values: string[] };
};

/** Shared select builder for the tolerant/strict list reads. */
function buildSelect<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  filters?: SelectFilters<T>,
): PromiseLike<{ data: Row<T>[] | null; error: PostgrestErrorShape | null }> {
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
  } & PromiseLike<{ data: Row<T>[] | null; error: PostgrestErrorShape | null }>;

  if (filters?.eq) q = q.eq(filters.eq.column, filters.eq.value);
  if (filters?.in) q = q.in(filters.in.column, filters.in.values);
  return q;
}

/**
 * A minimal typed read: select whole rows from `table`, optionally filtered by
 * `eq` and `in` clauses. Returns domain rows typed against the table's `Row`.
 * Isolates the builder so query-builder generic drift can't leak `never` into
 * callers.
 *
 * TOLERANT: returns `[]` on ANY error — a failed read is indistinguishable from
 * "no rows". Use ONLY where display degradation is intentional (a page renders
 * empty rather than crashing). A read whose result FEEDS A WRITE must use
 * `selectRowsStrict`/`selectSingleRowStrict`, or a transient read error will
 * clobber real data.
 */
export async function selectRows<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  filters?: SelectFilters<T>,
): Promise<Row<T>[]> {
  const { data, error } = await buildSelect(supabase, table, filters);
  if (error || !data) return [];
  return data;
}

/**
 * Like `selectRows` but THROWS `DbError` on a query failure — required for any
 * read-modify-write, where treating "read failed" as "no rows" would rewrite
 * real data toward defaults.
 */
export async function selectRowsStrict<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  filters?: SelectFilters<T>,
): Promise<Row<T>[]> {
  const { data, error } = await buildSelect(supabase, table, filters);
  if (error) throw new DbError(`select ${table}`, error);
  return data ?? [];
}

/**
 * Strict SINGLE-row read: applies every `match` as `.eq()` and resolves with
 * `.maybeSingle()`, so the DB returns at most one row (never "fetch all the
 * user's rows and `.find()`", which breaks silently past the PostgREST row
 * cap). Returns `null` only when the row genuinely does not exist; THROWS
 * `DbError` on a query failure.
 */
export async function selectSingleRowStrict<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  matches: { column: keyof Row<T> & string; value: string }[],
): Promise<Row<T> | null> {
  const client = supabase as unknown as {
    from: (table: string) => { select: (cols: string) => unknown };
  };
  let q = client.from(table).select('*') as {
    eq: (c: string, v: string) => typeof q;
    maybeSingle: () => PromiseLike<{ data: Row<T> | null; error: PostgrestErrorShape | null }>;
  };
  for (const m of matches) q = q.eq(m.column, m.value);
  const { data, error } = await q.maybeSingle();
  if (error) throw new DbError(`select ${table}`, error);
  return data ?? null;
}

/** A typed `.upsert(rows, options)` that survives the postgrest `never` quirk.
 *  Throws `DbError` on failure; resolves `{ error: null }` on success. */
export async function upsertRows<T extends TableName>(
  supabase: { from: (table: string) => unknown },
  table: T,
  rows: Tables[T]['Insert'][],
  options?: { onConflict?: string; ignoreDuplicates?: boolean },
): MutationResult {
  const client = supabase as unknown as MutableClient;
  const { error } = await client.from(table).upsert(rows, options);
  if (error) throw new DbError(`upsert ${table}`, error);
  return { error: null };
}
