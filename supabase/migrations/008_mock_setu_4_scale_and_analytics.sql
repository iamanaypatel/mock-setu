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
