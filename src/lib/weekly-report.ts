/**
 * Weekly report email scaffold. Composes per-user email content from live DB
 * data — mastery delta, questions answered, best streak day, weakest topic —
 * and returns a plain-text + HTML pair ready to hand to the email provider.
 *
 * No external imports; the cron route handles the user enumeration + send loop.
 */

export interface WeeklyReportInput {
  firstName: string | null;
  email: string;
  questionsThisWeek: number;
  masteryAverage: number;
  topWeakTopic: string | null;
  examDaysLeft: number | null;
  courseTitle: string | null;
}

export interface WeeklyReportEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function buildWeeklyReport(input: WeeklyReportInput): WeeklyReportEmail {
  const name = input.firstName ?? 'Engineer';
  const { questionsThisWeek, masteryAverage, topWeakTopic, examDaysLeft, courseTitle } = input;

  const subject =
    questionsThisWeek > 0
      ? `Your week: ${questionsThisWeek} questions answered — Power Engineer Pro`
      : 'Your weekly check-in — Power Engineer Pro';

  const examLine = examDaysLeft != null
    ? `You have ${examDaysLeft} day${examDaysLeft === 1 ? '' : 's'} until your exam.`
    : '';

  const weakLine = topWeakTopic
    ? `Your weakest area right now is ${topWeakTopic}. That's where the exam marks go.`
    : '';

  const courseLabel = courseTitle ? ` (${courseTitle})` : '';

  const text = [
    `Hi ${name},`,
    '',
    questionsThisWeek > 0
      ? `You answered ${questionsThisWeek} questions this week${courseLabel}. Your current mastery average is ${masteryAverage}%.`
      : `No questions logged this week${courseLabel}. Your mastery average is ${masteryAverage}%.`,
    '',
    examLine,
    weakLine,
    '',
    'Keep the reps in.',
    '',
    '— The Chief at Power Engineer Pro',
    'https://powerengineerpro.ca',
    '',
    'Unsubscribe: https://powerengineerpro.ca/unsubscribe',
  ]
    .filter((l) => l !== undefined)
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:system-ui,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto;padding:32px 16px">
  <p style="font-size:18px;font-weight:600;margin-bottom:4px">Hi ${escHtml(name)},</p>
  <p style="color:#6b7280;margin-top:0">Weekly check-in from Power Engineer Pro</p>
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0">
  <p>${questionsThisWeek > 0
    ? `You answered <strong>${questionsThisWeek}</strong> question${questionsThisWeek === 1 ? '' : 's'} this week${escHtml(courseLabel)}. Mastery average: <strong>${masteryAverage}%</strong>.`
    : `No questions logged this week${escHtml(courseLabel)}. Mastery average: <strong>${masteryAverage}%</strong>.`
  }</p>
  ${examLine ? `<p>${escHtml(examLine)}</p>` : ''}
  ${weakLine ? `<p style="color:#4338ca">${escHtml(weakLine)}</p>` : ''}
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0">
  <p style="color:#6b7280;font-size:14px">Keep the reps in.<br>— The Chief at <a href="https://powerengineerpro.ca" style="color:#6366f1">Power Engineer Pro</a></p>
  <p style="color:#9ca3af;font-size:12px"><a href="https://powerengineerpro.ca/unsubscribe" style="color:#9ca3af">Unsubscribe</a></p>
</body>
</html>`;

  return { to: input.email, subject, text, html };
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
