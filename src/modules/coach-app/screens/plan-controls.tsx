'use client';
/** The exam date: used in setup and in account settings. */
import { motion } from 'framer-motion';
import { DAY_MS } from '@/coach/fsrs';
import { daysUntil, fmtLong, startOfDay } from '../model';
import { ease } from '../ui';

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
