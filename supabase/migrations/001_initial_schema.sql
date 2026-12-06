-- Mock Setu 2.0 — Stage B PostgreSQL + Supabase Migration (001_initial_schema.sql)
-- Implements all 18 entities, strict Row-Level Security (RLS), anti-leakage views,
-- frozen question versions per attempt, server-side rational scoring, and audit logs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles & Roles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Learner',
  preferred_lang text NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'hi')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('learner', 'editor', 'admin')),
  granted_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_admin_or_editor(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.roles r
    WHERE r.user_id = uid AND r.role IN ('admin', 'editor')
  );
$$;

-- 2. Exams, Versions, Subjects, Topics
CREATE TABLE IF NOT EXISTS public.exams (
  id text PRIMARY KEY,
  category_id text NOT NULL,
  category_name text NOT NULL,
  name text NOT NULL,
  stage text,
  is_v1_core boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id text NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  version int NOT NULL DEFAULT 1,
  verification_status text NOT NULL DEFAULT 'practice_draft'
    CHECK (verification_status IN ('draft', 'practice_draft', 'verified', 'archived')),
  source_title text,
  source_url text,
  notice_date date,
  effective_cycle text,
  verified_date date,
  language_policy text NOT NULL DEFAULT 'section_specific',
  sectional_lock boolean NOT NULL DEFAULT false,
  answered_marked_counts_as_attempted boolean NOT NULL DEFAULT true,
  positive_num int NOT NULL DEFAULT 1 CHECK (positive_num > 0),
  positive_den int NOT NULL DEFAULT 1 CHECK (positive_den > 0),
  negative_num int NOT NULL DEFAULT 0 CHECK (negative_num >= 0),
  negative_den int NOT NULL DEFAULT 1 CHECK (negative_den > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, version)
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id text PRIMARY KEY,
  name_en text NOT NULL,
  name_hi text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id text NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name_en text NOT NULL,
  name_hi text,
  UNIQUE (subject_id, slug)
);

-- 3. Questions & Frozen Immutable Question Versions
CREATE TABLE IF NOT EXISTS public.questions (
  id text PRIMARY KEY,
  subject_pool text NOT NULL REFERENCES public.subjects(id),
  topic text NOT NULL DEFAULT 'general',
  difficulty text NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type text NOT NULL DEFAULT 'single_mcq' CHECK (question_type IN ('single_mcq')),
  origin text NOT NULL DEFAULT 'original_practice'
    CHECK (origin IN ('original_practice', 'starter_demo', 'user_authored', 'verified_pyq')),
  source_title text,
  source_url text,
  review_status text NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('draft', 'pending_review', 'published', 'archived')),
  tags text[] NOT NULL DEFAULT '{}',
  current_version int NOT NULL DEFAULT 1,
  current_affairs_expires_at date,
  fact_checked_at date,
  deleted_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.question_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  version int NOT NULL,
  question_en text NOT NULL,
  question_hi text NOT NULL,
  options_en jsonb NOT NULL CHECK (jsonb_array_length(options_en) = 4),
  options_hi jsonb NOT NULL CHECK (jsonb_array_length(options_hi) = 4),
  correct_index int NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation_en text,
  explanation_hi text,
  edited_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, version)
);

CREATE TABLE IF NOT EXISTS public.exam_question_mapping (
  exam_version_id uuid NOT NULL REFERENCES public.exam_versions(id) ON DELETE CASCADE,
  subject_id text NOT NULL REFERENCES public.subjects(id),
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  PRIMARY KEY (exam_version_id, subject_id, question_id)
);

-- 4. Published Fixed Tests & Sections
CREATE TABLE IF NOT EXISTS public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  exam_version_id uuid REFERENCES public.exam_versions(id),
  mode text NOT NULL DEFAULT 'original_practice',
  duration_min int NOT NULL CHECK (duration_min > 0),
  positive_num int NOT NULL DEFAULT 1 CHECK (positive_num > 0),
  positive_den int NOT NULL DEFAULT 1 CHECK (positive_den > 0),
  negative_num int NOT NULL DEFAULT 0 CHECK (negative_num >= 0),
  negative_den int NOT NULL DEFAULT 1 CHECK (negative_den > 0),
  sectional_lock boolean NOT NULL DEFAULT false,
  answered_marked_counts_as_attempted boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('draft', 'pending_review', 'published', 'archived')),
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.test_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  subject_id text NOT NULL REFERENCES public.subjects(id),
  sort_order int NOT NULL,
  required_count int NOT NULL CHECK (required_count > 0),
  allowed_languages text[] NOT NULL DEFAULT ARRAY['en', 'hi']
);

