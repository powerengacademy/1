'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ProgressBar } from '@/components/ui';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import type { TopicMastery } from '../mastery';

/**
 * AlarmTiles — weak areas as an annunciator row (Direction A "Full Heat").
 * An alarm demands acknowledgment; a stat card asks for nothing. Each tile has
 * exactly two affordances: DRILL (the fix) and ACK (silence it until tomorrow).
 *
 * ACK is a local, per-device quiet-switch (localStorage) — it never mutates
 * mastery or hides the underlying data, it just rests the tile for the day.
 */

const ACK_KEY = 'pea.alarm-acks.v1';

type AckMap = Record<string, string>; // topicId -> YYYY-MM-DD acknowledged

/** The DEVICE's calendar day — correct for this per-device localStorage ack
 *  (day-boundary helpers live in lib/dates; no local duplicates). */
function deviceToday(): string {
  try {
    return todayInTimeZone(resolveUserTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
  } catch {
    return todayInTimeZone('UTC');
  }
}

function readAcks(): AckMap {
  try {
    const raw = window.localStorage.getItem(ACK_KEY);
    return raw ? (JSON.parse(raw) as AckMap) : {};
  } catch {
    return {};
  }
}

export function AlarmTiles({ topics }: { topics: TopicMastery[] }) {
  // Start empty (matches server render), hydrate acks after mount.
  const [acks, setAcks] = useState<AckMap>({});
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setAcks(readAcks());
    setMounted(true);
  }, []);

  if (topics.length === 0) return null;

  const today = deviceToday();
  const isAcked = (id: string) => mounted && acks[id] === today;
  const unacked = topics.filter((t) => !isAcked(t.topicId)).length;

  const ack = (topicId: string) => {
    const next = { ...readAcks(), [topicId]: today };
    try {
      window.localStorage.setItem(ACK_KEY, JSON.stringify(next));
    } catch {
      /* private mode — the state update below still works for this visit */
    }
    setAcks(next);
  };

  return (
    <section aria-labelledby="alarms-heading">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="alarms-heading" className="font-serif text-display-2 font-semibold text-text">
          Active alarms
        </h2>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-warning-text">
          {unacked} unacknowledged — lowest gauges first
        </p>
      </div>

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {topics.map((t) => {
          const acked = isAcked(t.topicId);
          const pct = Math.round(t.score);
          return (
            <li
              key={t.topicId}
              className={`rounded-xl border border-border border-l-4 bg-surface-1 p-4 shadow-sm transition-opacity ${
                acked ? 'border-l-border opacity-60' : 'border-l-warning'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-h-10 text-body font-semibold leading-snug text-text">
                  {t.title}
                </h3>
                {!acked && (
                  <span
                    aria-hidden="true"
                    className="mt-1 h-2 w-2 shrink-0 rounded-full bg-warning"
                  />
                )}
              </div>

              <p className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-semibold text-warning-text">{pct}%</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary">
                  mastery
                </span>
              </p>
              <ProgressBar value={t.score} label={`${t.title} mastery`} className="mt-2" />

              <div className="mt-4 flex items-center gap-2.5">
                <Link
                  href={`/practice?topic=${t.topicId}`}
                  className="group inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent font-semibold text-on-accent"
                >
                  Drill
                  <ArrowRight
                    size={15}
                    aria-hidden="true"
                    className="transition-transform duration-fast group-hover:translate-x-0.5"
                  />
                </Link>
                {acked ? (
                  <span className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-text-secondary">
                    Acked — back tomorrow
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => ack(t.topicId)}
                    className="h-11 rounded-lg border border-border px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-text-secondary hover:text-text"
                    aria-label={`Acknowledge the ${t.title} alarm until tomorrow`}
                  >
                    Ack
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
