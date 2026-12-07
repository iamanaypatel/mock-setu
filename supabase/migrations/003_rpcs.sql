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
