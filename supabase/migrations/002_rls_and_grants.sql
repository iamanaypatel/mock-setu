-- Mock Setu 3.0 — Migration 002: Role Helpers, Strict RLS Policies, Explicit Grants & Workflow Guards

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
DO $$
BEGIN
  GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

-- STRICT: Zero access to private_assessment schema for anon/authenticated
REVOKE ALL ON SCHEMA private_assessment FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private_assessment FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private_assessment TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA private_assessment TO service_role;

-- Zero-argument RLS staff check helper (safe for anon RLS evaluation; binds strictly to auth.uid() with no UID enumeration vector)
CREATE OR REPLACE FUNCTION public.current_user_is_staff(
  p_roles text[] DEFAULT ARRAY['owner', 'admin', 'editor', 'reviewer']
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = ANY(p_roles)
    )
  END;
$$;

-- Role lookup helper: prevents arbitrary role discovery of other users
CREATE OR REPLACE FUNCTION public.get_user_role(p_uid uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_pg_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
BEGIN
  IF p_uid IS NULL THEN
    RETURN 'learner';
  END IF;

  IF v_caller IS DISTINCT FROM p_uid THEN
    IF NOT (
      (v_pg_role IN ('service_role', 'none', 'postgres', 'supabase_admin') AND v_jwt_role NOT IN ('anon', 'authenticated'))
      OR (v_caller IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = v_caller AND ur.role IN ('owner', 'admin')
      ))
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN: Cannot inspect another user role';
    END IF;
  END IF;

  RETURN COALESCE(
    (SELECT role FROM public.user_roles WHERE user_id = p_uid),
    'learner'
  );
END;
$$;

-- Parameterized staff helper retained for RPC compatibility; anon/learners cannot enumerate arbitrary UIDs
CREATE OR REPLACE FUNCTION public.has_staff_role(
  p_uid uuid,
  p_roles text[] DEFAULT ARRAY['owner', 'admin', 'editor', 'reviewer']
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_pg_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
BEGIN
  IF p_uid IS NULL THEN
    RETURN false;
  END IF;

  IF v_caller IS NOT DISTINCT FROM p_uid THEN
    RETURN EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = p_uid AND role = ANY(p_roles)
    );
  END IF;

  IF (v_pg_role IN ('service_role', 'none', 'postgres', 'supabase_admin') AND v_jwt_role NOT IN ('anon', 'authenticated'))
     OR (v_caller IS NOT NULL AND EXISTS (
       SELECT 1 FROM public.user_roles ur
       WHERE ur.user_id = v_caller AND ur.role IN ('owner', 'admin')
     )) THEN
    RETURN EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = p_uid AND role = ANY(p_roles)
    );
  END IF;

  RETURN false;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.current_user_is_staff(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_is_staff(text[]) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.has_staff_role(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_staff_role(uuid, text[]) TO anon, authenticated, service_role;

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

-- Table grants (least privilege; never grant ALL/TRUNCATE/REFERENCES/TRIGGER to anon or authenticated)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;

-- Public & authenticated read grants (strictly filtered by RLS)
GRANT SELECT ON public.categories, public.exams, public.exam_versions, public.subjects, public.topics, public.test_series, public.tests, public.test_versions, public.test_sections, public.resources TO anon, authenticated;

-- CRITICAL: Restores SELECT on view AFTER broad table revocation above
GRANT SELECT ON public.public_published_tests_summary TO anon, authenticated, service_role;

-- Authenticated read-only grants (protected by RLS ownership or staff check)
GRANT SELECT ON public.attempts, public.attempt_items, public.responses, public.attempt_results TO authenticated;
GRANT SELECT ON public.questions, public.question_versions, public.exam_question_mapping, public.test_question_mapping, public.review_events, public.audit_logs TO authenticated;

-- Authenticated learner self-service grants
GRANT SELECT, INSERT, DELETE ON public.bookmarks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.issue_reports TO authenticated;

-- Narrow non-workflow staff CMS write grants (strictly RLS-gated; workflow tables remain RPC-only!)
GRANT INSERT, UPDATE, DELETE ON public.categories, public.exams, public.exam_versions, public.subjects, public.topics, public.exam_question_mapping, public.test_series, public.resources TO authenticated;

-- Defensive explicit revocation of unsafe privileges across ALL tables in public schema
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Workflow integrity triggers (defense-in-depth against review/publishing bypass)
CREATE OR REPLACE FUNCTION private_assessment.enforce_question_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment
AS $$
DECLARE
  v_ctx text := COALESCE(NULLIF(current_setting('app.cms_workflow_context', true), ''), '');
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), '');
BEGIN
  IF v_role IN ('anon', 'authenticated') AND v_ctx <> 'rpc' THEN
    RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: Question writes must use authorized CMS RPCs';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.review_status IN ('approved', 'published') AND v_ctx <> 'rpc' THEN
      RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: Questions cannot bypass review directly into % status', NEW.review_status;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.review_status IS DISTINCT FROM OLD.review_status AND v_ctx <> 'rpc' THEN
      RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: Question review_status transitions must use transition_question_status() or publish_test()';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private_assessment.enforce_test_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment
