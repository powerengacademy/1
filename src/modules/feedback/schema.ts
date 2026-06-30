import { z } from 'zod';

/** Validation for a learner-filed content report (the oversight net). */
export const contentReportSchema = z.object({
  kind: z.enum(['lesson', 'question', 'other']),
  itemId: z.string().uuid().optional(),
  itemRef: z.string().max(200).optional(),
  note: z.string().trim().min(4, 'Please add a short note about the problem.').max(2000),
  route: z.string().max(300).optional(),
});

export type ContentReportInput = z.infer<typeof contentReportSchema>;