CREATE TABLE IF NOT EXISTS public.test_question_mapping (
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.test_sections(id) ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES public.questions(id),
  question_version_id uuid NOT NULL REFERENCES public.question_versions(id),
  sort_order int NOT NULL,
  PRIMARY KEY (test_id, sort_order),
  UNIQUE (test_id, question_id)
);

-- 5. Attempts & Responses (Server-timed, Immutable Frozen Question Snapshots)
CREATE TABLE IF NOT EXISTS public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid REFERENCES public.tests(id),
  user_id uuid REFERENCES auth.users(id),
  guest_token_hash text,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired')),
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz NOT NULL,
  submitted_at timestamptz,
  frozen_questions jsonb NOT NULL, -- [{ question_id, question_version_id, subject_id, sort_order }]
  score_num int,
  score_den int,
  max_score_num int,
  max_score_den int,
  correct_count int,
  incorrect_count int,
  skipped_count int,
  auto_submitted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.responses (
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_index int NOT NULL CHECK (question_index >= 0),
  question_id text NOT NULL,
  selected_index int CHECK (selected_index IS NULL OR selected_index BETWEEN 0 AND 3),
  is_marked boolean NOT NULL DEFAULT false,
  is_visited boolean NOT NULL DEFAULT false,
  time_spent_ms int NOT NULL DEFAULT 0 CHECK (time_spent_ms >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, question_index)
);

-- 6. Bookmarks, Issue Reports, Study Resources, Audit Logs
CREATE TABLE IF NOT EXISTS public.bookmarks (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.issue_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  question_id text NOT NULL REFERENCES public.questions(id),
  attempt_id uuid REFERENCES public.attempts(id),
  reason text NOT NULL,
  notes text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('notes', 'pyq', 'syllabus')),
  subject_id text REFERENCES public.subjects(id),
  title text NOT NULL,
  summary text,
  source_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Rate-limit tracking table for Edge Functions
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  hits int NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Safe public view omitting answer keys & explanations
CREATE OR REPLACE VIEW public.public_questions_safe AS
SELECT
  q.id,
  q.subject_pool,
  q.topic,
  q.difficulty,
  q.origin,
  q.review_status,
  q.tags,
  qv.version,
  qv.question_en,
  qv.question_hi,
  qv.options_en,
  qv.options_hi
FROM public.questions q
JOIN public.question_versions qv
  ON qv.question_id = q.id AND qv.version = q.current_version
WHERE q.deleted_at IS NULL AND q.review_status = 'published';

-- 9. Exact Rational Helper & Atomic Submit RPC (prevents concurrent double-scoring)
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

CREATE OR REPLACE FUNCTION public.submit_test_attempt(
  p_attempt_id uuid,
  p_user_id uuid DEFAULT NULL,
  p_guest_token_hash text DEFAULT NULL,
  p_auto_submitted boolean DEFAULT false
)
RETURNS public.attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.attempts;
  v_test public.tests;
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_score_num int := 0;
  v_score_den int := 1;
  v_max_num int := 0;
  v_max_den int := 1;
  v_correct int := 0;
  v_incorrect int := 0;
  v_skipped int := 0;
  v_item jsonb;
  v_resp public.responses;
  v_correct_idx int;
  v_effective_choice int;
  v_g int;
