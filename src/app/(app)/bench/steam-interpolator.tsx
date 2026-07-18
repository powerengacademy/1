'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Gauge } from 'lucide-react';
import {
  Button,
  Callout,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { TechnicalText, TechnicalBlock } from '@/components/technical-text';
import type { CodeLookupEntry } from '@/data/code-lookup-data';
import {
  interpolate,
  formatNumber,
  type InterpolationResult,
  type InterpolationTable,
} from '@/modules/bench/steam-interpolation';

/**
 * The Steam-Table Interpolator — the first LIVE calculator on the Instrument
 * Bench. It delivers the founder's promise verbatim: it "shows its work step by
 * step — the worked-example walkthrough, not just an answer" and then hands the
 * learner "straight into a drill."
 *
 * It operates only over the real IAPWS-IF97 saturated-steam tables already
 * shipped in code-lookup-data.ts (passed in as `tables` — read-only). No
 * property data is invented; the pure math + worked derivation live in
 * modules/bench/steam-interpolation.ts.
 *
 * Interaction: pick a table, pick the property column, type the target
 * pressure/temperature, press Enter (or Calculate). The result renders the
 * interpolated value AND the aligned worked derivation via
 * TechnicalText/TechnicalBlock so the math matches the platform's typeset voice.
 * Out-of-range and exact-row states are handled with honest copy.
 */

/** The value columns a learner interpolates — everything after the key column. */
function valueColumns(table: InterpolationTable): { label: string; symbol: string }[] {
  return table.columns.slice(1).map((label) => ({
    label,
    symbol: label.split('(')[0]!.trim(),
  }));
}

export interface SteamInterpolatorProps {
  /** The real steam tables from CODE_LOOKUP_DATA (kind 'table'), passed read-only. */
  tables: Extract<CodeLookupEntry, { kind: 'table' }>[];
}

export function SteamInterpolator({ tables }: SteamInterpolatorProps) {
  const [tableId, setTableId] = React.useState(tables[0]?.id ?? '');
  const table = tables.find((t) => t.id === tableId) ?? tables[0]!;
  const columns = React.useMemo(() => valueColumns(table), [table]);

  const [column, setColumn] = React.useState(columns[3]?.label ?? columns[0]?.label ?? '');
  const [targetText, setTargetText] = React.useState('');
  const [result, setResult] = React.useState<InterpolationResult | null>(null);
  const [touched, setTouched] = React.useState(false);

  const keyLabel = table.columns[0] ?? 'Key';
  const keySymbol = keyLabel.split('(')[0]!.trim();
  const keyUnit = keyLabel.match(/\(([^)]+)\)/)?.[1] ?? '';

  // When the table changes, keep the selected column valid for the new table.
  React.useEffect(() => {
    if (!columns.some((c) => c.label === column)) {
      setColumn(columns[3]?.label ?? columns[0]?.label ?? '');
    }
    setResult(null);
    setTouched(false);
  }, [columns, column]);

  const targetNumber = Number(targetText.trim());
  const targetValid = targetText.trim() !== '' && Number.isFinite(targetNumber);

  const compute = React.useCallback(() => {
    setTouched(true);
    if (!targetValid) {
      setResult(null);
      return;
    }
    setResult(interpolate(table, targetNumber, column));
  }, [table, targetNumber, column, targetValid]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    compute();
  };

  const columnSymbol = column.split('(')[0]!.trim();

  return (
    <section
      aria-labelledby="steam-interp-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-1 p-5 shadow-card md:p-6"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-accent/10 text-accent"
        >
          <Gauge size={18} />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
            Live calculator
          </p>
          <h3 id="steam-interp-heading" className="font-serif text-h3 font-semibold text-text">
            Steam-table interpolator
          </h3>
          <p className="max-w-prose text-body-sm text-text-secondary">
            Read a property between two printed rows — the exact skill you use on exam day.
            It shows every step of the arithmetic, then hands you into a drill.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Which table */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="steam-interp-table"
              className="font-sans text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
            >
              Table
            </label>
            <Select value={tableId} onValueChange={setTableId}>
              <SelectTrigger id="steam-interp-table" aria-label="Steam property table">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tables.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Which property column */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="steam-interp-column"
              className="font-sans text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
            >
              Property to read
            </label>
            <Select value={column} onValueChange={setColumn}>
              <SelectTrigger id="steam-interp-column" aria-label="Property column">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {columns.map((c) => (
                  <SelectItem key={c.label} value={c.label}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Input
            id="steam-interp-target"
            label={`Target ${keySymbol.toLowerCase()}${keyUnit ? ` (${keyUnit})` : ''}`}
            inputMode="decimal"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholderFor(table)}
            value={targetText}
            onChange={(e) => {
              setTargetText(e.target.value);
              setResult(null);
              setTouched(false);
            }}
            hint={rangeHint(table)}
            error={touched && !targetValid ? 'Enter a number.' : undefined}
          />
          <Button type="submit" size="lg" className="sm:mb-[2px]">
            Calculate
          </Button>
        </div>
      </form>

      {result && <ResultPanel result={result} keySymbol={keySymbol} columnSymbol={columnSymbol} />}
    </section>
  );
}

/** The worked result — the "shows its work" surface. */
function ResultPanel({
  result,
  keySymbol,
  columnSymbol,
}: {
  result: InterpolationResult;
  keySymbol: string;
  columnSymbol: string;
}) {
  if (result.status === 'error') {
    return (
      <Callout tone="fault" role="status">
        {result.message}
      </Callout>
    );
  }

  if (result.status === 'below' || result.status === 'above') {
    const dir = result.status === 'below' ? 'below' : 'above';
    return (
      <Callout tone="amber" role="status" className="flex flex-col gap-1.5">
        <p className="font-semibold">Out of range — this table can&apos;t answer that.</p>
        <p className="text-body-sm">
          Your target sits {dir} the printed range{' '}
          {result.range && (
            <>
              (<TechnicalText text={`${formatNumber(result.range.min)} to ${formatNumber(result.range.max)}`} math />
              {' '}
              {result.keyLabel.match(/\(([^)]+)\)/)?.[1] ?? ''}). We never extrapolate past the last
              row — a made-up number here could be a safety error. Use a table that covers your
              condition.
            </>
          )}
        </p>
      </Callout>
    );
  }

  // Ok / exact — show the value and the worked steps.
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-bg p-4 md:p-5">
      {/* The headline reading. */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
          {result.status === 'exact' ? 'Straight read' : 'Interpolated value'}
        </span>
        <span className="font-mono text-[22px] font-semibold tabular-nums text-text">
          <TechnicalText text={`${columnSymbol} = ${formatNumber(result.value!)}`} math />
          {result.columnLabel.match(/\(([^)]+)\)/)?.[1] && (
            <span className="ml-1.5 text-[14px] font-normal text-text-secondary">
              {result.columnLabel.match(/\(([^)]+)\)/)![1]}
            </span>
          )}
        </span>
      </div>

      {/* The worked derivation — the promise. */}
      <div className="flex flex-col gap-2.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
          The work
        </p>
        <ol className="flex flex-col gap-3">
          {result.steps.map((step, i) => (
            <li key={i} className="flex flex-col gap-1">
              <p className="text-body-sm text-text-secondary">
                <span aria-hidden="true" className="mr-1.5 font-mono text-text-muted">
                  {i + 1}.
                </span>
                {step.label}
              </p>
              {step.math && (
                <div className="pl-5">
                  <TechnicalBlock text={step.math} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>

      <DrillBridge keySymbol={keySymbol} />
    </div>
  );
}

/**
 * "NOW YOU TRY ONE" — the founder's promised drill bridge. It hands the learner
 * into practice on the same skill.
 *
 * LIMITATION (documented, honest): objective/topic ids are DB UUIDs scoped to a
 * course, resolvable only server-side; the bench is a client surface with no
 * course context and wiring one in would be new data plumbing beyond this
 * calculator's scope. Rather than INVENT a topic id (which the practice page
 * would silently ignore, then confusingly serve the whole pool), we link to the
 * general practice entry and say so plainly. When a resolved steam-table
 * objective id is available, swap the href to `/practice?topic=<id>`.
 */
function DrillBridge({ keySymbol }: { keySymbol: string }) {
  return (
    <div className="mt-1 flex flex-col gap-2 border-t border-border pt-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">Now you try one</p>
      <p className="text-body-sm text-text-secondary">
        You&apos;ve seen the method worked through on {keySymbol.toLowerCase()}. Lock it in on real
        exam-style questions — practice adapts to where you stand.
      </p>
      <Button asChild variant="ghost" size="md" className="w-fit">
        <Link href="/practice">
          Take me to practice
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

/** A concrete example target inside the table's range, for the input placeholder. */
function placeholderFor(table: InterpolationTable): string {
  const first = Number(table.rows[0]?.[0]);
  const second = Number(table.rows[1]?.[0]);
  if (Number.isFinite(first) && Number.isFinite(second)) {
    // Halfway between the first two rows — a natural "between the rows" example.
    return `e.g. ${formatNumber((first + second) / 2)}`;
  }
  return 'Enter a value';
}

/** The honest range hint under the input. */
function rangeHint(table: InterpolationTable): string {
  const keys = table.rows.map((r) => Number(r[0])).filter((n) => Number.isFinite(n));
  if (keys.length < 2) return '';
  const min = Math.min(...keys);
  const max = Math.max(...keys);
  const unit = (table.columns[0] ?? '').match(/\(([^)]+)\)/)?.[1] ?? '';
  return `Table covers ${formatNumber(min)}–${formatNumber(max)}${unit ? ` ${unit}` : ''}.`;
}
