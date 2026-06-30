-- ============================================================================
-- 0012 — Row-Level Security. The security backbone (§8, §12, §13):
--   * user-owned tables  -> owner only (user_id = auth.uid())
--   * catalog (courses/papers/topics) -> public read when published; staff write
--   * lessons/questions  -> read requires course access + published/verified
--   * kb_chunks / billing / subscriptions / enrollments -> service-role writes
--   * staff (author/reviewer/admin) manage authoring + content
-- The `service_role` key bypasses RLS entirely; never expose it to the client.
-- Content paywall (free vs paid) is enforced here for lessons/questions via
-- has_course_access(); finer column secrecy (exam answers) is enforced in the
-- app by sending only PublicQuestion until submit.
-- ============================================================================

-- ---- profiles ----
alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin(auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---- catalog: courses / papers / topics (public read of published) ----
alter table public.courses enable row level security;
create policy courses_read on public.courses
  for select to anon, authenticated
  using (status = 'published' or public.is_staff(auth.uid()));
create policy courses_staff_write on public.courses
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.papers enable row level security;
create policy papers_read on public.papers
  for select to anon, authenticated
  using (
    public.is_staff(auth.uid())
    or exists (select 1 from public.courses c where c.id = papers.course_id and c.status = 'published')
  );
create policy papers_staff_write on public.papers
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

alter table public.topics enable row level security;
create policy topics_read on public.topics
  for select to anon, authenticated
  using (
    public.is_staff(auth.uid())
    or exists (select 1 from public.courses c where c.id = topics.course_id and c.status = 'published')
  );
create policy topics_staff_write on public.topics
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

-- ---- lessons (access-gated paid content) ----
alter table public.lessons enable row level security;
create policy lessons_read on public.lessons
  for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (status = 'published'
        and public.has_course_access(auth.uid(), public.course_id_for_topic(topic_id)))
  );
create policy lessons_staff_write on public.lessons
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

-- ---- questions (verified + access-gated) ----
alter table public.questions enable row level security;
create policy questions_read on public.questions
  for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (status = 'published'
        and verification_status = 'human_verified'
        and public.has_course_access(auth.uid(), course_id))
  );
create policy questions_staff_write on public.questions
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

-- ---- question_drafts (staff authoring pipeline only) ----
alter table public.question_drafts enable row level security;
create policy question_drafts_staff_all on public.question_drafts
  for all to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

-- ---- per-user learning state (owner only) ----
alter table public.exam_attempts enable row level security;
create policy exam_attempts_owner on public.exam_attempts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.attempts enable row level security;
create policy attempts_owner on public.attempts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.srs_cards enable row level security;
create policy srs_cards_owner on public.srs_cards
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.mastery enable row level security;
create policy mastery_owner on public.mastery
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---- tutor + RAG ----
alter table public.tutor_sessions enable row level security;
create policy tutor_sessions_owner on public.tutor_sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.tutor_messages enable row level security;
create policy tutor_messages_owner on public.tutor_messages
  for all to authenticated
  using (exists (select 1 from public.tutor_sessions s
                 where s.id = tutor_messages.session_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.tutor_sessions s
                      where s.id = tutor_messages.session_id and s.user_id = auth.uid()));

alter table public.learner_models enable row level security;
create policy learner_models_owner on public.learner_models
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- kb_chunks: no client access. Service role (RAG ingestion/search) bypasses RLS.
-- Admins may read for authoring/debugging.
alter table public.kb_chunks enable row level security;
create policy kb_chunks_admin_read on public.kb_chunks
  for select to authenticated using (public.is_admin(auth.uid()));

-- ai_usage: users read their own; writes are server-side (service role).
alter table public.ai_usage enable row level security;
create policy ai_usage_select_own on public.ai_usage
  for select to authenticated using (user_id = auth.uid());

-- ---- commerce (read own; writes via Stripe webhooks / service role) ----
alter table public.billing_customers enable row level security;
create policy billing_customers_select_own on public.billing_customers
  for select to authenticated using (user_id = auth.uid());

alter table public.subscriptions enable row level security;
create policy subscriptions_select_own on public.subscriptions
  for select to authenticated using (user_id = auth.uid());

alter table public.enrollments enable row level security;
create policy enrollments_select_own on public.enrollments
  for select to authenticated using (user_id = auth.uid());

-- ---- B2B ----
alter table public.organizations enable row level security;
create policy organizations_read on public.organizations
  for select to authenticated
  using (owner_id = auth.uid() or public.is_org_member(auth.uid(), id) or public.is_admin(auth.uid()));
create policy organizations_insert_own on public.organizations
  for insert to authenticated with check (owner_id = auth.uid());
create policy organizations_admin_update on public.organizations
  for update to authenticated
  using (owner_id = auth.uid() or public.is_org_admin(auth.uid(), id))
  with check (owner_id = auth.uid() or public.is_org_admin(auth.uid(), id));

alter table public.org_members enable row level security;
create policy org_members_read on public.org_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_org_member(auth.uid(), organization_id));
create policy org_members_admin_manage on public.org_members
  for all to authenticated
  using (public.is_org_admin(auth.uid(), organization_id))
  with check (public.is_org_admin(auth.uid(), organization_id));

alter table public.seats enable row level security;
create policy seats_read on public.seats
  for select to authenticated using (public.is_org_member(auth.uid(), organization_id));
create policy seats_admin_manage on public.seats
  for all to authenticated
  using (public.is_org_admin(auth.uid(), organization_id))
  with check (public.is_org_admin(auth.uid(), organization_id));

-- ---- growth ----
alter table public.study_days enable row level security;
create policy study_days_owner on public.study_days
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.pass_reports enable row level security;
create policy pass_reports_owner on public.pass_reports
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pass_reports_admin_read on public.pass_reports
  for select to authenticated using (public.is_admin(auth.uid()));

alter table public.referrals enable row level security;
create policy referrals_select_own on public.referrals
  for select to authenticated using (referrer_id = auth.uid());
create policy referrals_insert_own on public.referrals
  for insert to authenticated with check (referrer_id = auth.uid());

-- email_subscribers: anyone may subscribe (capture); read own / admin.
alter table public.email_subscribers enable row level security;
create policy email_subscribers_insert_any on public.email_subscribers
  for insert to anon, authenticated with check (true);
create policy email_subscribers_select_own on public.email_subscribers
  for select to authenticated using (user_id = auth.uid() or public.is_admin(auth.uid()));

alter table public.user_notes enable row level security;
create policy user_notes_owner on public.user_notes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