BEGIN
  -- Lock attempt row exclusively to prevent concurrent double submission
  SELECT * INTO v_attempt
  FROM public.attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Attempt not found';
  END IF;

  IF (v_attempt.user_id IS NOT NULL AND v_attempt.user_id IS DISTINCT FROM p_user_id)
     OR (v_attempt.user_id IS NULL AND v_attempt.guest_token_hash IS DISTINCT FROM p_guest_token_hash) THEN
    RAISE EXCEPTION 'Forbidden: attempt ownership mismatch';
  END IF;

  -- Idempotent return if already submitted
  IF v_attempt.status = 'submitted' THEN
    RETURN v_attempt;
  END IF;

  IF v_attempt.test_id IS NOT NULL THEN
    SELECT * INTO v_test FROM public.tests WHERE id = v_attempt.test_id;
    v_pos_num := v_test.positive_num;
    v_pos_den := v_test.positive_den;
    v_neg_num := v_test.negative_num;
    v_neg_den := v_test.negative_den;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_attempt.frozen_questions) LOOP
    SELECT qv.correct_index INTO v_correct_idx
    FROM public.question_versions qv
    WHERE qv.id = (v_item->>'question_version_id')::uuid;

    SELECT * INTO v_resp
    FROM public.responses r
    WHERE r.attempt_id = p_attempt_id
      AND r.question_index = (v_item->>'sort_order')::int;

    v_max_num := v_max_num * v_pos_den + v_pos_num * v_max_den;
    v_max_den := v_max_den * v_pos_den;
    v_g := public.gcd_int(v_max_num, v_max_den);
    v_max_num := v_max_num / v_g;
    v_max_den := v_max_den / v_g;

    v_effective_choice := v_resp.selected_index;
    IF v_resp.selected_index IS NOT NULL AND v_resp.is_marked AND v_test.id IS NOT NULL AND NOT v_test.answered_marked_counts_as_attempted THEN
      v_effective_choice := NULL;
    END IF;

    IF v_effective_choice IS NULL THEN
      v_skipped := v_skipped + 1;
    ELSIF v_effective_choice = v_correct_idx THEN
      v_correct := v_correct + 1;
      v_score_num := v_score_num * v_pos_den + v_pos_num * v_score_den;
      v_score_den := v_score_den * v_pos_den;
    ELSE
      v_incorrect := v_incorrect + 1;
      v_score_num := v_score_num * v_neg_den - v_neg_num * v_score_den;
      v_score_den := v_score_den * v_neg_den;
    END IF;

    v_g := public.gcd_int(v_score_num, v_score_den);
    v_score_num := v_score_num / v_g;
    v_score_den := v_score_den / v_g;
  END LOOP;

  UPDATE public.attempts
  SET
    status = 'submitted',
    submitted_at = now(),
    score_num = v_score_num,
    score_den = v_score_den,
    max_score_num = v_max_num,
    max_score_den = v_max_den,
    correct_count = v_correct,
    incorrect_count = v_incorrect,
    skipped_count = v_skipped,
    auto_submitted = p_auto_submitted OR (now() > deadline_at)
  WHERE id = p_attempt_id
  RETURNING * INTO v_attempt;

  RETURN v_attempt;
END;
$$;

-- 10. Enable Row-Level Security on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_question_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_question_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Profiles & Roles policies
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users read own role" ON public.roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage roles" ON public.roles FOR ALL USING (public.is_admin_or_editor(auth.uid()));

-- Catalog read public, admin write
CREATE POLICY "Public read exams" ON public.exams FOR SELECT USING (true);
CREATE POLICY "Admins write exams" ON public.exams FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Public read exam_versions" ON public.exam_versions FOR SELECT USING (verification_status IN ('verified', 'practice_draft') OR public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins write exam_versions" ON public.exam_versions FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Public read subjects" ON public.subjects FOR SELECT USING (true);
CREATE POLICY "Admins write subjects" ON public.subjects FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Public read topics" ON public.topics FOR SELECT USING (true);
CREATE POLICY "Admins write topics" ON public.topics FOR ALL USING (public.is_admin_or_editor(auth.uid()));

-- Questions & question_versions: STRICT NO-KEY-LEAKAGE
-- Learners CANNOT SELECT question_versions directly (prevents reading correct_index before submission).
-- Published test items are served via start-attempt Edge Function or public_questions_safe view.
CREATE POLICY "Admins full questions" ON public.questions FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins full question_versions" ON public.question_versions FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins manage exam_question_mapping" ON public.exam_question_mapping FOR ALL USING (public.is_admin_or_editor(auth.uid()));

-- Tests: public reads published tests only
CREATE POLICY "Public read published tests" ON public.tests FOR SELECT USING (status = 'published' OR public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins write tests" ON public.tests FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Public read published test_sections" ON public.test_sections FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_id AND (t.status = 'published' OR public.is_admin_or_editor(auth.uid())))
);
CREATE POLICY "Admins write test_sections" ON public.test_sections FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins manage test_question_mapping" ON public.test_question_mapping FOR ALL USING (public.is_admin_or_editor(auth.uid()));

-- Attempts & Responses: STRICT ownership and deadline/submission guard
CREATE POLICY "Users read own attempts" ON public.attempts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users read own responses" ON public.responses FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.attempts a WHERE a.id = attempt_id AND a.user_id = auth.uid())
);
CREATE POLICY "Users mutate active responses before deadline" ON public.responses
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.attempts a
      WHERE a.id = attempt_id
        AND a.user_id = auth.uid()
        AND a.status = 'in_progress'
        AND now() <= a.deadline_at
    )
  );

-- Bookmarks, Issue Reports, Resources, Audit Logs
CREATE POLICY "Users manage own bookmarks" ON public.bookmarks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users create reports" ON public.issue_reports FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Users read own reports or admin" ON public.issue_reports FOR SELECT USING (auth.uid() = user_id OR public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins update reports" ON public.issue_reports FOR UPDATE USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Public read published resources" ON public.resources FOR SELECT USING (status = 'published' OR public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins write resources" ON public.resources FOR ALL USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins read audit logs" ON public.audit_logs FOR SELECT USING (public.is_admin_or_editor(auth.uid()));
CREATE POLICY "Admins insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (public.is_admin_or_editor(auth.uid()));
