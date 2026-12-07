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
