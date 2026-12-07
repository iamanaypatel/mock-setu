-- Mock Setu 4.0 Complete Idempotent Database Setup (001..010)

-- === supabase/migrations/001_schema_and_security.sql ===

-- Mock Setu 3.0 — Migration 001: Production Schema & Restricted Assessment Schema
-- Designed for Supabase PostgreSQL 15/16+ (also testable on local PostgreSQL 16).

CREATE SCHEMA IF NOT EXISTS extensions;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
    CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
  END IF;
END $$;

-- Ensure auth.users exists in non-Supabase local test environments; on Supabase auth.users already exists.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth') THEN
    EXECUTE 'CREATE SCHEMA auth';
    EXECUTE '
      CREATE TABLE auth.users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text UNIQUE,
        raw_user_meta_data jsonb DEFAULT ''{}''::jsonb,
        created_at timestamptz DEFAULT now()
      )
    ';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    EXECUTE '
      CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $fn$
        SELECT NULLIF(current_setting(''request.jwt.claim.sub'', true), '''')::uuid;
      $fn$
    ';
  END IF;
END $$;

-- Restricted schema for answer keys, explanations, and internal secrets (NEVER exposed to PostgREST/anon/learners)
CREATE SCHEMA IF NOT EXISTS private_assessment;

-- 1. Profiles & Protected Roles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Learner',
  preferred_lang text NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'hi')),
  text_size text NOT NULL DEFAULT 'md' CHECK (text_size IN ('sm', 'md', 'lg')),
  daily_goal_questions int NOT NULL DEFAULT 25 CHECK (daily_goal_questions BETWEEN 5 AND 500),
  weekly_goal_tests int NOT NULL DEFAULT 4 CHECK (weekly_goal_tests BETWEEN 1 AND 50),
  enrolled_exam_ids text[] NOT NULL DEFAULT '{}',
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'reviewer', 'learner')),
  granted_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Exam Catalog, Versioned Patterns, Subjects & Topics
CREATE TABLE IF NOT EXISTS public.categories (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_hi text NOT NULL,
  description_en text NOT NULL DEFAULT '',
  description_hi text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exams (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  category_id text NOT NULL REFERENCES public.categories(id),
  title_en text NOT NULL,
  title_hi text NOT NULL,
  stage text NOT NULL DEFAULT 'Preliminary',
  is_legacy_core boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id text NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  version int NOT NULL DEFAULT 1,
  verification_status text NOT NULL DEFAULT 'draft'
    CHECK (verification_status IN ('draft', 'practice_draft', 'verified', 'archived')),
  source_title text,
  source_url text,
  notice_date date,
  effective_cycle text,
  stage text NOT NULL DEFAULT 'Stage I',
  last_verified_date date,
  duration_min int NOT NULL DEFAULT 60 CHECK (duration_min > 0),
  sectional_timing boolean NOT NULL DEFAULT false,
  sectional_lock boolean NOT NULL DEFAULT false,
  language_policy text NOT NULL DEFAULT 'section_specific'
    CHECK (language_policy IN ('bilingual', 'english_only', 'hindi_only', 'section_specific')),
  answered_marked_counts_as_attempted boolean NOT NULL DEFAULT true,
  positive_num int NOT NULL DEFAULT 1 CHECK (positive_num > 0),
  positive_den int NOT NULL DEFAULT 1 CHECK (positive_den > 0),
  negative_num int NOT NULL DEFAULT 0 CHECK (negative_num >= 0),
  negative_den int NOT NULL DEFAULT 1 CHECK (negative_den > 0),
  section_counts jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes_en text NOT NULL DEFAULT '',
  notes_hi text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, version)
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id text PRIMARY KEY,
  name_en text NOT NULL,
  name_hi text NOT NULL,
  aliases text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id text NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name_en text NOT NULL,
  name_hi text NOT NULL DEFAULT '',
  UNIQUE (subject_id, slug)
);

-- 3. Questions, Immutable Question Versions, and Restricted Answer Keys
CREATE TABLE IF NOT EXISTS public.questions (
  id text PRIMARY KEY,
  subject_pool text NOT NULL REFERENCES public.subjects(id),
  topic text NOT NULL DEFAULT 'general',
  difficulty text NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type text NOT NULL DEFAULT 'single_mcq' CHECK (question_type IN ('single_mcq')),
  origin text NOT NULL DEFAULT 'original_practice'
    CHECK (origin IN ('original_practice', 'verified_pyq', 'user_authored', 'legacy_migrated')),
  source_title text,
  source_url text,
  review_status text NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived')),
  tags text[] NOT NULL DEFAULT '{}',
  current_version int NOT NULL DEFAULT 1,
  current_affairs_expires_at date,
  fact_checked_at date,
  deleted_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Public-facing stem & options (NO correct_index or explanations here!)
CREATE TABLE IF NOT EXISTS public.question_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  version int NOT NULL,
  question_en text NOT NULL,
  question_hi text NOT NULL,
  options_en jsonb NOT NULL CHECK (jsonb_array_length(options_en) = 4),
  options_hi jsonb NOT NULL CHECK (jsonb_array_length(options_hi) = 4),
  passage_en text,
  passage_hi text,
  media_url text,
  edited_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, version)
);

-- Strictly restricted table for answer keys & explanations
CREATE TABLE IF NOT EXISTS private_assessment.answer_keys (
  question_version_id uuid PRIMARY KEY REFERENCES public.question_versions(id) ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_index int NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation_en text,
  explanation_hi text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_question_mapping (
  exam_version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
  subject_id text NOT NULL REFERENCES public.subjects(id),
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  PRIMARY KEY (exam_version_id, subject_id, question_id)
);

-- 4. Test Series, Tests, Versioned Blueprints & Section Quotas
CREATE TABLE IF NOT EXISTS public.test_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  exam_id text REFERENCES public.exams(id) ON DELETE SET NULL,
  title_en text NOT NULL,
  title_hi text NOT NULL,
  description_en text NOT NULL DEFAULT '',
  description_hi text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  series_id uuid REFERENCES public.test_series(id) ON DELETE SET NULL,
  exam_version_id uuid REFERENCES public.exam_versions(id) ON DELETE SET NULL,
  title_en text NOT NULL,
  title_hi text NOT NULL,
  mode text NOT NULL DEFAULT 'full_mock'
    CHECK (mode IN ('full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq', 'custom_shared')),
  is_fixed boolean NOT NULL DEFAULT true,
  is_ranked_eligible boolean NOT NULL DEFAULT true,
  is_public boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'approved', 'published', 'archived')),
  current_version int NOT NULL DEFAULT 1,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.test_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  version int NOT NULL DEFAULT 1,
  duration_min int NOT NULL CHECK (duration_min >= 0),
  positive_num int NOT NULL DEFAULT 1 CHECK (positive_num > 0),
  positive_den int NOT NULL DEFAULT 1 CHECK (positive_den > 0),
  negative_num int NOT NULL DEFAULT 0 CHECK (negative_num >= 0),
  negative_den int NOT NULL DEFAULT 1 CHECK (negative_den > 0),
  sectional_timing boolean NOT NULL DEFAULT false,
  sectional_lock boolean NOT NULL DEFAULT false,
  answered_marked_counts_as_attempted boolean NOT NULL DEFAULT true,
  allow_learning_mode boolean NOT NULL DEFAULT false,
  shuffle_options boolean NOT NULL DEFAULT false,
  instructions_en text NOT NULL DEFAULT '',
  instructions_hi text NOT NULL DEFAULT '',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (test_id, version)
);

CREATE TABLE IF NOT EXISTS public.test_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_version_id uuid NOT NULL REFERENCES public.test_versions(id) ON DELETE CASCADE,
  subject_id text NOT NULL REFERENCES public.subjects(id),
  title_en text NOT NULL,
  title_hi text NOT NULL,
  sort_order int NOT NULL,
  required_count int NOT NULL CHECK (required_count > 0),
  duration_min int,
  language_policy text NOT NULL DEFAULT 'bilingual'
    CHECK (language_policy IN ('bilingual', 'english_only', 'hindi_only'))
);

CREATE TABLE IF NOT EXISTS public.test_question_mapping (
  test_version_id uuid NOT NULL REFERENCES public.test_versions(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.test_sections(id) ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES public.questions(id),
  question_version_id uuid NOT NULL REFERENCES public.question_versions(id),
  sort_order int NOT NULL,
  PRIMARY KEY (test_version_id, sort_order),
  UNIQUE (test_version_id, question_id)
);

-- 5. Guest Sessions, Attempts, Attempt Items, Responses & Results
CREATE TABLE IF NOT EXISTS public.guest_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  daily_attempts_count int NOT NULL DEFAULT 0,
  window_date date NOT NULL DEFAULT CURRENT_DATE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid REFERENCES public.tests(id),
  test_version_id uuid REFERENCES public.test_versions(id),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  guest_session_id uuid REFERENCES public.guest_sessions(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'full_mock',
  title_snapshot text NOT NULL,
  is_timed boolean NOT NULL DEFAULT true,
  is_ranked_eligible boolean NOT NULL DEFAULT false,
  is_first_attempt_for_version boolean NOT NULL DEFAULT false,
  sectional_lock boolean NOT NULL DEFAULT false,
  answered_marked_counts_as_attempted boolean NOT NULL DEFAULT true,
  positive_num int NOT NULL DEFAULT 1,
  positive_den int NOT NULL DEFAULT 1,
  negative_num int NOT NULL DEFAULT 0,
  negative_den int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired')),
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz,
  submitted_at timestamptz,
  active_section_index int NOT NULL DEFAULT 0,
  active_question_index int NOT NULL DEFAULT 0,
  active_lang text NOT NULL DEFAULT 'en' CHECK (active_lang IN ('en', 'hi')),
  sync_seq bigint NOT NULL DEFAULT 0,
  auto_submitted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((user_id IS NOT NULL) OR (guest_session_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.attempt_items (
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  sort_order int NOT NULL CHECK (sort_order >= 0),
  section_id text NOT NULL,
  section_index int NOT NULL DEFAULT 0,
  section_title_en text NOT NULL,
  section_title_hi text NOT NULL,
  language_policy text NOT NULL DEFAULT 'bilingual',
  question_id text NOT NULL REFERENCES public.questions(id),
  question_version_id uuid NOT NULL REFERENCES public.question_versions(id),
  option_permutation int[] NOT NULL DEFAULT ARRAY[0, 1, 2, 3],
  PRIMARY KEY (attempt_id, sort_order),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.responses (
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_index int NOT NULL CHECK (question_index >= 0),
  question_id text NOT NULL,
  draft_index int CHECK (draft_index IS NULL OR draft_index BETWEEN 0 AND 3),
  saved_index int CHECK (saved_index IS NULL OR saved_index BETWEEN 0 AND 3),
  is_marked boolean NOT NULL DEFAULT false,
  is_visited boolean NOT NULL DEFAULT false,
  time_spent_ms int NOT NULL DEFAULT 0 CHECK (time_spent_ms >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, question_index)
);

CREATE TABLE IF NOT EXISTS public.attempt_results (
  attempt_id uuid PRIMARY KEY REFERENCES public.attempts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  test_version_id uuid REFERENCES public.test_versions(id),
  is_ranked_eligible boolean NOT NULL DEFAULT false,
  score_num int NOT NULL,
  score_den int NOT NULL,
  max_score_num int NOT NULL,
  max_score_den int NOT NULL,
  positive_num int NOT NULL,
  positive_den int NOT NULL,
  negative_deducted_num int NOT NULL,
  negative_deducted_den int NOT NULL,
  attempted_count int NOT NULL,
  correct_count int NOT NULL,
  wrong_count int NOT NULL,
  skipped_count int NOT NULL,
  accuracy_pct numeric(6, 2),
  total_time_ms bigint NOT NULL DEFAULT 0,
  section_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  topic_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  difficulty_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  weak_topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  computed_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Bookmarks, Issue Reports, Study Resources, Review Events, Audit Logs & Rate Limits
CREATE TABLE IF NOT EXISTS public.bookmarks (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.issue_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  question_id text REFERENCES public.questions(id) ON DELETE SET NULL,
  attempt_id uuid REFERENCES public.attempts(id) ON DELETE SET NULL,
  reason text NOT NULL,
  notes text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  resolution_note text,
  resolved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('notes', 'pyq', 'syllabus', 'current_affairs', 'formula')),
  exam_id text REFERENCES public.exams(id) ON DELETE SET NULL,
  subject_id text REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic_slug text,
  title_en text NOT NULL,
  title_hi text NOT NULL DEFAULT '',
  summary_en text NOT NULL DEFAULT '',
  summary_hi text NOT NULL DEFAULT '',
  body_en text NOT NULL DEFAULT '',
  body_hi text NOT NULL DEFAULT '',
  source_title text,
  source_url text,
  expires_at date,
  fact_checked_at date,
  review_status text NOT NULL DEFAULT 'draft'
    CHECK (review_status IN ('draft', 'pending_review', 'approved', 'published', 'archived')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  from_status text,
  to_status text NOT NULL,
  reviewer_id uuid REFERENCES auth.users(id),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  actor_role text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  summary text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  hits int NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for pagination, leaderboards, and attempt lookups
CREATE INDEX IF NOT EXISTS idx_questions_pool_status ON public.questions(subject_pool, review_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_questions_topic ON public.questions(topic);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON public.attempts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_version_ranked ON public.attempts(test_version_id, status) WHERE is_ranked_eligible = true;
CREATE INDEX IF NOT EXISTS idx_attempt_results_rank ON public.attempt_results(test_version_id, is_ranked_eligible, score_num, score_den);
CREATE INDEX IF NOT EXISTS idx_tests_slug ON public.tests(slug);
CREATE INDEX IF NOT EXISTS idx_resources_kind_status ON public.resources(kind, review_status);

-- === supabase/migrations/002_rls_and_grants.sql ===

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

-- === supabase/migrations/003_rpcs.sql ===

-- Mock Setu 3.0 — Migration 003: Hardened SECURITY DEFINER RPCs
-- Covers: guest sessions, attempt lifecycle, deadline & section-lock enforcement,
-- atomic exact-rational scoring, review & rank privacy, publishing quotas, CMS & user data rights.

CREATE OR REPLACE FUNCTION public.gcd_int(a int, b int)
RETURNS int
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  x int := abs(a);
  y int := abs(b);
  t int;
BEGIN
  WHILE y <> 0 LOOP
    t := y;
    y := x % y;
    x := t;
  END LOOP;
  RETURN GREATEST(x, 1);
END;
$$;

-- Helper: resolve guest_session_id from raw guest token using SHA-256
CREATE OR REPLACE FUNCTION private_assessment.resolve_guest_session(p_guest_token text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
  SELECT gs.id
  FROM public.guest_sessions gs
  WHERE p_guest_token IS NOT NULL
    AND length(p_guest_token) >= 24
    AND gs.token_hash = encode(digest(p_guest_token, 'sha256'), 'hex')
    AND gs.expires_at > now();
$$;

-- Helper: rate-limit check
CREATE OR REPLACE FUNCTION private_assessment.check_rate_limit(p_key text, p_max_hits int, p_window_sec int)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_row public.rate_limits;
BEGIN
  INSERT INTO public.rate_limits(key, hits, window_started_at)
  VALUES (p_key, 1, now())
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE
      WHEN rate_limits.window_started_at < now() - make_interval(secs => p_window_sec) THEN 1
      ELSE rate_limits.hits + 1
    END,
    window_started_at = CASE
      WHEN rate_limits.window_started_at < now() - make_interval(secs => p_window_sec) THEN now()
      ELSE rate_limits.window_started_at
    END
  RETURNING * INTO v_row;

  RETURN v_row.hits <= p_max_hits;
END;
$$;

-- 1. Issue / validate server-authorized guest session
CREATE OR REPLACE FUNCTION public.register_guest_session(p_raw_token text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_token text;
  v_hash text;
  v_id uuid;
BEGIN
  IF p_raw_token IS NOT NULL AND length(p_raw_token) >= 24 THEN
    v_id := private_assessment.resolve_guest_session(p_raw_token);
    IF v_id IS NOT NULL THEN
      RETURN jsonb_build_object('guest_token', p_raw_token, 'session_id', v_id);
    END IF;
  END IF;

  IF NOT private_assessment.check_rate_limit('guest_issue:' || COALESCE(inet_client_addr()::text, 'local'), 30, 3600) THEN
    RAISE EXCEPTION 'RATE_LIMIT: Too many guest session requests';
  END IF;

  v_token := encode(gen_random_bytes(24), 'hex');
  v_hash := encode(digest(v_token, 'sha256'), 'hex');
  INSERT INTO public.guest_sessions(token_hash) VALUES (v_hash) RETURNING id INTO v_id;

  RETURN jsonb_build_object('guest_token', v_token, 'session_id', v_id);
END;
$$;

-- 2. Start Attempt (Published fixed test OR validated custom/practice attempt; NEVER exposes answer keys)
CREATE OR REPLACE FUNCTION public.start_attempt(
  p_test_slug text DEFAULT NULL,
  p_mode text DEFAULT 'full_mock',
  p_custom_config jsonb DEFAULT NULL,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := NULL;
  v_test public.tests;
  v_tv public.test_versions;
  v_attempt_id uuid;
  v_started timestamptz := now();
  v_deadline timestamptz;
  v_is_timed boolean := true;
  v_is_ranked boolean := false;
  v_is_first boolean := false;
  v_title text;
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_sec_lock boolean := false;
  v_am_counts boolean := true;
  v_items jsonb := '[]'::jsonb;
  v_custom_pools text[];
  v_custom_count int;
  v_custom_dur int;
  v_custom_diff text;
  v_sec_idx int := 0;
BEGIN
  IF v_uid IS NULL THEN
    v_guest_id := private_assessment.resolve_guest_session(p_guest_token);
    IF v_guest_id IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED: Sign in or initialize a valid guest session';
    END IF;
    IF NOT private_assessment.check_rate_limit('guest_start:' || v_guest_id::text, 15, 86400) THEN
      RAISE EXCEPTION 'QUOTA_EXCEEDED: Daily guest attempt limit reached';
    END IF;
  ELSE
    IF NOT private_assessment.check_rate_limit('user_start:' || v_uid::text, 60, 3600) THEN
      RAISE EXCEPTION 'RATE_LIMIT: Too many test starts per hour';
    END IF;
  END IF;

  IF p_test_slug IS NOT NULL AND p_test_slug <> '' THEN
    SELECT * INTO v_test FROM public.tests WHERE slug = p_test_slug AND status = 'published';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test not found';
    END IF;

    SELECT * INTO v_tv FROM public.test_versions
    WHERE test_id = v_test.id AND version = v_test.current_version;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test version missing';
    END IF;

    v_title := v_test.title_en;
    v_pos_num := v_tv.positive_num;
    v_pos_den := v_tv.positive_den;
    v_neg_num := v_tv.negative_num;
    v_neg_den := v_tv.negative_den;
    v_sec_lock := v_tv.sectional_lock;
    v_am_counts := v_tv.answered_marked_counts_as_attempted;
    v_is_timed := (p_mode <> 'untimed_learning') AND (v_tv.duration_min > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_tv.duration_min);
    END IF;

    -- Ranked leaderboard eligibility: signed-in user, fixed test, timed, not learning mode, and first attempt on this version
    IF v_uid IS NOT NULL AND v_test.is_fixed AND v_test.is_ranked_eligible AND v_is_timed AND p_mode <> 'untimed_learning' THEN
      v_is_first := NOT EXISTS (
        SELECT 1 FROM public.attempts a
        WHERE a.user_id = v_uid AND a.test_version_id = v_tv.id
      );
      v_is_ranked := v_is_first;
    END IF;

    INSERT INTO public.attempts(
      test_id, test_version_id, user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_test.id, v_tv.id, v_uid, v_guest_id,
      CASE WHEN p_mode = 'untimed_learning' AND v_tv.allow_learning_mode THEN 'untimed_learning' ELSE v_test.mode END,
      v_title, v_is_timed, v_is_ranked, v_is_first, v_sec_lock, v_am_counts,
      v_pos_num, v_pos_den, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    -- Freeze mapped items with deterministic/random option permutation if enabled
    INSERT INTO public.attempt_items(
      attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
      language_policy, question_id, question_version_id, option_permutation
    )
    SELECT
      v_attempt_id,
      tqm.sort_order,
      ts.subject_id,
      ts.sort_order,
      ts.title_en,
      ts.title_hi,
      ts.language_policy,
      tqm.question_id,
      tqm.question_version_id,
      CASE
        WHEN v_tv.shuffle_options THEN (SELECT array_agg(x ORDER BY random()) FROM unnest(ARRAY[0, 1, 2, 3]) AS x)
        ELSE ARRAY[0, 1, 2, 3]
      END
    FROM public.test_question_mapping tqm
    JOIN public.test_sections ts ON ts.id = tqm.section_id
    WHERE tqm.test_version_id = v_tv.id
    ORDER BY tqm.sort_order;

  ELSE
    -- Custom / Practice generation from PUBLISHED questions ONLY (deduplicated)
    IF p_custom_config IS NULL THEN
      RAISE EXCEPTION 'BAD_REQUEST: Either p_test_slug or p_custom_config required';
    END IF;

    v_custom_pools := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_custom_config->'subjectPools', '["quant","reasoning","ga"]'::jsonb)));
    v_custom_count := LEAST(GREATEST(COALESCE((p_custom_config->>'count')::int, 10), 1), 100);
    v_custom_dur := GREATEST(COALESCE((p_custom_config->>'durationMin')::int, 15), 0);
    v_custom_diff := NULLIF(COALESCE(p_custom_config->>'difficulty', 'all'), 'all');
    v_is_timed := (p_mode <> 'untimed_learning') AND (v_custom_dur > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_custom_dur);
    END IF;
    v_pos_num := GREATEST(COALESCE((p_custom_config->>'positiveNum')::int, 1), 1);
    v_neg_num := GREATEST(COALESCE((p_custom_config->>'negativeNum')::int, 0), 0);
    v_neg_den := GREATEST(COALESCE((p_custom_config->>'negativeDen')::int, 1), 1);
    v_title := COALESCE(NULLIF(trim(p_custom_config->>'title'), ''), 'Custom Practice Set');

    INSERT INTO public.attempts(
      user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_uid, v_guest_id, p_mode, v_title,
      v_is_timed, false, false, false, true,
      v_pos_num, 1, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    WITH picked AS (
      SELECT DISTINCT ON (q.id)
        q.id AS question_id,
        q.subject_pool,
        qv.id AS question_version_id,
        s.name_en AS sec_en,
        s.name_hi AS sec_hi,
        CASE WHEN q.subject_pool = 'english' THEN 'english_only' ELSE 'bilingual' END AS lang_policy
      FROM public.questions q
      JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
      JOIN public.subjects s ON s.id = q.subject_pool
      WHERE q.deleted_at IS NULL
        AND q.review_status = 'published'
        AND q.subject_pool = ANY(v_custom_pools)
        AND (v_custom_diff IS NULL OR q.difficulty = v_custom_diff)
      ORDER BY q.id, random()
    ),
    limited AS (
      SELECT
        *,
        (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
        (row_number() OVER (ORDER BY subject_pool, random()) - 1)::int AS ord
      FROM picked
      LIMIT v_custom_count
    )
    INSERT INTO public.attempt_items(
      attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
      language_policy, question_id, question_version_id, option_permutation
    )
    SELECT
      v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
    FROM limited;

    IF NOT EXISTS (SELECT 1 FROM public.attempt_items WHERE attempt_id = v_attempt_id) THEN
      DELETE FROM public.attempts WHERE id = v_attempt_id;
      RAISE EXCEPTION 'NO_PUBLISHED_QUESTIONS: No published questions match your filter criteria';
    END IF;
  END IF;

  RETURN public.get_attempt_questions(v_attempt_id, p_guest_token);
END;
$$;

-- 3. Get Attempt Questions (strictly omits correct_index & explanations)
CREATE OR REPLACE FUNCTION public.get_attempt_questions(
  p_attempt_id uuid,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := private_assessment.resolve_guest_session(p_guest_token);
  v_attempt public.attempts;
  v_items jsonb;
  v_responses jsonb;
BEGIN
  SELECT * INTO v_attempt FROM public.attempts WHERE id = p_attempt_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Attempt not found';
  END IF;

  IF (v_attempt.user_id IS NOT NULL AND v_attempt.user_id IS DISTINCT FROM v_uid)
     OR (v_attempt.user_id IS NULL AND v_attempt.guest_session_id IS DISTINCT FROM v_guest_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Attempt ownership mismatch';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'sort_order', ai.sort_order,
      'section_id', ai.section_id,
      'section_index', ai.section_index,
      'section_title_en', ai.section_title_en,
      'section_title_hi', ai.section_title_hi,
      'language_policy', ai.language_policy,
      'question_id', ai.question_id,
      'topic', q.topic,
      'difficulty', q.difficulty,
      'question_en', qv.question_en,
      'question_hi', qv.question_hi,
      'passage_en', qv.passage_en,
      'passage_hi', qv.passage_hi,
      'media_url', qv.media_url,
      'options_en', jsonb_build_array(
        qv.options_en->(ai.option_permutation[1]),
        qv.options_en->(ai.option_permutation[2]),
        qv.options_en->(ai.option_permutation[3]),
        qv.options_en->(ai.option_permutation[4])
      ),
      'options_hi', jsonb_build_array(
        qv.options_hi->(ai.option_permutation[1]),
        qv.options_hi->(ai.option_permutation[2]),
        qv.options_hi->(ai.option_permutation[3]),
        qv.options_hi->(ai.option_permutation[4])
      )
    ) ORDER BY ai.sort_order
  ), '[]'::jsonb) INTO v_items
  FROM public.attempt_items ai
  JOIN public.question_versions qv ON qv.id = ai.question_version_id
  JOIN public.questions q ON q.id = ai.question_id
  WHERE ai.attempt_id = p_attempt_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.question_index), '[]'::jsonb)
  INTO v_responses
  FROM public.responses r
  WHERE r.attempt_id = p_attempt_id;

  RETURN jsonb_build_object(
    'server_now', now(),
    'attempt', to_jsonb(v_attempt),
    'items', v_items,
    'responses', v_responses
  );
END;
$$;

-- 4. Save Responses (enforces ownership, active status, server deadline, sectional lock & optimistic sequence)
CREATE OR REPLACE FUNCTION public.save_responses(
  p_attempt_id uuid,
  p_responses jsonb,
  p_active_section_index int DEFAULT NULL,
  p_active_question_index int DEFAULT NULL,
  p_active_lang text DEFAULT NULL,
  p_sync_seq bigint DEFAULT NULL,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := private_assessment.resolve_guest_session(p_guest_token);
  v_attempt public.attempts;
  v_rec jsonb;
  v_q_idx int;
  v_item_sec int;
  v_q_id text;
BEGIN
  SELECT * INTO v_attempt FROM public.attempts WHERE id = p_attempt_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Attempt not found';
  END IF;

  IF (v_attempt.user_id IS NOT NULL AND v_attempt.user_id IS DISTINCT FROM v_uid)
     OR (v_attempt.user_id IS NULL AND v_attempt.guest_session_id IS DISTINCT FROM v_guest_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Attempt ownership mismatch';
  END IF;

  IF v_attempt.status <> 'in_progress' THEN
    RAISE EXCEPTION 'ALREADY_FINALIZED: Attempt has already been submitted';
  END IF;

  IF v_attempt.is_timed AND v_attempt.deadline_at IS NOT NULL AND now() > v_attempt.deadline_at THEN
    RAISE EXCEPTION 'DEADLINE_EXPIRED: Server deadline has passed';
  END IF;

  IF p_sync_seq IS NOT NULL AND p_sync_seq < v_attempt.sync_seq THEN
    RAISE EXCEPTION 'STALE_SYNC_SEQ: Conflict detected with newer state';
  END IF;

  FOR v_rec IN SELECT * FROM jsonb_array_elements(COALESCE(p_responses, '[]'::jsonb)) LOOP
    v_q_idx := (v_rec->>'question_index')::int;
    SELECT section_index, question_id INTO v_item_sec, v_q_id
    FROM public.attempt_items
    WHERE attempt_id = p_attempt_id AND sort_order = v_q_idx;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'INVALID_ITEM: Question index % not part of attempt', v_q_idx;
    END IF;

    IF v_attempt.sectional_lock AND v_item_sec <> v_attempt.active_section_index THEN
      RAISE EXCEPTION 'SECTION_LOCKED: Cannot mutate responses outside active locked section';
    END IF;

    INSERT INTO public.responses(
      attempt_id, question_index, question_id, draft_index, saved_index, is_marked, is_visited, time_spent_ms, updated_at
    ) VALUES (
      p_attempt_id,
      v_q_idx,
      v_q_id,
      NULLIF(v_rec->>'draft_index', '')::int,
      NULLIF(v_rec->>'saved_index', '')::int,
      COALESCE((v_rec->>'is_marked')::boolean, false),
      COALESCE((v_rec->>'is_visited')::boolean, true),
      GREATEST(COALESCE((v_rec->>'time_spent_ms')::int, 0), 0),
      now()
    )
    ON CONFLICT (attempt_id, question_index) DO UPDATE SET
      draft_index = EXCLUDED.draft_index,
      saved_index = EXCLUDED.saved_index,
      is_marked = EXCLUDED.is_marked,
      is_visited = EXCLUDED.is_visited,
      time_spent_ms = GREATEST(responses.time_spent_ms, EXCLUDED.time_spent_ms),
      updated_at = now();
  END LOOP;

  UPDATE public.attempts
  SET
    active_section_index = COALESCE(p_active_section_index, active_section_index),
    active_question_index = COALESCE(p_active_question_index, active_question_index),
    active_lang = COALESCE(p_active_lang, active_lang),
    sync_seq = v_attempt.sync_seq + 1
  WHERE id = p_attempt_id
  RETURNING * INTO v_attempt;

  RETURN jsonb_build_object('ok', true, 'sync_seq', v_attempt.sync_seq, 'server_now', now());
END;
$$;

-- 5. Finalize Attempt (Atomic FOR UPDATE lock, exact rational arithmetic, idempotent double-submit safety)
CREATE OR REPLACE FUNCTION public.finalize_attempt(
  p_attempt_id uuid,
  p_auto_submitted boolean DEFAULT false,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := private_assessment.resolve_guest_session(p_guest_token);
  v_attempt public.attempts;
  v_existing_res public.attempt_results;
  v_pos_earned_num int := 0;
  v_pos_earned_den int := 1;
  v_neg_ded_num int := 0;
  v_neg_ded_den int := 1;
  v_score_num int := 0;
  v_score_den int := 1;
  v_max_num int := 0;
  v_max_den int := 1;
  v_attempted int := 0;
  v_correct int := 0;
  v_wrong int := 0;
  v_skipped int := 0;
  v_total_ms bigint := 0;
  v_g int;
  v_row record;
  v_chosen_orig int;
  v_acc numeric(6, 2);
  v_sec_json jsonb;
  v_topic_json jsonb;
  v_diff_json jsonb;
  v_weak_json jsonb;
BEGIN
  SELECT * INTO v_attempt FROM public.attempts WHERE id = p_attempt_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Attempt not found';
  END IF;

  IF (v_attempt.user_id IS NOT NULL AND v_attempt.user_id IS DISTINCT FROM v_uid)
     OR (v_attempt.user_id IS NULL AND v_attempt.guest_session_id IS DISTINCT FROM v_guest_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Attempt ownership mismatch';
  END IF;

  -- Idempotency: if already submitted, return immutable stored result
  IF v_attempt.status = 'submitted' THEN
    SELECT * INTO v_existing_res FROM public.attempt_results WHERE attempt_id = p_attempt_id;
    RETURN jsonb_build_object('attempt', to_jsonb(v_attempt), 'result', to_jsonb(v_existing_res));
  END IF;

  -- Score every frozen item against private_assessment.answer_keys
  FOR v_row IN
    SELECT
      ai.sort_order,
      ai.section_id,
      ai.section_title_en,
      ai.section_title_hi,
      ai.option_permutation,
      q.topic,
      q.difficulty,
      ak.correct_index AS orig_correct_index,
      r.saved_index,
      COALESCE(r.is_marked, false) AS is_marked,
      COALESCE(r.time_spent_ms, 0) AS time_spent_ms
    FROM public.attempt_items ai
    JOIN public.questions q ON q.id = ai.question_id
    JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
    LEFT JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
    WHERE ai.attempt_id = p_attempt_id
    ORDER BY ai.sort_order
  LOOP
    v_total_ms := v_total_ms + v_row.time_spent_ms;

    v_max_num := v_max_num * v_attempt.positive_den + v_attempt.positive_num * v_max_den;
    v_max_den := v_max_den * v_attempt.positive_den;
    v_g := public.gcd_int(v_max_num, v_max_den);
    v_max_num := v_max_num / v_g;
    v_max_den := v_max_den / v_g;

    IF v_row.saved_index IS NULL OR (v_row.is_marked AND NOT v_attempt.answered_marked_counts_as_attempted) THEN
      v_skipped := v_skipped + 1;
    ELSE
      v_attempted := v_attempted + 1;
      v_chosen_orig := v_row.option_permutation[v_row.saved_index + 1];
      IF v_chosen_orig = v_row.orig_correct_index THEN
        v_correct := v_correct + 1;
        v_pos_earned_num := v_pos_earned_num * v_attempt.positive_den + v_attempt.positive_num * v_pos_earned_den;
        v_pos_earned_den := v_pos_earned_den * v_attempt.positive_den;
        v_g := public.gcd_int(v_pos_earned_num, v_pos_earned_den);
        v_pos_earned_num := v_pos_earned_num / v_g;
        v_pos_earned_den := v_pos_earned_den / v_g;
      ELSE
        v_wrong := v_wrong + 1;
        v_neg_ded_num := v_neg_ded_num * v_attempt.negative_den + v_attempt.negative_num * v_neg_ded_den;
        v_neg_ded_den := v_neg_ded_den * v_attempt.negative_den;
        v_g := public.gcd_int(v_neg_ded_num, v_neg_ded_den);
        v_neg_ded_num := v_neg_ded_num / v_g;
        v_neg_ded_den := v_neg_ded_den / v_g;
      END IF;
    END IF;
  END LOOP;

  v_score_num := v_pos_earned_num * v_neg_ded_den - v_neg_ded_num * v_pos_earned_den;
  v_score_den := v_pos_earned_den * v_neg_ded_den;
  v_g := public.gcd_int(v_score_num, v_score_den);
  v_score_num := v_score_num / v_g;
  v_score_den := v_score_den / v_g;

  IF v_attempted > 0 THEN
    v_acc := ROUND((v_correct::numeric / v_attempted::numeric) * 100, 2);
  ELSE
    v_acc := NULL;
  END IF;

  -- Compute analytical breakdowns directly from frozen items + responses
  WITH per_item AS (
    SELECT
      ai.section_id,
      ai.section_title_en,
      ai.section_title_hi,
      q.topic,
      q.difficulty,
      COALESCE(r.time_spent_ms, 0) AS time_spent_ms,
      CASE
        WHEN r.saved_index IS NULL OR (COALESCE(r.is_marked, false) AND NOT v_attempt.answered_marked_counts_as_attempted) THEN 'skipped'
        WHEN ai.option_permutation[r.saved_index + 1] = ak.correct_index THEN 'correct'
        ELSE 'wrong'
      END AS outcome
    FROM public.attempt_items ai
    JOIN public.questions q ON q.id = ai.question_id
    JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
    LEFT JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
    WHERE ai.attempt_id = p_attempt_id
  )
  SELECT
    COALESCE((
      SELECT jsonb_agg(s) FROM (
        SELECT jsonb_build_object(
          'section_id', section_id,
          'title_en', MAX(section_title_en),
          'title_hi', MAX(section_title_hi),
          'total', COUNT(*),
          'correct', COUNT(*) FILTER (WHERE outcome = 'correct'),
          'wrong', COUNT(*) FILTER (WHERE outcome = 'wrong'),
          'skipped', COUNT(*) FILTER (WHERE outcome = 'skipped'),
          'time_ms', SUM(time_spent_ms)
        ) AS s FROM per_item GROUP BY section_id
      ) sec_sub
    ), '[]'::jsonb),
    COALESCE((
      SELECT jsonb_agg(tp) FROM (
        SELECT jsonb_build_object(
          'topic', topic,
          'total', COUNT(*),
          'correct', COUNT(*) FILTER (WHERE outcome = 'correct'),
          'wrong', COUNT(*) FILTER (WHERE outcome = 'wrong'),
          'skipped', COUNT(*) FILTER (WHERE outcome = 'skipped'),
          'time_ms', SUM(time_spent_ms)
        ) AS tp FROM per_item GROUP BY topic
      ) top_sub
    ), '[]'::jsonb),
    COALESCE((
      SELECT jsonb_agg(df) FROM (
        SELECT jsonb_build_object(
          'difficulty', difficulty,
          'total', COUNT(*),
          'correct', COUNT(*) FILTER (WHERE outcome = 'correct'),
          'wrong', COUNT(*) FILTER (WHERE outcome = 'wrong'),
          'skipped', COUNT(*) FILTER (WHERE outcome = 'skipped')
        ) AS df FROM per_item GROUP BY difficulty
      ) diff_sub
    ), '[]'::jsonb),
    COALESCE((
      SELECT jsonb_agg(w) FROM (
        SELECT jsonb_build_object(
          'topic', topic,
          'wrong', COUNT(*) FILTER (WHERE outcome = 'wrong'),
          'attempted', COUNT(*) FILTER (WHERE outcome <> 'skipped')
        ) AS w
        FROM per_item
        GROUP BY topic
        HAVING COUNT(*) FILTER (WHERE outcome = 'wrong') > 0
        ORDER BY COUNT(*) FILTER (WHERE outcome = 'wrong') DESC
        LIMIT 5
      ) sub
    ), '[]'::jsonb)
  INTO v_sec_json, v_topic_json, v_diff_json, v_weak_json;

  UPDATE public.attempts
  SET
    status = 'submitted',
    submitted_at = now(),
    auto_submitted = p_auto_submitted OR (is_timed AND deadline_at IS NOT NULL AND now() > deadline_at)
  WHERE id = p_attempt_id
  RETURNING * INTO v_attempt;

  INSERT INTO public.attempt_results(
    attempt_id, user_id, test_version_id, is_ranked_eligible,
    score_num, score_den, max_score_num, max_score_den,
    positive_num, positive_den, negative_deducted_num, negative_deducted_den,
    attempted_count, correct_count, wrong_count, skipped_count, accuracy_pct,
    total_time_ms, section_breakdown, topic_breakdown, difficulty_breakdown, weak_topics
  ) VALUES (
    p_attempt_id, v_attempt.user_id, v_attempt.test_version_id, v_attempt.is_ranked_eligible,
    v_score_num, v_score_den, v_max_num, v_max_den,
    v_pos_earned_num, v_pos_earned_den, v_neg_ded_num, v_neg_ded_den,
    v_attempted, v_correct, v_wrong, v_skipped, v_acc,
    v_total_ms, v_sec_json, v_topic_json, v_diff_json, v_weak_json
  ) RETURNING * INTO v_existing_res;

  RETURN jsonb_build_object('attempt', to_jsonb(v_attempt), 'result', to_jsonb(v_existing_res));
END;
$$;

-- 6. Get Result & Get Review (NEVER leaks keys before submission!)
CREATE OR REPLACE FUNCTION public.get_result(
  p_attempt_id uuid,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := private_assessment.resolve_guest_session(p_guest_token);
  v_attempt public.attempts;
  v_res public.attempt_results;
BEGIN
  SELECT * INTO v_attempt FROM public.attempts WHERE id = p_attempt_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Attempt not found';
  END IF;

  IF (v_attempt.user_id IS NOT NULL AND v_attempt.user_id IS DISTINCT FROM v_uid)
     OR (v_attempt.user_id IS NULL AND v_attempt.guest_session_id IS DISTINCT FROM v_guest_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Attempt ownership mismatch';
  END IF;

  IF v_attempt.status <> 'submitted' THEN
    RAISE EXCEPTION 'NOT_SUBMITTED: Attempt must be submitted before viewing results';
  END IF;

  SELECT * INTO v_res FROM public.attempt_results WHERE attempt_id = p_attempt_id;
  RETURN jsonb_build_object('attempt', to_jsonb(v_attempt), 'result', to_jsonb(v_res));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_review(
  p_attempt_id uuid,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := private_assessment.resolve_guest_session(p_guest_token);
  v_attempt public.attempts;
  v_items jsonb;
BEGIN
  SELECT * INTO v_attempt FROM public.attempts WHERE id = p_attempt_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Attempt not found';
  END IF;

  IF (v_attempt.user_id IS NOT NULL AND v_attempt.user_id IS DISTINCT FROM v_uid)
     OR (v_attempt.user_id IS NULL AND v_attempt.guest_session_id IS DISTINCT FROM v_guest_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Attempt ownership mismatch';
  END IF;

  IF v_attempt.status <> 'submitted' THEN
    RAISE EXCEPTION 'FORBIDDEN: Solutions remain locked until attempt is submitted';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'sort_order', ai.sort_order,
      'section_id', ai.section_id,
      'section_title_en', ai.section_title_en,
      'section_title_hi', ai.section_title_hi,
      'language_policy', ai.language_policy,
      'question_id', ai.question_id,
      'topic', q.topic,
      'difficulty', q.difficulty,
      'origin', q.origin,
      'source_title', q.source_title,
      'source_url', q.source_url,
      'question_en', qv.question_en,
      'question_hi', qv.question_hi,
      'options_en', jsonb_build_array(
        qv.options_en->(ai.option_permutation[1]),
        qv.options_en->(ai.option_permutation[2]),
        qv.options_en->(ai.option_permutation[3]),
        qv.options_en->(ai.option_permutation[4])
      ),
      'options_hi', jsonb_build_array(
        qv.options_hi->(ai.option_permutation[1]),
        qv.options_hi->(ai.option_permutation[2]),
        qv.options_hi->(ai.option_permutation[3]),
        qv.options_hi->(ai.option_permutation[4])
      ),
      'chosen_index', r.saved_index,
      'is_marked', COALESCE(r.is_marked, false),
      'time_spent_ms', COALESCE(r.time_spent_ms, 0),
      'correct_index', (
        SELECT idx - 1 FROM generate_subscripts(ai.option_permutation, 1) AS idx
        WHERE ai.option_permutation[idx] = ak.correct_index
        LIMIT 1
      ),
      'explanation_en', ak.explanation_en,
      'explanation_hi', ak.explanation_hi
    ) ORDER BY ai.sort_order
  ), '[]'::jsonb) INTO v_items
  FROM public.attempt_items ai
  JOIN public.questions q ON q.id = ai.question_id
  JOIN public.question_versions qv ON qv.id = ai.question_version_id
  JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
  LEFT JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
  WHERE ai.attempt_id = p_attempt_id;

  RETURN jsonb_build_object('attempt', to_jsonb(v_attempt), 'items', v_items);
END;
$$;

-- 7. Get Rank & Percentile (suppresses tiny cohorts < 10; excludes guests, retakes, and custom variants)
CREATE OR REPLACE FUNCTION public.get_rank(
  p_test_version_id uuid,
  p_attempt_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_cohort_size int;
  v_my_rank int := NULL;
  v_my_pct numeric(5, 1) := NULL;
  v_top_entries jsonb := '[]'::jsonb;
BEGIN
  SELECT COUNT(*) INTO v_cohort_size
  FROM public.attempt_results ar
  WHERE ar.test_version_id = p_test_version_id
    AND ar.is_ranked_eligible = true;

  IF v_cohort_size < 10 THEN
    RETURN jsonb_build_object(
      'eligible_cohort_size', v_cohort_size,
      'suppressed', true,
      'reason', 'Cohort requires at least 10 eligible signed-in first attempts to display rankings.',
      'tie_policy', 'Score descending (equal rank for equal rational score)',
      'percentile_formula', '((cohort_size - rank) / GREATEST(cohort_size - 1, 1)) * 100',
      'computed_at', now()
    );
  END IF;

  WITH ranked AS (
    SELECT
      ar.attempt_id,
      ar.user_id,
      COALESCE(p.display_name, 'Learner') AS display_name,
      ar.score_num,
      ar.score_den,
      ROUND(ar.score_num::numeric / ar.score_den::numeric, 2) AS score_decimal,
      ar.accuracy_pct,
      ar.total_time_ms,
      RANK() OVER (ORDER BY (ar.score_num::numeric / ar.score_den::numeric) DESC) AS rnk
    FROM public.attempt_results ar
    LEFT JOIN public.profiles p ON p.id = ar.user_id
    WHERE ar.test_version_id = p_test_version_id
      AND ar.is_ranked_eligible = true
  )
  SELECT
    (SELECT rnk FROM ranked WHERE attempt_id = p_attempt_id),
    (SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'rank', rnk,
      'display_name', display_name,
      'score', score_decimal,
      'accuracy_pct', accuracy_pct
    ) ORDER BY rnk, total_time_ms), '[]'::jsonb) FROM (SELECT * FROM ranked ORDER BY rnk, total_time_ms LIMIT 20) top20)
  INTO v_my_rank, v_top_entries;

  IF v_my_rank IS NOT NULL THEN
    v_my_pct := ROUND(((v_cohort_size - v_my_rank)::numeric / GREATEST(v_cohort_size - 1, 1)) * 100, 1);
  END IF;

  RETURN jsonb_build_object(
    'eligible_cohort_size', v_cohort_size,
    'suppressed', false,
    'rank', v_my_rank,
    'percentile', v_my_pct,
    'tie_policy', 'Score descending (equal rank for equal rational score)',
    'percentile_formula', '((cohort_size - rank) / (cohort_size - 1)) * 100',
    'top_entries', v_top_entries,
    'computed_at', now()
  );
END;
$$;

-- 8. Staff CMS: Upsert Question (immutable new version + answer key separation + audit)
CREATE OR REPLACE FUNCTION public.upsert_question_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_qid text := trim(COALESCE(p_payload->>'id', ''));
  v_pool text := trim(COALESCE(p_payload->>'subjectPool', ''));
  v_next_ver int := 1;
  v_qv_id uuid;
  v_correct int := (p_payload->>'correctIndex')::int;
  v_status text := COALESCE(NULLIF(trim(p_payload->>'reviewStatus'), ''), 'pending_review');
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  IF v_status NOT IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported reviewStatus %', v_status;
  END IF;

  -- Editors can only create/edit drafts or pending_review items; they cannot self-approve or publish
  IF v_role = 'editor' AND v_status IN ('approved', 'published') THEN
    v_status := 'pending_review';
  ELSIF v_status = 'published' THEN
    -- Even admin/owner new or edited question versions must enter at least approved before explicit publish
    v_status := 'approved';
  END IF;

  IF v_qid = '' OR v_pool = '' OR v_correct IS NULL OR v_correct < 0 OR v_correct > 3 THEN
    RAISE EXCEPTION 'INVALID_QUESTION: Missing required fields or invalid correctIndex';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  SELECT COALESCE(MAX(current_version), 0) + 1 INTO v_next_ver FROM public.questions WHERE id = v_qid;

  INSERT INTO public.questions(
    id, subject_pool, topic, difficulty, origin, source_title, source_url,
    review_status, tags, current_version, created_by, updated_at
  ) VALUES (
    v_qid,
    v_pool,
    COALESCE(NULLIF(trim(p_payload->>'topic'), ''), 'general'),
    COALESCE(NULLIF(p_payload->>'difficulty', ''), 'medium'),
    COALESCE(NULLIF(p_payload->>'origin', ''), 'original_practice'),
    NULLIF(trim(p_payload->>'sourceTitle'), ''),
    NULLIF(trim(p_payload->>'sourceUrl'), ''),
    v_status,
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
    v_next_ver,
    v_uid,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    subject_pool = EXCLUDED.subject_pool,
    topic = EXCLUDED.topic,
    difficulty = EXCLUDED.difficulty,
    origin = EXCLUDED.origin,
    source_title = EXCLUDED.source_title,
    source_url = EXCLUDED.source_url,
    review_status = EXCLUDED.review_status,
    tags = EXCLUDED.tags,
    current_version = v_next_ver,
    updated_at = now();

  INSERT INTO public.question_versions(
    question_id, version, question_en, question_hi, options_en, options_hi, edited_by
  ) VALUES (
    v_qid,
    v_next_ver,
    trim(p_payload->>'question_en'),
    trim(COALESCE(NULLIF(p_payload->>'question_hi', ''), p_payload->>'question_en')),
    p_payload->'options_en',
    COALESCE(p_payload->'options_hi', p_payload->'options_en'),
    v_uid
  ) RETURNING id INTO v_qv_id;

  INSERT INTO private_assessment.answer_keys(
    question_version_id, question_id, correct_index, explanation_en, explanation_hi
  ) VALUES (
    v_qv_id,
    v_qid,
    v_correct,
    NULLIF(trim(p_payload->>'explanation_en'), ''),
    NULLIF(trim(p_payload->>'explanation_hi'), '')
  );

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_question', 'question', v_qid, 'Version ' || v_next_ver || ' (' || v_status || ')');

  RETURN jsonb_build_object('ok', true, 'id', v_qid, 'version', v_next_ver, 'question_version_id', v_qv_id, 'review_status', v_status);
END;
$$;

-- 9. Staff CMS: Publish Test (enforces section quotas & all items reviewed/approved)
CREATE OR REPLACE FUNCTION public.publish_test(p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_test public.tests;
  v_tv public.test_versions;
  v_sec record;
  v_sec_count int := 0;
  v_mapped_count int;
  v_unreviewed_count int;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Reviewer, Admin, or Owner role required to publish';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);
  PERFORM set_config('app.cms_publish_context', 'publish_test', true);

  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test not found';
  END IF;

  SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test version not found';
  END IF;

  SELECT COUNT(*) INTO v_sec_count FROM public.test_sections WHERE test_version_id = v_tv.id;
  IF v_sec_count = 0 THEN
    RAISE EXCEPTION 'QUOTA_MISMATCH: Test version must configure at least one section before publishing';
  END IF;

  FOR v_sec IN SELECT * FROM public.test_sections WHERE test_version_id = v_tv.id LOOP
    SELECT COUNT(*) INTO v_mapped_count
    FROM public.test_question_mapping
    WHERE test_version_id = v_tv.id AND section_id = v_sec.id;

    IF v_mapped_count <> v_sec.required_count THEN
      RAISE EXCEPTION 'QUOTA_MISMATCH: Section % requires % questions but has % mapped',
        v_sec.title_en, v_sec.required_count, v_mapped_count;
    END IF;
  END LOOP;

  SELECT COUNT(*) INTO v_unreviewed_count
  FROM public.test_question_mapping tqm
  JOIN public.questions q ON q.id = tqm.question_id
  WHERE tqm.test_version_id = v_tv.id
    AND (q.deleted_at IS NOT NULL OR q.review_status NOT IN ('approved', 'published'));

  IF v_unreviewed_count > 0 THEN
    RAISE EXCEPTION 'UNREVIEWED_ITEMS: % mapped question(s) are not approved/published', v_unreviewed_count;
  END IF;

  UPDATE public.questions q
  SET review_status = 'published', updated_at = now()
  FROM public.test_question_mapping tqm
  WHERE tqm.test_version_id = v_tv.id AND tqm.question_id = q.id AND q.review_status = 'approved';

  UPDATE public.test_versions SET published_at = now() WHERE id = v_tv.id;
  UPDATE public.tests SET status = 'published', updated_at = now() WHERE id = v_test.id;

  INSERT INTO public.review_events(entity_type, entity_id, from_status, to_status, reviewer_id, notes)
  VALUES ('test', v_test.slug, v_test.status, 'published', v_uid, 'Published after quota and approval verification');

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'publish_test', 'test', v_test.slug, 'Published version ' || v_test.current_version);

  RETURN jsonb_build_object('ok', true, 'slug', v_test.slug, 'status', 'published');
END;
$$;

-- 10. Staff CMS: Transition question review workflow
CREATE OR REPLACE FUNCTION public.transition_question_status(p_question_id text, p_to_status text, p_notes text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_prev text;
BEGIN
  IF p_to_status NOT IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported status %', p_to_status;
  END IF;

  IF p_to_status IN ('approved', 'published', 'archived') THEN
    IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
      RAISE EXCEPTION 'FORBIDDEN: Only reviewer/admin/owner can transition to %', p_to_status;
    END IF;
  ELSIF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT review_status INTO v_prev FROM public.questions WHERE id = p_question_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Question not found';
  END IF;

  IF p_to_status = 'published' AND v_prev NOT IN ('approved', 'published') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Question % must be approved before publishing (current: %)', p_question_id, v_prev;
  END IF;

  IF p_to_status = 'approved' AND v_prev NOT IN ('pending_review', 'in_review', 'approved') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Question % must be pending_review or in_review before approval (current: %)', p_question_id, v_prev;
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  UPDATE public.questions
  SET review_status = p_to_status, updated_at = now()
  WHERE id = p_question_id;

  INSERT INTO public.review_events(entity_type, entity_id, from_status, to_status, reviewer_id, notes)
  VALUES ('question', p_question_id, v_prev, p_to_status, v_uid, p_notes);

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'transition_question', 'question', p_question_id, v_prev || ' -> ' || p_to_status);

  RETURN jsonb_build_object('ok', true, 'id', p_question_id, 'status', p_to_status);
END;
$$;

-- 11. User Data Rights: Export My Data & Delete Account Data
CREATE OR REPLACE FUNCTION public.export_my_data()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  RETURN jsonb_build_object(
    'exported_at', now(),
    'profile', (SELECT to_jsonb(p) FROM public.profiles p WHERE p.id = v_uid),
    'attempts', (SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC), '[]'::jsonb) FROM public.attempts a WHERE a.user_id = v_uid),
    'results', (SELECT COALESCE(jsonb_agg(to_jsonb(ar) ORDER BY ar.computed_at DESC), '[]'::jsonb) FROM public.attempt_results ar WHERE ar.user_id = v_uid),
    'bookmarks', (SELECT COALESCE(jsonb_agg(to_jsonb(b)), '[]'::jsonb) FROM public.bookmarks b WHERE b.user_id = v_uid)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_my_account_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  DELETE FROM public.bookmarks WHERE user_id = v_uid;
  DELETE FROM public.attempts WHERE user_id = v_uid;
  UPDATE public.issue_reports SET user_id = NULL WHERE user_id = v_uid;
  UPDATE public.profiles SET display_name = 'Deleted User', enrolled_exam_ids = '{}', deleted_at = now(), updated_at = now() WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'deleted_at', now());
END;
$$;

-- 12. Submit Issue Report (authenticated or authorized guest)
CREATE OR REPLACE FUNCTION public.submit_issue_report(
  p_question_id text,
  p_attempt_id uuid DEFAULT NULL,
  p_reason text DEFAULT 'answer_key',
  p_notes text DEFAULT '',
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := private_assessment.resolve_guest_session(p_guest_token);
  v_rep_id uuid;
BEGIN
  IF v_uid IS NULL AND v_guest_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF NOT private_assessment.check_rate_limit('issue:' || COALESCE(v_uid::text, v_guest_id::text), 20, 3600) THEN
    RAISE EXCEPTION 'RATE_LIMIT: Too many issue reports';
  END IF;
  INSERT INTO public.issue_reports(user_id, question_id, attempt_id, reason, notes)
  VALUES (v_uid, NULLIF(trim(p_question_id), ''), p_attempt_id, trim(p_reason), trim(COALESCE(p_notes, '')))
  RETURNING id INTO v_rep_id;
  RETURN jsonb_build_object('ok', true, 'id', v_rep_id);
END;
$$;

-- Least-privilege function EXECUTE grants (revoke PUBLIC first on all RPCs!)
REVOKE EXECUTE ON FUNCTION public.submit_issue_report(text, uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_issue_report(text, uuid, text, text, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.delete_my_account_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_my_account_data() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.register_guest_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_guest_session(text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_attempt_questions(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_attempt_questions(uuid, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.save_responses(uuid, jsonb, int, int, text, bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_responses(uuid, jsonb, int, int, text, bigint, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.finalize_attempt(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finalize_attempt(uuid, boolean, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_result(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_result(uuid, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_review(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_review(uuid, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_rank(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_rank(uuid, uuid) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_question_cms(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_question_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.publish_test(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_test(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.transition_question_status(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_question_status(text, text, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.export_my_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.export_my_data() TO authenticated, service_role;

-- === supabase/migrations/004_seed_taxonomy.sql ===

-- Mock Setu 3.0 — Migration 004: Safe Taxonomy Seed (Categories, Subjects & Core Candidate Exams)
-- Contains ZERO fabricated official dates, ZERO cutoffs, ZERO PYQs, and ZERO published placeholder tests.
-- Exams remain private (is_public = false) until actual approved content is reviewed and published.

INSERT INTO public.categories(id, slug, name_en, name_hi, description_en, description_hi, sort_order, is_public) VALUES
  ('ssc', 'ssc', 'SSC Exams', 'SSC परीक्षाएँ', 'Combined Graduate, Higher Secondary, Constable & Selection practice tracks.', 'सीजीएल, सीएचएसएल, जीडी और चयन परीक्षा अभ्यास।', 1, true),
  ('banking', 'banking', 'Banking', 'बैंकिंग', 'Section-timed clerical & officer practice tracks.', 'अनुभागीय समयबद्ध बैंकिंग अभ्यास।', 2, true),
  ('railways', 'railways', 'Railways (RRB)', 'रेलवे (RRB)', 'NTPC, Group D, ALP & Technician practice tracks.', 'रेलवे CBT अभ्यास।', 3, true),
  ('teaching', 'teaching', 'Teaching', 'शिक्षण परीक्षाएँ', 'CTET, UPTET & UP TGT/PGT subject tracks including Home Science.', 'शिक्षण एवं गृह विज्ञान अभ्यास।', 4, true),
  ('state', 'state', 'State Exams', 'राज्य परीक्षाएँ', 'State-level preliminary & recruitment practice.', 'राज्य स्तरीय परीक्षा अभ्यास।', 5, true),
  ('defence', 'defence', 'Defence', 'रक्षा परीक्षाएँ', 'Defence aptitude practice tracks.', 'रक्षा परीक्षा अभ्यास।', 6, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.subjects(id, name_en, name_hi, aliases) VALUES
  ('quant', 'Quantitative Aptitude', 'मात्रात्मक अभिरुचि (गणित)', ARRAY['quantitative_aptitude','mathematics','numerical_ability','math','maths','quant_ssc']),
  ('reasoning', 'General Intelligence & Reasoning', 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति', ARRAY['reasoning_ability','general_intelligence','logical_reasoning']),
  ('ga', 'General Awareness', 'सामान्य जागरूकता / ज्ञान', ARRAY['general_awareness','general_knowledge','gk','gs']),
  ('english', 'English Language', 'अंग्रेज़ी भाषा', ARRAY['english_language','english_comprehension','english_grammar']),
  ('science', 'General Science', 'सामान्य विज्ञान', ARRAY['general_science']),
  ('home_science', 'Home Science', 'गृह विज्ञान', ARRAY['home_science_tgt','up_tgt_home_science'])
ON CONFLICT (id) DO NOTHING;

-- Core 8 preserved exam IDs + candidate taxonomy entries (private by default until published tests exist)
INSERT INTO public.exams(id, slug, category_id, title_en, title_hi, stage, is_legacy_core, is_public) VALUES
  ('ssc_cgl', 'ssc-cgl', 'ssc', 'SSC CGL', 'SSC CGL', 'Tier-I', true, false),
  ('ssc_chsl', 'ssc-chsl', 'ssc', 'SSC CHSL', 'SSC CHSL', 'Tier-I', true, false),
  ('ssc_gd', 'ssc-gd', 'ssc', 'SSC GD Constable', 'SSC GD कॉन्स्टेबल', 'CBE', true, false),
  ('ssc_cpo', 'ssc-cpo', 'ssc', 'SSC CPO', 'SSC CPO', 'Paper-I', true, false),
  ('ibps_po', 'ibps-po', 'banking', 'IBPS PO', 'IBPS PO', 'Prelims', true, false),
  ('sbi_clerk', 'sbi-clerk', 'banking', 'SBI Clerk', 'SBI क्लर्क', 'Prelims', true, false),
  ('rrb_ntpc', 'rrb-ntpc', 'railways', 'RRB NTPC', 'RRB NTPC', 'CBT-1', true, false),
  ('rrb_group_d', 'rrb-group-d', 'railways', 'RRB Group D', 'RRB ग्रुप D', 'CBT', true, false),
  ('up_tgt_home_science', 'up-tgt-home-science', 'teaching', 'UP TGT Home Science', 'UP TGT गृह विज्ञान', 'Written', false, false),
  ('ssc_mts', 'ssc-mts', 'ssc', 'SSC MTS', 'SSC MTS', 'CBE', false, false),
  ('ssc_stenographer', 'ssc-stenographer', 'ssc', 'SSC Stenographer', 'SSC स्टेनोग्राफर', 'CBE', false, false),
  ('ibps_clerk', 'ibps-clerk', 'banking', 'IBPS Clerk / CSA', 'IBPS क्लर्क / CSA', 'Prelims', false, false),
  ('sbi_po', 'sbi-po', 'banking', 'SBI PO', 'SBI PO', 'Prelims', false, false),
  ('rrb_alp', 'rrb-alp', 'railways', 'RRB ALP', 'RRB ALP', 'CBT-1', false, false),
  ('ctet', 'ctet', 'teaching', 'CTET', 'CTET', 'Paper-I / II', false, false),
  ('uptet', 'uptet', 'teaching', 'UPTET', 'UPTET', 'Paper-I / II', false, false),
  ('upsssc_pet', 'upsssc-pet', 'state', 'UPSSSC PET', 'UPSSSC PET', 'Preliminary', false, false),
  ('up_police', 'up-police', 'state', 'UP Police Constable', 'UP पुलिस कॉन्स्टेबल', 'Written', false, false)
ON CONFLICT (id) DO NOTHING;

-- === supabase/migrations/005_workflow_and_cms_rpcs.sql ===

-- Mock Setu 3.0 — Migration 005: Hardened Workflow Triggers, Secure Importer RPCs & Full Admin Test/CMS Workflow RPCs

-- 1. Enforce workflow context on child CMS tables (blocking anon/authenticated direct table mutation even if grants change)
CREATE OR REPLACE FUNCTION private_assessment.enforce_cms_child_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_ctx text := COALESCE(NULLIF(current_setting('app.cms_workflow_context', true), ''), '');
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), '');
BEGIN
  IF v_role IN ('anon', 'authenticated') AND v_ctx <> 'rpc' THEN
    RAISE EXCEPTION 'WORKFLOW_BYPASS_DENIED: Direct table mutation on % is forbidden; use CMS RPCs', TG_TABLE_NAME;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_question_versions_workflow ON public.question_versions;
CREATE TRIGGER trg_enforce_question_versions_workflow
  BEFORE INSERT OR UPDATE OR DELETE ON public.question_versions
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_cms_child_workflow();

DROP TRIGGER IF EXISTS trg_enforce_test_sections_workflow ON public.test_sections;
CREATE TRIGGER trg_enforce_test_sections_workflow
  BEFORE INSERT OR UPDATE OR DELETE ON public.test_sections
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_cms_child_workflow();

DROP TRIGGER IF EXISTS trg_enforce_test_question_mapping_workflow ON public.test_question_mapping;
CREATE TRIGGER trg_enforce_test_question_mapping_workflow
  BEFORE INSERT OR UPDATE OR DELETE ON public.test_question_mapping
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_cms_child_workflow();

-- 2. Service-Role-Only Private Question Importer RPC (eliminates needing PostgREST exposure of private_assessment schema)
CREATE OR REPLACE FUNCTION public.import_question_service(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
  v_qid text := trim(COALESCE(p_payload->>'id', ''));
  v_pool text := trim(COALESCE(p_payload->>'subjectPool', ''));
  v_qen text := trim(COALESCE(p_payload->>'question_en', ''));
  v_qhi text := trim(COALESCE(NULLIF(p_payload->>'question_hi', ''), p_payload->>'question_en', ''));
  v_opts_en jsonb := p_payload->'options_en';
  v_opts_hi jsonb := COALESCE(p_payload->'options_hi', p_payload->'options_en');
  v_correct int := (p_payload->>'correctIndex')::int;
  v_req_status text := COALESCE(NULLIF(trim(p_payload->>'reviewStatus'), ''), 'pending_review');
  v_existing public.questions;
  v_cur_ver public.question_versions;
  v_cur_key private_assessment.answer_keys;
  v_next_ver int := 1;
  v_qv_id uuid;
BEGIN
  IF v_role IN ('anon', 'authenticated') OR v_jwt_role IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'FORBIDDEN: import_question_service requires service_role';
  END IF;

  IF v_qid = '' OR v_pool = '' OR v_qen = ''
     OR v_opts_en IS NULL OR jsonb_typeof(v_opts_en) <> 'array' OR jsonb_array_length(v_opts_en) <> 4
     OR v_correct IS NULL OR v_correct < 0 OR v_correct > 3 THEN
    RAISE EXCEPTION 'INVALID_QUESTION: Missing fields or invalid 4 options / correctIndex for %', COALESCE(NULLIF(v_qid, ''), '<unknown>');
  END IF;

  -- Bulk CLI imports NEVER auto-publish or bypass review
  IF v_req_status NOT IN ('draft', 'pending_review', 'in_review') THEN
    v_req_status := 'pending_review';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  SELECT * INTO v_existing FROM public.questions WHERE id = v_qid FOR UPDATE;
  IF FOUND THEN
    SELECT * INTO v_cur_ver FROM public.question_versions
    WHERE question_id = v_qid AND version = v_existing.current_version;

    SELECT * INTO v_cur_key FROM private_assessment.answer_keys
    WHERE question_version_id = v_cur_ver.id;

    -- Idempotent repeat check: if content and key already match current version, preserve existing review state & version
    IF v_cur_ver.id IS NOT NULL
       AND v_cur_ver.question_en = v_qen
       AND v_cur_ver.options_en = v_opts_en
       AND v_cur_key.correct_index = v_correct THEN
      RETURN jsonb_build_object(
        'ok', true,
        'id', v_qid,
        'version', v_existing.current_version,
        'review_status', v_existing.review_status,
        'unchanged', true
      );
    END IF;

    v_next_ver := v_existing.current_version + 1;
    UPDATE public.questions SET
      subject_pool = v_pool,
      topic = COALESCE(NULLIF(trim(p_payload->>'topic'), ''), v_existing.topic),
      difficulty = COALESCE(NULLIF(p_payload->>'difficulty', ''), v_existing.difficulty),
      origin = COALESCE(NULLIF(p_payload->>'origin', ''), v_existing.origin),
      source_title = NULLIF(trim(p_payload->>'sourceTitle'), ''),
      source_url = NULLIF(trim(p_payload->>'sourceUrl'), ''),
      review_status = 'pending_review',
      tags = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
      current_version = v_next_ver,
      updated_at = now()
    WHERE id = v_qid;
  ELSE
    INSERT INTO public.questions(
      id, subject_pool, topic, difficulty, origin, source_title, source_url,
      review_status, tags, current_version, updated_at
    ) VALUES (
      v_qid,
      v_pool,
      COALESCE(NULLIF(trim(p_payload->>'topic'), ''), 'general'),
      COALESCE(NULLIF(p_payload->>'difficulty', ''), 'medium'),
      COALESCE(NULLIF(p_payload->>'origin', ''), 'original_practice'),
      NULLIF(trim(p_payload->>'sourceTitle'), ''),
      NULLIF(trim(p_payload->>'sourceUrl'), ''),
      v_req_status,
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
      1,
      now()
    );
  END IF;

  INSERT INTO public.question_versions(
    question_id, version, question_en, question_hi, options_en, options_hi
  ) VALUES (
    v_qid, v_next_ver, v_qen, v_qhi, v_opts_en, v_opts_hi
  ) RETURNING id INTO v_qv_id;

  INSERT INTO private_assessment.answer_keys(
    question_version_id, question_id, correct_index, explanation_en, explanation_hi
  ) VALUES (
    v_qv_id,
    v_qid,
    v_correct,
    NULLIF(trim(p_payload->>'explanation_en'), ''),
    NULLIF(trim(p_payload->>'explanation_hi'), '')
  );

  INSERT INTO public.audit_logs(actor_role, action, entity_type, entity_id, summary)
  VALUES ('service_role', 'import_question_service', 'question', v_qid, 'Imported v' || v_next_ver || ' (' || v_req_status || ')');

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_qid,
    'version', v_next_ver,
    'question_version_id', v_qv_id,
    'review_status', v_req_status,
    'unchanged', false
  );
END;
$$;

-- 3. Service-Role-Only Blueprint Draft Importer RPC
CREATE OR REPLACE FUNCTION public.import_test_blueprint_service(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
  v_slug text := lower(trim(COALESCE(p_payload->>'slug', '')));
  v_title text := trim(COALESCE(p_payload->>'title', p_payload->>'title_en', ''));
  v_mode text := COALESCE(NULLIF(trim(p_payload->>'mode'), ''), 'full_mock');
  v_duration int := GREATEST(0, COALESCE((p_payload->>'durationMin')::int, 60));
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_test public.tests;
  v_tv public.test_versions;
  v_sec jsonb;
  v_sec_row_id uuid;
  v_sec_ord int := 0;
  v_q_ord int := 0;
  v_qid text;
  v_qv_id uuid;
BEGIN
  IF v_role IN ('anon', 'authenticated') OR v_jwt_role IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'FORBIDDEN: import_test_blueprint_service requires service_role';
  END IF;

  IF v_slug = '' OR v_title = '' THEN
    RAISE EXCEPTION 'INVALID_TEST: slug and title are required';
  END IF;

  IF v_mode NOT IN ('full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq', 'custom_shared') THEN
    v_mode := 'full_mock';
  END IF;

  IF jsonb_typeof(p_payload->'positiveMarks') = 'object' THEN
    v_pos_num := GREATEST(1, COALESCE((p_payload->'positiveMarks'->>'numerator')::int, 1));
    v_pos_den := GREATEST(1, COALESCE((p_payload->'positiveMarks'->>'denominator')::int, 1));
  ELSIF p_payload ? 'positiveMarks' THEN
    v_pos_num := GREATEST(1, COALESCE((p_payload->>'positiveMarks')::int, 1));
  END IF;

  IF jsonb_typeof(p_payload->'negativeMarks') = 'object' THEN
    v_neg_num := GREATEST(0, COALESCE((p_payload->'negativeMarks'->>'numerator')::int, 0));
    v_neg_den := GREATEST(1, COALESCE((p_payload->'negativeMarks'->>'denominator')::int, 1));
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  SELECT * INTO v_test FROM public.tests WHERE slug = v_slug FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.tests(slug, title_en, title_hi, mode, is_fixed, is_ranked_eligible, is_public, status, current_version)
    VALUES (v_slug, v_title, v_title, v_mode, true, true, true, 'draft', 1)
    RETURNING * INTO v_test;

    INSERT INTO public.test_versions(test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den)
    VALUES (v_test.id, 1, v_duration, v_pos_num, v_pos_den, v_neg_num, v_neg_den)
    RETURNING * INTO v_tv;
  ELSE
    IF v_test.status = 'published' THEN
      RETURN jsonb_build_object('ok', true, 'slug', v_slug, 'test_id', v_test.id, 'unchanged', true, 'status', v_test.status);
    END IF;
    SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version;
    DELETE FROM public.test_question_mapping WHERE test_version_id = v_tv.id;
    DELETE FROM public.test_sections WHERE test_version_id = v_tv.id;
  END IF;

  FOR v_sec IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'sections', '[]'::jsonb)) LOOP
    INSERT INTO public.test_sections(
      test_version_id, subject_id, title_en, title_hi, sort_order, required_count, language_policy
    ) VALUES (
      v_tv.id,
      COALESCE(NULLIF(v_sec->>'subjectPool', ''), 'quant'),
      COALESCE(NULLIF(v_sec->>'title_en', ''), initcap(replace(COALESCE(v_sec->>'subjectPool', 'Section'), '_', ' '))),
      COALESCE(NULLIF(v_sec->>'title_hi', ''), initcap(replace(COALESCE(v_sec->>'subjectPool', 'Section'), '_', ' '))),
      v_sec_ord,
      GREATEST(1, COALESCE((v_sec->>'requiredCount')::int, jsonb_array_length(COALESCE(v_sec->'questionIds', '[]'::jsonb)))),
      'bilingual'
    ) RETURNING id INTO v_sec_row_id;

    FOR v_qid IN SELECT jsonb_array_elements_text(COALESCE(v_sec->'questionIds', '[]'::jsonb)) LOOP
      SELECT qv.id INTO v_qv_id
      FROM public.questions q
      JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
      WHERE q.id = v_qid AND q.deleted_at IS NULL;

      IF v_qv_id IS NOT NULL THEN
        INSERT INTO public.test_question_mapping(test_version_id, section_id, question_id, question_version_id, sort_order)
        VALUES (v_tv.id, v_sec_row_id, v_qid, v_qv_id, v_q_ord)
        ON CONFLICT (test_version_id, question_id) DO NOTHING;
        v_q_ord := v_q_ord + 1;
      END IF;
    END LOOP;

    v_sec_ord := v_sec_ord + 1;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'slug', v_slug, 'test_id', v_test.id, 'test_version_id', v_tv.id, 'mapped', v_q_ord, 'status', v_test.status);
END;
$$;

-- 4. Staff CMS: Read full question including answer key for editing
CREATE OR REPLACE FUNCTION public.get_question_for_cms(p_question_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_q public.questions;
  v_qv public.question_versions;
  v_ak private_assessment.answer_keys;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT * INTO v_q FROM public.questions WHERE id = p_question_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Question not found';
  END IF;

  SELECT * INTO v_qv FROM public.question_versions WHERE question_id = v_q.id AND version = v_q.current_version;
  SELECT * INTO v_ak FROM private_assessment.answer_keys WHERE question_version_id = v_qv.id;

  RETURN jsonb_build_object(
    'id', v_q.id,
    'subjectPool', v_q.subject_pool,
    'topic', v_q.topic,
    'difficulty', v_q.difficulty,
    'origin', v_q.origin,
    'sourceTitle', COALESCE(v_q.source_title, ''),
    'sourceUrl', COALESCE(v_q.source_url, ''),
    'reviewStatus', v_q.review_status,
    'tags', COALESCE(v_q.tags, '{}'),
    'current_version', v_q.current_version,
    'question_en', v_qv.question_en,
    'question_hi', v_qv.question_hi,
    'options_en', v_qv.options_en,
    'options_hi', v_qv.options_hi,
    'correctIndex', v_ak.correct_index,
    'explanation_en', COALESCE(v_ak.explanation_en, ''),
    'explanation_hi', COALESCE(v_ak.explanation_hi, '')
  );
END;
$$;

-- 5. Staff CMS: Create / Update Test & Draft Test Version
CREATE OR REPLACE FUNCTION public.upsert_test_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id uuid := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_slug text := lower(regexp_replace(trim(COALESCE(p_payload->>'slug', '')), '[^a-z0-9-]+', '-', 'g'));
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(NULLIF(p_payload->>'title_hi', ''), v_title_en));
  v_mode text := COALESCE(NULLIF(trim(p_payload->>'mode'), ''), 'full_mock');
  v_exam_ver_id uuid := NULLIF(trim(COALESCE(p_payload->>'examVersionId', '')), '')::uuid;
  v_series_id uuid := NULLIF(trim(COALESCE(p_payload->>'seriesId', '')), '')::uuid;
  v_is_fixed boolean := COALESCE((p_payload->>'isFixed')::boolean, true);
  v_is_ranked boolean := COALESCE((p_payload->>'isRankedEligible')::boolean, true);
  v_is_public boolean := COALESCE((p_payload->>'isPublic')::boolean, true);
  v_duration_min int := COALESCE((p_payload->>'durationMin')::int, 60);
  v_pos_num int := COALESCE((p_payload->>'positiveNum')::int, 1);
  v_pos_den int := COALESCE((p_payload->>'positiveDen')::int, 1);
  v_neg_num int := COALESCE((p_payload->>'negativeNum')::int, 0);
  v_neg_den int := COALESCE((p_payload->>'negativeDen')::int, 1);
  v_sec_timing boolean := COALESCE((p_payload->>'sectionalTiming')::boolean, false);
  v_sec_lock boolean := COALESCE((p_payload->>'sectionalLock')::boolean, false);
  v_am_counts boolean := COALESCE((p_payload->>'answeredMarkedCountsAsAttempted')::boolean, true);
  v_allow_learn boolean := COALESCE((p_payload->>'allowLearningMode')::boolean, false);
  v_shuffle boolean := COALESCE((p_payload->>'shuffleOptions')::boolean, false);
  v_instr_en text := COALESCE(p_payload->>'instructions_en', '');
  v_instr_hi text := COALESCE(p_payload->>'instructions_hi', '');
  v_test public.tests;
  v_tv public.test_versions;
  v_next_ver int := 1;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  v_slug := trim(both '-' FROM v_slug);
  IF v_slug = '' OR v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_TEST: Valid slug and title_en are required';
  END IF;
  IF v_mode NOT IN ('full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq', 'custom_shared') THEN
    RAISE EXCEPTION 'INVALID_TEST: Unsupported mode %', v_mode;
  END IF;
  IF v_duration_min < 0 OR v_pos_num <= 0 OR v_pos_den <= 0 OR v_neg_num < 0 OR v_neg_den <= 0 THEN
    RAISE EXCEPTION 'INVALID_TEST: Invalid duration or marking fraction';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  IF v_id IS NOT NULL THEN
    SELECT * INTO v_test FROM public.tests WHERE id = v_id FOR UPDATE;
  ELSE
    SELECT * INTO v_test FROM public.tests WHERE slug = v_slug FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.tests(
      slug, series_id, exam_version_id, title_en, title_hi, mode, is_fixed, is_ranked_eligible, is_public, status, current_version, created_by
    ) VALUES (
      v_slug, v_series_id, v_exam_ver_id, v_title_en, v_title_hi, v_mode, v_is_fixed, v_is_ranked, v_is_public, 'draft', 1, v_uid
    ) RETURNING * INTO v_test;

    INSERT INTO public.test_versions(
      test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den,
      sectional_timing, sectional_lock, answered_marked_counts_as_attempted, allow_learning_mode,
      shuffle_options, instructions_en, instructions_hi
    ) VALUES (
      v_test.id, 1, v_duration_min, v_pos_num, v_pos_den, v_neg_num, v_neg_den,
      v_sec_timing, v_sec_lock, v_am_counts, v_allow_learn, v_shuffle, v_instr_en, v_instr_hi
    ) RETURNING * INTO v_tv;
  ELSE
    SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version;

    -- Preserve live published snapshots: if current version is published or already attempted, branch a new draft version
    IF v_tv.published_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.attempts a WHERE a.test_version_id = v_tv.id) THEN
      v_next_ver := v_test.current_version + 1;
      UPDATE public.tests SET
        slug = v_slug,
        series_id = v_series_id,
        exam_version_id = v_exam_ver_id,
        title_en = v_title_en,
        title_hi = v_title_hi,
        mode = v_mode,
        is_fixed = v_is_fixed,
        is_ranked_eligible = v_is_ranked,
        is_public = v_is_public,
        status = 'draft',
        current_version = v_next_ver,
        updated_at = now()
      WHERE id = v_test.id
      RETURNING * INTO v_test;

      INSERT INTO public.test_versions(
        test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den,
        sectional_timing, sectional_lock, answered_marked_counts_as_attempted, allow_learning_mode,
        shuffle_options, instructions_en, instructions_hi
      ) VALUES (
        v_test.id, v_next_ver, v_duration_min, v_pos_num, v_pos_den, v_neg_num, v_neg_den,
        v_sec_timing, v_sec_lock, v_am_counts, v_allow_learn, v_shuffle, v_instr_en, v_instr_hi
      ) RETURNING * INTO v_tv;
    ELSE
      UPDATE public.tests SET
        slug = v_slug,
        series_id = v_series_id,
        exam_version_id = v_exam_ver_id,
        title_en = v_title_en,
        title_hi = v_title_hi,
        mode = v_mode,
        is_fixed = v_is_fixed,
        is_ranked_eligible = v_is_ranked,
        is_public = v_is_public,
        status = 'draft',
        updated_at = now()
      WHERE id = v_test.id
      RETURNING * INTO v_test;

      UPDATE public.test_versions SET
        duration_min = v_duration_min,
        positive_num = v_pos_num,
        positive_den = v_pos_den,
        negative_num = v_neg_num,
        negative_den = v_neg_den,
        sectional_timing = v_sec_timing,
        sectional_lock = v_sec_lock,
        answered_marked_counts_as_attempted = v_am_counts,
        allow_learning_mode = v_allow_learn,
        shuffle_options = v_shuffle,
        instructions_en = v_instr_en,
        instructions_hi = v_instr_hi
      WHERE id = v_tv.id
      RETURNING * INTO v_tv;
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_test_cms', 'test', v_test.slug, 'Saved draft v' || v_test.current_version);

  RETURN jsonb_build_object(
    'ok', true,
    'test_id', v_test.id,
    'slug', v_test.slug,
    'test_version_id', v_tv.id,
    'version', v_test.current_version,
    'status', v_test.status
  );
END;
$$;

-- 6. Staff CMS: Configure Sections on Draft Test Version
CREATE OR REPLACE FUNCTION public.save_test_sections_cms(p_test_id uuid, p_sections jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_test public.tests;
  v_tv public.test_versions;
  v_item jsonb;
  v_idx int := 0;
  v_sec_id uuid;
  v_kept_ids uuid[] := '{}';
  v_saved jsonb := '[]'::jsonb;
  v_sub text;
  v_req int;
  v_dur int;
  v_pol text;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  IF p_sections IS NULL OR jsonb_typeof(p_sections) <> 'array' OR jsonb_array_length(p_sections) = 0 THEN
    RAISE EXCEPTION 'INVALID_SECTIONS: At least one section is required';
  END IF;

  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test not found';
  END IF;

  SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version FOR UPDATE;
  IF v_tv.published_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.attempts a WHERE a.test_version_id = v_tv.id) THEN
    RAISE EXCEPTION 'VERSION_LOCKED: Current version % is already published or attempted; save a new draft test version via upsert_test_cms first', v_tv.version;
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_sections) LOOP
    v_sub := trim(COALESCE(v_item->>'subject_id', v_item->>'subjectId', ''));
    v_req := COALESCE((v_item->>'required_count')::int, (v_item->>'requiredCount')::int, 0);
    v_dur := NULLIF(trim(COALESCE(v_item->>'duration_min', v_item->>'durationMin', '')), '')::int;
    v_pol := COALESCE(NULLIF(trim(COALESCE(v_item->>'language_policy', v_item->>'languagePolicy')), ''), 'bilingual');

    IF NOT EXISTS (SELECT 1 FROM public.subjects WHERE id = v_sub) THEN
      RAISE EXCEPTION 'INVALID_SUBJECT: Unknown subject_id %', v_sub;
    END IF;
    IF v_req <= 0 THEN
      RAISE EXCEPTION 'INVALID_QUOTA: required_count must be > 0 for %', v_sub;
    END IF;
    IF v_pol NOT IN ('bilingual', 'english_only', 'hindi_only') THEN
      RAISE EXCEPTION 'INVALID_POLICY: Invalid language_policy %', v_pol;
    END IF;

    v_sec_id := NULLIF(trim(COALESCE(v_item->>'id', '')), '')::uuid;
    IF v_sec_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.test_sections ts WHERE ts.id = v_sec_id AND ts.test_version_id = v_tv.id) THEN
      UPDATE public.test_sections SET
        subject_id = v_sub,
        title_en = COALESCE(NULLIF(trim(v_item->>'title_en'), ''), v_sub),
        title_hi = COALESCE(NULLIF(trim(v_item->>'title_hi'), ''), NULLIF(trim(v_item->>'title_en'), ''), v_sub),
        sort_order = v_idx,
        required_count = v_req,
        duration_min = v_dur,
        language_policy = v_pol
      WHERE id = v_sec_id;
    ELSE
      INSERT INTO public.test_sections(
        test_version_id, subject_id, title_en, title_hi, sort_order, required_count, duration_min, language_policy
      ) VALUES (
        v_tv.id,
        v_sub,
        COALESCE(NULLIF(trim(v_item->>'title_en'), ''), v_sub),
        COALESCE(NULLIF(trim(v_item->>'title_hi'), ''), NULLIF(trim(v_item->>'title_en'), ''), v_sub),
        v_idx,
        v_req,
        v_dur,
        v_pol
      ) RETURNING id INTO v_sec_id;
    END IF;

    v_kept_ids := array_append(v_kept_ids, v_sec_id);
    v_idx := v_idx + 1;
  END LOOP;

  DELETE FROM public.test_question_mapping
  WHERE test_version_id = v_tv.id AND NOT (section_id = ANY(v_kept_ids));

  DELETE FROM public.test_sections
  WHERE test_version_id = v_tv.id AND NOT (id = ANY(v_kept_ids));

  UPDATE public.tests SET status = 'draft', updated_at = now() WHERE id = v_test.id AND status <> 'published';

  SELECT COALESCE(jsonb_agg(to_jsonb(ts) ORDER BY ts.sort_order), '[]'::jsonb)
  INTO v_saved
  FROM public.test_sections ts
  WHERE ts.test_version_id = v_tv.id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'save_test_sections', 'test', v_test.slug, 'Configured ' || v_idx || ' section(s) on v' || v_tv.version);

  RETURN jsonb_build_object('ok', true, 'test_version_id', v_tv.id, 'sections', v_saved);
END;
$$;

-- 7. Staff CMS: Map Questions into Sections on Draft Test Version
CREATE OR REPLACE FUNCTION public.set_test_question_mapping_cms(p_test_id uuid, p_mappings jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_test public.tests;
  v_tv public.test_versions;
  v_item jsonb;
  v_ord int := 0;
  v_sec_id uuid;
  v_qid text;
  v_qv_id uuid;
  v_section_totals jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  IF p_mappings IS NULL OR jsonb_typeof(p_mappings) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_MAPPINGS: Array required';
  END IF;

  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test not found';
  END IF;

  SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version FOR UPDATE;
  IF v_tv.published_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.attempts a WHERE a.test_version_id = v_tv.id) THEN
    RAISE EXCEPTION 'VERSION_LOCKED: Current version % is already published or attempted; save a new draft test version via upsert_test_cms first', v_tv.version;
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  DELETE FROM public.test_question_mapping WHERE test_version_id = v_tv.id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_mappings) LOOP
    v_sec_id := NULLIF(trim(COALESCE(v_item->>'section_id', v_item->>'sectionId', '')), '')::uuid;
    v_qid := trim(COALESCE(v_item->>'question_id', v_item->>'questionId', ''));

    IF v_sec_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.test_sections ts WHERE ts.id = v_sec_id AND ts.test_version_id = v_tv.id) THEN
      RAISE EXCEPTION 'INVALID_SECTION: Section % does not belong to test version %', v_sec_id, v_tv.id;
    END IF;

    SELECT qv.id INTO v_qv_id
    FROM public.questions q
    JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
    WHERE q.id = v_qid AND q.deleted_at IS NULL;

    IF v_qv_id IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND: Question % not found or deleted', v_qid;
    END IF;

    INSERT INTO public.test_question_mapping(
      test_version_id, section_id, question_id, question_version_id, sort_order
    ) VALUES (
      v_tv.id, v_sec_id, v_qid, v_qv_id, v_ord
    );
    v_ord := v_ord + 1;
  END LOOP;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'section_id', ts.id,
    'title_en', ts.title_en,
    'required_count', ts.required_count,
    'mapped_count', (SELECT COUNT(*) FROM public.test_question_mapping tqm WHERE tqm.section_id = ts.id AND tqm.test_version_id = v_tv.id)
  ) ORDER BY ts.sort_order), '[]'::jsonb)
  INTO v_section_totals
  FROM public.test_sections ts
  WHERE ts.test_version_id = v_tv.id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'set_test_question_mapping', 'test', v_test.slug, 'Mapped ' || v_ord || ' question(s) on v' || v_tv.version);

  RETURN jsonb_build_object(
    'ok', true,
    'test_version_id', v_tv.id,
    'mapped_count', v_ord,
    'section_totals', v_section_totals
  );
END;
$$;

-- 8. Staff CMS: Read Test Builder State (Test + Version + Sections + Mapped Items + Counts)
CREATE OR REPLACE FUNCTION public.get_test_builder_state_cms(p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_test public.tests;
  v_tv public.test_versions;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test not found';
  END IF;

  SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version;

  RETURN jsonb_build_object(
    'test', to_jsonb(v_test),
    'version', to_jsonb(v_tv),
    'sections', (
      SELECT COALESCE(jsonb_agg(
        to_jsonb(ts) || jsonb_build_object(
          'mapped_count', (SELECT COUNT(*) FROM public.test_question_mapping tqm WHERE tqm.section_id = ts.id AND tqm.test_version_id = v_tv.id)
        ) ORDER BY ts.sort_order
      ), '[]'::jsonb)
      FROM public.test_sections ts
      WHERE ts.test_version_id = v_tv.id
    ),
    'mappings', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'section_id', tqm.section_id,
        'question_id', tqm.question_id,
        'question_version_id', tqm.question_version_id,
        'sort_order', tqm.sort_order,
        'subject_pool', q.subject_pool,
        'topic', q.topic,
        'difficulty', q.difficulty,
        'review_status', q.review_status,
        'question_en', qv.question_en
      ) ORDER BY tqm.sort_order), '[]'::jsonb)
      FROM public.test_question_mapping tqm
      JOIN public.questions q ON q.id = tqm.question_id
      JOIN public.question_versions qv ON qv.id = tqm.question_version_id
      WHERE tqm.test_version_id = v_tv.id
    )
  );
END;
$$;

-- 9. Staff CMS: Exam visibility & metadata update RPC with audit trail
CREATE OR REPLACE FUNCTION public.upsert_exam_cms(
  p_exam_id text,
  p_is_public boolean DEFAULT NULL,
  p_verification_status text DEFAULT NULL,
  p_source_title text DEFAULT NULL,
  p_source_url text DEFAULT NULL,
  p_notes_en text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_exam public.exams;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF p_verification_status = 'verified' AND NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only reviewer/admin/owner can mark exam_version verified';
  END IF;

  SELECT * INTO v_exam FROM public.exams WHERE id = p_exam_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Exam not found';
  END IF;

  IF p_is_public IS NOT NULL THEN
    UPDATE public.exams SET is_public = p_is_public WHERE id = p_exam_id RETURNING * INTO v_exam;
  END IF;

  IF p_verification_status IS NOT NULL OR p_source_title IS NOT NULL OR p_source_url IS NOT NULL OR p_notes_en IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.exam_versions WHERE exam_id = p_exam_id AND version = 1) THEN
      UPDATE public.exam_versions SET
        verification_status = COALESCE(p_verification_status, verification_status),
        source_title = COALESCE(NULLIF(trim(p_source_title), ''), source_title),
        source_url = COALESCE(NULLIF(trim(p_source_url), ''), source_url),
        notes_en = COALESCE(p_notes_en, notes_en),
        last_verified_date = CASE WHEN p_verification_status = 'verified' THEN current_date ELSE last_verified_date END
      WHERE exam_id = p_exam_id AND version = 1;
    ELSE
      INSERT INTO public.exam_versions(
        exam_id, version, verification_status, source_title, source_url, notes_en,
        last_verified_date, is_active
      ) VALUES (
        p_exam_id,
        1,
        COALESCE(p_verification_status, 'practice_draft'),
        NULLIF(trim(p_source_title), ''),
        NULLIF(trim(p_source_url), ''),
        COALESCE(p_notes_en, ''),
        CASE WHEN p_verification_status = 'verified' THEN current_date ELSE NULL END,
        true
      );
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_exam_cms', 'exam', p_exam_id, 'Updated public=' || v_exam.is_public::text);

  RETURN jsonb_build_object('ok', true, 'id', v_exam.id, 'is_public', v_exam.is_public);
END;
$$;

-- Strict RPC EXECUTE grants
REVOKE EXECUTE ON FUNCTION public.import_question_service(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_question_service(jsonb) TO service_role;

REVOKE EXECUTE ON FUNCTION public.import_test_blueprint_service(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_test_blueprint_service(jsonb) TO service_role;

REVOKE EXECUTE ON FUNCTION public.get_question_for_cms(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_for_cms(text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_test_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_test_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.save_test_sections_cms(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_test_sections_cms(uuid, jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.set_test_question_mapping_cms(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_test_question_mapping_cms(uuid, jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_test_builder_state_cms(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_test_builder_state_cms(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_exam_cms(text, boolean, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_exam_cms(text, boolean, text, text, text, text) TO authenticated, service_role;


-- === supabase/migrations/007_auth_profiles_and_avatars.sql ===

-- Mock Setu 3.0 — Incremental Migration 007:
-- Automatic Student Profile + Default Learner Role Trigger, Google Avatar Column, & Safe Backfill.
-- Safe & idempotent for execution on existing production Supabase databases (001-006 applied).
-- SECURITY GUARANTEES:
--   - New accounts ALWAYS default to 'learner' role in public.user_roles.
--   - Existing owner/admin/editor/reviewer roles are NEVER overwritten (ON CONFLICT DO NOTHING).
--   - Metadata role claims from frontend or OAuth providers are strictly ignored.

BEGIN;

-- 1. Add avatar_url to public.profiles (sanitized http/https only)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_avatar_url_http_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_url_http_check
  CHECK (avatar_url IS NULL OR avatar_url ~* '^https?://');

-- 2. Automatic auth.users trigger to create profile, sync Google name/avatar, and assign 'learner' role safely
CREATE OR REPLACE FUNCTION private_assessment.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_name text;
  v_avatar text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(v_meta->>'full_name'), ''),
    NULLIF(trim(v_meta->>'name'), ''),
    NULLIF(trim(v_meta->>'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email::text, ''), '@', 1), ''),
    'Learner'
  );

  v_avatar := COALESCE(
    NULLIF(trim(v_meta->>'avatar_url'), ''),
    NULLIF(trim(v_meta->>'picture'), '')
  );
  IF v_avatar IS NOT NULL AND v_avatar !~* '^https?://' THEN
    v_avatar := NULL;
  END IF;

  INSERT INTO public.profiles(id, display_name, avatar_url)
  VALUES (NEW.id, v_name, v_avatar)
  ON CONFLICT (id) DO UPDATE SET
    display_name = CASE
      WHEN public.profiles.display_name IN ('Learner', 'User') AND EXCLUDED.display_name <> '' THEN EXCLUDED.display_name
      ELSE public.profiles.display_name
    END,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = now();

  -- New users strictly receive learner-level permissions; existing staff/owner roles stay untouched
  INSERT INTO public.user_roles(user_id, role, granted_by)
  VALUES (NEW.id, 'learner', NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_or_updated ON auth.users;
CREATE TRIGGER on_auth_user_created_or_updated
  AFTER INSERT OR UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private_assessment.handle_new_auth_user();

-- 3. Non-destructive backfill for any existing auth.users lacking profile or default role
INSERT INTO public.profiles(id, display_name, avatar_url)
SELECT
  u.id,
  COALESCE(
    NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(u.raw_user_meta_data->>'name'), ''),
    NULLIF(trim(u.raw_user_meta_data->>'display_name'), ''),
    NULLIF(split_part(COALESCE(u.email::text, ''), '@', 1), ''),
    'Learner'
  ),
  CASE
    WHEN COALESCE(NULLIF(trim(u.raw_user_meta_data->>'avatar_url'), ''), NULLIF(trim(u.raw_user_meta_data->>'picture'), '')) ~* '^https?://'
      THEN COALESCE(NULLIF(trim(u.raw_user_meta_data->>'avatar_url'), ''), NULLIF(trim(u.raw_user_meta_data->>'picture'), ''))
    ELSE NULL
  END
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET
  avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
  updated_at = now();

INSERT INTO public.user_roles(user_id, role, granted_by)
SELECT u.id, 'learner', u.id
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- === supabase/migrations/008_mock_setu_4_scale_and_analytics.sql ===

-- Mock Setu 4.0: 100k+ Scale Indexes, Keyset Pagination, Resource CMS, Student Analytics, Streaks & Targeted Mistake Reattempt
-- Safe & incremental on top of 001..007. Preserves all existing data, OAuth, OTP, roles, and answer-key isolation.

BEGIN;

-- 1. High-Scale Composite & Full-Text Indexes (100,000+ Questions & High-Volume Analytics)
CREATE INDEX IF NOT EXISTS idx_questions_cms_keyset
  ON public.questions (updated_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_questions_status_pool_diff_updated
  ON public.questions (review_status, subject_pool, difficulty, updated_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_questions_topic_status
  ON public.questions (topic, subject_pool, review_status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_qv_question_version
  ON public.question_versions (question_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_question_versions_fts
  ON public.question_versions
  USING gin (to_tsvector('simple', COALESCE(question_en, '') || ' ' || COALESCE(question_hi, '')));

CREATE INDEX IF NOT EXISTS idx_attempts_user_status_submitted
  ON public.attempts (user_id, status, submitted_at DESC)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_responses_attempt_saved
  ON public.responses (attempt_id, question_index)
  WHERE saved_index IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_resources_kind_status_updated
  ON public.resources (kind, review_status, updated_at DESC);

-- 2. Keyset-Paginated Question Search & Filter CMS RPC (zero OFFSET scans at 100k+ scale)
CREATE OR REPLACE FUNCTION public.list_questions_paginated_cms(
  p_search text DEFAULT '',
  p_pool text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_difficulty text DEFAULT NULL,
  p_topic text DEFAULT NULL,
  p_approved_only boolean DEFAULT false,
  p_cursor_updated_at timestamptz DEFAULT NULL,
  p_cursor_id text DEFAULT NULL,
  p_limit int DEFAULT 25
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_search text := trim(COALESCE(p_search, ''));
  v_pool text := NULLIF(trim(COALESCE(p_pool, '')), '');
  v_status text := NULLIF(trim(COALESCE(p_status, '')), '');
  v_diff text := NULLIF(trim(COALESCE(p_difficulty, '')), '');
  v_topic text := NULLIF(lower(trim(COALESCE(p_topic, ''))), '');
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 100);
  v_total_matching bigint := 0;
  v_items jsonb := '[]'::jsonb;
  v_has_more boolean := false;
  v_next_ts timestamptz := NULL;
  v_next_id text := NULL;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_search = '' THEN
    SELECT COUNT(*) INTO v_total_matching
    FROM public.questions q
    WHERE q.deleted_at IS NULL
      AND (v_pool IS NULL OR q.subject_pool = v_pool)
      AND (v_status IS NULL OR q.review_status = v_status)
      AND (NOT COALESCE(p_approved_only, false) OR q.review_status IN ('approved', 'published'))
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND (v_topic IS NULL OR lower(q.topic) LIKE '%' || v_topic || '%');
  ELSE
    SELECT COUNT(*) INTO v_total_matching
    FROM public.questions q
    JOIN public.question_versions qv
      ON qv.question_id = q.id AND qv.version = q.current_version
    WHERE q.deleted_at IS NULL
      AND (v_pool IS NULL OR q.subject_pool = v_pool)
      AND (v_status IS NULL OR q.review_status = v_status)
      AND (NOT COALESCE(p_approved_only, false) OR q.review_status IN ('approved', 'published'))
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND (v_topic IS NULL OR lower(q.topic) LIKE '%' || v_topic || '%')
      AND (
        q.id ILIKE '%' || v_search || '%'
        OR q.topic ILIKE '%' || v_search || '%'
        OR to_tsvector('simple', COALESCE(qv.question_en, '') || ' ' || COALESCE(qv.question_hi, ''))
           @@ plainto_tsquery('simple', v_search)
        OR qv.question_en ILIKE '%' || v_search || '%'
        OR qv.question_hi ILIKE '%' || v_search || '%'
      );
  END IF;

  WITH page_plus_one AS (
    SELECT
      q.id,
      q.subject_pool,
      q.topic,
      q.difficulty,
      q.origin,
      q.review_status,
      q.current_version,
      q.tags,
      q.updated_at,
      qv.question_en,
      qv.question_hi,
      row_number() OVER (ORDER BY q.updated_at DESC, q.id DESC) AS rn
    FROM public.questions q
    JOIN public.question_versions qv
      ON qv.question_id = q.id AND qv.version = q.current_version
    WHERE q.deleted_at IS NULL
      AND (v_pool IS NULL OR q.subject_pool = v_pool)
      AND (v_status IS NULL OR q.review_status = v_status)
      AND (NOT COALESCE(p_approved_only, false) OR q.review_status IN ('approved', 'published'))
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND (v_topic IS NULL OR lower(q.topic) LIKE '%' || v_topic || '%')
      AND (
        v_search = ''
        OR q.id ILIKE '%' || v_search || '%'
        OR q.topic ILIKE '%' || v_search || '%'
        OR to_tsvector('simple', COALESCE(qv.question_en, '') || ' ' || COALESCE(qv.question_hi, ''))
           @@ plainto_tsquery('simple', v_search)
        OR qv.question_en ILIKE '%' || v_search || '%'
        OR qv.question_hi ILIKE '%' || v_search || '%'
      )
      AND (
        p_cursor_updated_at IS NULL
        OR p_cursor_id IS NULL
        OR (q.updated_at, q.id) < (p_cursor_updated_at, p_cursor_id)
      )
    ORDER BY q.updated_at DESC, q.id DESC
    LIMIT v_lim + 1
  ),
  trimmed AS (
    SELECT * FROM page_plus_one WHERE rn <= v_lim ORDER BY rn
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', t.id,
      'subject_pool', t.subject_pool,
      'topic', t.topic,
      'difficulty', t.difficulty,
      'origin', t.origin,
      'review_status', t.review_status,
      'current_version', t.current_version,
      'tags', t.tags,
      'updated_at', t.updated_at,
      'question_en', t.question_en,
      'question_hi', t.question_hi
    ) ORDER BY t.rn), '[]'::jsonb),
    EXISTS (SELECT 1 FROM page_plus_one WHERE rn > v_lim),
    (SELECT t2.updated_at FROM trimmed t2 ORDER BY t2.rn DESC LIMIT 1),
    (SELECT t2.id FROM trimmed t2 ORDER BY t2.rn DESC LIMIT 1)
  INTO v_items, v_has_more, v_next_ts, v_next_id
  FROM trimmed t;

  RETURN jsonb_build_object(
    'items', v_items,
    'has_more', COALESCE(v_has_more, false),
    'next_cursor_updated_at', CASE WHEN COALESCE(v_has_more, false) THEN v_next_ts ELSE NULL END,
    'next_cursor_id', CASE WHEN COALESCE(v_has_more, false) THEN v_next_id ELSE NULL END,
    'total_matching', v_total_matching
  );
END;
$$;

-- 3. Staff CMS: Resources (Notes, Formula Sheets, Syllabus, PYQs, Current Affairs) Create/Edit/Publish Workflow
CREATE OR REPLACE FUNCTION public.upsert_resource_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id uuid := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_kind text := trim(COALESCE(p_payload->>'kind', 'notes'));
  v_exam_id text := NULLIF(trim(COALESCE(p_payload->>'exam_id', '')), '');
  v_subject_id text := NULLIF(trim(COALESCE(p_payload->>'subject_id', '')), '');
  v_topic_slug text := NULLIF(trim(COALESCE(p_payload->>'topic_slug', '')), '');
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(p_payload->>'title_hi', ''));
  v_summary_en text := trim(COALESCE(p_payload->>'summary_en', ''));
  v_summary_hi text := trim(COALESCE(p_payload->>'summary_hi', ''));
  v_body_en text := trim(COALESCE(p_payload->>'body_en', ''));
  v_body_hi text := trim(COALESCE(p_payload->>'body_hi', ''));
  v_src_title text := NULLIF(trim(COALESCE(p_payload->>'source_title', '')), '');
  v_src_url text := NULLIF(trim(COALESCE(p_payload->>'source_url', '')), '');
  v_expires date := NULLIF(trim(COALESCE(p_payload->>'expires_at', '')), '')::date;
  v_fact_checked date := NULLIF(trim(COALESCE(p_payload->>'fact_checked_at', '')), '')::date;
  v_status text := COALESCE(NULLIF(trim(COALESCE(p_payload->>'review_status', '')), ''), 'pending_review');
  v_row public.resources;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_kind NOT IN ('notes', 'pyq', 'syllabus', 'current_affairs', 'formula') THEN
    RAISE EXCEPTION 'INVALID_RESOURCE_KIND: Unsupported kind %', v_kind;
  END IF;

  IF v_status NOT IN ('draft', 'pending_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported review_status %', v_status;
  END IF;

  IF v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_RESOURCE: title_en is required';
  END IF;

  IF v_src_url IS NOT NULL AND v_src_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_SOURCE_URL: source_url must begin with http:// or https://';
  END IF;

  -- Reviewers can approve/publish/archive existing or updated content; editors stay at pending_review max
  IF v_role = 'editor' AND v_status IN ('approved', 'published') THEN
    v_status := 'pending_review';
  END IF;

  IF v_status = 'published' AND v_fact_checked IS NULL AND v_kind IN ('pyq', 'syllabus', 'current_affairs') THEN
    v_fact_checked := current_date;
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.resources(
      kind, exam_id, subject_id, topic_slug,
      title_en, title_hi, summary_en, summary_hi, body_en, body_hi,
      source_title, source_url, expires_at, fact_checked_at,
      review_status, created_by, updated_at
    ) VALUES (
      v_kind, v_exam_id, v_subject_id, v_topic_slug,
      v_title_en, v_title_hi, v_summary_en, v_summary_hi, v_body_en, v_body_hi,
      v_src_title, v_src_url, v_expires, v_fact_checked,
      v_status, v_uid, now()
    ) RETURNING * INTO v_row;
  ELSE
    UPDATE public.resources SET
      kind = v_kind,
      exam_id = v_exam_id,
      subject_id = v_subject_id,
      topic_slug = v_topic_slug,
      title_en = v_title_en,
      title_hi = v_title_hi,
      summary_en = v_summary_en,
      summary_hi = v_summary_hi,
      body_en = v_body_en,
      body_hi = v_body_hi,
      source_title = v_src_title,
      source_url = v_src_url,
      expires_at = v_expires,
      fact_checked_at = v_fact_checked,
      review_status = v_status,
      updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Resource not found';
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_resource', 'resource', v_row.id::text, v_kind || ': ' || v_title_en || ' (' || v_status || ')');

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.list_resources_cms(
  p_kind text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_search text DEFAULT '',
  p_limit int DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_kind text := NULLIF(trim(COALESCE(p_kind, '')), '');
  v_status text := NULLIF(trim(COALESCE(p_status, '')), '');
  v_q text := lower(trim(COALESCE(p_search, '')));
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC), '[]'::jsonb)
    FROM (
      SELECT * FROM public.resources res
      WHERE (v_kind IS NULL OR res.kind = v_kind)
        AND (v_status IS NULL OR res.review_status = v_status)
        AND (
          v_q = ''
          OR lower(res.title_en) LIKE '%' || v_q || '%'
          OR lower(res.title_hi) LIKE '%' || v_q || '%'
          OR lower(COALESCE(res.topic_slug, '')) LIKE '%' || v_q || '%'
        )
      ORDER BY res.updated_at DESC
      LIMIT v_lim
    ) r
  );
END;
$$;

-- 4. Upgrade User Directory CMS with real learner activity metrics
CREATE OR REPLACE FUNCTION public.list_user_directory_cms(
  p_search text DEFAULT '',
  p_limit int DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_q text := lower(trim(COALESCE(p_search, '')));
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Owner or Admin role required';
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(row_obj), '[]'::jsonb)
    FROM (
      SELECT jsonb_build_object(
        'user_id', u.id,
        'email', u.email::text,
        'display_name', COALESCE(p.display_name, 'Learner'),
        'role', COALESCE(ur.role, 'learner'),
        'preferred_language', COALESCE(p.preferred_lang, 'en'),
        'daily_question_goal', COALESCE(p.daily_goal_questions, 25),
        'weekly_mock_goal', COALESCE(p.weekly_goal_tests, 4),
        'submitted_attempts', COALESCE((SELECT COUNT(*) FROM public.attempts a WHERE a.user_id = u.id AND a.status = 'submitted'), 0),
        'avg_accuracy_pct', (SELECT ROUND(AVG(ar.accuracy_pct)::numeric, 1) FROM public.attempt_results ar WHERE ar.user_id = u.id),
        'last_active_at', (SELECT MAX(COALESCE(a.submitted_at, a.created_at)) FROM public.attempts a WHERE a.user_id = u.id),
        'created_at', u.created_at
      ) AS row_obj
      FROM auth.users u
      LEFT JOIN public.profiles p ON p.id = u.id
      LEFT JOIN public.user_roles ur ON ur.user_id = u.id
      WHERE (p.deleted_at IS NULL OR p.id IS NULL)
        AND (
          v_q = ''
          OR lower(COALESCE(u.email::text, '')) LIKE '%' || v_q || '%'
          OR lower(COALESCE(p.display_name, '')) LIKE '%' || v_q || '%'
          OR lower(COALESCE(ur.role, 'learner')) LIKE '%' || v_q || '%'
        )
      ORDER BY u.created_at DESC
      LIMIT v_lim
    ) sub
  );
END;
$$;

-- 5. Student Analytics, Study Streaks, Subject Mastery & Bookmark Stems (NO answer keys!)
CREATE OR REPLACE FUNCTION public.get_student_dashboard_analytics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_today_ist date := (timezone('Asia/Kolkata', now()))::date;
  v_prof public.profiles;
  v_longest_streak int := 0;
  v_current_streak int := 0;
  v_today_questions int := 0;
  v_weekly_mocks int := 0;
  v_submitted int := 0;
  v_in_progress int := 0;
  v_correct int := 0;
  v_wrong int := 0;
  v_skipped int := 0;
  v_overall_acc numeric(6, 2) := NULL;
  v_best_acc numeric(6, 2) := NULL;
  v_subject_stats jsonb := '[]'::jsonb;
  v_weak_topics jsonb := '[]'::jsonb;
  v_bookmarks jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Sign in to view personalized analytics';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;

  -- Consecutive IST study streak (responses or submissions)
  WITH raw_days AS (
    SELECT DISTINCT (timezone('Asia/Kolkata', r.updated_at))::date AS act_day
    FROM public.responses r
    JOIN public.attempts a ON a.id = r.attempt_id
    WHERE a.user_id = v_uid AND r.saved_index IS NOT NULL
    UNION
    SELECT DISTINCT (timezone('Asia/Kolkata', a.submitted_at))::date AS act_day
    FROM public.attempts a
    WHERE a.user_id = v_uid AND a.status = 'submitted' AND a.submitted_at IS NOT NULL
  ),
  ordered AS (
    SELECT act_day, row_number() OVER (ORDER BY act_day) AS rn
    FROM raw_days
  ),
  islands AS (
    SELECT MAX(act_day) AS end_day, COUNT(*)::int AS len
    FROM ordered
    GROUP BY (act_day - rn::int)
  )
  SELECT
    COALESCE(MAX(len), 0),
    COALESCE((
      SELECT len FROM islands
      WHERE end_day IN (v_today_ist, v_today_ist - 1)
      ORDER BY end_day DESC
      LIMIT 1
    ), 0)
  INTO v_longest_streak, v_current_streak
  FROM islands;

  SELECT COUNT(*) INTO v_today_questions
  FROM public.responses r
  JOIN public.attempts a ON a.id = r.attempt_id
  WHERE a.user_id = v_uid
    AND r.saved_index IS NOT NULL
    AND (timezone('Asia/Kolkata', r.updated_at))::date = v_today_ist;

  SELECT
    COUNT(*) FILTER (WHERE status = 'submitted')::int,
    COUNT(*) FILTER (WHERE status = 'in_progress')::int,
    COUNT(*) FILTER (WHERE status = 'submitted' AND submitted_at >= now() - interval '7 days')::int
  INTO v_submitted, v_in_progress, v_weekly_mocks
  FROM public.attempts
  WHERE user_id = v_uid;

  SELECT
    COALESCE(SUM(ar.correct_count), 0)::int,
    COALESCE(SUM(ar.wrong_count), 0)::int,
    COALESCE(SUM(ar.skipped_count), 0)::int,
    MAX(ar.accuracy_pct)
  INTO v_correct, v_wrong, v_skipped, v_best_acc
  FROM public.attempt_results ar
  WHERE ar.user_id = v_uid;

  IF (v_correct + v_wrong) > 0 THEN
    v_overall_acc := ROUND((v_correct::numeric * 100.0) / (v_correct + v_wrong)::numeric, 2);
  END IF;

  -- Subject-wise accuracy across submitted results
  SELECT COALESCE(jsonb_agg(sub_obj ORDER BY sub_obj.total DESC), '[]'::jsonb)
  INTO v_subject_stats
  FROM (
    SELECT
      sec->>'section_id' AS section_id,
      COALESCE(MAX(s.name_en), MAX(sec->>'title_en'), sec->>'section_id') AS name_en,
      COALESCE(MAX(s.name_hi), MAX(sec->>'title_hi'), sec->>'section_id') AS name_hi,
      SUM((sec->>'total')::int)::int AS total,
      SUM((sec->>'correct')::int)::int AS correct,
      SUM((sec->>'wrong')::int)::int AS wrong,
      SUM((sec->>'skipped')::int)::int AS skipped,
      CASE
        WHEN SUM((sec->>'correct')::int + (sec->>'wrong')::int) > 0
          THEN ROUND(SUM((sec->>'correct')::int)::numeric * 100.0 / SUM((sec->>'correct')::int + (sec->>'wrong')::int)::numeric, 1)
        ELSE NULL
      END AS accuracy_pct
    FROM public.attempt_results ar
    CROSS JOIN LATERAL jsonb_array_elements(ar.section_breakdown) AS sec
    LEFT JOIN public.subjects s ON s.id = (sec->>'section_id')
    WHERE ar.user_id = v_uid
    GROUP BY sec->>'section_id'
  ) sub_obj;

  -- Weakest topics across submitted attempts (minimum 1 answered wrong)
  SELECT COALESCE(jsonb_agg(w_obj), '[]'::jsonb)
  INTO v_weak_topics
  FROM (
    SELECT jsonb_build_object(
      'subject_pool', q.subject_pool,
      'topic', q.topic,
      'attempted', COUNT(*)::int,
      'correct', COUNT(*) FILTER (WHERE ai.option_permutation[r.saved_index + 1] = ak.correct_index)::int,
      'wrong', COUNT(*) FILTER (WHERE ai.option_permutation[r.saved_index + 1] <> ak.correct_index)::int,
      'accuracy_pct', ROUND(
        (COUNT(*) FILTER (WHERE ai.option_permutation[r.saved_index + 1] = ak.correct_index)::numeric * 100.0)
        / NULLIF(COUNT(*)::numeric, 0),
        1
      )
    ) AS w_obj
    FROM public.responses r
    JOIN public.attempts a ON a.id = r.attempt_id
    JOIN public.attempt_items ai ON ai.attempt_id = r.attempt_id AND ai.sort_order = r.question_index
    JOIN public.questions q ON q.id = ai.question_id
    JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
    WHERE a.user_id = v_uid
      AND a.status = 'submitted'
      AND r.saved_index IS NOT NULL
      AND NOT (COALESCE(r.is_marked, false) AND NOT a.answered_marked_counts_as_attempted)
    GROUP BY q.subject_pool, q.topic
    HAVING COUNT(*) FILTER (WHERE ai.option_permutation[r.saved_index + 1] <> ak.correct_index) > 0
    ORDER BY
      (COUNT(*) FILTER (WHERE ai.option_permutation[r.saved_index + 1] = ak.correct_index)::numeric / COUNT(*)::numeric) ASC,
      COUNT(*) FILTER (WHERE ai.option_permutation[r.saved_index + 1] <> ak.correct_index) DESC
    LIMIT 10
  ) sub;

  -- Safe published bookmark previews (strictly excludes answer_keys)
  SELECT COALESCE(jsonb_agg(b_obj), '[]'::jsonb)
  INTO v_bookmarks
  FROM (
    SELECT jsonb_build_object(
      'question_id', q.id,
      'subject_pool', q.subject_pool,
      'topic', q.topic,
      'difficulty', q.difficulty,
      'question_en', qv.question_en,
      'question_hi', qv.question_hi,
      'created_at', b.created_at
    ) AS b_obj
    FROM public.bookmarks b
    JOIN public.questions q ON q.id = b.question_id
    JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
    WHERE b.user_id = v_uid
      AND q.deleted_at IS NULL
      AND q.review_status = 'published'
    ORDER BY b.created_at DESC
    LIMIT 50
  ) sub_b;

  RETURN jsonb_build_object(
    'streak', jsonb_build_object(
      'current_streak_days', v_current_streak,
      'longest_streak_days', v_longest_streak,
      'today_questions_answered', v_today_questions,
      'daily_goal_questions', COALESCE(v_prof.daily_goal_questions, 25),
      'weekly_mocks_completed', v_weekly_mocks,
      'weekly_goal_tests', COALESCE(v_prof.weekly_goal_tests, 4)
    ),
    'overall', jsonb_build_object(
      'submitted_attempts', v_submitted,
      'in_progress_attempts', v_in_progress,
      'total_correct', v_correct,
      'total_wrong', v_wrong,
      'total_skipped', v_skipped,
      'overall_accuracy_pct', v_overall_acc,
      'best_accuracy_pct', v_best_acc
    ),
    'subject_stats', v_subject_stats,
    'weak_topics', v_weak_topics,
    'bookmarks', v_bookmarks
  );
END;
$$;

-- 6. Upgrade start_attempt to support Targeted Mistake / Bookmark Reattempt (questionIds) & Topic Filtering
-- Preserves exact signature, fixed test ranking, guest quotas, and published-only question isolation.
CREATE OR REPLACE FUNCTION public.start_attempt(
  p_test_slug text DEFAULT NULL,
  p_mode text DEFAULT 'full_mock',
  p_custom_config jsonb DEFAULT NULL,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := NULL;
  v_test public.tests;
  v_tv public.test_versions;
  v_attempt_id uuid;
  v_started timestamptz := now();
  v_deadline timestamptz;
  v_is_timed boolean := true;
  v_is_ranked boolean := false;
  v_is_first boolean := false;
  v_title text;
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_sec_lock boolean := false;
  v_am_counts boolean := true;
  v_custom_pools text[];
  v_custom_qids text[] := NULL;
  v_custom_count int;
  v_custom_dur int;
  v_custom_diff text;
  v_custom_topic text;
BEGIN
  IF v_uid IS NULL THEN
    v_guest_id := private_assessment.resolve_guest_session(p_guest_token);
    IF v_guest_id IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED: Sign in or initialize a valid guest session';
    END IF;
    IF NOT private_assessment.check_rate_limit('guest_start:' || v_guest_id::text, 15, 86400) THEN
      RAISE EXCEPTION 'QUOTA_EXCEEDED: Daily guest attempt limit reached';
    END IF;
  ELSE
    IF NOT private_assessment.check_rate_limit('user_start:' || v_uid::text, 60, 3600) THEN
      RAISE EXCEPTION 'RATE_LIMIT: Too many test starts per hour';
    END IF;
  END IF;

  IF p_test_slug IS NOT NULL AND p_test_slug <> '' THEN
    SELECT * INTO v_test FROM public.tests WHERE slug = p_test_slug AND status = 'published';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test not found';
    END IF;

    SELECT * INTO v_tv FROM public.test_versions
    WHERE test_id = v_test.id AND version = v_test.current_version;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test version missing';
    END IF;

    v_title := v_test.title_en;
    v_pos_num := v_tv.positive_num;
    v_pos_den := v_tv.positive_den;
    v_neg_num := v_tv.negative_num;
    v_neg_den := v_tv.negative_den;
    v_sec_lock := v_tv.sectional_lock;
    v_am_counts := v_tv.answered_marked_counts_as_attempted;
    v_is_timed := (p_mode <> 'untimed_learning') AND (v_tv.duration_min > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_tv.duration_min);
    END IF;

    IF v_uid IS NOT NULL AND v_test.is_fixed AND v_test.is_ranked_eligible AND v_is_timed AND p_mode <> 'untimed_learning' THEN
      v_is_first := NOT EXISTS (
        SELECT 1 FROM public.attempts a
        WHERE a.user_id = v_uid AND a.test_version_id = v_tv.id
      );
      v_is_ranked := v_is_first;
    END IF;

    INSERT INTO public.attempts(
      test_id, test_version_id, user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_test.id, v_tv.id, v_uid, v_guest_id,
      CASE WHEN p_mode = 'untimed_learning' AND v_tv.allow_learning_mode THEN 'untimed_learning' ELSE v_test.mode END,
      v_title, v_is_timed, v_is_ranked, v_is_first, v_sec_lock, v_am_counts,
      v_pos_num, v_pos_den, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    INSERT INTO public.attempt_items(
      attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
      language_policy, question_id, question_version_id, option_permutation
    )
    SELECT
      v_attempt_id,
      tqm.sort_order,
      ts.subject_id,
      ts.sort_order,
      ts.title_en,
      ts.title_hi,
      ts.language_policy,
      tqm.question_id,
      tqm.question_version_id,
      CASE
        WHEN v_tv.shuffle_options THEN (SELECT array_agg(x ORDER BY random()) FROM unnest(ARRAY[0, 1, 2, 3]) AS x)
        ELSE ARRAY[0, 1, 2, 3]
      END
    FROM public.test_question_mapping tqm
    JOIN public.test_sections ts ON ts.id = tqm.section_id
    WHERE tqm.test_version_id = v_tv.id
    ORDER BY tqm.sort_order;

  ELSE
    IF p_custom_config IS NULL THEN
      RAISE EXCEPTION 'BAD_REQUEST: Either p_test_slug or p_custom_config required';
    END IF;

    v_custom_pools := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_custom_config->'subjectPools', '["quant","reasoning","ga"]'::jsonb)));
    v_custom_count := LEAST(GREATEST(COALESCE((p_custom_config->>'count')::int, 10), 1), 100);
    v_custom_dur := GREATEST(COALESCE((p_custom_config->>'durationMin')::int, 15), 0);
    v_custom_diff := NULLIF(COALESCE(p_custom_config->>'difficulty', 'all'), 'all');
    v_custom_topic := NULLIF(lower(trim(COALESCE(p_custom_config->>'topic', ''))), '');

    IF jsonb_typeof(p_custom_config->'questionIds') = 'array'
       AND jsonb_array_length(p_custom_config->'questionIds') > 0 THEN
      SELECT array_agg(DISTINCT trim(val)) INTO v_custom_qids
      FROM jsonb_array_elements_text(p_custom_config->'questionIds') AS val
      WHERE trim(val) <> '';
    END IF;

    v_is_timed := (p_mode <> 'untimed_learning') AND (v_custom_dur > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_custom_dur);
    END IF;
    v_pos_num := GREATEST(COALESCE((p_custom_config->>'positiveNum')::int, 1), 1);
    v_neg_num := GREATEST(COALESCE((p_custom_config->>'negativeNum')::int, 0), 0);
    v_neg_den := GREATEST(COALESCE((p_custom_config->>'negativeDen')::int, 1), 1);
    v_title := COALESCE(NULLIF(trim(p_custom_config->>'title'), ''), 'Custom Practice Set');

    INSERT INTO public.attempts(
      user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_uid, v_guest_id, p_mode, v_title,
      v_is_timed, false, false, false, true,
      v_pos_num, 1, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    IF v_custom_qids IS NOT NULL AND array_length(v_custom_qids, 1) > 0 THEN
      -- Targeted published question revision (Mistake Notebook / Bookmarks)
      WITH picked AS (
        SELECT DISTINCT ON (q.id)
          q.id AS question_id,
          q.subject_pool,
          qv.id AS question_version_id,
          s.name_en AS sec_en,
          s.name_hi AS sec_hi,
          CASE WHEN q.subject_pool = 'english' THEN 'english_only' ELSE 'bilingual' END AS lang_policy,
          COALESCE(array_position(v_custom_qids, q.id), 9999) AS req_ord
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        JOIN public.subjects s ON s.id = q.subject_pool
        WHERE q.deleted_at IS NULL
          AND q.review_status = 'published'
          AND q.id = ANY(v_custom_qids)
        ORDER BY q.id
      ),
      limited AS (
        SELECT
          *,
          (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
          (row_number() OVER (ORDER BY req_ord, question_id) - 1)::int AS ord
        FROM picked
        ORDER BY req_ord, question_id
        LIMIT v_custom_count
      )
      INSERT INTO public.attempt_items(
        attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
        language_policy, question_id, question_version_id, option_permutation
      )
      SELECT
        v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
      FROM limited;
    ELSE
      WITH picked AS (
        SELECT DISTINCT ON (q.id)
          q.id AS question_id,
          q.subject_pool,
          qv.id AS question_version_id,
          s.name_en AS sec_en,
          s.name_hi AS sec_hi,
          CASE WHEN q.subject_pool = 'english' THEN 'english_only' ELSE 'bilingual' END AS lang_policy
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        JOIN public.subjects s ON s.id = q.subject_pool
        WHERE q.deleted_at IS NULL
          AND q.review_status = 'published'
          AND q.subject_pool = ANY(v_custom_pools)
          AND (v_custom_diff IS NULL OR q.difficulty = v_custom_diff)
          AND (v_custom_topic IS NULL OR lower(q.topic) = v_custom_topic)
        ORDER BY q.id, random()
      ),
      limited AS (
        SELECT
          *,
          (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
          (row_number() OVER (ORDER BY subject_pool, random()) - 1)::int AS ord
        FROM picked
        LIMIT v_custom_count
      )
      INSERT INTO public.attempt_items(
        attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
        language_policy, question_id, question_version_id, option_permutation
      )
      SELECT
        v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
      FROM limited;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.attempt_items WHERE attempt_id = v_attempt_id) THEN
      DELETE FROM public.attempts WHERE id = v_attempt_id;
      RAISE EXCEPTION 'NO_PUBLISHED_QUESTIONS: No published questions match your filter criteria';
    END IF;
  END IF;

  RETURN public.get_attempt_questions(v_attempt_id, p_guest_token);
END;
$$;

-- Strict RPC EXECUTE grants
REVOKE EXECUTE ON FUNCTION public.list_questions_paginated_cms(text, text, text, text, text, boolean, timestamptz, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_questions_paginated_cms(text, text, text, text, text, boolean, timestamptz, text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_resource_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_resource_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_resources_cms(text, text, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_resources_cms(text, text, text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_user_directory_cms(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_user_directory_cms(text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_student_dashboard_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_dashboard_analytics() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- === supabase/migrations/009_enterprise_admin_panel.sql ===

-- Mock Setu 4.0 — Migration 009: Enterprise Admin Panel Schema, Analytics, Settings, Governance & Storage Security
-- Strictly incremental and idempotent on top of 001..008. Never resets existing tables, roles, OAuth, or OTP settings.

BEGIN;

-- 1. Hierarchical Taxonomy Extensions (Categories, Exams, Exam Versions, Topics, Subtopics)
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS description_en text NOT NULL DEFAULT '';
ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS description_hi text NOT NULL DEFAULT '';
ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;
ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS total_questions int NOT NULL DEFAULT 100;
ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS total_marks numeric(8, 2) NOT NULL DEFAULT 200;
ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS instructions_en text NOT NULL DEFAULT '';
ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS instructions_hi text NOT NULL DEFAULT '';

ALTER TABLE public.topics ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.subtopics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name_en text NOT NULL,
  name_hi text NOT NULL DEFAULT '',
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (topic_id, slug)
);

-- Question Subtopic & Mock Test Metadata Extensions
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS subtopic text;
CREATE INDEX IF NOT EXISTS idx_questions_subtopic ON public.questions(subtopic) WHERE subtopic IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_questions_origin ON public.questions(origin) WHERE deleted_at IS NULL;

ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS description_en text NOT NULL DEFAULT '';
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS description_hi text NOT NULL DEFAULT '';
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

-- 2. Student Account Restriction Columns (preserving Supabase Auth & historical attempts)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'active';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_account_status_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_account_status_check CHECK (account_status IN ('active', 'restricted'));
  END IF;
END $$;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS restriction_reason text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS restricted_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS restricted_by uuid REFERENCES auth.users(id);

-- 3. Expanded Study Material Kinds & Safe Storage Attachments
ALTER TABLE public.resources DROP CONSTRAINT IF EXISTS resources_kind_check;
ALTER TABLE public.resources ADD CONSTRAINT resources_kind_check
  CHECK (kind IN ('notes', 'chapter_notes', 'pyq', 'syllabus', 'current_affairs', 'formula', 'practice_instructions', 'article'));

ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS attachment_url text;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS attachment_name text;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS attachment_mime text;

-- 4. Issue Assignment Support
ALTER TABLE public.issue_reports ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES auth.users(id);

-- 5. Announcements & Non-Sensitive Public Website Settings
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'announcement'
    CHECK (kind IN ('announcement', 'test_release', 'exam_notice', 'maintenance')),
  title_en text NOT NULL,
  title_hi text NOT NULL DEFAULT '',
  body_en text NOT NULL DEFAULT '',
  body_hi text NOT NULL DEFAULT '',
  link_url text,
  is_pinned boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_public_active
  ON public.announcements(is_published, is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  platform_name text NOT NULL DEFAULT 'Mock Setu',
  tagline_en text NOT NULL DEFAULT 'Practice Smarter. Prepare With Confidence.',
  tagline_hi text NOT NULL DEFAULT 'स्मार्ट अभ्यास करें। आत्मविश्वास के साथ तैयारी करें।',
  hero_headline_en text NOT NULL DEFAULT '',
  hero_headline_hi text NOT NULL DEFAULT '',
  hero_subhead_en text NOT NULL DEFAULT '',
  hero_subhead_hi text NOT NULL DEFAULT '',
  maintenance_enabled boolean NOT NULL DEFAULT false,
  maintenance_message_en text NOT NULL DEFAULT '',
  maintenance_message_hi text NOT NULL DEFAULT '',
  support_email text NOT NULL DEFAULT '',
  footer_notice_en text NOT NULL DEFAULT '',
  footer_notice_hi text NOT NULL DEFAULT '',
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  feature_flags jsonb NOT NULL DEFAULT '{"showDailyQuiz": true, "showCustomBuilder": true, "showStudyLibrary": true, "showLeaderboard": true}'::jsonb,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings(id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- RLS & Least-Privilege Table Grants on New Tables
ALTER TABLE public.subtopics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.subtopics, public.announcements, public.site_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.subtopics, public.announcements, public.site_settings TO anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.subtopics, public.announcements, public.site_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.subtopics, public.announcements, public.site_settings TO service_role;

DROP POLICY IF EXISTS "subtopics_public_read" ON public.subtopics;
CREATE POLICY "subtopics_public_read" ON public.subtopics FOR SELECT USING (true);

DROP POLICY IF EXISTS "announcements_public_read" ON public.announcements;
CREATE POLICY "announcements_public_read" ON public.announcements FOR SELECT USING (
  (is_published = true AND (expires_at IS NULL OR expires_at > now()))
  OR public.current_user_is_staff()
);

DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read" ON public.site_settings FOR SELECT USING (true);

-- Optional Supabase Storage Bucket & Policies (skipped gracefully on non-Supabase local PostgreSQL)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage')
     AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'study-materials',
      'study-materials',
      true,
      5242880,
      ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
    )
    ON CONFLICT (id) DO UPDATE SET
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

    DROP POLICY IF EXISTS "study_materials_public_read" ON storage.objects;
    CREATE POLICY "study_materials_public_read" ON storage.objects
      FOR SELECT USING (bucket_id = 'study-materials');

    DROP POLICY IF EXISTS "study_materials_staff_upload" ON storage.objects;
    CREATE POLICY "study_materials_staff_upload" ON storage.objects
      FOR INSERT WITH CHECK (
        bucket_id = 'study-materials'
        AND public.current_user_is_staff(ARRAY['owner', 'admin', 'editor', 'reviewer'])
      );

    DROP POLICY IF EXISTS "study_materials_staff_delete" ON storage.objects;
    CREATE POLICY "study_materials_staff_delete" ON storage.objects
      FOR DELETE USING (
        bucket_id = 'study-materials'
        AND public.current_user_is_staff(ARRAY['owner', 'admin', 'reviewer'])
      );
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 6. Enforce Account Restriction in Attempt Engine & Reporting (Server-Side Gate)
CREATE OR REPLACE FUNCTION public.start_attempt(
  p_test_slug text DEFAULT NULL,
  p_mode text DEFAULT 'full_mock',
  p_custom_config jsonb DEFAULT NULL,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := NULL;
  v_acc_status text := 'active';
  v_test public.tests;
  v_tv public.test_versions;
  v_attempt_id uuid;
  v_started timestamptz := now();
  v_deadline timestamptz;
  v_is_timed boolean := true;
  v_is_ranked boolean := false;
  v_is_first boolean := false;
  v_title text;
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_sec_lock boolean := false;
  v_am_counts boolean := true;
  v_custom_pools text[];
  v_custom_qids text[] := NULL;
  v_custom_count int;
  v_custom_dur int;
  v_custom_diff text;
  v_custom_topic text;
BEGIN
  IF v_uid IS NULL THEN
    v_guest_id := private_assessment.resolve_guest_session(p_guest_token);
    IF v_guest_id IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED: Sign in or initialize a valid guest session';
    END IF;
    IF NOT private_assessment.check_rate_limit('guest_start:' || v_guest_id::text, 15, 86400) THEN
      RAISE EXCEPTION 'QUOTA_EXCEEDED: Daily guest attempt limit reached';
    END IF;
  ELSE
    SELECT COALESCE(account_status, 'active') INTO v_acc_status FROM public.profiles WHERE id = v_uid;
    IF v_acc_status = 'restricted' THEN
      RAISE EXCEPTION 'ACCOUNT_RESTRICTED: Your account has been restricted by administration.';
    END IF;
    IF NOT private_assessment.check_rate_limit('user_start:' || v_uid::text, 60, 3600) THEN
      RAISE EXCEPTION 'RATE_LIMIT: Too many test starts per hour';
    END IF;
  END IF;

  IF p_test_slug IS NOT NULL AND p_test_slug <> '' THEN
    SELECT * INTO v_test FROM public.tests WHERE slug = p_test_slug AND status = 'published';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test not found';
    END IF;

    SELECT * INTO v_tv FROM public.test_versions
    WHERE test_id = v_test.id AND version = v_test.current_version;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test version missing';
    END IF;

    v_title := v_test.title_en;
    v_pos_num := v_tv.positive_num;
    v_pos_den := v_tv.positive_den;
    v_neg_num := v_tv.negative_num;
    v_neg_den := v_tv.negative_den;
    v_sec_lock := v_tv.sectional_lock;
    v_am_counts := v_tv.answered_marked_counts_as_attempted;
    v_is_timed := (p_mode <> 'untimed_learning') AND (v_tv.duration_min > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_tv.duration_min);
    END IF;

    IF v_uid IS NOT NULL AND v_test.is_fixed AND v_test.is_ranked_eligible AND v_is_timed AND p_mode <> 'untimed_learning' THEN
      v_is_first := NOT EXISTS (
        SELECT 1 FROM public.attempts a
        WHERE a.user_id = v_uid AND a.test_version_id = v_tv.id
      );
      v_is_ranked := v_is_first;
    END IF;

    INSERT INTO public.attempts(
      test_id, test_version_id, user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_test.id, v_tv.id, v_uid, v_guest_id,
      CASE WHEN p_mode = 'untimed_learning' AND v_tv.allow_learning_mode THEN 'untimed_learning' ELSE v_test.mode END,
      v_title, v_is_timed, v_is_ranked, v_is_first, v_sec_lock, v_am_counts,
      v_pos_num, v_pos_den, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    INSERT INTO public.attempt_items(
      attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
      language_policy, question_id, question_version_id, option_permutation
    )
    SELECT
      v_attempt_id,
      tqm.sort_order,
      ts.subject_id,
      ts.sort_order,
      ts.title_en,
      ts.title_hi,
      ts.language_policy,
      tqm.question_id,
      tqm.question_version_id,
      CASE
        WHEN v_tv.shuffle_options THEN (SELECT array_agg(x ORDER BY random()) FROM unnest(ARRAY[0, 1, 2, 3]) AS x)
        ELSE ARRAY[0, 1, 2, 3]
      END
    FROM public.test_question_mapping tqm
    JOIN public.test_sections ts ON ts.id = tqm.section_id
    WHERE tqm.test_version_id = v_tv.id
    ORDER BY tqm.sort_order;

  ELSE
    IF p_custom_config IS NULL THEN
      RAISE EXCEPTION 'BAD_REQUEST: Either p_test_slug or p_custom_config required';
    END IF;

    v_custom_pools := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_custom_config->'subjectPools', '["quant","reasoning","ga"]'::jsonb)));
    v_custom_count := LEAST(GREATEST(COALESCE((p_custom_config->>'count')::int, 10), 1), 100);
    v_custom_dur := GREATEST(COALESCE((p_custom_config->>'durationMin')::int, 15), 0);
    v_custom_diff := NULLIF(COALESCE(p_custom_config->>'difficulty', 'all'), 'all');
    v_custom_topic := NULLIF(lower(trim(COALESCE(p_custom_config->>'topic', ''))), '');

    IF jsonb_typeof(p_custom_config->'questionIds') = 'array'
       AND jsonb_array_length(p_custom_config->'questionIds') > 0 THEN
      SELECT array_agg(DISTINCT trim(val)) INTO v_custom_qids
      FROM jsonb_array_elements_text(p_custom_config->'questionIds') AS val
      WHERE trim(val) <> '';
    END IF;

    v_is_timed := (p_mode <> 'untimed_learning') AND (v_custom_dur > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_custom_dur);
    END IF;
    v_pos_num := GREATEST(COALESCE((p_custom_config->>'positiveNum')::int, 1), 1);
    v_neg_num := GREATEST(COALESCE((p_custom_config->>'negativeNum')::int, 0), 0);
    v_neg_den := GREATEST(COALESCE((p_custom_config->>'negativeDen')::int, 1), 1);
    v_title := COALESCE(NULLIF(trim(p_custom_config->>'title'), ''), 'Custom Practice Set');

    INSERT INTO public.attempts(
      user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_uid, v_guest_id, p_mode, v_title,
      v_is_timed, false, false, false, true,
      v_pos_num, 1, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    IF v_custom_qids IS NOT NULL AND array_length(v_custom_qids, 1) > 0 THEN
      WITH picked AS (
        SELECT DISTINCT ON (q.id)
          q.id AS question_id,
          q.subject_pool,
          qv.id AS question_version_id,
          s.name_en AS sec_en,
          s.name_hi AS sec_hi,
          CASE WHEN q.subject_pool = 'english' THEN 'english_only' ELSE 'bilingual' END AS lang_policy,
          COALESCE(array_position(v_custom_qids, q.id), 9999) AS req_ord
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        JOIN public.subjects s ON s.id = q.subject_pool
        WHERE q.deleted_at IS NULL
          AND q.review_status = 'published'
          AND q.id = ANY(v_custom_qids)
        ORDER BY q.id
      ),
      limited AS (
        SELECT
          *,
          (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
          (row_number() OVER (ORDER BY req_ord, question_id) - 1)::int AS ord
        FROM picked
        ORDER BY req_ord, question_id
        LIMIT v_custom_count
      )
      INSERT INTO public.attempt_items(
        attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
        language_policy, question_id, question_version_id, option_permutation
      )
      SELECT
        v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
      FROM limited;
    ELSE
      WITH picked AS (
        SELECT DISTINCT ON (q.id)
          q.id AS question_id,
          q.subject_pool,
          qv.id AS question_version_id,
          s.name_en AS sec_en,
          s.name_hi AS sec_hi,
          CASE WHEN q.subject_pool = 'english' THEN 'english_only' ELSE 'bilingual' END AS lang_policy
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        JOIN public.subjects s ON s.id = q.subject_pool
        WHERE q.deleted_at IS NULL
          AND q.review_status = 'published'
          AND q.subject_pool = ANY(v_custom_pools)
          AND (v_custom_diff IS NULL OR q.difficulty = v_custom_diff)
          AND (v_custom_topic IS NULL OR lower(q.topic) = v_custom_topic)
        ORDER BY q.id, random()
      ),
      limited AS (
        SELECT
          *,
          (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
          (row_number() OVER (ORDER BY subject_pool, random()) - 1)::int AS ord
        FROM picked
        LIMIT v_custom_count
      )
      INSERT INTO public.attempt_items(
        attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
        language_policy, question_id, question_version_id, option_permutation
      )
      SELECT
        v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
      FROM limited;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.attempt_items WHERE attempt_id = v_attempt_id) THEN
      DELETE FROM public.attempts WHERE id = v_attempt_id;
      RAISE EXCEPTION 'NO_PUBLISHED_QUESTIONS: No published questions match your filter criteria';
    END IF;
  END IF;

  RETURN public.get_attempt_questions(v_attempt_id, p_guest_token);
END;
$$;

-- 7. Enterprise Admin Dashboard Analytics with Date Filters & Real Time-Series Charts
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_analytics_cms(
  p_days int DEFAULT 30,
  p_start_date date DEFAULT NULL,
  p_end_date date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_end date := COALESCE(p_end_date, (timezone('Asia/Kolkata', now()))::date);
  v_start date := COALESCE(p_start_date, v_end - GREATEST(1, LEAST(COALESCE(p_days, 30), 365)) + 1);
  v_daily jsonb := '[]'::jsonb;
  v_pop_exams jsonb := '[]'::jsonb;
  v_completion jsonb := '{}'::jsonb;
  v_recent jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_start > v_end THEN
    v_start := v_end - 29;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'day', d::date,
    'registrations', COALESCE((
      SELECT COUNT(*) FROM public.profiles p
      LEFT JOIN public.user_roles ur ON ur.user_id = p.id
      WHERE p.deleted_at IS NULL AND COALESCE(ur.role, 'learner') = 'learner'
        AND (timezone('Asia/Kolkata', p.created_at))::date = d::date
    ), 0),
    'attempts', COALESCE((
      SELECT COUNT(*) FROM public.attempts a
      WHERE (timezone('Asia/Kolkata', a.created_at))::date = d::date
    ), 0),
    'questions_created', COALESCE((
      SELECT COUNT(*) FROM public.questions q
      WHERE q.deleted_at IS NULL AND (timezone('Asia/Kolkata', q.created_at))::date = d::date
    ), 0),
    'published_events', COALESCE((
      SELECT COUNT(*) FROM public.review_events re
      WHERE re.to_status = 'published' AND (timezone('Asia/Kolkata', re.created_at))::date = d::date
    ), 0)
  ) ORDER BY d), '[]'::jsonb)
  INTO v_daily
  FROM generate_series(v_start, v_end, interval '1 day') AS d;

  SELECT COALESCE(jsonb_agg(ep ORDER BY ep.attempts_count DESC), '[]'::jsonb)
  INTO v_pop_exams
  FROM (
    SELECT
      t.slug,
      t.title_en,
      t.mode,
      COUNT(a.id)::int AS attempts_count,
      COUNT(a.id) FILTER (WHERE a.status = 'submitted')::int AS completed_count,
      ROUND(AVG(ar.accuracy_pct)::numeric, 1) AS avg_accuracy_pct
    FROM public.tests t
    LEFT JOIN public.attempts a ON a.test_id = t.id
      AND (timezone('Asia/Kolkata', a.created_at))::date BETWEEN v_start AND v_end
    LEFT JOIN public.attempt_results ar ON ar.attempt_id = a.id
    WHERE t.status = 'published'
    GROUP BY t.id, t.slug, t.title_en, t.mode
    ORDER BY attempts_count DESC, t.created_at DESC
    LIMIT 8
  ) ep;

  SELECT jsonb_build_object(
    'in_progress', COUNT(*) FILTER (WHERE status = 'in_progress')::int,
    'submitted', COUNT(*) FILTER (WHERE status = 'submitted')::int,
    'expired', COUNT(*) FILTER (WHERE status = 'expired')::int
  ) INTO v_completion
  FROM public.attempts
  WHERE (timezone('Asia/Kolkata', created_at))::date BETWEEN v_start AND v_end;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'actor_role', a.actor_role,
    'action', a.action,
    'entity_type', a.entity_type,
    'entity_id', a.entity_id,
    'summary', a.summary,
    'created_at', a.created_at
  ) ORDER BY a.created_at DESC), '[]'::jsonb)
  INTO v_recent
  FROM (SELECT * FROM public.audit_logs ORDER BY created_at DESC LIMIT 15) a;

  RETURN jsonb_build_object(
    'range', jsonb_build_object('start', v_start, 'end', v_end),
    'kpis', jsonb_build_object(
      'registered_students', (SELECT COUNT(*) FROM public.profiles p LEFT JOIN public.user_roles ur ON ur.user_id = p.id WHERE p.deleted_at IS NULL AND COALESCE(ur.role, 'learner') = 'learner'),
      'active_students', (SELECT COUNT(DISTINCT a.user_id) FROM public.attempts a WHERE a.user_id IS NOT NULL AND (timezone('Asia/Kolkata', a.created_at))::date BETWEEN v_start AND v_end),
      'new_registrations', (SELECT COUNT(*) FROM public.profiles p LEFT JOIN public.user_roles ur ON ur.user_id = p.id WHERE p.deleted_at IS NULL AND COALESCE(ur.role, 'learner') = 'learner' AND (timezone('Asia/Kolkata', p.created_at))::date BETWEEN v_start AND v_end),
      'total_categories', (SELECT COUNT(*) FROM public.categories WHERE is_archived = false),
      'total_exams', (SELECT COUNT(*) FROM public.exams WHERE is_archived = false),
      'public_exams', (SELECT COUNT(*) FROM public.exams WHERE is_public = true AND is_archived = false),
      'total_subjects', (SELECT COUNT(*) FROM public.subjects),
      'total_topics', (SELECT COUNT(*) FROM public.topics WHERE is_archived = false),
      'total_subtopics', (SELECT COUNT(*) FROM public.subtopics WHERE is_archived = false),
      'total_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL),
      'draft_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'draft'),
      'pending_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status IN ('pending_review', 'in_review')),
      'approved_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'approved'),
      'published_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'published'),
      'archived_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'archived'),
      'published_tests', (SELECT COUNT(*) FROM public.tests WHERE status = 'published'),
      'draft_tests', (SELECT COUNT(*) FROM public.tests WHERE status NOT IN ('published', 'archived')),
      'completed_attempts', (SELECT COUNT(*) FROM public.attempts WHERE status = 'submitted' AND (timezone('Asia/Kolkata', created_at))::date BETWEEN v_start AND v_end),
      'avg_student_accuracy', (SELECT ROUND(AVG(ar.accuracy_pct)::numeric, 1) FROM public.attempt_results ar JOIN public.attempts a ON a.id = ar.attempt_id WHERE (timezone('Asia/Kolkata', a.created_at))::date BETWEEN v_start AND v_end),
      'open_issues', (SELECT COUNT(*) FROM public.issue_reports WHERE status IN ('open', 'in_review')),
      'total_issues', (SELECT COUNT(*) FROM public.issue_reports),
      'draft_resources', (SELECT COUNT(*) FROM public.resources WHERE review_status IN ('draft', 'pending_review'))
    ),
    'daily_series', v_daily,
    'popular_tests', v_pop_exams,
    'test_completion', v_completion,
    'recent_activities', v_recent
  );
END;
$$;

-- 8. Hierarchical Taxonomy & Subtopics Management Upgrades
CREATE OR REPLACE FUNCTION public.upsert_category_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id text := lower(regexp_replace(trim(COALESCE(p_payload->>'id', '')), '[^a-z0-9_]+', '_', 'g'));
  v_slug text := lower(regexp_replace(trim(COALESCE(NULLIF(p_payload->>'slug', ''), v_id)), '[^a-z0-9-]+', '-', 'g'));
  v_name_en text := trim(COALESCE(p_payload->>'name_en', ''));
  v_name_hi text := trim(COALESCE(NULLIF(p_payload->>'name_hi', ''), v_name_en));
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;
  v_id := trim(both '_' FROM v_id);
  IF v_id = '' OR v_name_en = '' THEN
    RAISE EXCEPTION 'INVALID_CATEGORY: id and name_en required';
  END IF;

  INSERT INTO public.categories(id, slug, name_en, name_hi, description_en, description_hi, sort_order, is_public, is_archived)
  VALUES (
    v_id, trim(both '-' FROM v_slug), v_name_en, v_name_hi,
    COALESCE(p_payload->>'description_en', ''),
    COALESCE(p_payload->>'description_hi', ''),
    COALESCE((p_payload->>'sort_order')::int, 50),
    COALESCE((p_payload->>'is_public')::boolean, true),
    COALESCE((p_payload->>'is_archived')::boolean, false)
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name_en = EXCLUDED.name_en,
    name_hi = EXCLUDED.name_hi,
    description_en = EXCLUDED.description_en,
    description_hi = EXCLUDED.description_hi,
    sort_order = EXCLUDED.sort_order,
    is_public = EXCLUDED.is_public,
    is_archived = EXCLUDED.is_archived;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_category', 'category', v_id, v_name_en || CASE WHEN COALESCE((p_payload->>'is_archived')::boolean, false) THEN ' (archived)' ELSE '' END);

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_exam_full_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id text := lower(regexp_replace(trim(COALESCE(p_payload->>'id', '')), '[^a-z0-9_]+', '_', 'g'));
  v_slug text := lower(regexp_replace(trim(COALESCE(NULLIF(p_payload->>'slug', ''), v_id)), '[^a-z0-9-]+', '-', 'g'));
  v_cat text := trim(COALESCE(p_payload->>'category_id', ''));
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(NULLIF(p_payload->>'title_hi', ''), v_title_en));
  v_desc_en text := COALESCE(p_payload->>'description_en', '');
  v_desc_hi text := COALESCE(p_payload->>'description_hi', '');
  v_stage text := COALESCE(NULLIF(trim(p_payload->>'stage'), ''), 'Preliminary');
  v_ver_num int := GREATEST(1, COALESCE((p_payload->>'version')::int, 1));
  v_is_public boolean := COALESCE((p_payload->>'is_public')::boolean, false);
  v_is_featured boolean := COALESCE((p_payload->>'is_featured')::boolean, false);
  v_is_archived boolean := COALESCE((p_payload->>'is_archived')::boolean, false);
  v_ver_status text := COALESCE(NULLIF(trim(p_payload->>'verification_status'), ''), 'practice_draft');
  v_dur int := GREATEST(1, COALESCE((p_payload->>'duration_min')::int, 60));
  v_tot_q int := GREATEST(1, COALESCE((p_payload->>'total_questions')::int, 100));
  v_tot_m numeric(8,2) := GREATEST(1, COALESCE((p_payload->>'total_marks')::numeric, 200));
  v_pos_num int := GREATEST(1, COALESCE((p_payload->>'positive_num')::int, 1));
  v_pos_den int := GREATEST(1, COALESCE((p_payload->>'positive_den')::int, 1));
  v_neg_num int := GREATEST(0, COALESCE((p_payload->>'negative_num')::int, 0));
  v_neg_den int := GREATEST(1, COALESCE((p_payload->>'negative_den')::int, 1));
  v_sec_timing boolean := COALESCE((p_payload->>'sectional_timing')::boolean, false);
  v_sec_lock boolean := COALESCE((p_payload->>'sectional_lock')::boolean, false);
  v_lang_pol text := COALESCE(NULLIF(trim(p_payload->>'language_policy'), ''), 'bilingual');
  v_sec_counts jsonb := COALESCE(p_payload->'section_counts', '[]'::jsonb);
  v_src_title text := NULLIF(trim(p_payload->>'source_title'), '');
  v_src_url text := NULLIF(trim(p_payload->>'source_url'), '');
  v_notes_en text := COALESCE(p_payload->>'notes_en', '');
  v_notes_hi text := COALESCE(p_payload->>'notes_hi', '');
  v_instr_en text := COALESCE(p_payload->>'instructions_en', '');
  v_instr_hi text := COALESCE(p_payload->>'instructions_hi', '');
  v_ev_id uuid;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_ver_status = 'verified' AND NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only reviewer/admin/owner can mark exam_version verified';
  END IF;

  IF v_ver_status = 'verified' AND (v_src_url IS NULL OR v_src_title IS NULL) THEN
    RAISE EXCEPTION 'SOURCE_VERIFICATION_REQUIRED: Verified patterns require official source_title and source_url';
  END IF;

  v_id := trim(both '_' FROM v_id);
  IF v_id = '' OR v_cat = '' OR v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_EXAM: id, category_id, and title_en required';
  END IF;

  IF v_src_url IS NOT NULL AND v_src_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_URL: source_url must be http/https';
  END IF;

  INSERT INTO public.exams(id, slug, category_id, title_en, title_hi, description_en, description_hi, stage, is_public, is_featured, is_archived)
  VALUES (v_id, trim(both '-' FROM v_slug), v_cat, v_title_en, v_title_hi, v_desc_en, v_desc_hi, v_stage, v_is_public, v_is_featured, v_is_archived)
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    category_id = EXCLUDED.category_id,
    title_en = EXCLUDED.title_en,
    title_hi = EXCLUDED.title_hi,
    description_en = EXCLUDED.description_en,
    description_hi = EXCLUDED.description_hi,
    stage = EXCLUDED.stage,
    is_public = EXCLUDED.is_public,
    is_featured = EXCLUDED.is_featured,
    is_archived = EXCLUDED.is_archived;

  UPDATE public.exam_versions SET is_active = false WHERE exam_id = v_id AND version <> v_ver_num;

  INSERT INTO public.exam_versions(
    exam_id, version, verification_status, source_title, source_url, stage,
    duration_min, total_questions, total_marks, sectional_timing, sectional_lock, language_policy,
    positive_num, positive_den, negative_num, negative_den,
    section_counts, notes_en, notes_hi, instructions_en, instructions_hi, last_verified_date, is_active
  ) VALUES (
    v_id, v_ver_num, v_ver_status, v_src_title, v_src_url, v_stage,
    v_dur, v_tot_q, v_tot_m, v_sec_timing, v_sec_lock, v_lang_pol,
    v_pos_num, v_pos_den, v_neg_num, v_neg_den,
    v_sec_counts, v_notes_en, v_notes_hi, v_instr_en, v_instr_hi,
    CASE WHEN v_ver_status = 'verified' THEN current_date ELSE NULL END,
    true
  )
  ON CONFLICT (exam_id, version) DO UPDATE SET
    verification_status = EXCLUDED.verification_status,
    source_title = EXCLUDED.source_title,
    source_url = EXCLUDED.source_url,
    stage = EXCLUDED.stage,
    duration_min = EXCLUDED.duration_min,
    total_questions = EXCLUDED.total_questions,
    total_marks = EXCLUDED.total_marks,
    sectional_timing = EXCLUDED.sectional_timing,
    sectional_lock = EXCLUDED.sectional_lock,
    language_policy = EXCLUDED.language_policy,
    positive_num = EXCLUDED.positive_num,
    positive_den = EXCLUDED.positive_den,
    negative_num = EXCLUDED.negative_num,
    negative_den = EXCLUDED.negative_den,
    section_counts = EXCLUDED.section_counts,
    notes_en = EXCLUDED.notes_en,
    notes_hi = EXCLUDED.notes_hi,
    instructions_en = EXCLUDED.instructions_en,
    instructions_hi = EXCLUDED.instructions_hi,
    last_verified_date = CASE WHEN EXCLUDED.verification_status = 'verified' THEN current_date ELSE public.exam_versions.last_verified_date END,
    is_active = true
  RETURNING id INTO v_ev_id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_exam_full', 'exam', v_id, 'v' || v_ver_num || ' public=' || v_is_public::text || ', pattern=' || v_ver_status);

  RETURN jsonb_build_object('ok', true, 'exam_id', v_id, 'exam_version_id', v_ev_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_subtopic_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_topic_id uuid := NULLIF(trim(COALESCE(p_payload->>'topic_id', '')), '')::uuid;
  v_slug text := lower(regexp_replace(trim(COALESCE(p_payload->>'slug', '')), '[^a-z0-9_-]+', '-', 'g'));
  v_name_en text := trim(COALESCE(p_payload->>'name_en', ''));
  v_name_hi text := trim(COALESCE(NULLIF(p_payload->>'name_hi', ''), v_name_en));
  v_id uuid;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;
  v_slug := trim(both '-_' FROM v_slug);
  IF v_topic_id IS NULL OR v_slug = '' OR v_name_en = '' THEN
    RAISE EXCEPTION 'INVALID_SUBTOPIC: topic_id, slug, and name_en required';
  END IF;

  INSERT INTO public.subtopics(topic_id, slug, name_en, name_hi, is_archived)
  VALUES (v_topic_id, v_slug, v_name_en, v_name_hi, COALESCE((p_payload->>'is_archived')::boolean, false))
  ON CONFLICT (topic_id, slug) DO UPDATE SET
    name_en = EXCLUDED.name_en,
    name_hi = EXCLUDED.name_hi,
    is_archived = EXCLUDED.is_archived
  RETURNING id INTO v_id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_subtopic', 'subtopic', v_slug, v_name_en);

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'slug', v_slug);
END;
$$;

-- 9. Question CMS Upgrades: Subtopic, Review Comments, Clone, Restore, Bulk Tags/Topic
CREATE OR REPLACE FUNCTION public.upsert_question_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_qid text := trim(COALESCE(p_payload->>'id', ''));
  v_pool text := trim(COALESCE(p_payload->>'subjectPool', ''));
  v_next_ver int := 1;
  v_qv_id uuid;
  v_correct int := (p_payload->>'correctIndex')::int;
  v_status text := COALESCE(NULLIF(trim(p_payload->>'reviewStatus'), ''), 'pending_review');
  v_media text := NULLIF(trim(p_payload->>'mediaUrl'), '');
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff write role required';
  END IF;

  IF v_status NOT IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported reviewStatus %', v_status;
  END IF;

  IF v_media IS NOT NULL AND v_media !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_MEDIA_URL: mediaUrl must start with http:// or https://';
  END IF;

  IF v_role = 'editor' AND v_status IN ('approved', 'published') THEN
    v_status := 'pending_review';
  ELSIF v_status = 'published' THEN
    v_status := 'approved';
  END IF;

  IF v_qid = '' OR v_pool = '' OR v_correct IS NULL OR v_correct < 0 OR v_correct > 3 THEN
    RAISE EXCEPTION 'INVALID_QUESTION: Missing required fields or invalid correctIndex';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  SELECT COALESCE(MAX(current_version), 0) + 1 INTO v_next_ver FROM public.questions WHERE id = v_qid;

  INSERT INTO public.questions(
    id, subject_pool, topic, subtopic, difficulty, origin, source_title, source_url,
    review_status, tags, current_version, created_by, updated_at
  ) VALUES (
    v_qid,
    v_pool,
    COALESCE(NULLIF(trim(p_payload->>'topic'), ''), 'general'),
    NULLIF(trim(COALESCE(p_payload->>'subtopic', '')), ''),
    COALESCE(NULLIF(p_payload->>'difficulty', ''), 'medium'),
    COALESCE(NULLIF(p_payload->>'origin', ''), 'original_practice'),
    NULLIF(trim(p_payload->>'sourceTitle'), ''),
    NULLIF(trim(p_payload->>'sourceUrl'), ''),
    v_status,
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
    v_next_ver,
    v_uid,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    subject_pool = EXCLUDED.subject_pool,
    topic = EXCLUDED.topic,
    subtopic = EXCLUDED.subtopic,
    difficulty = EXCLUDED.difficulty,
    origin = EXCLUDED.origin,
    source_title = EXCLUDED.source_title,
    source_url = EXCLUDED.source_url,
    review_status = EXCLUDED.review_status,
    tags = EXCLUDED.tags,
    current_version = v_next_ver,
    updated_at = now();

  INSERT INTO public.question_versions(
    question_id, version, question_en, question_hi, options_en, options_hi,
    passage_en, passage_hi, media_url, edited_by
  ) VALUES (
    v_qid,
    v_next_ver,
    trim(p_payload->>'question_en'),
    trim(COALESCE(NULLIF(p_payload->>'question_hi', ''), p_payload->>'question_en')),
    p_payload->'options_en',
    COALESCE(p_payload->'options_hi', p_payload->'options_en'),
    NULLIF(trim(COALESCE(p_payload->>'passage_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'passage_hi', '')), ''),
    v_media,
    v_uid
  ) RETURNING id INTO v_qv_id;

  INSERT INTO private_assessment.answer_keys(
    question_version_id, question_id, correct_index, explanation_en, explanation_hi
  ) VALUES (
    v_qv_id,
    v_qid,
    v_correct,
    NULLIF(trim(p_payload->>'explanation_en'), ''),
    NULLIF(trim(p_payload->>'explanation_hi'), '')
  );

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_question', 'question', v_qid, 'Version ' || v_next_ver || ' (' || v_status || ')');

  RETURN jsonb_build_object('ok', true, 'id', v_qid, 'version', v_next_ver, 'question_version_id', v_qv_id, 'review_status', v_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_question_for_cms(p_question_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_q public.questions;
  v_qv public.question_versions;
  v_ak private_assessment.answer_keys;
  v_reviews jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT * INTO v_q FROM public.questions WHERE id = p_question_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Question not found';
  END IF;

  SELECT * INTO v_qv FROM public.question_versions WHERE question_id = v_q.id AND version = v_q.current_version;
  SELECT * INTO v_ak FROM private_assessment.answer_keys WHERE question_version_id = v_qv.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', re.id,
    'from_status', re.from_status,
    'to_status', re.to_status,
    'notes', re.notes,
    'reviewer_name', COALESCE(p.display_name, 'Reviewer'),
    'created_at', re.created_at
  ) ORDER BY re.created_at DESC), '[]'::jsonb)
  INTO v_reviews
  FROM public.review_events re
  LEFT JOIN public.profiles p ON p.id = re.reviewer_id
  WHERE re.entity_type = 'question' AND re.entity_id = v_q.id;

  RETURN jsonb_build_object(
    'id', v_q.id,
    'subjectPool', v_q.subject_pool,
    'topic', v_q.topic,
    'subtopic', COALESCE(v_q.subtopic, ''),
    'difficulty', v_q.difficulty,
    'origin', v_q.origin,
    'sourceTitle', COALESCE(v_q.source_title, ''),
    'sourceUrl', COALESCE(v_q.source_url, ''),
    'reviewStatus', v_q.review_status,
    'tags', COALESCE(v_q.tags, '{}'),
    'current_version', v_q.current_version,
    'question_en', v_qv.question_en,
    'question_hi', v_qv.question_hi,
    'passage_en', COALESCE(v_qv.passage_en, ''),
    'passage_hi', COALESCE(v_qv.passage_hi, ''),
    'mediaUrl', COALESCE(v_qv.media_url, ''),
    'options_en', v_qv.options_en,
    'options_hi', v_qv.options_hi,
    'correctIndex', v_ak.correct_index,
    'explanation_en', COALESCE(v_ak.explanation_en, ''),
    'explanation_hi', COALESCE(v_ak.explanation_hi, ''),
    'reviewEvents', v_reviews
  );
END;
$$;

-- Upgrade list_questions_paginated_cms with origin + subtopic + exam filter (drop old 9-arg signature first to prevent overload ambiguity)
DROP FUNCTION IF EXISTS public.list_questions_paginated_cms(text, text, text, text, text, boolean, timestamptz, text, int);
CREATE OR REPLACE FUNCTION public.list_questions_paginated_cms(
  p_search text DEFAULT '',
  p_pool text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_difficulty text DEFAULT NULL,
  p_topic text DEFAULT NULL,
  p_approved_only boolean DEFAULT false,
  p_cursor_updated_at timestamptz DEFAULT NULL,
  p_cursor_id text DEFAULT NULL,
  p_limit int DEFAULT 25,
  p_origin text DEFAULT NULL,
  p_subtopic text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_search text := trim(COALESCE(p_search, ''));
  v_pool text := NULLIF(trim(COALESCE(p_pool, '')), '');
  v_status text := NULLIF(trim(COALESCE(p_status, '')), '');
  v_diff text := NULLIF(trim(COALESCE(p_difficulty, '')), '');
  v_topic text := NULLIF(lower(trim(COALESCE(p_topic, ''))), '');
  v_origin text := NULLIF(trim(COALESCE(p_origin, '')), '');
  v_subtopic text := NULLIF(lower(trim(COALESCE(p_subtopic, ''))), '');
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 100);
  v_total_matching bigint := 0;
  v_items jsonb := '[]'::jsonb;
  v_has_more boolean := false;
  v_next_ts timestamptz := NULL;
  v_next_id text := NULL;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_search = '' THEN
    SELECT COUNT(*) INTO v_total_matching
    FROM public.questions q
    WHERE q.deleted_at IS NULL
      AND (v_pool IS NULL OR q.subject_pool = v_pool)
      AND (v_status IS NULL OR q.review_status = v_status)
      AND (NOT COALESCE(p_approved_only, false) OR q.review_status IN ('approved', 'published'))
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND (v_topic IS NULL OR lower(q.topic) LIKE '%' || v_topic || '%')
      AND (v_origin IS NULL OR q.origin = v_origin)
      AND (v_subtopic IS NULL OR lower(COALESCE(q.subtopic, '')) LIKE '%' || v_subtopic || '%');
  ELSE
    SELECT COUNT(*) INTO v_total_matching
    FROM public.questions q
    JOIN public.question_versions qv
      ON qv.question_id = q.id AND qv.version = q.current_version
    WHERE q.deleted_at IS NULL
      AND (v_pool IS NULL OR q.subject_pool = v_pool)
      AND (v_status IS NULL OR q.review_status = v_status)
      AND (NOT COALESCE(p_approved_only, false) OR q.review_status IN ('approved', 'published'))
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND (v_topic IS NULL OR lower(q.topic) LIKE '%' || v_topic || '%')
      AND (v_origin IS NULL OR q.origin = v_origin)
      AND (v_subtopic IS NULL OR lower(COALESCE(q.subtopic, '')) LIKE '%' || v_subtopic || '%')
      AND (
        q.id ILIKE '%' || v_search || '%'
        OR q.topic ILIKE '%' || v_search || '%'
        OR to_tsvector('simple', COALESCE(qv.question_en, '') || ' ' || COALESCE(qv.question_hi, ''))
           @@ plainto_tsquery('simple', v_search)
        OR qv.question_en ILIKE '%' || v_search || '%'
        OR qv.question_hi ILIKE '%' || v_search || '%'
      );
  END IF;

  WITH page_plus_one AS (
    SELECT
      q.id,
      q.subject_pool,
      q.topic,
      q.subtopic,
      q.difficulty,
      q.origin,
      q.source_title,
      q.review_status,
      q.current_version,
      q.tags,
      q.updated_at,
      qv.question_en,
      qv.question_hi,
      row_number() OVER (ORDER BY q.updated_at DESC, q.id DESC) AS rn
    FROM public.questions q
    JOIN public.question_versions qv
      ON qv.question_id = q.id AND qv.version = q.current_version
    WHERE q.deleted_at IS NULL
      AND (v_pool IS NULL OR q.subject_pool = v_pool)
      AND (v_status IS NULL OR q.review_status = v_status)
      AND (NOT COALESCE(p_approved_only, false) OR q.review_status IN ('approved', 'published'))
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND (v_topic IS NULL OR lower(q.topic) LIKE '%' || v_topic || '%')
      AND (v_origin IS NULL OR q.origin = v_origin)
      AND (v_subtopic IS NULL OR lower(COALESCE(q.subtopic, '')) LIKE '%' || v_subtopic || '%')
      AND (
        v_search = ''
        OR q.id ILIKE '%' || v_search || '%'
        OR q.topic ILIKE '%' || v_search || '%'
        OR to_tsvector('simple', COALESCE(qv.question_en, '') || ' ' || COALESCE(qv.question_hi, ''))
           @@ plainto_tsquery('simple', v_search)
        OR qv.question_en ILIKE '%' || v_search || '%'
        OR qv.question_hi ILIKE '%' || v_search || '%'
      )
      AND (
        p_cursor_updated_at IS NULL
        OR p_cursor_id IS NULL
        OR (q.updated_at, q.id) < (p_cursor_updated_at, p_cursor_id)
      )
    ORDER BY q.updated_at DESC, q.id DESC
    LIMIT v_lim + 1
  ),
  trimmed AS (
    SELECT * FROM page_plus_one WHERE rn <= v_lim ORDER BY rn
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', t.id,
      'subject_pool', t.subject_pool,
      'topic', t.topic,
      'subtopic', COALESCE(t.subtopic, ''),
      'difficulty', t.difficulty,
      'origin', t.origin,
      'source_title', COALESCE(t.source_title, ''),
      'review_status', t.review_status,
      'current_version', t.current_version,
      'tags', t.tags,
      'updated_at', t.updated_at,
      'question_en', t.question_en,
      'question_hi', t.question_hi
    ) ORDER BY t.rn), '[]'::jsonb),
    EXISTS (SELECT 1 FROM page_plus_one WHERE rn > v_lim),
    (SELECT t2.updated_at FROM trimmed t2 ORDER BY t2.rn DESC LIMIT 1),
    (SELECT t2.id FROM trimmed t2 ORDER BY t2.rn DESC LIMIT 1)
  INTO v_items, v_has_more, v_next_ts, v_next_id
  FROM trimmed t;

  RETURN jsonb_build_object(
    'items', v_items,
    'has_more', COALESCE(v_has_more, false),
    'next_cursor_updated_at', CASE WHEN COALESCE(v_has_more, false) THEN v_next_ts ELSE NULL END,
    'next_cursor_id', CASE WHEN COALESCE(v_has_more, false) THEN v_next_id ELSE NULL END,
    'total_matching', v_total_matching
  );
END;
$$;

-- Upgrade transition_question_status to allow archived restoration & reviewer rejection back to draft/pending_review with notes
CREATE OR REPLACE FUNCTION public.transition_question_status(p_question_id text, p_to_status text, p_notes text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_prev text;
BEGIN
  IF p_to_status NOT IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported status %', p_to_status;
  END IF;

  IF p_to_status IN ('approved', 'published', 'archived') THEN
    IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
      RAISE EXCEPTION 'FORBIDDEN: Only reviewer/admin/owner can transition to %', p_to_status;
    END IF;
  ELSIF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT review_status INTO v_prev FROM public.questions WHERE id = p_question_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Question not found';
  END IF;

  IF p_to_status = 'published' AND v_prev NOT IN ('approved', 'published') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Question % must be approved before publishing (current: %)', p_question_id, v_prev;
  END IF;

  IF p_to_status = 'approved' AND v_prev NOT IN ('pending_review', 'in_review', 'approved') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Question % must be pending_review or in_review before approval (current: %)', p_question_id, v_prev;
  END IF;

  IF v_prev = 'archived' AND p_to_status NOT IN ('draft', 'pending_review', 'archived') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Archived question % must be restored to draft or pending_review first', p_question_id;
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  UPDATE public.questions
  SET review_status = p_to_status, updated_at = now()
  WHERE id = p_question_id;

  INSERT INTO public.review_events(entity_type, entity_id, from_status, to_status, reviewer_id, notes)
  VALUES ('question', p_question_id, v_prev, p_to_status, v_uid, p_notes);

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'transition_question', 'question', p_question_id, v_prev || ' -> ' || p_to_status || COALESCE(' (' || NULLIF(trim(p_notes), '') || ')', ''));

  RETURN jsonb_build_object('ok', true, 'id', p_question_id, 'status', p_to_status, 'from_status', v_prev);
END;
$$;

CREATE OR REPLACE FUNCTION public.clone_question_cms(
  p_source_id text,
  p_new_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_src public.questions;
  v_qv public.question_versions;
  v_ak private_assessment.answer_keys;
  v_new_id text := trim(COALESCE(p_new_id, ''));
  v_new_qv_id uuid;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;
  IF v_new_id = '' THEN
    RAISE EXCEPTION 'INVALID_ID: New question ID required';
  END IF;
  IF EXISTS (SELECT 1 FROM public.questions WHERE id = v_new_id) THEN
    RAISE EXCEPTION 'DUPLICATE_ID: Question ID % already exists', v_new_id;
  END IF;

  SELECT * INTO v_src FROM public.questions WHERE id = p_source_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Source question not found';
  END IF;

  SELECT * INTO v_qv FROM public.question_versions WHERE question_id = v_src.id AND version = v_src.current_version;
  SELECT * INTO v_ak FROM private_assessment.answer_keys WHERE question_version_id = v_qv.id;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  INSERT INTO public.questions(
    id, subject_pool, topic, subtopic, difficulty, origin, source_title, source_url,
    review_status, tags, current_version, created_by, updated_at
  ) VALUES (
    v_new_id, v_src.subject_pool, v_src.topic, v_src.subtopic, v_src.difficulty, v_src.origin,
    v_src.source_title, v_src.source_url, 'draft', v_src.tags, 1, v_uid, now()
  );

  INSERT INTO public.question_versions(
    question_id, version, question_en, question_hi, options_en, options_hi,
    passage_en, passage_hi, media_url, edited_by
  ) VALUES (
    v_new_id, 1, v_qv.question_en, v_qv.question_hi, v_qv.options_en, v_qv.options_hi,
    v_qv.passage_en, v_qv.passage_hi, v_qv.media_url, v_uid
  ) RETURNING id INTO v_new_qv_id;

  INSERT INTO private_assessment.answer_keys(question_version_id, question_id, correct_index, explanation_en, explanation_hi)
  VALUES (v_new_qv_id, v_new_id, v_ak.correct_index, v_ak.explanation_en, v_ak.explanation_hi);

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'clone_question', 'question', v_new_id, 'Cloned from ' || p_source_id || ' as draft');

  RETURN jsonb_build_object('ok', true, 'id', v_new_id, 'review_status', 'draft');
END;
$$;

CREATE OR REPLACE FUNCTION public.bulk_assign_question_metadata_cms(
  p_question_ids text[],
  p_topic text DEFAULT NULL,
  p_subtopic text DEFAULT NULL,
  p_tags text[] DEFAULT NULL,
  p_replace_tags boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_topic text := NULLIF(lower(trim(COALESCE(p_topic, ''))), '');
  v_subtopic text := NULLIF(lower(trim(COALESCE(p_subtopic, ''))), '');
  v_updated int := 0;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;
  IF p_question_ids IS NULL OR array_length(p_question_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'INVALID_REQUEST: Question IDs array required';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  UPDATE public.questions
  SET
    topic = COALESCE(v_topic, topic),
    subtopic = COALESCE(v_subtopic, subtopic),
    tags = CASE
      WHEN p_tags IS NULL THEN tags
      WHEN p_replace_tags THEN p_tags
      ELSE ARRAY(SELECT DISTINCT unnest(COALESCE(tags, '{}') || p_tags))
    END,
    updated_at = now()
  WHERE id = ANY(p_question_ids) AND deleted_at IS NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'bulk_assign_metadata', 'question', 'bulk:' || v_updated::text, 'Updated metadata on ' || v_updated || ' question(s)');

  RETURN jsonb_build_object('ok', true, 'updated', v_updated);
END;
$$;

-- 10. Test Builder Upgrades: Descriptions, Featured, Live Filter Counts & Auto-Selection
CREATE OR REPLACE FUNCTION public.upsert_test_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id uuid := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_slug text := lower(regexp_replace(trim(COALESCE(p_payload->>'slug', '')), '[^a-z0-9-]+', '-', 'g'));
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(NULLIF(p_payload->>'title_hi', ''), v_title_en));
  v_desc_en text := COALESCE(p_payload->>'description_en', '');
  v_desc_hi text := COALESCE(p_payload->>'description_hi', '');
  v_mode text := COALESCE(NULLIF(trim(p_payload->>'mode'), ''), 'full_mock');
  v_exam_ver_id uuid := NULLIF(trim(COALESCE(p_payload->>'examVersionId', '')), '')::uuid;
  v_series_id uuid := NULLIF(trim(COALESCE(p_payload->>'seriesId', '')), '')::uuid;
  v_is_fixed boolean := COALESCE((p_payload->>'isFixed')::boolean, true);
  v_is_ranked boolean := COALESCE((p_payload->>'isRankedEligible')::boolean, true);
  v_is_public boolean := COALESCE((p_payload->>'isPublic')::boolean, true);
  v_is_featured boolean := COALESCE((p_payload->>'isFeatured')::boolean, false);
  v_duration_min int := COALESCE((p_payload->>'durationMin')::int, 60);
  v_pos_num int := COALESCE((p_payload->>'positiveNum')::int, 1);
  v_pos_den int := COALESCE((p_payload->>'positiveDen')::int, 1);
  v_neg_num int := COALESCE((p_payload->>'negativeNum')::int, 0);
  v_neg_den int := COALESCE((p_payload->>'negativeDen')::int, 1);
  v_sec_timing boolean := COALESCE((p_payload->>'sectionalTiming')::boolean, false);
  v_sec_lock boolean := COALESCE((p_payload->>'sectionalLock')::boolean, false);
  v_am_counts boolean := COALESCE((p_payload->>'answeredMarkedCountsAsAttempted')::boolean, true);
  v_allow_learn boolean := COALESCE((p_payload->>'allowLearningMode')::boolean, false);
  v_shuffle boolean := COALESCE((p_payload->>'shuffleOptions')::boolean, false);
  v_instr_en text := COALESCE(p_payload->>'instructions_en', '');
  v_instr_hi text := COALESCE(p_payload->>'instructions_hi', '');
  v_test public.tests;
  v_tv public.test_versions;
  v_next_ver int := 1;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  v_slug := trim(both '-' FROM v_slug);
  IF v_slug = '' OR v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_TEST: Valid slug and title_en are required';
  END IF;
  IF v_mode NOT IN ('full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq', 'custom_shared') THEN
    RAISE EXCEPTION 'INVALID_TEST: Unsupported mode %', v_mode;
  END IF;
  IF v_duration_min < 0 OR v_pos_num <= 0 OR v_pos_den <= 0 OR v_neg_num < 0 OR v_neg_den <= 0 THEN
    RAISE EXCEPTION 'INVALID_TEST: Invalid duration or marking fraction';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  IF v_id IS NOT NULL THEN
    SELECT * INTO v_test FROM public.tests WHERE id = v_id FOR UPDATE;
  ELSE
    SELECT * INTO v_test FROM public.tests WHERE slug = v_slug FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.tests(
      slug, series_id, exam_version_id, title_en, title_hi, description_en, description_hi,
      mode, is_fixed, is_ranked_eligible, is_public, is_featured, status, current_version, created_by
    ) VALUES (
      v_slug, v_series_id, v_exam_ver_id, v_title_en, v_title_hi, v_desc_en, v_desc_hi,
      v_mode, v_is_fixed, v_is_ranked, v_is_public, v_is_featured, 'draft', 1, v_uid
    ) RETURNING * INTO v_test;

    INSERT INTO public.test_versions(
      test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den,
      sectional_timing, sectional_lock, answered_marked_counts_as_attempted, allow_learning_mode,
      shuffle_options, instructions_en, instructions_hi
    ) VALUES (
      v_test.id, 1, v_duration_min, v_pos_num, v_pos_den, v_neg_num, v_neg_den,
      v_sec_timing, v_sec_lock, v_am_counts, v_allow_learn, v_shuffle, v_instr_en, v_instr_hi
    ) RETURNING * INTO v_tv;
  ELSE
    SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version;

    IF v_tv.published_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.attempts a WHERE a.test_version_id = v_tv.id) THEN
      v_next_ver := v_test.current_version + 1;
      UPDATE public.tests SET
        slug = v_slug,
        series_id = v_series_id,
        exam_version_id = v_exam_ver_id,
        title_en = v_title_en,
        title_hi = v_title_hi,
        description_en = v_desc_en,
        description_hi = v_desc_hi,
        mode = v_mode,
        is_fixed = v_is_fixed,
        is_ranked_eligible = v_is_ranked,
        is_public = v_is_public,
        is_featured = v_is_featured,
        status = 'draft',
        current_version = v_next_ver,
        updated_at = now()
      WHERE id = v_test.id
      RETURNING * INTO v_test;

      INSERT INTO public.test_versions(
        test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den,
        sectional_timing, sectional_lock, answered_marked_counts_as_attempted, allow_learning_mode,
        shuffle_options, instructions_en, instructions_hi
      ) VALUES (
        v_test.id, v_next_ver, v_duration_min, v_pos_num, v_pos_den, v_neg_num, v_neg_den,
        v_sec_timing, v_sec_lock, v_am_counts, v_allow_learn, v_shuffle, v_instr_en, v_instr_hi
      ) RETURNING * INTO v_tv;
    ELSE
      UPDATE public.tests SET
        slug = v_slug,
        series_id = v_series_id,
        exam_version_id = v_exam_ver_id,
        title_en = v_title_en,
        title_hi = v_title_hi,
        description_en = v_desc_en,
        description_hi = v_desc_hi,
        mode = v_mode,
        is_fixed = v_is_fixed,
        is_ranked_eligible = v_is_ranked,
        is_public = v_is_public,
        is_featured = v_is_featured,
        status = 'draft',
        updated_at = now()
      WHERE id = v_test.id
      RETURNING * INTO v_test;

      UPDATE public.test_versions SET
        duration_min = v_duration_min,
        positive_num = v_pos_num,
        positive_den = v_pos_den,
        negative_num = v_neg_num,
        negative_den = v_neg_den,
        sectional_timing = v_sec_timing,
        sectional_lock = v_sec_lock,
        answered_marked_counts_as_attempted = v_am_counts,
        allow_learning_mode = v_allow_learn,
        shuffle_options = v_shuffle,
        instructions_en = v_instr_en,
        instructions_hi = v_instr_hi
      WHERE id = v_tv.id
      RETURNING * INTO v_tv;
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_test_cms', 'test', v_test.slug, 'Saved draft v' || v_test.current_version);

  RETURN jsonb_build_object(
    'ok', true,
    'test_id', v_test.id,
    'slug', v_test.slug,
    'test_version_id', v_tv.id,
    'version', v_test.current_version,
    'status', v_test.status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_select_questions_for_section_cms(
  p_subject text DEFAULT NULL,
  p_topic text DEFAULT NULL,
  p_difficulty text DEFAULT NULL,
  p_count int DEFAULT 20,
  p_exclude_ids text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sub text := NULLIF(trim(COALESCE(p_subject, '')), '');
  v_topic text := NULLIF(lower(trim(COALESCE(p_topic, ''))), '');
  v_diff text := NULLIF(trim(COALESCE(p_difficulty, '')), '');
  v_lim int := LEAST(GREATEST(COALESCE(p_count, 20), 1), 200);
  v_available bigint := 0;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT COUNT(*) INTO v_available
  FROM public.questions q
  JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
  JOIN private_assessment.answer_keys ak ON ak.question_version_id = qv.id
  WHERE q.deleted_at IS NULL
    AND q.review_status IN ('approved', 'published')
    AND (v_sub IS NULL OR q.subject_pool = v_sub)
    AND (v_topic IS NULL OR lower(q.topic) = v_topic)
    AND (v_diff IS NULL OR q.difficulty = v_diff)
    AND NOT (q.id = ANY(COALESCE(p_exclude_ids, '{}')));

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'question_id', sub.id,
    'difficulty', sub.difficulty,
    'review_status', sub.review_status,
    'question_en', sub.question_en
  )), '[]'::jsonb) INTO v_items
  FROM (
    SELECT q.id, q.difficulty, q.review_status, qv.question_en
    FROM public.questions q
    JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
    JOIN private_assessment.answer_keys ak ON ak.question_version_id = qv.id
    WHERE q.deleted_at IS NULL
      AND q.review_status IN ('approved', 'published')
      AND (v_sub IS NULL OR q.subject_pool = v_sub)
      AND (v_topic IS NULL OR lower(q.topic) = v_topic)
      AND (v_diff IS NULL OR q.difficulty = v_diff)
      AND NOT (q.id = ANY(COALESCE(p_exclude_ids, '{}')))
    ORDER BY random()
    LIMIT v_lim
  ) sub;

  RETURN jsonb_build_object('available_count', v_available, 'items', v_items);
END;
$$;

-- 11. Student Management & Safe Account Restriction/Restoration
CREATE OR REPLACE FUNCTION public.list_user_directory_cms(
  p_search text DEFAULT '',
  p_limit int DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_q text := lower(trim(COALESCE(p_search, '')));
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Owner or Admin role required';
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(row_obj), '[]'::jsonb)
    FROM (
      SELECT jsonb_build_object(
        'user_id', u.id,
        'email', u.email::text,
        'display_name', COALESCE(p.display_name, 'Learner'),
        'role', COALESCE(ur.role, 'learner'),
        'account_status', COALESCE(p.account_status, 'active'),
        'restriction_reason', COALESCE(p.restriction_reason, ''),
        'enrolled_exam_ids', COALESCE(p.enrolled_exam_ids, '{}'),
        'preferred_language', COALESCE(p.preferred_lang, 'en'),
        'daily_question_goal', COALESCE(p.daily_goal_questions, 25),
        'weekly_mock_goal', COALESCE(p.weekly_goal_tests, 4),
        'submitted_attempts', COALESCE((SELECT COUNT(*) FROM public.attempts a WHERE a.user_id = u.id AND a.status = 'submitted'), 0),
        'avg_accuracy_pct', (SELECT ROUND(AVG(ar.accuracy_pct)::numeric, 1) FROM public.attempt_results ar WHERE ar.user_id = u.id),
        'reported_issues', COALESCE((SELECT COUNT(*) FROM public.issue_reports ir WHERE ir.user_id = u.id), 0),
        'last_active_at', (SELECT MAX(COALESCE(a.submitted_at, a.created_at)) FROM public.attempts a WHERE a.user_id = u.id),
        'created_at', u.created_at
      ) AS row_obj
      FROM auth.users u
      LEFT JOIN public.profiles p ON p.id = u.id
      LEFT JOIN public.user_roles ur ON ur.user_id = u.id
      WHERE (p.deleted_at IS NULL OR p.id IS NULL)
        AND (
          v_q = ''
          OR lower(COALESCE(u.email::text, '')) LIKE '%' || v_q || '%'
          OR lower(COALESCE(p.display_name, '')) LIKE '%' || v_q || '%'
          OR lower(COALESCE(ur.role, 'learner')) LIKE '%' || v_q || '%'
          OR lower(COALESCE(p.account_status, 'active')) LIKE '%' || v_q || '%'
        )
      ORDER BY u.created_at DESC
      LIMIT v_lim
    ) sub
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_student_detail_cms(p_target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user record;
  v_prof public.profiles;
  v_role text;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Owner or Admin role required';
  END IF;

  SELECT id, email::text AS email, created_at INTO v_user FROM auth.users WHERE id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: User not found';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id;
  SELECT COALESCE(role, 'learner') INTO v_role FROM public.user_roles WHERE user_id = p_target_user_id;

  RETURN jsonb_build_object(
    'user_id', v_user.id,
    'email', v_user.email,
    'created_at', v_user.created_at,
    'display_name', COALESCE(v_prof.display_name, 'Learner'),
    'role', COALESCE(v_role, 'learner'),
    'account_status', COALESCE(v_prof.account_status, 'active'),
    'restriction_reason', COALESCE(v_prof.restriction_reason, ''),
    'restricted_at', v_prof.restricted_at,
    'enrolled_exam_ids', COALESCE(v_prof.enrolled_exam_ids, '{}'),
    'attempts', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', a.id,
        'title_snapshot', a.title_snapshot,
        'mode', a.mode,
        'status', a.status,
        'created_at', a.created_at,
        'submitted_at', a.submitted_at,
        'accuracy_pct', ar.accuracy_pct
      ) ORDER BY a.created_at DESC), '[]'::jsonb)
      FROM public.attempts a
      LEFT JOIN public.attempt_results ar ON ar.attempt_id = a.id
      WHERE a.user_id = p_target_user_id
    ),
    'issues', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', ir.id,
        'question_id', ir.question_id,
        'reason', ir.reason,
        'status', ir.status,
        'created_at', ir.created_at
      ) ORDER BY ir.created_at DESC), '[]'::jsonb)
      FROM public.issue_reports ir
      WHERE ir.user_id = p_target_user_id
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_user_account_status_cms(
  p_target_user_id uuid,
  p_status text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_caller_role text := public.get_user_role(v_uid);
  v_target_role text;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Owner or Admin role required';
  END IF;
  IF p_target_user_id = v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN: Cannot alter own restriction status';
  END IF;
  IF p_status NOT IN ('active', 'restricted') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Account status must be active or restricted';
  END IF;

  SELECT COALESCE(role, 'learner') INTO v_target_role FROM public.user_roles WHERE user_id = p_target_user_id;
  IF v_target_role = 'owner' AND v_caller_role <> 'owner' THEN
    RAISE EXCEPTION 'FORBIDDEN: Cannot restrict an owner account';
  END IF;

  UPDATE public.profiles
  SET
    account_status = p_status,
    restriction_reason = CASE WHEN p_status = 'restricted' THEN NULLIF(trim(p_reason), '') ELSE NULL END,
    restricted_at = CASE WHEN p_status = 'restricted' THEN now() ELSE NULL END,
    restricted_by = CASE WHEN p_status = 'restricted' THEN v_uid ELSE NULL END,
    updated_at = now()
  WHERE id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Profile not found';
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (
    v_uid,
    v_caller_role,
    CASE WHEN p_status = 'restricted' THEN 'restrict_student' ELSE 'restore_student' END,
    'user',
    p_target_user_id::text,
    p_status || COALESCE(': ' || NULLIF(trim(p_reason), ''), '')
  );

  RETURN jsonb_build_object('ok', true, 'user_id', p_target_user_id, 'account_status', p_status);
END;
$$;

-- 12. Upgrade Resource CMS to support all 8 content kinds & Storage attachments
CREATE OR REPLACE FUNCTION public.upsert_resource_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id uuid := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_kind text := trim(COALESCE(p_payload->>'kind', 'notes'));
  v_exam_id text := NULLIF(trim(COALESCE(p_payload->>'exam_id', '')), '');
  v_subject_id text := NULLIF(trim(COALESCE(p_payload->>'subject_id', '')), '');
  v_topic_slug text := NULLIF(trim(COALESCE(p_payload->>'topic_slug', '')), '');
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(p_payload->>'title_hi', ''));
  v_summary_en text := trim(COALESCE(p_payload->>'summary_en', ''));
  v_summary_hi text := trim(COALESCE(p_payload->>'summary_hi', ''));
  v_body_en text := trim(COALESCE(p_payload->>'body_en', ''));
  v_body_hi text := trim(COALESCE(p_payload->>'body_hi', ''));
  v_src_title text := NULLIF(trim(COALESCE(p_payload->>'source_title', '')), '');
  v_src_url text := NULLIF(trim(COALESCE(p_payload->>'source_url', '')), '');
  v_att_url text := NULLIF(trim(COALESCE(p_payload->>'attachment_url', '')), '');
  v_att_name text := NULLIF(trim(COALESCE(p_payload->>'attachment_name', '')), '');
  v_att_mime text := NULLIF(trim(COALESCE(p_payload->>'attachment_mime', '')), '');
  v_expires date := NULLIF(trim(COALESCE(p_payload->>'expires_at', '')), '')::date;
  v_fact_checked date := NULLIF(trim(COALESCE(p_payload->>'fact_checked_at', '')), '')::date;
  v_status text := COALESCE(NULLIF(trim(COALESCE(p_payload->>'review_status', '')), ''), 'pending_review');
  v_row public.resources;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_kind NOT IN ('notes', 'chapter_notes', 'pyq', 'syllabus', 'current_affairs', 'formula', 'practice_instructions', 'article') THEN
    RAISE EXCEPTION 'INVALID_RESOURCE_KIND: Unsupported kind %', v_kind;
  END IF;

  IF v_status NOT IN ('draft', 'pending_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported review_status %', v_status;
  END IF;

  IF v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_RESOURCE: title_en is required';
  END IF;

  IF v_src_url IS NOT NULL AND v_src_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_SOURCE_URL: source_url must begin with http:// or https://';
  END IF;

  IF v_att_url IS NOT NULL AND v_att_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_ATTACHMENT_URL: attachment_url must begin with http:// or https://';
  END IF;

  IF v_role = 'editor' AND v_status IN ('approved', 'published') THEN
    v_status := 'pending_review';
  END IF;

  IF v_status = 'published' AND v_fact_checked IS NULL AND v_kind IN ('pyq', 'syllabus', 'current_affairs') THEN
    v_fact_checked := current_date;
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.resources(
      kind, exam_id, subject_id, topic_slug,
      title_en, title_hi, summary_en, summary_hi, body_en, body_hi,
      source_title, source_url, attachment_url, attachment_name, attachment_mime,
      expires_at, fact_checked_at, review_status, created_by, updated_at
    ) VALUES (
      v_kind, v_exam_id, v_subject_id, v_topic_slug,
      v_title_en, v_title_hi, v_summary_en, v_summary_hi, v_body_en, v_body_hi,
      v_src_title, v_src_url, v_att_url, v_att_name, v_att_mime,
      v_expires, v_fact_checked, v_status, v_uid, now()
    ) RETURNING * INTO v_row;
  ELSE
    UPDATE public.resources SET
      kind = v_kind,
      exam_id = v_exam_id,
      subject_id = v_subject_id,
      topic_slug = v_topic_slug,
      title_en = v_title_en,
      title_hi = v_title_hi,
      summary_en = v_summary_en,
      summary_hi = v_summary_hi,
      body_en = v_body_en,
      body_hi = v_body_hi,
      source_title = v_src_title,
      source_url = v_src_url,
      attachment_url = v_att_url,
      attachment_name = v_att_name,
      attachment_mime = v_att_mime,
      expires_at = v_expires,
      fact_checked_at = v_fact_checked,
      review_status = v_status,
      updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Resource not found';
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_resource', 'resource', v_row.id::text, v_kind || ': ' || v_title_en || ' (' || v_status || ')');

  RETURN to_jsonb(v_row);
END;
$$;

-- 13. Issues Support Desk, Announcements, Website Settings, Global Search, Analytics, Export & Notifications
CREATE OR REPLACE FUNCTION public.list_issues_cms(
  p_status text DEFAULT NULL,
  p_reason text DEFAULT NULL,
  p_limit int DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_status text := NULLIF(trim(COALESCE(p_status, '')), '');
  v_reason text := NULLIF(trim(COALESCE(p_reason, '')), '');
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(sub.row_obj ORDER BY sub.created_at DESC), '[]'::jsonb)
    FROM (
      SELECT
        ir.created_at,
        jsonb_build_object(
          'id', ir.id,
          'question_id', ir.question_id,
          'attempt_id', ir.attempt_id,
          'reason', ir.reason,
          'notes', ir.notes,
          'status', ir.status,
          'resolution_note', ir.resolution_note,
          'assigned_to', ir.assigned_to,
          'assignee_name', p_asg.display_name,
          'reporter_name', p_rep.display_name,
          'created_at', ir.created_at,
          'updated_at', ir.updated_at
        ) AS row_obj
      FROM public.issue_reports ir
      LEFT JOIN public.profiles p_asg ON p_asg.id = ir.assigned_to
      LEFT JOIN public.profiles p_rep ON p_rep.id = ir.user_id
      WHERE (v_status IS NULL OR ir.status = v_status)
        AND (v_reason IS NULL OR ir.reason = v_reason)
      ORDER BY ir.created_at DESC
      LIMIT v_lim
    ) sub
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_issue_report_cms(
  p_issue_id uuid,
  p_status text,
  p_assigned_to uuid DEFAULT NULL,
  p_resolution_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_row public.issue_reports;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;
  IF p_status NOT IN ('open', 'in_review', 'resolved', 'dismissed') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported issue status %', p_status;
  END IF;

  UPDATE public.issue_reports
  SET
    status = p_status,
    assigned_to = COALESCE(p_assigned_to, assigned_to),
    resolution_note = COALESCE(NULLIF(trim(p_resolution_note), ''), resolution_note),
    resolved_by = CASE WHEN p_status IN ('resolved', 'dismissed') THEN v_uid ELSE resolved_by END,
    updated_at = now()
  WHERE id = p_issue_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Issue report not found';
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'update_issue', 'issue_report', p_issue_id::text, 'Status -> ' || p_status);

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_announcement_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id uuid := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_kind text := COALESCE(NULLIF(trim(COALESCE(p_payload->>'kind', '')), ''), 'announcement');
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(p_payload->>'title_hi', ''));
  v_body_en text := trim(COALESCE(p_payload->>'body_en', ''));
  v_body_hi text := trim(COALESCE(p_payload->>'body_hi', ''));
  v_link text := NULLIF(trim(COALESCE(p_payload->>'link_url', '')), '');
  v_pinned boolean := COALESCE((p_payload->>'is_pinned')::boolean, false);
  v_pub boolean := COALESCE((p_payload->>'is_published')::boolean, false);
  v_expires timestamptz := NULLIF(trim(COALESCE(p_payload->>'expires_at', '')), '')::timestamptz;
  v_row public.announcements;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Owner or Admin role required for announcements';
  END IF;
  IF v_kind NOT IN ('announcement', 'test_release', 'exam_notice', 'maintenance') THEN
    RAISE EXCEPTION 'INVALID_KIND: Unsupported announcement kind %', v_kind;
  END IF;
  IF v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_ANNOUNCEMENT: title_en is required';
  END IF;
  IF v_link IS NOT NULL AND v_link !~* '^(https?://|/)' THEN
    RAISE EXCEPTION 'INVALID_LINK_URL: link_url must be relative /... or http/https';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.announcements(
      kind, title_en, title_hi, body_en, body_hi, link_url, is_pinned, is_published, expires_at, created_by
    ) VALUES (
      v_kind, v_title_en, v_title_hi, v_body_en, v_body_hi, v_link, v_pinned, v_pub, v_expires, v_uid
    ) RETURNING * INTO v_row;
  ELSE
    UPDATE public.announcements SET
      kind = v_kind,
      title_en = v_title_en,
      title_hi = v_title_hi,
      body_en = v_body_en,
      body_hi = v_body_hi,
      link_url = v_link,
      is_pinned = v_pinned,
      is_published = v_pub,
      expires_at = v_expires,
      updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Announcement not found';
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_announcement', 'announcement', v_row.id::text, v_kind || ': ' || v_title_en || ' (pub=' || v_pub::text || ')');

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_site_settings_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_email text := COALESCE(NULLIF(trim(p_payload->>'support_email'), ''), '');
  v_has_social boolean := p_payload ? 'social_links';
  v_social jsonb := COALESCE(p_payload->'social_links', '{}'::jsonb);
  v_k text;
  v_v text;
  v_row public.site_settings;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only Owner or Admin can update website settings';
  END IF;

  IF v_email <> '' AND v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'INVALID_EMAIL: Support email format invalid';
  END IF;

  IF v_has_social THEN
    FOR v_k, v_v IN SELECT key, value FROM jsonb_each_text(v_social) LOOP
      IF NULLIF(trim(v_v), '') IS NOT NULL AND v_v !~* '^https?://' THEN
        RAISE EXCEPTION 'INVALID_SOCIAL_URL: URL for % must start with https://', v_k;
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.site_settings(id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

  UPDATE public.site_settings
  SET
    platform_name = COALESCE(NULLIF(trim(p_payload->>'platform_name'), ''), platform_name),
    tagline_en = COALESCE(NULLIF(trim(p_payload->>'tagline_en'), ''), tagline_en),
    tagline_hi = COALESCE(NULLIF(trim(p_payload->>'tagline_hi'), ''), tagline_hi),
    hero_headline_en = COALESCE(trim(p_payload->>'hero_headline_en'), hero_headline_en),
    hero_headline_hi = COALESCE(trim(p_payload->>'hero_headline_hi'), hero_headline_hi),
    hero_subhead_en = COALESCE(trim(p_payload->>'hero_subhead_en'), hero_subhead_en),
    hero_subhead_hi = COALESCE(trim(p_payload->>'hero_subhead_hi'), hero_subhead_hi),
    maintenance_enabled = COALESCE((p_payload->>'maintenance_enabled')::boolean, maintenance_enabled),
    maintenance_message_en = COALESCE(trim(p_payload->>'maintenance_message_en'), maintenance_message_en),
    maintenance_message_hi = COALESCE(trim(p_payload->>'maintenance_message_hi'), maintenance_message_hi),
    support_email = CASE WHEN p_payload ? 'support_email' THEN v_email ELSE support_email END,
    footer_notice_en = COALESCE(trim(p_payload->>'footer_notice_en'), footer_notice_en),
    footer_notice_hi = COALESCE(trim(p_payload->>'footer_notice_hi'), footer_notice_hi),
    social_links = CASE WHEN v_has_social THEN v_social ELSE social_links END,
    feature_flags = COALESCE(p_payload->'feature_flags', feature_flags),
    updated_by = v_uid,
    updated_at = now()
  WHERE id = 'default'
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'update_site_settings', 'site_settings', 'default', 'Updated public portal settings & maintenance=' || v_row.maintenance_enabled::text);

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_reporting_analytics_cms(p_limit int DEFAULT 20)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  RETURN jsonb_build_object(
    'most_attempted_tests', (
      SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
      FROM (
        SELECT
          t.slug,
          t.title_en,
          t.mode,
          COUNT(a.id)::int AS total_attempts,
          COUNT(a.id) FILTER (WHERE a.status = 'submitted')::int AS completed_attempts,
          CASE WHEN COUNT(a.id) > 0 THEN ROUND((COUNT(a.id) FILTER (WHERE a.status = 'submitted'))::numeric * 100.0 / COUNT(a.id)::numeric, 1) ELSE 0 END AS completion_rate_pct,
          ROUND(AVG(ar.accuracy_pct)::numeric, 1) AS avg_accuracy_pct
        FROM public.tests t
        LEFT JOIN public.attempts a ON a.test_id = t.id
        LEFT JOIN public.attempt_results ar ON ar.attempt_id = a.id
        GROUP BY t.id, t.slug, t.title_en, t.mode
        ORDER BY total_attempts DESC, t.created_at DESC
        LIMIT v_lim
      ) sub
    ),
    'most_attempted_exams', (
      SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
      FROM (
        SELECT
          e.id AS exam_id,
          e.title_en,
          COUNT(a.id)::int AS attempts_count
        FROM public.exams e
        LEFT JOIN public.exam_versions ev ON ev.exam_id = e.id
        LEFT JOIN public.tests t ON t.exam_version_id = ev.id
        LEFT JOIN public.attempts a ON a.test_id = t.id
        GROUP BY e.id, e.title_en
        ORDER BY attempts_count DESC, e.title_en
        LIMIT v_lim
      ) sub
    ),
    'difficulty_performance', (
      SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
      FROM (
        SELECT
          q.difficulty,
          COUNT(*)::int AS total_served,
          COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL AND ai.option_permutation[r.saved_index + 1] = ak.correct_index)::int AS correct_count,
          ROUND(
            COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL AND ai.option_permutation[r.saved_index + 1] = ak.correct_index)::numeric * 100.0
            / NULLIF(COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL), 0),
            1
          ) AS correctness_pct
        FROM public.attempt_items ai
        JOIN public.attempts a ON a.id = ai.attempt_id AND a.status = 'submitted'
        JOIN public.questions q ON q.id = ai.question_id
        JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
        LEFT JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
        GROUP BY q.difficulty
      ) sub
    ),
    'subject_performance', (
      SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
      FROM (
        SELECT
          q.subject_pool,
          COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL)::int AS answered_count,
          COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL AND ai.option_permutation[r.saved_index + 1] = ak.correct_index)::int AS correct_count,
          ROUND(
            COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL AND ai.option_permutation[r.saved_index + 1] = ak.correct_index)::numeric * 100.0
            / NULLIF(COUNT(*) FILTER (WHERE r.saved_index IS NOT NULL), 0),
            1
          ) AS accuracy_pct
        FROM public.attempt_items ai
        JOIN public.attempts a ON a.id = ai.attempt_id AND a.status = 'submitted'
        JOIN public.questions q ON q.id = ai.question_id
        JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
        LEFT JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
        GROUP BY q.subject_pool
        ORDER BY answered_count DESC
      ) sub
    ),
    'most_skipped_questions', (
      SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
      FROM (
        SELECT
          q.id AS question_id,
          q.subject_pool,
          q.topic,
          COUNT(*)::int AS total_served,
          COUNT(*) FILTER (WHERE r.saved_index IS NULL)::int AS skipped_count
        FROM public.attempt_items ai
        JOIN public.attempts a ON a.id = ai.attempt_id AND a.status = 'submitted'
        JOIN public.questions q ON q.id = ai.question_id
        LEFT JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
        GROUP BY q.id, q.subject_pool, q.topic
        HAVING COUNT(*) FILTER (WHERE r.saved_index IS NULL) > 0
        ORDER BY skipped_count DESC
        LIMIT v_lim
      ) sub
    ),
    'most_reported_questions', (
      SELECT COALESCE(jsonb_agg(row_to_json(sub)), '[]'::jsonb)
      FROM (
        SELECT
          ir.question_id,
          COUNT(*)::int AS report_count,
          MAX(ir.reason) AS latest_reason
        FROM public.issue_reports ir
        WHERE ir.question_id IS NOT NULL
        GROUP BY ir.question_id
        ORDER BY report_count DESC
        LIMIT v_lim
      ) sub
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.global_admin_search_cms(p_query text DEFAULT '', p_limit int DEFAULT 6)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_admin boolean := public.has_staff_role(v_uid, ARRAY['owner', 'admin']);
  v_q text := trim(COALESCE(p_query, ''));
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 6), 1), 20);
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;
  IF length(v_q) < 2 THEN
    RETURN jsonb_build_object('questions', '[]'::jsonb, 'tests', '[]'::jsonb, 'exams', '[]'::jsonb, 'resources', '[]'::jsonb, 'users', '[]'::jsonb);
  END IF;

  RETURN jsonb_build_object(
    'questions', (
      SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
      FROM (
        SELECT jsonb_build_object('id', q.id, 'topic', q.topic, 'status', q.review_status, 'stem', left(qv.question_en, 80)) AS row_obj
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        WHERE q.deleted_at IS NULL AND (q.id ILIKE '%' || v_q || '%' OR qv.question_en ILIKE '%' || v_q || '%' OR q.topic ILIKE '%' || v_q || '%')
        ORDER BY q.updated_at DESC
        LIMIT v_lim
      ) sub
    ),
    'tests', (
      SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
      FROM (
        SELECT jsonb_build_object('id', t.id, 'slug', t.slug, 'title_en', t.title_en, 'status', t.status) AS row_obj
        FROM public.tests t
        WHERE t.slug ILIKE '%' || v_q || '%' OR t.title_en ILIKE '%' || v_q || '%'
        ORDER BY t.updated_at DESC
        LIMIT v_lim
      ) sub
    ),
    'exams', (
      SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
      FROM (
        SELECT jsonb_build_object('id', e.id, 'title_en', e.title_en, 'category_id', e.category_id) AS row_obj
        FROM public.exams e
        WHERE e.id ILIKE '%' || v_q || '%' OR e.title_en ILIKE '%' || v_q || '%'
        ORDER BY e.title_en ASC
        LIMIT v_lim
      ) sub
    ),
    'resources', (
      SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
      FROM (
        SELECT jsonb_build_object('id', r.id, 'kind', r.kind, 'title_en', r.title_en, 'status', r.review_status) AS row_obj
        FROM public.resources r
        WHERE r.title_en ILIKE '%' || v_q || '%'
        ORDER BY r.updated_at DESC
        LIMIT v_lim
      ) sub
    ),
    'users', CASE WHEN v_is_admin THEN (
      SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
      FROM (
        SELECT jsonb_build_object('user_id', u.id, 'email', u.email::text, 'display_name', COALESCE(p.display_name, 'Learner')) AS row_obj
        FROM auth.users u
        LEFT JOIN public.profiles p ON p.id = u.id
        WHERE u.email ILIKE '%' || v_q || '%' OR COALESCE(p.display_name, '') ILIKE '%' || v_q || '%'
        ORDER BY u.created_at DESC
        LIMIT v_lim
      ) sub
    ) ELSE '[]'::jsonb END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_audit_logs_cms(
  p_action text DEFAULT NULL,
  p_entity_type text DEFAULT NULL,
  p_limit int DEFAULT 80
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_act text := NULLIF(trim(COALESCE(p_action, '')), '');
  v_ent text := NULLIF(trim(COALESCE(p_entity_type, '')), '');
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 80), 1), 300);
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Reviewer, Admin, or Owner role required for audit logs';
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(sub.row_obj ORDER BY sub.created_at DESC), '[]'::jsonb)
    FROM (
      SELECT
        al.created_at,
        jsonb_build_object(
          'id', al.id,
          'actor_id', al.actor_id,
          'actor_name', COALESCE(p.display_name, al.actor_role, 'system'),
          'actor_role', al.actor_role,
          'action', al.action,
          'entity_type', al.entity_type,
          'entity_id', al.entity_id,
          'summary', al.summary,
          'created_at', al.created_at
        ) AS row_obj
      FROM public.audit_logs al
      LEFT JOIN public.profiles p ON p.id = al.actor_id
      WHERE (v_act IS NULL OR al.action = v_act)
        AND (v_ent IS NULL OR al.entity_type = v_ent)
      ORDER BY al.created_at DESC
      LIMIT v_lim
    ) sub
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_export_bundle_cms(
  p_scope text,
  p_include_keys boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_payload jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF p_include_keys AND NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only Owner or Admin can export protected answer keys';
  END IF;

  CASE p_scope
    WHEN 'catalog' THEN
      v_payload := jsonb_build_object(
        'categories', (SELECT COALESCE(jsonb_agg(to_jsonb(c)), '[]'::jsonb) FROM public.categories c),
        'exams', (SELECT COALESCE(jsonb_agg(to_jsonb(e)), '[]'::jsonb) FROM public.exams e),
        'exam_versions', (SELECT COALESCE(jsonb_agg(to_jsonb(ev)), '[]'::jsonb) FROM public.exam_versions ev),
        'subjects', (SELECT COALESCE(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM public.subjects s),
        'topics', (SELECT COALESCE(jsonb_agg(to_jsonb(tp)), '[]'::jsonb) FROM public.topics tp),
        'subtopics', (SELECT COALESCE(jsonb_agg(to_jsonb(st)), '[]'::jsonb) FROM public.subtopics st)
      );
    WHEN 'questions' THEN
      v_payload := (
        SELECT COALESCE(jsonb_agg(
          jsonb_build_object(
            'id', q.id,
            'subjectPool', q.subject_pool,
            'topic', q.topic,
            'subtopic', q.subtopic,
            'difficulty', q.difficulty,
            'origin', q.origin,
            'reviewStatus', q.review_status,
            'version', q.current_version,
            'tags', q.tags,
            'question_en', qv.question_en,
            'question_hi', qv.question_hi,
            'options_en', qv.options_en,
            'options_hi', qv.options_hi
          ) || CASE WHEN p_include_keys THEN jsonb_build_object(
            'correctIndex', ak.correct_index,
            'explanation_en', ak.explanation_en,
            'explanation_hi', ak.explanation_hi
          ) ELSE '{}'::jsonb END
        ), '[]'::jsonb)
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        LEFT JOIN private_assessment.answer_keys ak ON ak.question_version_id = qv.id
        WHERE q.deleted_at IS NULL
      );
    WHEN 'tests' THEN
      v_payload := jsonb_build_object(
        'tests', (SELECT COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.tests t),
        'test_versions', (SELECT COALESCE(jsonb_agg(to_jsonb(tv)), '[]'::jsonb) FROM public.test_versions tv),
        'test_sections', (SELECT COALESCE(jsonb_agg(to_jsonb(ts)), '[]'::jsonb) FROM public.test_sections ts)
      );
    WHEN 'resources' THEN
      v_payload := (SELECT COALESCE(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM public.resources r);
    WHEN 'issues' THEN
      v_payload := (SELECT COALESCE(jsonb_agg(to_jsonb(ir)), '[]'::jsonb) FROM public.issue_reports ir);
    ELSE
      RAISE EXCEPTION 'INVALID_SCOPE: Unsupported export scope %', p_scope;
  END CASE;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'export_content', 'export', p_scope, 'Exported ' || p_scope || ' (with_keys=' || p_include_keys::text || ')');

  RETURN jsonb_build_object('ok', true, 'scope', p_scope, 'exported_at', now(), 'data', v_payload);
END;
$$;

-- Strict RPC EXECUTE Privileges (revoke PUBLIC and anon cleanly)
REVOKE EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_analytics_cms(int, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_analytics_cms(int, date, date) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_category_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_category_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_exam_full_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_exam_full_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_subtopic_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_subtopic_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_question_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_question_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_question_for_cms(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_for_cms(text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_questions_paginated_cms(text, text, text, text, text, boolean, timestamptz, text, int, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_questions_paginated_cms(text, text, text, text, text, boolean, timestamptz, text, int, text, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.transition_question_status(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_question_status(text, text, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.clone_question_cms(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clone_question_cms(text, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.bulk_assign_question_metadata_cms(text[], text, text, text[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_assign_question_metadata_cms(text[], text, text, text[], boolean) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_test_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_test_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.auto_select_questions_for_section_cms(text, text, text, int, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auto_select_questions_for_section_cms(text, text, text, int, text[]) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_user_directory_cms(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_user_directory_cms(text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_student_detail_cms(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_detail_cms(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.set_user_account_status_cms(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_account_status_cms(uuid, text, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_resource_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_resource_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_issues_cms(text, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_issues_cms(text, text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.update_issue_report_cms(uuid, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_issue_report_cms(uuid, text, uuid, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_announcement_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_announcement_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_site_settings_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_site_settings_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_admin_reporting_analytics_cms(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_reporting_analytics_cms(int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.global_admin_search_cms(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.global_admin_search_cms(text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_audit_logs_cms(text, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_audit_logs_cms(text, text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_export_bundle_cms(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_export_bundle_cms(text, boolean) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- === supabase/migrations/010_phase2_content_architecture.sql ===

-- Mock Setu 4.0 — Migration 010: Phase 2 Educational Content Architecture,
-- 9 Subjects, All Verified/Candidate Exam Categories, PYQ Provenance, Difficulty Tiers,
-- Pedagogical Hints, Import Batches, Smart Custom Pool Builder, and CA Tracking.
-- Strictly incremental & idempotent on top of 001..009. Never resets existing tables, roles, OAuth, or OTP.

BEGIN;

-- 1. Ensure all 9 subject pools exist
INSERT INTO public.subjects(id, name_en, name_hi, aliases) VALUES
  ('hindi', 'Hindi Language', 'हिन्दी भाषा', ARRAY['hindi_language','general_hindi','samanya_hindi']),
  ('computer', 'Computer Awareness', 'कंप्यूटर जागरूकता', ARRAY['computer_awareness','computer_knowledge','ccc','cs_basics']),
  ('teaching', 'Teaching Aptitude', 'शिक्षण अभिरुचि एवं बाल विकास', ARRAY['teaching_aptitude','pedagogy','child_development','cdp'])
ON CONFLICT (id) DO NOTHING;

-- 2. Ensure all 7 exam categories & complete candidate exam roster exist (never falsely pre-verified or auto-published)
INSERT INTO public.categories(id, slug, name_en, name_hi, description_en, description_hi, sort_order, is_public) VALUES
  ('engineering_cs', 'engineering-cs', 'Engineering & Computer Exams', 'इंजीनियरिंग एवं कंप्यूटर परीक्षाएँ', 'GATE CS, Technical Recruitment, Computer Awareness & NIELIT CCC practice.', 'GATE CS, तकनीकी एवं कंप्यूटर परीक्षा अभ्यास।', 7, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.exams(id, slug, category_id, title_en, title_hi, stage, is_legacy_core, is_public) VALUES
  ('rrb_ntpc_ug', 'rrb-ntpc-ug', 'railways', 'RRB NTPC (Undergraduate)', 'RRB NTPC (12वीं स्तर)', 'CBT-1 (10+2 Level)', false, false),
  ('rrb_technician', 'rrb-technician', 'railways', 'RRB Technician Grade III', 'RRB तकनीशियन', 'CBT', false, false),
  ('up_tgt_general', 'up-tgt-general', 'teaching', 'UP TGT Subject Tracks', 'UP TGT विषय वर्ग', 'Subject Written', false, false),
  ('up_pgt', 'up-pgt', 'teaching', 'UP PGT', 'UP PGT', 'Postgraduate Teacher Written', false, false),
  ('up_lekhpal', 'up-lekhpal', 'state', 'UP Lekhpal', 'UP लेखपाल', 'Mains Written', false, false),
  ('nda', 'nda', 'defence', 'NDA (GAT & Maths Practice)', 'NDA अभ्यास', 'GAT Practice Track', false, false),
  ('cds', 'cds', 'defence', 'CDS (Combined Defence Services)', 'CDS परीक्षा', 'Written Practice', false, false),
  ('afcat', 'afcat', 'defence', 'AFCAT', 'AFCAT', 'Online Exam', false, false),
  ('gate_cs', 'gate-cs', 'engineering_cs', 'GATE Computer Science (MCQ Track)', 'GATE कंप्यूटर विज्ञान', 'CS Paper Practice', false, false),
  ('technical_recruitment', 'technical-recruitment', 'engineering_cs', 'Technical CS & IT Recruitment', 'तकनीकी एवं आईटी भर्ती', 'Objective CBT', false, false),
  ('computer_awareness', 'computer-awareness', 'engineering_cs', 'Computer Awareness Mastery', 'कंप्यूटर जागरूकता', 'Sectional & Fluency Drills', false, false),
  ('ccc', 'ccc', 'engineering_cs', 'NIELIT CCC Practice', 'NIELIT CCC अभ्यास', 'Course on Computer Concepts', false, false)
ON CONFLICT (id) DO NOTHING;

-- 3. Seed comprehensive verified subject Topic Syllabus Trees cleanly
INSERT INTO public.topics(subject_id, slug, name_en, name_hi) VALUES
  ('quant', 'percentage', 'Percentage', 'प्रतिशत'),
  ('quant', 'ratio_proportion', 'Ratio & Proportion', 'अनुपात और समानुपात'),
  ('quant', 'profit_loss', 'Profit, Loss & Discount', 'लाभ, हानि और बट्टा'),
  ('quant', 'simple_interest', 'Simple Interest', 'साधारण ब्याज'),
  ('quant', 'compound_interest', 'Compound Interest', 'चक्रवृद्धि ब्याज'),
  ('quant', 'time_work', 'Time & Work', 'समय और कार्य'),
  ('quant', 'speed_distance', 'Speed, Time & Distance', 'चाल, समय और दूरी'),
  ('quant', 'averages', 'Averages', 'औसत'),
  ('quant', 'algebra', 'Algebra', 'बीजगणित'),
  ('quant', 'geometry', 'Geometry', 'ज्यामिति'),
  ('quant', 'mensuration', 'Mensuration', 'क्षेत्रमिति'),
  ('quant', 'data_interpretation', 'Data Interpretation', 'आँकड़ा निर्वचन'),
  ('reasoning', 'coding_decoding', 'Coding-Decoding', 'कूटलेखन-कूटवाचन'),
  ('reasoning', 'series', 'Number & Letter Series', 'श्रृंखला'),
  ('reasoning', 'analogy', 'Analogy', 'सादृश्यता'),
  ('reasoning', 'blood_relations', 'Blood Relations', 'रक्त संबंध'),
  ('reasoning', 'direction_sense', 'Direction Sense', 'दिशा ज्ञान'),
  ('reasoning', 'syllogism', 'Syllogism', 'न्याय निगमन'),
  ('reasoning', 'puzzles', 'Puzzles & Seating', 'पहेली और बैठक व्यवस्था'),
  ('ga', 'history', 'Indian History', 'भारतीय इतिहास'),
  ('ga', 'geography', 'Geography', 'भूगोल'),
  ('ga', 'polity', 'Indian Polity & Constitution', 'भारतीय राजव्यवस्था'),
  ('ga', 'economics', 'Economics', 'अर्थशास्त्र'),
  ('ga', 'environment', 'Environment & Ecology', 'पर्यावरण'),
  ('ga', 'static_gk', 'Static GK', 'स्टैटिक सामान्य ज्ञान'),
  ('ga', 'current_affairs', 'Current Affairs', 'समसामयिकी'),
  ('science', 'physics', 'Physics', 'भौतिक विज्ञान'),
  ('science', 'chemistry', 'Chemistry', 'रसायन विज्ञान'),
  ('science', 'biology', 'Biology', 'जीव विज्ञान'),
  ('english', 'reading_comprehension', 'Reading Comprehension', 'अपठित गद्यांश'),
  ('english', 'grammar_error', 'Grammar & Error Spotting', 'व्याकरण'),
  ('english', 'vocabulary', 'Synonyms, Antonyms & Idioms', 'शब्दावली'),
  ('hindi', 'sandhi_samas', 'संधि एवं समास', 'संधि एवं समास'),
  ('hindi', 'vyakaran', 'हिन्दी व्याकरण एवं रस-अलंकार', 'हिन्दी व्याकरण एवं रस-अलंकार'),
  ('hindi', 'shabdavali', 'पर्यायवाची, विलोम एवं मुहावरे', 'पर्यायवाची, विलोम एवं मुहावरे'),
  ('computer', 'fundamentals', 'Computer Fundamentals', 'कंप्यूटर मूल सिद्धांत'),
  ('computer', 'operating_systems', 'Operating Systems', 'ऑपरेटिंग सिस्टम'),
  ('computer', 'networking', 'Computer Networking & Internet', 'कंप्यूटर नेटवर्किंग'),
  ('computer', 'databases', 'Databases & SQL', 'डेटाबेस एवं SQL'),
  ('computer', 'cybersecurity', 'Cybersecurity', 'साइबर सुरक्षा'),
  ('computer', 'office_tools', 'Office Suites & Shortcuts', 'ऑफिस सूट एवं शॉर्टकट'),
  ('home_science', 'food_nutrition', 'Food & Nutrition', 'आहार एवं पोषण विज्ञान'),
  ('home_science', 'human_development', 'Human Development', 'मानव विकास'),
  ('home_science', 'textiles_clothing', 'Textiles & Clothing', 'वस्त्र एवं परिधान'),
  ('home_science', 'resource_management', 'Home Resource Management', 'गृह संसाधन प्रबंधन'),
  ('home_science', 'extension_education', 'Extension Education & Hygiene', 'प्रसार शिक्षा एवं स्वच्छता'),
  ('teaching', 'child_development', 'Child Development & Learning', 'बाल विकास एवं अधिगम'),
  ('teaching', 'pedagogy', 'Inclusive Pedagogy & Evaluation', 'समावेशी शिक्षा एवं मूल्यांकन')
ON CONFLICT (subject_id, slug) DO NOTHING;

-- 4. Official Examination Pattern Extension Columns & Constraints
ALTER TABLE public.exam_versions DROP CONSTRAINT IF EXISTS exam_versions_verification_status_check;
ALTER TABLE public.exam_versions ADD CONSTRAINT exam_versions_verification_status_check
  CHECK (verification_status IN ('draft', 'practice_draft', 'needs_reverification', 'verified', 'archived'));

ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS conducting_org text;
ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS official_notification_url text;
ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS official_syllabus_url text;
ALTER TABLE public.exam_versions ADD COLUMN IF NOT EXISTS question_types text[] NOT NULL DEFAULT ARRAY['single_mcq'];

-- 5. Question Difficulty Tiers, PYQ Provenance & Educational Explanations Columns
ALTER TABLE public.questions DROP CONSTRAINT IF EXISTS questions_difficulty_check;
ALTER TABLE public.questions ADD CONSTRAINT questions_difficulty_check
  CHECK (difficulty IN ('foundation', 'easy', 'medium', 'moderate', 'hard', 'advanced'));

ALTER TABLE public.questions DROP CONSTRAINT IF EXISTS questions_origin_check;
ALTER TABLE public.questions ADD CONSTRAINT questions_origin_check
  CHECK (origin IN (
    'original_practice',
    'verified_pyq',
    'authorized_pyq_resource',
    'pyq_pattern_original',
    'unverified_submission',
    'user_authored',
    'legacy_migrated'
  ));

ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS exam_compatibility text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS pyq_exam_id text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS pyq_year int;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS pyq_stage text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS pyq_date date;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS pyq_shift text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS usage_rights text;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS estimated_time_sec int NOT NULL DEFAULT 60;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS batch_id text;

CREATE INDEX IF NOT EXISTS idx_questions_exam_compat ON public.questions USING GIN (exam_compatibility);
CREATE INDEX IF NOT EXISTS idx_questions_pyq_lookup ON public.questions(pyq_exam_id, pyq_year DESC) WHERE pyq_exam_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_questions_batch_id ON public.questions(batch_id) WHERE batch_id IS NOT NULL;

ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS formula_en text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS formula_hi text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS shortcut_en text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS shortcut_hi text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS alt_solution_en text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS alt_solution_hi text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS common_mistakes_en text;
ALTER TABLE private_assessment.answer_keys ADD COLUMN IF NOT EXISTS common_mistakes_hi text;

-- 6. Current Affairs & Resource Linkage Extensions
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS event_date date;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS publication_date date;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS ca_category text
  CHECK (ca_category IS NULL OR ca_category IN ('national', 'international', 'science_tech', 'economy', 'sports', 'awards_appointments', 'general'));
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS linked_question_ids text[] NOT NULL DEFAULT '{}';

-- 7. Resumable Question Generation / Import Batch Log Table
CREATE TABLE IF NOT EXISTS public.import_batches (
  batch_id text PRIMARY KEY,
  target_exam_id text,
  subject_pool text NOT NULL REFERENCES public.subjects(id),
  topic text NOT NULL DEFAULT 'general',
  difficulty_mix jsonb NOT NULL DEFAULT '{}'::jsonb,
  generated_count int NOT NULL DEFAULT 0,
  valid_count int NOT NULL DEFAULT 0,
  duplicate_count int NOT NULL DEFAULT 0,
  rejected_count int NOT NULL DEFAULT 0,
  review_status text NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived')),
  source_reference text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.import_batches FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.import_batches TO authenticated;
GRANT ALL ON public.import_batches TO service_role;

DROP POLICY IF EXISTS "import_batches_staff_read" ON public.import_batches;
CREATE POLICY "import_batches_staff_read" ON public.import_batches FOR SELECT
  USING (public.current_user_is_staff());

-- 8. Upgrade upsert_question_cms + get_question_for_cms + import_question_service with PYQ & Pedagogical fields
CREATE OR REPLACE FUNCTION public.upsert_question_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_qid text := trim(COALESCE(p_payload->>'id', ''));
  v_pool text := trim(COALESCE(p_payload->>'subjectPool', ''));
  v_next_ver int := 1;
  v_qv_id uuid;
  v_correct int := (p_payload->>'correctIndex')::int;
  v_status text := COALESCE(NULLIF(trim(p_payload->>'reviewStatus'), ''), 'pending_review');
  v_media text := NULLIF(trim(p_payload->>'mediaUrl'), '');
  v_src_url text := NULLIF(trim(p_payload->>'sourceUrl'), '');
  v_pyq_year int := NULLIF(trim(COALESCE(p_payload->>'pyqYear', '')), '')::int;
  v_pyq_date date := NULLIF(trim(COALESCE(p_payload->>'pyqDate', '')), '')::date;
  v_est_sec int := GREATEST(10, LEAST(600, COALESCE(NULLIF(trim(COALESCE(p_payload->>'estimatedTimeSec', '')), '')::int, 60)));
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff write role required';
  END IF;

  IF v_status NOT IN ('draft', 'pending_review', 'in_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported reviewStatus %', v_status;
  END IF;

  IF v_media IS NOT NULL AND v_media !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_MEDIA_URL: mediaUrl must start with http:// or https://';
  END IF;
  IF v_src_url IS NOT NULL AND v_src_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_SOURCE_URL: sourceUrl must start with http:// or https://';
  END IF;

  IF v_role = 'editor' AND v_status IN ('approved', 'published') THEN
    v_status := 'pending_review';
  ELSIF v_status = 'published' THEN
    v_status := 'approved';
  END IF;

  IF v_qid = '' OR v_pool = '' OR v_correct IS NULL OR v_correct < 0 OR v_correct > 3 THEN
    RAISE EXCEPTION 'INVALID_QUESTION: Missing required fields or invalid correctIndex';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  SELECT COALESCE(MAX(current_version), 0) + 1 INTO v_next_ver FROM public.questions WHERE id = v_qid;

  INSERT INTO public.questions(
    id, subject_pool, topic, subtopic, difficulty, origin, source_title, source_url,
    review_status, tags, exam_compatibility, pyq_exam_id, pyq_year, pyq_stage, pyq_date, pyq_shift,
    usage_rights, estimated_time_sec, batch_id, current_version, created_by, updated_at
  ) VALUES (
    v_qid,
    v_pool,
    COALESCE(NULLIF(trim(p_payload->>'topic'), ''), 'general'),
    NULLIF(trim(COALESCE(p_payload->>'subtopic', '')), ''),
    COALESCE(NULLIF(p_payload->>'difficulty', ''), 'medium'),
    COALESCE(NULLIF(p_payload->>'origin', ''), 'original_practice'),
    NULLIF(trim(p_payload->>'sourceTitle'), ''),
    v_src_url,
    v_status,
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'examCompatibility', '[]'::jsonb))),
    NULLIF(trim(COALESCE(p_payload->>'pyqExamId', '')), ''),
    v_pyq_year,
    NULLIF(trim(COALESCE(p_payload->>'pyqStage', '')), ''),
    v_pyq_date,
    NULLIF(trim(COALESCE(p_payload->>'pyqShift', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'usageRights', '')), ''),
    v_est_sec,
    NULLIF(trim(COALESCE(p_payload->>'batchId', '')), ''),
    v_next_ver,
    v_uid,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    subject_pool = EXCLUDED.subject_pool,
    topic = EXCLUDED.topic,
    subtopic = EXCLUDED.subtopic,
    difficulty = EXCLUDED.difficulty,
    origin = EXCLUDED.origin,
    source_title = EXCLUDED.source_title,
    source_url = EXCLUDED.source_url,
    review_status = EXCLUDED.review_status,
    tags = EXCLUDED.tags,
    exam_compatibility = EXCLUDED.exam_compatibility,
    pyq_exam_id = EXCLUDED.pyq_exam_id,
    pyq_year = EXCLUDED.pyq_year,
    pyq_stage = EXCLUDED.pyq_stage,
    pyq_date = EXCLUDED.pyq_date,
    pyq_shift = EXCLUDED.pyq_shift,
    usage_rights = EXCLUDED.usage_rights,
    estimated_time_sec = EXCLUDED.estimated_time_sec,
    batch_id = COALESCE(EXCLUDED.batch_id, public.questions.batch_id),
    current_version = v_next_ver,
    updated_at = now();

  INSERT INTO public.question_versions(
    question_id, version, question_en, question_hi, options_en, options_hi,
    passage_en, passage_hi, media_url, edited_by
  ) VALUES (
    v_qid,
    v_next_ver,
    trim(p_payload->>'question_en'),
    trim(COALESCE(NULLIF(p_payload->>'question_hi', ''), p_payload->>'question_en')),
    p_payload->'options_en',
    COALESCE(p_payload->'options_hi', p_payload->'options_en'),
    NULLIF(trim(COALESCE(p_payload->>'passage_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'passage_hi', '')), ''),
    v_media,
    v_uid
  ) RETURNING id INTO v_qv_id;

  INSERT INTO private_assessment.answer_keys(
    question_version_id, question_id, correct_index, explanation_en, explanation_hi,
    formula_en, formula_hi, shortcut_en, shortcut_hi,
    alt_solution_en, alt_solution_hi, common_mistakes_en, common_mistakes_hi
  ) VALUES (
    v_qv_id,
    v_qid,
    v_correct,
    NULLIF(trim(p_payload->>'explanation_en'), ''),
    NULLIF(trim(p_payload->>'explanation_hi'), ''),
    NULLIF(trim(COALESCE(p_payload->>'formula_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'formula_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'shortcut_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'shortcut_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'alt_solution_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'alt_solution_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'common_mistakes_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'common_mistakes_hi', '')), '')
  );

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_question', 'question', v_qid, 'Version ' || v_next_ver || ' (' || v_status || ')');

  RETURN jsonb_build_object('ok', true, 'id', v_qid, 'version', v_next_ver, 'question_version_id', v_qv_id, 'review_status', v_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_question_for_cms(p_question_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_q public.questions;
  v_qv public.question_versions;
  v_ak private_assessment.answer_keys;
  v_reviews jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  SELECT * INTO v_q FROM public.questions WHERE id = p_question_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Question not found';
  END IF;

  SELECT * INTO v_qv FROM public.question_versions WHERE question_id = v_q.id AND version = v_q.current_version;
  SELECT * INTO v_ak FROM private_assessment.answer_keys WHERE question_version_id = v_qv.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', re.id,
    'from_status', re.from_status,
    'to_status', re.to_status,
    'notes', re.notes,
    'reviewer_name', COALESCE(p.display_name, 'Reviewer'),
    'created_at', re.created_at
  ) ORDER BY re.created_at DESC), '[]'::jsonb)
  INTO v_reviews
  FROM public.review_events re
  LEFT JOIN public.profiles p ON p.id = re.reviewer_id
  WHERE re.entity_type = 'question' AND re.entity_id = v_q.id;

  RETURN jsonb_build_object(
    'id', v_q.id,
    'subjectPool', v_q.subject_pool,
    'topic', v_q.topic,
    'subtopic', COALESCE(v_q.subtopic, ''),
    'difficulty', v_q.difficulty,
    'origin', v_q.origin,
    'sourceTitle', COALESCE(v_q.source_title, ''),
    'sourceUrl', COALESCE(v_q.source_url, ''),
    'reviewStatus', v_q.review_status,
    'tags', COALESCE(v_q.tags, '{}'),
    'examCompatibility', COALESCE(v_q.exam_compatibility, '{}'),
    'pyqExamId', COALESCE(v_q.pyq_exam_id, ''),
    'pyqYear', v_q.pyq_year,
    'pyqStage', COALESCE(v_q.pyq_stage, ''),
    'pyqDate', v_q.pyq_date,
    'pyqShift', COALESCE(v_q.pyq_shift, ''),
    'usageRights', COALESCE(v_q.usage_rights, ''),
    'estimatedTimeSec', v_q.estimated_time_sec,
    'batchId', COALESCE(v_q.batch_id, ''),
    'current_version', v_q.current_version,
    'question_en', v_qv.question_en,
    'question_hi', v_qv.question_hi,
    'passage_en', COALESCE(v_qv.passage_en, ''),
    'passage_hi', COALESCE(v_qv.passage_hi, ''),
    'mediaUrl', COALESCE(v_qv.media_url, ''),
    'options_en', v_qv.options_en,
    'options_hi', v_qv.options_hi,
    'correctIndex', v_ak.correct_index,
    'explanation_en', COALESCE(v_ak.explanation_en, ''),
    'explanation_hi', COALESCE(v_ak.explanation_hi, ''),
    'formula_en', COALESCE(v_ak.formula_en, ''),
    'formula_hi', COALESCE(v_ak.formula_hi, ''),
    'shortcut_en', COALESCE(v_ak.shortcut_en, ''),
    'shortcut_hi', COALESCE(v_ak.shortcut_hi, ''),
    'alt_solution_en', COALESCE(v_ak.alt_solution_en, ''),
    'alt_solution_hi', COALESCE(v_ak.alt_solution_hi, ''),
    'common_mistakes_en', COALESCE(v_ak.common_mistakes_en, ''),
    'common_mistakes_hi', COALESCE(v_ak.common_mistakes_hi, ''),
    'reviewEvents', v_reviews
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.import_question_service(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
  v_qid text := trim(COALESCE(p_payload->>'id', ''));
  v_pool text := trim(COALESCE(p_payload->>'subjectPool', ''));
  v_qen text := trim(COALESCE(p_payload->>'question_en', ''));
  v_qhi text := trim(COALESCE(NULLIF(p_payload->>'question_hi', ''), p_payload->>'question_en', ''));
  v_opts_en jsonb := p_payload->'options_en';
  v_opts_hi jsonb := COALESCE(p_payload->'options_hi', p_payload->'options_en');
  v_correct int := (p_payload->>'correctIndex')::int;
  v_req_status text := COALESCE(NULLIF(trim(p_payload->>'reviewStatus'), ''), 'pending_review');
  v_existing public.questions;
  v_cur_ver public.question_versions;
  v_cur_key private_assessment.answer_keys;
  v_next_ver int := 1;
  v_qv_id uuid;
  v_pyq_year int := NULLIF(trim(COALESCE(p_payload->>'pyqYear', '')), '')::int;
  v_pyq_date date := NULLIF(trim(COALESCE(p_payload->>'pyqDate', '')), '')::date;
  v_est_sec int := GREATEST(10, LEAST(600, COALESCE(NULLIF(trim(COALESCE(p_payload->>'estimatedTimeSec', '')), '')::int, 60)));
BEGIN
  IF v_role IN ('anon', 'authenticated') OR v_jwt_role IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'FORBIDDEN: import_question_service requires service_role';
  END IF;

  IF v_qid = '' OR v_pool = '' OR v_qen = ''
     OR v_opts_en IS NULL OR jsonb_typeof(v_opts_en) <> 'array' OR jsonb_array_length(v_opts_en) <> 4
     OR v_correct IS NULL OR v_correct < 0 OR v_correct > 3 THEN
    RAISE EXCEPTION 'INVALID_QUESTION: Missing fields or invalid 4 options / correctIndex for %', COALESCE(NULLIF(v_qid, ''), '<unknown>');
  END IF;

  IF v_req_status NOT IN ('draft', 'pending_review', 'in_review') THEN
    v_req_status := 'pending_review';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  SELECT * INTO v_existing FROM public.questions WHERE id = v_qid FOR UPDATE;
  IF FOUND THEN
    SELECT * INTO v_cur_ver FROM public.question_versions
    WHERE question_id = v_qid AND version = v_existing.current_version;

    SELECT * INTO v_cur_key FROM private_assessment.answer_keys
    WHERE question_version_id = v_cur_ver.id;

    IF v_cur_ver.id IS NOT NULL
       AND v_cur_ver.question_en = v_qen
       AND v_cur_ver.options_en = v_opts_en
       AND v_cur_key.correct_index = v_correct THEN
      RETURN jsonb_build_object(
        'ok', true,
        'id', v_qid,
        'version', v_existing.current_version,
        'review_status', v_existing.review_status,
        'unchanged', true
      );
    END IF;

    v_next_ver := v_existing.current_version + 1;
    UPDATE public.questions SET
      subject_pool = v_pool,
      topic = COALESCE(NULLIF(trim(p_payload->>'topic'), ''), v_existing.topic),
      subtopic = COALESCE(NULLIF(trim(p_payload->>'subtopic'), ''), v_existing.subtopic),
      difficulty = COALESCE(NULLIF(p_payload->>'difficulty', ''), v_existing.difficulty),
      origin = COALESCE(NULLIF(p_payload->>'origin', ''), v_existing.origin),
      source_title = COALESCE(NULLIF(trim(p_payload->>'sourceTitle'), ''), v_existing.source_title),
      source_url = COALESCE(NULLIF(trim(p_payload->>'sourceUrl'), ''), v_existing.source_url),
      review_status = 'pending_review',
      tags = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
      exam_compatibility = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'examCompatibility', '[]'::jsonb))),
      pyq_exam_id = COALESCE(NULLIF(trim(p_payload->>'pyqExamId'), ''), v_existing.pyq_exam_id),
      pyq_year = COALESCE(v_pyq_year, v_existing.pyq_year),
      pyq_stage = COALESCE(NULLIF(trim(p_payload->>'pyqStage'), ''), v_existing.pyq_stage),
      pyq_date = COALESCE(v_pyq_date, v_existing.pyq_date),
      pyq_shift = COALESCE(NULLIF(trim(p_payload->>'pyqShift'), ''), v_existing.pyq_shift),
      usage_rights = COALESCE(NULLIF(trim(p_payload->>'usageRights'), ''), v_existing.usage_rights),
      estimated_time_sec = v_est_sec,
      batch_id = COALESCE(NULLIF(trim(p_payload->>'batchId'), ''), v_existing.batch_id),
      current_version = v_next_ver,
      updated_at = now()
    WHERE id = v_qid;
  ELSE
    INSERT INTO public.questions(
      id, subject_pool, topic, subtopic, difficulty, origin, source_title, source_url,
      review_status, tags, exam_compatibility, pyq_exam_id, pyq_year, pyq_stage, pyq_date, pyq_shift,
      usage_rights, estimated_time_sec, batch_id, current_version, updated_at
    ) VALUES (
      v_qid,
      v_pool,
      COALESCE(NULLIF(trim(p_payload->>'topic'), ''), 'general'),
      NULLIF(trim(COALESCE(p_payload->>'subtopic', '')), ''),
      COALESCE(NULLIF(p_payload->>'difficulty', ''), 'medium'),
      COALESCE(NULLIF(p_payload->>'origin', ''), 'original_practice'),
      NULLIF(trim(p_payload->>'sourceTitle'), ''),
      NULLIF(trim(p_payload->>'sourceUrl'), ''),
      v_req_status,
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'tags', '[]'::jsonb))),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'examCompatibility', '[]'::jsonb))),
      NULLIF(trim(COALESCE(p_payload->>'pyqExamId', '')), ''),
      v_pyq_year,
      NULLIF(trim(COALESCE(p_payload->>'pyqStage', '')), ''),
      v_pyq_date,
      NULLIF(trim(COALESCE(p_payload->>'pyqShift', '')), ''),
      NULLIF(trim(COALESCE(p_payload->>'usageRights', '')), ''),
      v_est_sec,
      NULLIF(trim(COALESCE(p_payload->>'batchId', '')), ''),
      v_next_ver,
      now()
    );
  END IF;

  INSERT INTO public.question_versions(
    question_id, version, question_en, question_hi, options_en, options_hi,
    passage_en, passage_hi, media_url
  ) VALUES (
    v_qid, v_next_ver, v_qen, v_qhi, v_opts_en, v_opts_hi,
    NULLIF(trim(COALESCE(p_payload->>'passage_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'passage_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'mediaUrl', '')), '')
  ) RETURNING id INTO v_qv_id;

  INSERT INTO private_assessment.answer_keys(
    question_version_id, question_id, correct_index, explanation_en, explanation_hi,
    formula_en, formula_hi, shortcut_en, shortcut_hi,
    alt_solution_en, alt_solution_hi, common_mistakes_en, common_mistakes_hi
  ) VALUES (
    v_qv_id,
    v_qid,
    v_correct,
    NULLIF(trim(p_payload->>'explanation_en'), ''),
    NULLIF(trim(p_payload->>'explanation_hi'), ''),
    NULLIF(trim(COALESCE(p_payload->>'formula_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'formula_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'shortcut_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'shortcut_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'alt_solution_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'alt_solution_hi', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'common_mistakes_en', '')), ''),
    NULLIF(trim(COALESCE(p_payload->>'common_mistakes_hi', '')), '')
  );

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_qid,
    'version', v_next_ver,
    'review_status', v_req_status,
    'unchanged', false
  );
END;
$$;

-- 9. Upgrade upsert_exam_full_cms & upsert_resource_cms cleanly
CREATE OR REPLACE FUNCTION public.upsert_exam_full_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id text := lower(regexp_replace(trim(COALESCE(p_payload->>'id', '')), '[^a-z0-9_]+', '_', 'g'));
  v_slug text := lower(regexp_replace(trim(COALESCE(NULLIF(p_payload->>'slug', ''), v_id)), '[^a-z0-9-]+', '-', 'g'));
  v_cat text := trim(COALESCE(p_payload->>'category_id', ''));
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(NULLIF(p_payload->>'title_hi', ''), v_title_en));
  v_desc_en text := COALESCE(p_payload->>'description_en', '');
  v_desc_hi text := COALESCE(p_payload->>'description_hi', '');
  v_stage text := COALESCE(NULLIF(trim(p_payload->>'stage'), ''), 'Preliminary');
  v_ver_num int := GREATEST(1, COALESCE((p_payload->>'version')::int, 1));
  v_is_public boolean := COALESCE((p_payload->>'is_public')::boolean, false);
  v_is_featured boolean := COALESCE((p_payload->>'is_featured')::boolean, false);
  v_is_archived boolean := COALESCE((p_payload->>'is_archived')::boolean, false);
  v_ver_status text := COALESCE(NULLIF(trim(p_payload->>'verification_status'), ''), 'practice_draft');
  v_dur int := GREATEST(1, COALESCE((p_payload->>'duration_min')::int, 60));
  v_tot_q int := GREATEST(1, COALESCE((p_payload->>'total_questions')::int, 100));
  v_tot_m numeric(8,2) := GREATEST(1, COALESCE((p_payload->>'total_marks')::numeric, 200));
  v_pos_num int := GREATEST(1, COALESCE((p_payload->>'positive_num')::int, 1));
  v_pos_den int := GREATEST(1, COALESCE((p_payload->>'positive_den')::int, 1));
  v_neg_num int := GREATEST(0, COALESCE((p_payload->>'negative_num')::int, 0));
  v_neg_den int := GREATEST(1, COALESCE((p_payload->>'negative_den')::int, 1));
  v_sec_timing boolean := COALESCE((p_payload->>'sectional_timing')::boolean, false);
  v_sec_lock boolean := COALESCE((p_payload->>'sectional_lock')::boolean, false);
  v_lang_pol text := COALESCE(NULLIF(trim(p_payload->>'language_policy'), ''), 'bilingual');
  v_sec_counts jsonb := COALESCE(p_payload->'section_counts', '[]'::jsonb);
  v_src_title text := NULLIF(trim(p_payload->>'source_title'), '');
  v_src_url text := NULLIF(trim(p_payload->>'source_url'), '');
  v_notif_url text := NULLIF(trim(p_payload->>'official_notification_url'), '');
  v_syl_url text := NULLIF(trim(p_payload->>'official_syllabus_url'), '');
  v_notice_date date := NULLIF(trim(COALESCE(p_payload->>'notice_date', '')), '')::date;
  v_cycle text := NULLIF(trim(p_payload->>'effective_cycle'), '');
  v_org text := NULLIF(trim(p_payload->>'conducting_org'), '');
  v_notes_en text := COALESCE(p_payload->>'notes_en', '');
  v_notes_hi text := COALESCE(p_payload->>'notes_hi', '');
  v_instr_en text := COALESCE(p_payload->>'instructions_en', '');
  v_instr_hi text := COALESCE(p_payload->>'instructions_hi', '');
  v_ev_id uuid;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_ver_status NOT IN ('draft', 'practice_draft', 'needs_reverification', 'verified', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported verification_status %', v_ver_status;
  END IF;

  IF v_ver_status = 'verified' AND NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only reviewer/admin/owner can mark exam_version verified';
  END IF;

  IF v_ver_status = 'verified' AND (v_src_url IS NULL OR v_src_title IS NULL) THEN
    RAISE EXCEPTION 'SOURCE_VERIFICATION_REQUIRED: Verified patterns require official source_title and source_url';
  END IF;

  v_id := trim(both '_' FROM v_id);
  IF v_id = '' OR v_cat = '' OR v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_EXAM: id, category_id, and title_en required';
  END IF;

  IF (v_src_url IS NOT NULL AND v_src_url !~* '^https?://')
     OR (v_notif_url IS NOT NULL AND v_notif_url !~* '^https?://')
     OR (v_syl_url IS NOT NULL AND v_syl_url !~* '^https?://') THEN
    RAISE EXCEPTION 'INVALID_URL: Official URLs must begin with http:// or https://';
  END IF;

  INSERT INTO public.exams(id, slug, category_id, title_en, title_hi, description_en, description_hi, stage, is_public, is_featured, is_archived)
  VALUES (v_id, trim(both '-' FROM v_slug), v_cat, v_title_en, v_title_hi, v_desc_en, v_desc_hi, v_stage, v_is_public, v_is_featured, v_is_archived)
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    category_id = EXCLUDED.category_id,
    title_en = EXCLUDED.title_en,
    title_hi = EXCLUDED.title_hi,
    description_en = EXCLUDED.description_en,
    description_hi = EXCLUDED.description_hi,
    stage = EXCLUDED.stage,
    is_public = EXCLUDED.is_public,
    is_featured = EXCLUDED.is_featured,
    is_archived = EXCLUDED.is_archived;

  UPDATE public.exam_versions SET is_active = false WHERE exam_id = v_id AND version <> v_ver_num;

  INSERT INTO public.exam_versions(
    exam_id, version, verification_status, conducting_org, effective_cycle, notice_date,
    source_title, source_url, official_notification_url, official_syllabus_url, stage,
    duration_min, total_questions, total_marks, sectional_timing, sectional_lock, language_policy,
    positive_num, positive_den, negative_num, negative_den,
    section_counts, notes_en, notes_hi, instructions_en, instructions_hi, last_verified_date, is_active
  ) VALUES (
    v_id, v_ver_num, v_ver_status, v_org, v_cycle, v_notice_date,
    v_src_title, v_src_url, v_notif_url, v_syl_url, v_stage,
    v_dur, v_tot_q, v_tot_m, v_sec_timing, v_sec_lock, v_lang_pol,
    v_pos_num, v_pos_den, v_neg_num, v_neg_den,
    v_sec_counts, v_notes_en, v_notes_hi, v_instr_en, v_instr_hi,
    CASE WHEN v_ver_status = 'verified' THEN current_date ELSE NULL END,
    true
  )
  ON CONFLICT (exam_id, version) DO UPDATE SET
    verification_status = EXCLUDED.verification_status,
    conducting_org = COALESCE(EXCLUDED.conducting_org, public.exam_versions.conducting_org),
    effective_cycle = COALESCE(EXCLUDED.effective_cycle, public.exam_versions.effective_cycle),
    notice_date = COALESCE(EXCLUDED.notice_date, public.exam_versions.notice_date),
    source_title = EXCLUDED.source_title,
    source_url = EXCLUDED.source_url,
    official_notification_url = COALESCE(EXCLUDED.official_notification_url, public.exam_versions.official_notification_url),
    official_syllabus_url = COALESCE(EXCLUDED.official_syllabus_url, public.exam_versions.official_syllabus_url),
    stage = EXCLUDED.stage,
    duration_min = EXCLUDED.duration_min,
    total_questions = EXCLUDED.total_questions,
    total_marks = EXCLUDED.total_marks,
    sectional_timing = EXCLUDED.sectional_timing,
    sectional_lock = EXCLUDED.sectional_lock,
    language_policy = EXCLUDED.language_policy,
    positive_num = EXCLUDED.positive_num,
    positive_den = EXCLUDED.positive_den,
    negative_num = EXCLUDED.negative_num,
    negative_den = EXCLUDED.negative_den,
    section_counts = EXCLUDED.section_counts,
    notes_en = EXCLUDED.notes_en,
    notes_hi = EXCLUDED.notes_hi,
    instructions_en = EXCLUDED.instructions_en,
    instructions_hi = EXCLUDED.instructions_hi,
    last_verified_date = CASE WHEN EXCLUDED.verification_status = 'verified' THEN current_date ELSE public.exam_versions.last_verified_date END,
    is_active = true
  RETURNING id INTO v_ev_id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_exam_full', 'exam', v_id, 'v' || v_ver_num || ' public=' || v_is_public::text || ', pattern=' || v_ver_status);

  RETURN jsonb_build_object('ok', true, 'exam_id', v_id, 'exam_version_id', v_ev_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_resource_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id uuid := NULLIF(trim(COALESCE(p_payload->>'id', '')), '')::uuid;
  v_kind text := trim(COALESCE(p_payload->>'kind', 'notes'));
  v_exam_id text := NULLIF(trim(COALESCE(p_payload->>'exam_id', '')), '');
  v_subject_id text := NULLIF(trim(COALESCE(p_payload->>'subject_id', '')), '');
  v_topic_slug text := NULLIF(trim(COALESCE(p_payload->>'topic_slug', '')), '');
  v_title_en text := trim(COALESCE(p_payload->>'title_en', ''));
  v_title_hi text := trim(COALESCE(p_payload->>'title_hi', ''));
  v_summary_en text := trim(COALESCE(p_payload->>'summary_en', ''));
  v_summary_hi text := trim(COALESCE(p_payload->>'summary_hi', ''));
  v_body_en text := trim(COALESCE(p_payload->>'body_en', ''));
  v_body_hi text := trim(COALESCE(p_payload->>'body_hi', ''));
  v_src_title text := NULLIF(trim(COALESCE(p_payload->>'source_title', '')), '');
  v_src_url text := NULLIF(trim(COALESCE(p_payload->>'source_url', '')), '');
  v_att_url text := NULLIF(trim(COALESCE(p_payload->>'attachment_url', '')), '');
  v_att_name text := NULLIF(trim(COALESCE(p_payload->>'attachment_name', '')), '');
  v_att_mime text := NULLIF(trim(COALESCE(p_payload->>'attachment_mime', '')), '');
  v_expires date := NULLIF(trim(COALESCE(p_payload->>'expires_at', '')), '')::date;
  v_fact_checked date := NULLIF(trim(COALESCE(p_payload->>'fact_checked_at', '')), '')::date;
  v_event_date date := NULLIF(trim(COALESCE(p_payload->>'event_date', '')), '')::date;
  v_pub_date date := NULLIF(trim(COALESCE(p_payload->>'publication_date', '')), '')::date;
  v_ca_cat text := NULLIF(trim(COALESCE(p_payload->>'ca_category', '')), '');
  v_linked_qids text[] := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'linked_question_ids', '[]'::jsonb)));
  v_status text := COALESCE(NULLIF(trim(COALESCE(p_payload->>'review_status', '')), ''), 'pending_review');
  v_row public.resources;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_kind NOT IN ('notes', 'chapter_notes', 'pyq', 'syllabus', 'current_affairs', 'formula', 'practice_instructions', 'article') THEN
    RAISE EXCEPTION 'INVALID_RESOURCE_KIND: Unsupported kind %', v_kind;
  END IF;

  IF v_status NOT IN ('draft', 'pending_review', 'approved', 'published', 'archived') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Unsupported review_status %', v_status;
  END IF;

  IF v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_RESOURCE: title_en is required';
  END IF;

  IF v_src_url IS NOT NULL AND v_src_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_SOURCE_URL: source_url must begin with http:// or https://';
  END IF;

  IF v_att_url IS NOT NULL AND v_att_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_ATTACHMENT_URL: attachment_url must begin with http:// or https://';
  END IF;

  IF v_role = 'editor' AND v_status IN ('approved', 'published') THEN
    v_status := 'pending_review';
  END IF;

  IF v_status = 'published' AND v_fact_checked IS NULL AND v_kind IN ('pyq', 'syllabus', 'current_affairs') THEN
    v_fact_checked := current_date;
  END IF;
  IF v_status = 'published' AND v_pub_date IS NULL THEN
    v_pub_date := current_date;
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.resources(
      kind, exam_id, subject_id, topic_slug,
      title_en, title_hi, summary_en, summary_hi, body_en, body_hi,
      source_title, source_url, attachment_url, attachment_name, attachment_mime,
      expires_at, fact_checked_at, event_date, publication_date, ca_category, linked_question_ids,
      review_status, created_by, updated_at
    ) VALUES (
      v_kind, v_exam_id, v_subject_id, v_topic_slug,
      v_title_en, v_title_hi, v_summary_en, v_summary_hi, v_body_en, v_body_hi,
      v_src_title, v_src_url, v_att_url, v_att_name, v_att_mime,
      v_expires, v_fact_checked, v_event_date, v_pub_date, v_ca_cat, v_linked_qids,
      v_status, v_uid, now()
    ) RETURNING * INTO v_row;
  ELSE
    UPDATE public.resources SET
      kind = v_kind,
      exam_id = v_exam_id,
      subject_id = v_subject_id,
      topic_slug = v_topic_slug,
      title_en = v_title_en,
      title_hi = v_title_hi,
      summary_en = v_summary_en,
      summary_hi = v_summary_hi,
      body_en = v_body_en,
      body_hi = v_body_hi,
      source_title = v_src_title,
      source_url = v_src_url,
      attachment_url = v_att_url,
      attachment_name = v_att_name,
      attachment_mime = v_att_mime,
      expires_at = v_expires,
      fact_checked_at = v_fact_checked,
      event_date = v_event_date,
      publication_date = v_pub_date,
      ca_category = v_ca_cat,
      linked_question_ids = v_linked_qids,
      review_status = v_status,
      updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Resource not found';
    END IF;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_resource', 'resource', v_row.id::text, v_kind || ': ' || v_title_en || ' (' || v_status || ')');

  RETURN to_jsonb(v_row);
END;
$$;

-- 10. Reuse Questions Across Exams & Track Import Batches
CREATE OR REPLACE FUNCTION public.map_questions_to_exam_cms(
  p_exam_version_id uuid,
  p_subject_id text,
  p_question_ids text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_exam_id text;
  v_added int := 0;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  SELECT exam_id INTO v_exam_id FROM public.exam_versions WHERE id = p_exam_version_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: exam_version_id not found';
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  INSERT INTO public.exam_question_mapping(exam_version_id, subject_id, question_id)
  SELECT p_exam_version_id, p_subject_id, q.id
  FROM public.questions q
  WHERE q.id = ANY(COALESCE(p_question_ids, '{}')) AND q.deleted_at IS NULL
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_added = ROW_COUNT;

  UPDATE public.questions
  SET exam_compatibility = ARRAY(SELECT DISTINCT unnest(COALESCE(exam_compatibility, '{}') || ARRAY[v_exam_id])),
      updated_at = now()
  WHERE id = ANY(COALESCE(p_question_ids, '{}')) AND deleted_at IS NULL;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'map_questions_exam', 'exam', v_exam_id, 'Mapped ' || v_added || ' question(s) under ' || p_subject_id);

  RETURN jsonb_build_object('ok', true, 'mapped', v_added, 'exam_id', v_exam_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_import_batch_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := COALESCE(NULLIF(current_setting('role', true), ''), '');
  v_row public.import_batches;
BEGIN
  IF v_role IN ('anon', 'authenticated') AND NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or service_role required';
  END IF;

  INSERT INTO public.import_batches(
    batch_id, target_exam_id, subject_pool, topic, difficulty_mix,
    generated_count, valid_count, duplicate_count, rejected_count,
    review_status, source_reference, created_by
  ) VALUES (
    trim(p_payload->>'batchId'),
    NULLIF(trim(COALESCE(p_payload->>'targetExamId', '')), ''),
    trim(p_payload->>'subjectPool'),
    COALESCE(NULLIF(trim(p_payload->>'topic'), ''), 'general'),
    COALESCE(p_payload->'difficultyMix', '{}'::jsonb),
    COALESCE((p_payload->>'generatedCount')::int, 0),
    COALESCE((p_payload->>'validCount')::int, 0),
    COALESCE((p_payload->>'duplicateCount')::int, 0),
    COALESCE((p_payload->>'rejectedCount')::int, 0),
    COALESCE(NULLIF(trim(p_payload->>'reviewStatus'), ''), 'pending_review'),
    NULLIF(trim(COALESCE(p_payload->>'sourceReference', '')), ''),
    v_uid
  )
  ON CONFLICT (batch_id) DO UPDATE SET
    generated_count = EXCLUDED.generated_count,
    valid_count = EXCLUDED.valid_count,
    duplicate_count = EXCLUDED.duplicate_count,
    rejected_count = EXCLUDED.rejected_count,
    review_status = EXCLUDED.review_status
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

-- 11. Smart Custom Mock Test Pool Counter & Enhanced start_attempt (Zero Key Leaks)
CREATE OR REPLACE FUNCTION public.count_custom_practice_pool(
  p_pools text[] DEFAULT NULL,
  p_difficulty text DEFAULT 'all',
  p_topic text DEFAULT '',
  p_exam_id text DEFAULT '',
  p_source_filter text DEFAULT 'all'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_pools text[] := CASE WHEN p_pools IS NULL OR array_length(p_pools, 1) IS NULL THEN NULL ELSE p_pools END;
  v_diff text := NULLIF(lower(trim(COALESCE(p_difficulty, 'all'))), 'all');
  v_topic text := NULLIF(lower(trim(COALESCE(p_topic, ''))), '');
  v_exam text := NULLIF(lower(trim(COALESCE(p_exam_id, ''))), '');
  v_src text := COALESCE(NULLIF(lower(trim(COALESCE(p_source_filter, 'all'))), ''), 'all');
  v_count bigint := 0;
BEGIN
  IF v_src IN ('incorrect', 'unattempted', 'bookmarked') AND v_uid IS NULL THEN
    RETURN jsonb_build_object('available_count', 0, 'requires_auth', true);
  END IF;

  SELECT COUNT(DISTINCT q.id) INTO v_count
  FROM public.questions q
  JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
  JOIN private_assessment.answer_keys ak ON ak.question_version_id = qv.id
  WHERE q.deleted_at IS NULL
    AND q.review_status = 'published'
    AND (v_pools IS NULL OR q.subject_pool = ANY(v_pools))
    AND (
      v_diff IS NULL
      OR (v_diff IN ('medium', 'moderate') AND q.difficulty IN ('medium', 'moderate'))
      OR q.difficulty = v_diff
    )
    AND (v_topic IS NULL OR lower(q.topic) = v_topic)
    AND (
      v_exam IS NULL
      OR v_exam = ANY(q.exam_compatibility)
      OR EXISTS (
        SELECT 1 FROM public.exam_question_mapping eqm
        JOIN public.exam_versions ev ON ev.id = eqm.exam_version_id
        WHERE eqm.question_id = q.id AND lower(ev.exam_id) = v_exam
      )
    )
    AND (
      v_src = 'all'
      OR (v_src = 'bookmarked' AND EXISTS (
        SELECT 1 FROM public.bookmarks b WHERE b.user_id = v_uid AND b.question_id = q.id
      ))
      OR (v_src = 'incorrect' AND EXISTS (
        SELECT 1 FROM public.attempt_items ai
        JOIN public.attempts a ON a.id = ai.attempt_id AND a.user_id = v_uid AND a.status = 'submitted'
        JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
        JOIN private_assessment.answer_keys ak2 ON ak2.question_version_id = ai.question_version_id
        WHERE ai.question_id = q.id
          AND r.saved_index IS NOT NULL
          AND ai.option_permutation[r.saved_index + 1] <> ak2.correct_index
      ))
      OR (v_src = 'unattempted' AND NOT EXISTS (
        SELECT 1 FROM public.attempt_items ai
        JOIN public.attempts a ON a.id = ai.attempt_id AND a.user_id = v_uid
        WHERE ai.question_id = q.id
      ))
    );

  RETURN jsonb_build_object('available_count', v_count, 'requires_auth', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.start_attempt(
  p_test_slug text DEFAULT NULL,
  p_mode text DEFAULT 'full_mock',
  p_custom_config jsonb DEFAULT NULL,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest_id uuid := NULL;
  v_acc_status text := 'active';
  v_test public.tests;
  v_tv public.test_versions;
  v_attempt_id uuid;
  v_started timestamptz := now();
  v_deadline timestamptz;
  v_is_timed boolean := true;
  v_is_ranked boolean := false;
  v_is_first boolean := false;
  v_title text;
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_sec_lock boolean := false;
  v_am_counts boolean := true;
  v_custom_pools text[];
  v_custom_qids text[] := NULL;
  v_custom_count int;
  v_custom_dur int;
  v_custom_diff text;
  v_custom_topic text;
  v_custom_exam text;
  v_custom_src text;
  v_available bigint := 0;
BEGIN
  IF v_uid IS NULL THEN
    v_guest_id := private_assessment.resolve_guest_session(p_guest_token);
    IF v_guest_id IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED: Sign in or initialize a valid guest session';
    END IF;
    IF NOT private_assessment.check_rate_limit('guest_start:' || v_guest_id::text, 15, 86400) THEN
      RAISE EXCEPTION 'QUOTA_EXCEEDED: Daily guest attempt limit reached';
    END IF;
  ELSE
    SELECT COALESCE(account_status, 'active') INTO v_acc_status FROM public.profiles WHERE id = v_uid;
    IF v_acc_status = 'restricted' THEN
      RAISE EXCEPTION 'ACCOUNT_RESTRICTED: Your account has been restricted by administration.';
    END IF;
    IF NOT private_assessment.check_rate_limit('user_start:' || v_uid::text, 60, 3600) THEN
      RAISE EXCEPTION 'RATE_LIMIT: Too many test starts per hour';
    END IF;
  END IF;

  IF p_test_slug IS NOT NULL AND p_test_slug <> '' THEN
    SELECT * INTO v_test FROM public.tests WHERE slug = p_test_slug AND status = 'published';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test not found';
    END IF;

    SELECT * INTO v_tv FROM public.test_versions
    WHERE test_id = v_test.id AND version = v_test.current_version;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND: Published test version missing';
    END IF;

    v_title := v_test.title_en;
    v_pos_num := v_tv.positive_num;
    v_pos_den := v_tv.positive_den;
    v_neg_num := v_tv.negative_num;
    v_neg_den := v_tv.negative_den;
    v_sec_lock := v_tv.sectional_lock;
    v_am_counts := v_tv.answered_marked_counts_as_attempted;
    v_is_timed := (p_mode <> 'untimed_learning') AND (v_tv.duration_min > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_tv.duration_min);
    END IF;

    IF v_uid IS NOT NULL AND v_test.is_fixed AND v_test.is_ranked_eligible AND v_is_timed AND p_mode <> 'untimed_learning' THEN
      v_is_first := NOT EXISTS (
        SELECT 1 FROM public.attempts a
        WHERE a.user_id = v_uid AND a.test_version_id = v_tv.id
      );
      v_is_ranked := v_is_first;
    END IF;

    INSERT INTO public.attempts(
      test_id, test_version_id, user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_test.id, v_tv.id, v_uid, v_guest_id,
      CASE WHEN p_mode = 'untimed_learning' AND v_tv.allow_learning_mode THEN 'untimed_learning' ELSE v_test.mode END,
      v_title, v_is_timed, v_is_ranked, v_is_first, v_sec_lock, v_am_counts,
      v_pos_num, v_pos_den, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    INSERT INTO public.attempt_items(
      attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
      language_policy, question_id, question_version_id, option_permutation
    )
    SELECT
      v_attempt_id,
      tqm.sort_order,
      ts.subject_id,
      ts.sort_order,
      ts.title_en,
      ts.title_hi,
      ts.language_policy,
      tqm.question_id,
      tqm.question_version_id,
      CASE
        WHEN v_tv.shuffle_options THEN (SELECT array_agg(x ORDER BY random()) FROM unnest(ARRAY[0, 1, 2, 3]) AS x)
        ELSE ARRAY[0, 1, 2, 3]
      END
    FROM public.test_question_mapping tqm
    JOIN public.test_sections ts ON ts.id = tqm.section_id
    WHERE tqm.test_version_id = v_tv.id
    ORDER BY tqm.sort_order;

  ELSE
    IF p_custom_config IS NULL THEN
      RAISE EXCEPTION 'BAD_REQUEST: Either p_test_slug or p_custom_config required';
    END IF;

    v_custom_pools := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_custom_config->'subjectPools', '["quant","reasoning","ga"]'::jsonb)));
    v_custom_count := LEAST(GREATEST(COALESCE((p_custom_config->>'count')::int, 10), 1), 100);
    v_custom_dur := GREATEST(COALESCE((p_custom_config->>'durationMin')::int, 15), 0);
    v_custom_diff := NULLIF(lower(trim(COALESCE(p_custom_config->>'difficulty', 'all'))), 'all');
    v_custom_topic := NULLIF(lower(trim(COALESCE(p_custom_config->>'topic', ''))), '');
    v_custom_exam := NULLIF(lower(trim(COALESCE(p_custom_config->>'examId', ''))), '');
    v_custom_src := COALESCE(NULLIF(lower(trim(COALESCE(p_custom_config->>'sourceFilter', 'all'))), ''), 'all');

    IF v_custom_src IN ('incorrect', 'unattempted', 'bookmarked') AND v_uid IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED: Sign in to practice personalized % questions', v_custom_src;
    END IF;

    IF jsonb_typeof(p_custom_config->'questionIds') = 'array'
       AND jsonb_array_length(p_custom_config->'questionIds') > 0 THEN
      SELECT array_agg(DISTINCT trim(val)) INTO v_custom_qids
      FROM jsonb_array_elements_text(p_custom_config->'questionIds') AS val
      WHERE trim(val) <> '';
    END IF;

    IF v_custom_qids IS NULL THEN
      SELECT (public.count_custom_practice_pool(v_custom_pools, v_custom_diff, v_custom_topic, v_custom_exam, v_custom_src)->>'available_count')::bigint
      INTO v_available;
      IF v_available = 0 THEN
        RAISE EXCEPTION 'NO_PUBLISHED_QUESTIONS: No published questions match your filter criteria';
      END IF;
      IF v_custom_count > v_available AND COALESCE((p_custom_config->>'strictCount')::boolean, false) THEN
        RAISE EXCEPTION 'INSUFFICIENT_POOL: Requested % questions but only % published items match', v_custom_count, v_available;
      END IF;
    END IF;

    v_is_timed := (p_mode <> 'untimed_learning') AND (v_custom_dur > 0);
    IF v_is_timed THEN
      v_deadline := v_started + make_interval(mins => v_custom_dur);
    END IF;
    v_pos_num := GREATEST(COALESCE((p_custom_config->>'positiveNum')::int, 1), 1);
    v_neg_num := GREATEST(COALESCE((p_custom_config->>'negativeNum')::int, 0), 0);
    v_neg_den := GREATEST(COALESCE((p_custom_config->>'negativeDen')::int, 1), 1);
    v_title := COALESCE(NULLIF(trim(p_custom_config->>'title'), ''), 'Custom Practice Set');

    INSERT INTO public.attempts(
      user_id, guest_session_id, mode, title_snapshot,
      is_timed, is_ranked_eligible, is_first_attempt_for_version, sectional_lock,
      answered_marked_counts_as_attempted, positive_num, positive_den, negative_num, negative_den,
      started_at, deadline_at
    ) VALUES (
      v_uid, v_guest_id, p_mode, v_title,
      v_is_timed, false, false, false, true,
      v_pos_num, 1, v_neg_num, v_neg_den, v_started, v_deadline
    ) RETURNING id INTO v_attempt_id;

    IF v_custom_qids IS NOT NULL AND array_length(v_custom_qids, 1) > 0 THEN
      WITH picked AS (
        SELECT DISTINCT ON (q.id)
          q.id AS question_id,
          q.subject_pool,
          qv.id AS question_version_id,
          s.name_en AS sec_en,
          s.name_hi AS sec_hi,
          CASE WHEN q.subject_pool = 'english' THEN 'english_only' WHEN q.subject_pool = 'hindi' THEN 'hindi_only' ELSE 'bilingual' END AS lang_policy,
          COALESCE(array_position(v_custom_qids, q.id), 9999) AS req_ord
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        JOIN public.subjects s ON s.id = q.subject_pool
        WHERE q.deleted_at IS NULL
          AND q.review_status = 'published'
          AND q.id = ANY(v_custom_qids)
        ORDER BY q.id
      ),
      limited AS (
        SELECT
          *,
          (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
          (row_number() OVER (ORDER BY req_ord, question_id) - 1)::int AS ord
        FROM picked
        ORDER BY req_ord, question_id
        LIMIT v_custom_count
      )
      INSERT INTO public.attempt_items(
        attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
        language_policy, question_id, question_version_id, option_permutation
      )
      SELECT
        v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
      FROM limited;
    ELSE
      WITH picked AS (
        SELECT DISTINCT ON (q.id)
          q.id AS question_id,
          q.subject_pool,
          qv.id AS question_version_id,
          s.name_en AS sec_en,
          s.name_hi AS sec_hi,
          CASE WHEN q.subject_pool = 'english' THEN 'english_only' WHEN q.subject_pool = 'hindi' THEN 'hindi_only' ELSE 'bilingual' END AS lang_policy
        FROM public.questions q
        JOIN public.question_versions qv ON qv.question_id = q.id AND qv.version = q.current_version
        JOIN public.subjects s ON s.id = q.subject_pool
        WHERE q.deleted_at IS NULL
          AND q.review_status = 'published'
          AND q.subject_pool = ANY(v_custom_pools)
          AND (
            v_custom_diff IS NULL
            OR (v_custom_diff IN ('medium', 'moderate') AND q.difficulty IN ('medium', 'moderate'))
            OR q.difficulty = v_custom_diff
          )
          AND (v_custom_topic IS NULL OR lower(q.topic) = v_custom_topic)
          AND (
            v_custom_exam IS NULL
            OR v_custom_exam = ANY(q.exam_compatibility)
            OR EXISTS (
              SELECT 1 FROM public.exam_question_mapping eqm
              JOIN public.exam_versions ev ON ev.id = eqm.exam_version_id
              WHERE eqm.question_id = q.id AND lower(ev.exam_id) = v_custom_exam
            )
          )
          AND (
            v_custom_src = 'all'
            OR (v_custom_src = 'bookmarked' AND EXISTS (
              SELECT 1 FROM public.bookmarks b WHERE b.user_id = v_uid AND b.question_id = q.id
            ))
            OR (v_custom_src = 'incorrect' AND EXISTS (
              SELECT 1 FROM public.attempt_items ai
              JOIN public.attempts a ON a.id = ai.attempt_id AND a.user_id = v_uid AND a.status = 'submitted'
              JOIN public.responses r ON r.attempt_id = ai.attempt_id AND r.question_index = ai.sort_order
              JOIN private_assessment.answer_keys ak2 ON ak2.question_version_id = ai.question_version_id
              WHERE ai.question_id = q.id
                AND r.saved_index IS NOT NULL
                AND ai.option_permutation[r.saved_index + 1] <> ak2.correct_index
            ))
            OR (v_custom_src = 'unattempted' AND NOT EXISTS (
              SELECT 1 FROM public.attempt_items ai
              JOIN public.attempts a ON a.id = ai.attempt_id AND a.user_id = v_uid
              WHERE ai.question_id = q.id
            ))
          )
        ORDER BY q.id, random()
      ),
      limited AS (
        SELECT
          *,
          (DENSE_RANK() OVER (ORDER BY subject_pool) - 1)::int AS sec_idx,
          (row_number() OVER (ORDER BY subject_pool, random()) - 1)::int AS ord
        FROM picked
        LIMIT v_custom_count
      )
      INSERT INTO public.attempt_items(
        attempt_id, sort_order, section_id, section_index, section_title_en, section_title_hi,
        language_policy, question_id, question_version_id, option_permutation
      )
      SELECT
        v_attempt_id, ord, subject_pool, sec_idx, sec_en, sec_hi, lang_policy, question_id, question_version_id, ARRAY[0,1,2,3]
      FROM limited;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.attempt_items WHERE attempt_id = v_attempt_id) THEN
      DELETE FROM public.attempts WHERE id = v_attempt_id;
      RAISE EXCEPTION 'NO_PUBLISHED_QUESTIONS: No published questions match your filter criteria';
    END IF;
  END IF;

  RETURN public.get_attempt_questions(v_attempt_id, p_guest_token);
END;
$$;

-- 12. Strict RPC EXECUTE Grants
REVOKE EXECUTE ON FUNCTION public.upsert_question_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_question_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_question_for_cms(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_for_cms(text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.import_question_service(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_question_service(jsonb) TO service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_exam_full_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_exam_full_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_resource_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_resource_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.map_questions_to_exam_cms(uuid, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.map_questions_to_exam_cms(uuid, text, text[]) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.record_import_batch_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_import_batch_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.count_custom_practice_pool(text[], text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_custom_practice_pool(text[], text, text, text, text) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_attempt(text, text, jsonb, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- === Post-Migration Security & Privilege Verification (non-destructive) ===
DO $$
DECLARE
  v_unsafe_privs int;
  v_view_select boolean;
BEGIN
  SELECT COUNT(*) INTO v_unsafe_privs
  FROM information_schema.role_table_grants
  WHERE grantee IN ('anon', 'authenticated')
    AND table_schema = 'public'
    AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER');

  IF v_unsafe_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY_CHECK_FAILED: Unsafe TRUNCATE/REFERENCES/TRIGGER privileges detected (%)', v_unsafe_privs;
  END IF;

  SELECT has_table_privilege('anon', 'public.public_published_tests_summary', 'SELECT')
     AND has_table_privilege('authenticated', 'public.public_published_tests_summary', 'SELECT')
  INTO v_view_select;

  IF NOT v_view_select THEN
    RAISE EXCEPTION 'SECURITY_CHECK_FAILED: public_published_tests_summary lacks SELECT for anon/authenticated';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
