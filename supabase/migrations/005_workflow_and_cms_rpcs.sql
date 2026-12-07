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
