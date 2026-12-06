-- Mock Setu 3.0 — Migration 002: Role Helpers, Strict RLS Policies, Explicit Grants & Security-Invoker Views

-- Ensure standard Supabase roles exist even in standalone local PostgreSQL testing
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- STRICT: Zero access to private_assessment schema for anon/authenticated
REVOKE ALL ON SCHEMA private_assessment FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private_assessment FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private_assessment TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA private_assessment TO service_role;

-- Role check helpers (SECURITY DEFINER with pinned search_path)
CREATE OR REPLACE FUNCTION public.get_user_role(p_uid uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.user_roles WHERE user_id = p_uid),
    'learner'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_staff_role(p_uid uuid, p_roles text[] DEFAULT ARRAY['owner', 'admin', 'editor', 'reviewer'])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_uid AND role = ANY(p_roles)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.has_staff_role(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_staff_role(uuid, text[]) TO authenticated, service_role;

-- Public catalog view (only exposes public exams & published test counts; never unpublished drafts or answer keys)
CREATE OR REPLACE VIEW public.public_published_tests_summary
WITH (security_invoker = true) AS
SELECT
  t.id AS test_id,
  t.slug,
  t.title_en,
  t.title_hi,
  t.mode,
  t.is_fixed,
  t.is_ranked_eligible,
  t.current_version,
  e.id AS exam_id,
  e.slug AS exam_slug,
  e.title_en AS exam_title_en,
  e.title_hi AS exam_title_hi,
  e.category_id,
  tv.id AS test_version_id,
  tv.duration_min,
  tv.positive_num,
  tv.positive_den,
  tv.negative_num,
  tv.negative_den,
  tv.sectional_timing,
  tv.sectional_lock,
  tv.answered_marked_counts_as_attempted,
  tv.instructions_en,
  tv.instructions_hi,
  tv.published_at,
  (SELECT COALESCE(SUM(ts.required_count), 0) FROM public.test_sections ts WHERE ts.test_version_id = tv.id) AS total_questions
FROM public.tests t
JOIN public.test_versions tv ON tv.test_id = t.id AND tv.version = t.current_version
LEFT JOIN public.exam_versions ev ON ev.id = t.exam_version_id
LEFT JOIN public.exams e ON e.id = ev.exam_id
WHERE t.status = 'published' AND t.is_public = true;

GRANT SELECT ON public.public_published_tests_summary TO anon, authenticated;

-- Enable RLS on every public table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_question_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_question_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Table grants (least privilege: learners cannot directly insert/update scores, roles, answer keys, or published items)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT ON public.categories, public.exams, public.exam_versions, public.subjects, public.topics, public.test_series, public.tests, public.test_versions, public.test_sections, public.resources TO anon, authenticated;
GRANT SELECT ON public.attempts, public.attempt_items, public.responses, public.attempt_results TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.bookmarks TO authenticated;
GRANT SELECT, INSERT ON public.issue_reports TO authenticated;

-- Staff CMS direct table privileges (gated strictly by RLS policies below)
GRANT ALL ON public.categories, public.exams, public.exam_versions, public.subjects, public.topics, public.questions, public.question_versions, public.exam_question_mapping, public.test_series, public.tests, public.test_versions, public.test_sections, public.test_question_mapping, public.resources, public.review_events, public.issue_reports, public.audit_logs TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Profiles & User Roles RLS
CREATE POLICY "profiles_read_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "roles_read_own_or_admin" ON public.user_roles FOR SELECT USING (
  auth.uid() = user_id OR public.has_staff_role(auth.uid(), ARRAY['owner', 'admin'])
);
CREATE POLICY "roles_owner_admin_manage" ON public.user_roles FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin'])
) WITH CHECK (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin'])
  AND (role <> 'owner' OR public.has_staff_role(auth.uid(), ARRAY['owner']))
);

-- Public Catalog RLS (only public/approved entries visible to anon & learners)
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (
  is_public = true OR public.has_staff_role(auth.uid())
);
CREATE POLICY "categories_staff_write" ON public.categories FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor'])
);

CREATE POLICY "exams_public_read" ON public.exams FOR SELECT USING (
  is_public = true OR public.has_staff_role(auth.uid())
);
CREATE POLICY "exams_staff_write" ON public.exams FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor'])
);

CREATE POLICY "exam_versions_public_read" ON public.exam_versions FOR SELECT USING (
  verification_status IN ('verified', 'practice_draft') OR public.has_staff_role(auth.uid())
);
CREATE POLICY "exam_versions_staff_write" ON public.exam_versions FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor', 'reviewer'])
);