AS $$
DECLARE
  v_ctx text := COALESCE(NULLIF(current_setting('app.cms_workflow_context', true), ''), '');
  v_pub_ctx text := COALESCE(NULLIF(current_setting('app.cms_publish_context', true), ''), '');
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), '');
BEGIN
  IF v_role IN ('anon', 'authenticated') AND v_ctx <> 'rpc' THEN
    RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: Test writes must use authorized CMS RPCs';
  END IF;

  IF TG_TABLE_NAME = 'tests' THEN
    IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') AND v_pub_ctx <> 'publish_test' THEN
      RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: Tests may only be published via public.publish_test(test_id)';
    END IF;
  ELSIF TG_TABLE_NAME = 'test_versions' THEN
    IF NEW.published_at IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.published_at IS DISTINCT FROM NEW.published_at) AND v_pub_ctx <> 'publish_test' THEN
      RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: test_versions.published_at may only be set by public.publish_test()';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_question_workflow ON public.questions;
CREATE TRIGGER trg_enforce_question_workflow
  BEFORE INSERT OR UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_question_workflow();

DROP TRIGGER IF EXISTS trg_enforce_tests_workflow ON public.tests;
CREATE TRIGGER trg_enforce_tests_workflow
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_test_workflow();

DROP TRIGGER IF EXISTS trg_enforce_test_versions_workflow ON public.test_versions;
CREATE TRIGGER trg_enforce_test_versions_workflow
  BEFORE INSERT OR UPDATE ON public.test_versions
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_test_workflow();

-- Idempotent RLS Policies (DROP POLICY IF EXISTS before CREATE POLICY)

-- Profiles & User Roles RLS
DROP POLICY IF EXISTS "profiles_read_own" ON public.profiles;
CREATE POLICY "profiles_read_own" ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "roles_read_own_or_admin" ON public.user_roles;
CREATE POLICY "roles_read_own_or_admin" ON public.user_roles FOR SELECT USING (
  auth.uid() = user_id OR public.current_user_is_staff(ARRAY['owner', 'admin'])
);

DROP POLICY IF EXISTS "roles_owner_admin_manage" ON public.user_roles;
CREATE POLICY "roles_owner_admin_manage" ON public.user_roles FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin'])
  AND (role <> 'owner' OR public.current_user_is_staff(ARRAY['owner']))
);

-- Public Catalog RLS
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (
  is_public = true OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "categories_staff_write" ON public.categories;
CREATE POLICY "categories_staff_write" ON public.categories FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
);

DROP POLICY IF EXISTS "exams_public_read" ON public.exams;
CREATE POLICY "exams_public_read" ON public.exams FOR SELECT USING (
  is_public = true OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "exams_staff_write" ON public.exams;
CREATE POLICY "exams_staff_write" ON public.exams FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
);

DROP POLICY IF EXISTS "exam_versions_public_read" ON public.exam_versions;
CREATE POLICY "exam_versions_public_read" ON public.exam_versions FOR SELECT USING (
  verification_status IN ('verified', 'practice_draft') OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "exam_versions_staff_write" ON public.exam_versions;
CREATE POLICY "exam_versions_staff_write" ON public.exam_versions FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor', 'reviewer'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'reviewer'])
  OR (public.current_user_is_staff(ARRAY['editor']) AND verification_status <> 'verified')
);

DROP POLICY IF EXISTS "subjects_public_read" ON public.subjects;
CREATE POLICY "subjects_public_read" ON public.subjects FOR SELECT USING (true);

DROP POLICY IF EXISTS "subjects_staff_write" ON public.subjects;
CREATE POLICY "subjects_staff_write" ON public.subjects FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
);

DROP POLICY IF EXISTS "topics_public_read" ON public.topics;
CREATE POLICY "topics_public_read" ON public.topics FOR SELECT USING (true);

DROP POLICY IF EXISTS "topics_staff_write" ON public.topics;
CREATE POLICY "topics_staff_write" ON public.topics FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
);

-- Questions & Question Versions: STRICTLY STAFF READ ONLY directly (mutations via CMS RPCs; learners receive items ONLY via start_attempt/get_attempt_questions)
DROP POLICY IF EXISTS "questions_staff_only" ON public.questions;
CREATE POLICY "questions_staff_only" ON public.questions FOR SELECT USING (
  public.current_user_is_staff()
);

DROP POLICY IF EXISTS "question_versions_staff_only" ON public.question_versions;
CREATE POLICY "question_versions_staff_only" ON public.question_versions FOR SELECT USING (
  public.current_user_is_staff()
);

DROP POLICY IF EXISTS "exam_question_mapping_staff_only" ON public.exam_question_mapping;
CREATE POLICY "exam_question_mapping_staff_only" ON public.exam_question_mapping FOR ALL USING (
  public.current_user_is_staff()
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor', 'reviewer'])
);

