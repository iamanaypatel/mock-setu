-- Mock Setu 4.0 — Strictly Incremental & Idempotent Pending Migrations Delta
-- Generated from live remote audit of dsikcfkynxwfngaflpzy.supabase.co vs migrations 001..010.
-- Safe to run on production: preserves all tables, users, OAuth/OTP settings, owner/admin roles, and data.
--
-- Covers:
--   PART A (from 008): Scale indexes, list_resources_cms(), get_student_dashboard_analytics(), and grants
--   PART B (from 006/009): get_admin_dashboard_analytics_cms() & bulk_transition_questions_cms() schema cache + grant guarantee
--   PART C (from 010): Full Phase 2 content architecture (9 subjects, 7 categories, 30 exams, topics, PYQ/pedagogy fields,
--                      import_batches table, map_questions_to_exam_cms, record_import_batch_cms, count_custom_practice_pool, start_attempt)
--   PART D: PostgREST schema cache reload (NOTIFY pgrst, 'reload schema')

BEGIN;

-- ============================================================================
-- PART A: Missing Objects from Migration 008 (Indexes, Resource List & Student Analytics)
-- ============================================================================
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


REVOKE EXECUTE ON FUNCTION public.list_resources_cms(text, text, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_resources_cms(text, text, text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_student_dashboard_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_dashboard_analytics() TO authenticated, service_role;

-- ============================================================================
-- PART B: Guarantee Dashboard Analytics & Bulk Review Functions in Schema Cache
-- ============================================================================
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


CREATE OR REPLACE FUNCTION public.bulk_transition_questions_cms(
  p_question_ids text[],
  p_to_status text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_qid text;
  v_done int := 0;
  v_skipped int := 0;
BEGIN
  IF p_question_ids IS NULL OR array_length(p_question_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'INVALID_REQUEST: Question IDs array required';
  END IF;

  FOREACH v_qid IN ARRAY p_question_ids LOOP
    BEGIN
      PERFORM public.transition_question_status(v_qid, p_to_status, p_notes);
      v_done := v_done + 1;
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM LIKE 'FORBIDDEN%' OR SQLERRM LIKE 'INVALID_STATUS%' THEN
        RAISE;
      END IF;
      v_skipped := v_skipped + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'updated', v_done, 'skipped', v_skipped);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_analytics_cms(int, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_analytics_cms(int, date, date) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.bulk_transition_questions_cms(text[], text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_transition_questions_cms(text[], text, text) TO authenticated, service_role;

-- ============================================================================
-- PART C: Pending Migration 010 (Phase 2 Content Architecture & Custom Practice)
-- ============================================================================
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


-- ============================================================================
-- PART D: Reload PostgREST Schema Cache
-- ============================================================================
NOTIFY pgrst, 'reload schema';

COMMIT;