CREATE POLICY "subjects_public_read" ON public.subjects FOR SELECT USING (true);
CREATE POLICY "subjects_staff_write" ON public.subjects FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor'])
);

CREATE POLICY "topics_public_read" ON public.topics FOR SELECT USING (true);
CREATE POLICY "topics_staff_write" ON public.topics FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor'])
);

-- Questions & Question Versions: STRICTLY STAFF ONLY directly (learners receive items ONLY via start_attempt / get_attempt_questions RPC)
CREATE POLICY "questions_staff_only" ON public.questions FOR ALL USING (
  public.has_staff_role(auth.uid())
);
CREATE POLICY "question_versions_staff_only" ON public.question_versions FOR ALL USING (
  public.has_staff_role(auth.uid())
);
CREATE POLICY "exam_question_mapping_staff_only" ON public.exam_question_mapping FOR ALL USING (
  public.has_staff_role(auth.uid())
);

-- Test Series & Tests: Public sees published only
CREATE POLICY "test_series_public_read" ON public.test_series FOR SELECT USING (
  status = 'published' OR public.has_staff_role(auth.uid())
);
CREATE POLICY "test_series_staff_write" ON public.test_series FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor'])
);

CREATE POLICY "tests_public_read" ON public.tests FOR SELECT USING (
  (status = 'published' AND is_public = true) OR public.has_staff_role(auth.uid())
);
CREATE POLICY "tests_staff_write" ON public.tests FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor', 'reviewer'])
);

CREATE POLICY "test_versions_public_read" ON public.test_versions FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND ((t.status = 'published' AND t.is_public = true) OR public.has_staff_role(auth.uid())))
);
CREATE POLICY "test_versions_staff_write" ON public.test_versions FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor', 'reviewer'])
);

CREATE POLICY "test_sections_public_read" ON public.test_sections FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.test_versions tv
    JOIN public.tests t ON t.id = tv.test_id
    WHERE tv.id = test_version_id AND ((t.status = 'published' AND t.is_public = true) OR public.has_staff_role(auth.uid()))
  )
);
CREATE POLICY "test_sections_staff_write" ON public.test_sections FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor', 'reviewer'])
);

CREATE POLICY "test_question_mapping_staff_only" ON public.test_question_mapping FOR ALL USING (
  public.has_staff_role(auth.uid())
);

-- Attempts, Items, Responses & Results: STRICT ownership; mutations ONLY via SECURITY DEFINER RPCs
CREATE POLICY "attempts_read_own" ON public.attempts FOR SELECT USING (
  auth.uid() = user_id
);
CREATE POLICY "attempt_items_read_own" ON public.attempt_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.attempts a WHERE a.id = attempt_id AND a.user_id = auth.uid())
);
CREATE POLICY "responses_read_own" ON public.responses FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.attempts a WHERE a.id = attempt_id AND a.user_id = auth.uid())
);
CREATE POLICY "attempt_results_read_own" ON public.attempt_results FOR SELECT USING (
  auth.uid() = user_id
);

-- Guest sessions & rate limits: NO direct anon/authenticated access
CREATE POLICY "guest_sessions_deny_direct" ON public.guest_sessions FOR ALL USING (false);
CREATE POLICY "rate_limits_deny_direct" ON public.rate_limits FOR ALL USING (false);

-- Bookmarks, Issue Reports, Resources, Review Events & Audit Logs
CREATE POLICY "bookmarks_own_only" ON public.bookmarks FOR ALL USING (
  auth.uid() = user_id
) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "issue_reports_create_own" ON public.issue_reports FOR INSERT WITH CHECK (
  auth.uid() = user_id
);
CREATE POLICY "issue_reports_read_own_or_staff" ON public.issue_reports FOR SELECT USING (
  auth.uid() = user_id OR public.has_staff_role(auth.uid())
);
CREATE POLICY "issue_reports_staff_update" ON public.issue_reports FOR UPDATE USING (
  public.has_staff_role(auth.uid())
);

CREATE POLICY "resources_public_published_only" ON public.resources FOR SELECT USING (
  review_status = 'published' OR public.has_staff_role(auth.uid())
);
CREATE POLICY "resources_staff_write" ON public.resources FOR ALL USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'editor', 'reviewer'])
);

CREATE POLICY "review_events_staff_only" ON public.review_events FOR ALL USING (
  public.has_staff_role(auth.uid())
);

CREATE POLICY "audit_logs_staff_read" ON public.audit_logs FOR SELECT USING (
  public.has_staff_role(auth.uid(), ARRAY['owner', 'admin', 'reviewer'])
);
CREATE POLICY "audit_logs_staff_insert" ON public.audit_logs FOR INSERT WITH CHECK (
  public.has_staff_role(auth.uid())
);
