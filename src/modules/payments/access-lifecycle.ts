import { addMonths, addDays } from 'date-fns';
import { ACCESS } from '@/contracts';

/**
 * @module modules/payments/access-lifecycle
 * Pure access-window math for the one-time passes. A pass is bounded (not literal
 * forever): a 6-month floor, extended to cover the learner's exam (exam date +
 * grace), capped at 9 months. No I/O — safe on server or client, unit-tested.
 */

/**
 * The `expires_at` for a pass granted at `grantedAt`, given the learner's exam
 * date (or null if they haven't set one). Never earlier than the 6-month floor,
 * never later than the 9-month hard cap.
 */
export function computeAccessExpiry(grantedAt: Date, examDate: Date | null): Date {
  const floor = addMonths(grantedAt, ACCESS.windowMonths);
  const cap = addMonths(grantedAt, ACCESS.hardCapMonths);
  if (!examDate || Number.isNaN(examDate.getTime())) return floor;

  const examPlusGrace = addDays(examDate, ACCESS.examGraceDays);
  const target = examPlusGrace.getTime() > floor.getTime() ? examPlusGrace : floor;
  return target.getTime() > cap.getTime() ? cap : target;
}
