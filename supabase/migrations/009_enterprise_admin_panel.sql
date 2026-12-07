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