-- Test Series & Tests: Public sees published only; mutations to tests/sections/mapping ONLY via CMS RPCs
DROP POLICY IF EXISTS "test_series_public_read" ON public.test_series;
CREATE POLICY "test_series_public_read" ON public.test_series FOR SELECT USING (
  status = 'published' OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "test_series_staff_write" ON public.test_series;
CREATE POLICY "test_series_staff_write" ON public.test_series FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin'])
  OR (public.current_user_is_staff(ARRAY['editor']) AND status <> 'published')
);

DROP POLICY IF EXISTS "tests_public_read" ON public.tests;
DROP POLICY IF EXISTS "tests_staff_write" ON public.tests;
CREATE POLICY "tests_public_read" ON public.tests FOR SELECT USING (
  (status = 'published' AND is_public = true) OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "test_versions_public_read" ON public.test_versions;
DROP POLICY IF EXISTS "test_versions_staff_write" ON public.test_versions;
CREATE POLICY "test_versions_public_read" ON public.test_versions FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.id = test_id AND ((t.status = 'published' AND t.is_public = true) OR public.current_user_is_staff())
  )
);

DROP POLICY IF EXISTS "test_sections_public_read" ON public.test_sections;
DROP POLICY IF EXISTS "test_sections_staff_write" ON public.test_sections;
CREATE POLICY "test_sections_public_read" ON public.test_sections FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.test_versions tv
    JOIN public.tests t ON t.id = tv.test_id
    WHERE tv.id = test_version_id AND ((t.status = 'published' AND t.is_public = true) OR public.current_user_is_staff())
  )
);

DROP POLICY IF EXISTS "test_question_mapping_staff_only" ON public.test_question_mapping;
CREATE POLICY "test_question_mapping_staff_only" ON public.test_question_mapping FOR SELECT USING (
  public.current_user_is_staff()
);

-- Attempts, Items, Responses & Results: STRICT ownership; mutations ONLY via SECURITY DEFINER RPCs
DROP POLICY IF EXISTS "attempts_read_own" ON public.attempts;
CREATE POLICY "attempts_read_own" ON public.attempts FOR SELECT USING (
  auth.uid() = user_id
);

DROP POLICY IF EXISTS "attempt_items_read_own" ON public.attempt_items;
CREATE POLICY "attempt_items_read_own" ON public.attempt_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.attempts a WHERE a.id = attempt_id AND a.user_id = auth.uid())
);

DROP POLICY IF EXISTS "responses_read_own" ON public.responses;
CREATE POLICY "responses_read_own" ON public.responses FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.attempts a WHERE a.id = attempt_id AND a.user_id = auth.uid())
);

DROP POLICY IF EXISTS "attempt_results_read_own" ON public.attempt_results;
CREATE POLICY "attempt_results_read_own" ON public.attempt_results FOR SELECT USING (
  auth.uid() = user_id
);

-- Guest sessions & rate limits: NO direct anon/authenticated access
DROP POLICY IF EXISTS "guest_sessions_deny_direct" ON public.guest_sessions;
CREATE POLICY "guest_sessions_deny_direct" ON public.guest_sessions FOR ALL USING (false);

DROP POLICY IF EXISTS "rate_limits_deny_direct" ON public.rate_limits;
CREATE POLICY "rate_limits_deny_direct" ON public.rate_limits FOR ALL USING (false);

-- Bookmarks, Issue Reports, Resources, Review Events & Audit Logs
DROP POLICY IF EXISTS "bookmarks_own_only" ON public.bookmarks;
CREATE POLICY "bookmarks_own_only" ON public.bookmarks FOR ALL USING (
  auth.uid() = user_id
) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "issue_reports_create_own" ON public.issue_reports;
CREATE POLICY "issue_reports_create_own" ON public.issue_reports FOR INSERT WITH CHECK (
  auth.uid() = user_id
);

DROP POLICY IF EXISTS "issue_reports_read_own_or_staff" ON public.issue_reports;
CREATE POLICY "issue_reports_read_own_or_staff" ON public.issue_reports FOR SELECT USING (
  auth.uid() = user_id OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "issue_reports_staff_update" ON public.issue_reports;
CREATE POLICY "issue_reports_staff_update" ON public.issue_reports FOR UPDATE USING (
  public.current_user_is_staff()
) WITH CHECK (
  public.current_user_is_staff()
);

DROP POLICY IF EXISTS "resources_public_published_only" ON public.resources;
CREATE POLICY "resources_public_published_only" ON public.resources FOR SELECT USING (
  review_status = 'published' OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "resources_staff_write" ON public.resources;
CREATE POLICY "resources_staff_write" ON public.resources FOR ALL USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'editor', 'reviewer'])
) WITH CHECK (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'reviewer'])
  OR (public.current_user_is_staff(ARRAY['editor']) AND review_status <> 'published')
);

DROP POLICY IF EXISTS "review_events_staff_only" ON public.review_events;
CREATE POLICY "review_events_staff_only" ON public.review_events FOR SELECT USING (
  public.current_user_is_staff()
);

DROP POLICY IF EXISTS "audit_logs_staff_read" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_staff_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_staff_read" ON public.audit_logs FOR SELECT USING (
  public.current_user_is_staff(ARRAY['owner', 'admin', 'reviewer'])
);
