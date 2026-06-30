import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailCaptureForm } from '../email-capture-form';

/**
 * Lane M hardening: the email-capture form must always show a CLEAR success AND
 * failure state, and must not hang or stay silent when the server action itself
 * rejects (dropped network / server unreachable) — that path also reports.
 */

const captureEmail = vi.fn();
const reportError = vi.fn();

vi.mock('../actions', () => ({
  captureEmail: (fd: FormData) => captureEmail(fd),
}));
vi.mock('@/lib/monitoring/report', () => ({
  reportError: (...args: unknown[]) => reportError(...args),
}));

describe('EmailCaptureForm', () => {
  beforeEach(() => {
    captureEmail.mockReset();
    reportError.mockReset();
  });

  it('shows a success message and resets after a successful capture', async () => {
    captureEmail.mockResolvedValue({ ok: true, message: 'Thanks! Check your inbox.' });
    const user = userEvent.setup();
    render(<EmailCaptureForm />);

    const email = screen.getByLabelText('Email address');
    await user.type(email, 'student@example.com');
    await user.click(screen.getByRole('button'));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/thanks/i));
    expect(email).toHaveValue(''); // reset on success
    expect(reportError).not.toHaveBeenCalled();
  });

  it('surfaces a failure message (does not hang) when the action rejects, and reports', async () => {
    captureEmail.mockRejectedValue(new Error('NetworkError'));
    const user = userEvent.setup();
    render(<EmailCaptureForm />);

    await user.type(screen.getByLabelText('Email address'), 'student@example.com');
    const button = screen.getByRole('button');
    await user.click(button);

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(/couldn't reach the server/i),
    );
    // The button is re-enabled (not stuck in the pending state).
    expect(button).not.toBeDisabled();
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('shows the validation error returned by the action', async () => {
    captureEmail.mockResolvedValue({
      ok: false,
      message: 'Please check the form.',
      fieldErrors: { email: 'Enter a valid email address.' },
    });
    const user = userEvent.setup();
    render(<EmailCaptureForm />);

    await user.type(screen.getByLabelText('Email address'), 'nope');
    await user.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument(),
    );
  });
});
