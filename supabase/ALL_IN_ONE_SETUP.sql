-- Mock Setu 3.0 — Combined Idempotent Setup SQL (001 + 002 + 003 + 004)
-- Paste and run once in Supabase Dashboard -> SQL Editor.

-- Mock Setu 3.0 — Migration 001: Production Schema & Restricted Assessment Schema
-- Designed for Supabase PostgreSQL 15/16+ (also testable on local PostgreSQL 16).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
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
SET search_path = public, private_assessment
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_qid text := trim(COALESCE(p_payload->>'id', ''));
  v_pool text := trim(COALESCE(p_payload->>'subjectPool', ''));
  v_next_ver int := 1;
  v_qv_id uuid;
  v_correct int := (p_payload->>'correctIndex')::int;
  v_status text := COALESCE(NULLIF(p_payload->>'reviewStatus', ''), 'pending_review');
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;

  IF v_role = 'editor' AND v_status = 'published' THEN
    v_status := 'pending_review';
  END IF;

  IF v_qid = '' OR v_pool = '' OR v_correct IS NULL OR v_correct < 0 OR v_correct > 3 THEN
    RAISE EXCEPTION 'INVALID_QUESTION: Missing required fields or invalid correctIndex';
  END IF;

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

  RETURN jsonb_build_object('ok', true, 'id', v_qid, 'version', v_next_ver, 'question_version_id', v_qv_id);
END;
$$;

-- 9. Staff CMS: Publish Test (enforces section quotas & all items reviewed/approved)
CREATE OR REPLACE FUNCTION public.publish_test(p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_test public.tests;
  v_tv public.test_versions;
  v_sec record;
  v_mapped_count int;
  v_unreviewed_count int;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Reviewer, Admin, or Owner role required to publish';
  END IF;

  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test not found';
  END IF;

  SELECT * INTO v_tv FROM public.test_versions WHERE test_id = v_test.id AND version = v_test.current_version;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Test version not found';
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
SET search_path = public, private_assessment
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_prev text;
BEGIN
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
SET search_path = public, private_assessment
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
