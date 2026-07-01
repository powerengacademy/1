-- ============================================================================
-- 0034 — Close the email_subscribers INSERT hole (audit P2, attribution poison).
--
-- 0012 created:  for insert to anon, authenticated with check (true)
-- so an unauthenticated caller holding the public anon key could POST
-- /rest/v1/email_subscribers with an arbitrary email AND an arbitrary (victim)
-- user_id — attribution poisoning + write-amplification.
--
-- Fix: an inserted row may only carry a NULL user_id (anonymous capture) or the
-- caller's OWN id. Verified against both writers — marketing captureEmail leaves
-- user_id unset (NULL default) and onboarding reveal sets user_id = auth.uid() —
-- so this is non-breaking. NOTE: we deliberately do NOT `revoke insert(user_id)`;
-- that column-privilege check runs before RLS and would break the onboarding
-- reveal, which legitimately writes user_id = auth.uid() from the user client.
-- ============================================================================

drop policy if exists email_subscribers_insert_any on public.email_subscribers;
create policy email_subscribers_insert_any on public.email_subscribers
  for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
