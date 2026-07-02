# Supabase auth email templates — Direction A

Paste into **Supabase Dashboard → Authentication → Emails (Templates)**. For each template set the SUBJECT below and replace the body with the matching .html file. Links use `token_hash` through our `/auth/confirm` route — they work when opened on a DIFFERENT device than the one that requested them (the default `{{ .ConfirmationURL }}` does not, with PKCE).

**Also required:** Authentication → URL Configuration → Site URL = `https://powerengacademy.com`.

- **recovery** — subject: `Set a new password — Power Eng Academy`
- **magic-link** — subject: `Your sign-in link — Power Eng Academy`
- **confirmation** — subject: `Confirm your email — Power Eng Academy`
- **invite** — subject: `You've been invited — Power Eng Academy`
- **email-change** — subject: `Confirm your new email — Power Eng Academy`
- **reauthentication** — subject: `Your confirmation code — Power Eng Academy`
