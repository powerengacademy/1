'use client';
/** Exam date and daily minutes: used in setup and in account settings. */
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useMemo } from 'react';
import { DAY_MS } from '@/coach/fsrs';
import { daysUntil, fmtDate, fmtLong, startOfDay, wholeBookNeed } from '../model';
import { ease } from '../ui';

export const MIN_MINUTES = 15;
export const MAX_MINUTES = 180;
const PRESETS = [30, 45, 60, 90, 120];
const TARGETS = [3, 4, 6, 9];

const toInput = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fromInput = (v: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9).getTime();
  return Number.isNaN(t) ? null : t;
};
export const addMonths = (now: number, n: number) => {
  const d = new Date(now);
  d.setMonth(d.getMonth() + n);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
};

export function ExamDatePicker({ examAt, booked, onChange, now }: { examAt: number; booked: boolean; onChange: (examAt: number, booked: boolean) => void; now: number }) {
  const min = startOfDay(now) + DAY_MS;
  const max = addMonths(now, 36);
  const days = daysUntil(examAt, now);
  return (
    <div className="stack">
      <div className="stack" role="radiogroup" aria-label="Exam date">
        <button type="button" role="radio" className="choice" aria-checked={booked} onClick={() => onChange(examAt, true)}>
          <span className="radio" aria-hidden />
          <span style={{ display: 'grid', gap: 2 }}><b style={{ fontSize: 17 }}>I’ve booked it</b><span className="t-small">The plan works back from the day.</span></span>
        </button>
        <button type="button" role="radio" className="choice" aria-checked={!booked} onClick={() => onChange(examAt, false)}>
          <span className="radio" aria-hidden />
          <span style={{ display: 'grid', gap: 2 }}><b style={{ fontSize: 17 }}>Not booked yet</b><span className="t-small">Pick a target; change it once you book.</span></span>
        </button>
      </div>
      {booked ? (
        <motion.div className="field" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={ease}>
          <label htmlFor="cx-exam-date">Exam day</label>
          <input
            id="cx-exam-date" className="input num" type="date" value={toInput(examAt)} min={toInput(min)} max={toInput(max)}
            onChange={(e) => {
              const t = fromInput(e.target.value);
              if (t !== null && t >= min && t <= max) onChange(t, true);
            }}
          />
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={ease} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Target">
          {TARGETS.map((m) => {
            const at = addMonths(now, m);
            const on = Math.abs(daysUntil(at, now) - days) <= 1;
            return (
              <button key={m} type="button" className="btn btn-quiet btn-sm" aria-pressed={on} onClick={() => onChange(at, false)} style={on ? { boxShadow: 'inset 0 0 0 2px var(--act)', color: 'var(--act)' } : undefined}>
                In {m} months
              </button>
            );
          })}
        </motion.div>
      )}
      <p className="t-small" aria-live="polite"><b className="t-ink">{fmtLong(examAt)}</b> · {days} days from today</p>
    </div>
  );
}

export function MinutesPicker({ minutes, onChange, examAt, now }: { minutes: number; onChange: (m: number) => void; examAt: number; now: number }) {
  const need = useMemo(() => wholeBookNeed(examAt, minutes, now), [examAt, minutes, now]);
  const days = daysUntil(examAt, now);
  const fill = ((minutes - MIN_MINUTES) / (MAX_MINUTES - MIN_MINUTES)) * 100;
  const close = days < 21;
  return (
    <div className="stack-lg">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }} aria-hidden>
        <span className="bignum">{minutes}<small>min a day</small></span>
      </div>
      <input
        className="range" type="range" min={MIN_MINUTES} max={MAX_MINUTES} step={5} value={minutes}
        onChange={(e) => onChange(Number(e.target.value))} aria-label="Minutes a day" aria-valuetext={`${minutes} minutes a day`}
        style={{ ['--fill' as string]: `${fill}%` }}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Common choices">
        {PRESETS.map((m) => (
          <button key={m} type="button" className="btn btn-quiet btn-sm" aria-pressed={m === minutes} onClick={() => onChange(m)} style={m === minutes ? { boxShadow: 'inset 0 0 0 2px var(--act)', color: 'var(--act)' } : undefined}>
            {m} min
          </button>
        ))}
      </div>
      <div className={`readout ${need.fits && !close ? 'fits' : 'short'}`} aria-live="polite">
        {close ? (
          <>
            <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><AlertTriangle size={18} color="var(--warn)" /> Your exam is close.</b>
            <span>With {days} days to go, sessions go straight to exam practice on the most-examined topics.</span>
          </>
        ) : need.fits ? (
          <>
            <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><CheckCircle2 size={18} color="var(--ok)" /> Enough for the whole book.</b>
            <span>At {minutes} minutes a day you’ll learn every topic by {fmtDate(examAt - 14 * DAY_MS)}, then spend the last two weeks on exam practice.</span>
          </>
        ) : (
          <>
            <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><AlertTriangle size={18} color="var(--warn)" /> The whole book needs about {need.neededMinutes} min a day.</b>
            <span>At {minutes}, the most-examined topics are taught first, so the core is covered before exam day. You can change this any time.</span>
          </>
        )}
      </div>
    </div>
  );
}
