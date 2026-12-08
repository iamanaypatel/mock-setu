-- Mock Setu 4.0 — Migration 011: Exam Categories & Exam Compatibility Question Sync
-- Strictly incremental & idempotent on top of 001..010. Never drops tables, resets data, or modifies auth/OTP.
--
-- Features:
--   1. Upgrade import_question_service() so updated examCompatibility syncs cleanly even when stem/options/key match.
--   2. Add bulk_assign_question_exam_compat_cms(p_question_ids, p_exam_ids, p_replace) for Question Bank CMS bulk edits.
--   3. Add sync_questions_to_exam_categories_cms(p_category_id, p_make_public) to sync questions across Exam Categories.
--   4. Execute idempotent backfill sync across already-imported questions so Exam Categories & Custom Practice work out of the box.

BEGIN;

-- 1. Upgrade import_question_service: sync exam_compatibility when unchanged stem/options/key already exist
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
  v_compat text[] := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'examCompatibility', '[]'::jsonb)));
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
      IF array_length(v_compat, 1) IS NOT NULL
         AND COALESCE(v_existing.exam_compatibility, '{}') IS DISTINCT FROM v_compat THEN
        UPDATE public.questions
        SET exam_compatibility = v_compat,
            updated_at = now()
        WHERE id = v_qid;
        RETURN jsonb_build_object(
          'ok', true,
          'id', v_qid,
          'version', v_existing.current_version,
          'review_status', v_existing.review_status,
          'unchanged', false,
          'compat_updated', true
        );
      END IF;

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
      exam_compatibility = v_compat,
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
      v_compat,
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

-- 2. Bulk Assign Exam Compatibility (append or replace) across selected questions
CREATE OR REPLACE FUNCTION public.bulk_assign_question_exam_compat_cms(
  p_question_ids text[],
  p_exam_ids text[],
  p_replace boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_exam_ids text[] := COALESCE(ARRAY(
    SELECT DISTINCT lower(trim(x)) FROM unnest(COALESCE(p_exam_ids, '{}')) AS x WHERE trim(x) <> ''
  ), '{}');
  v_updated int := 0;
  v_mapped int := 0;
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
    exam_compatibility = CASE
      WHEN COALESCE(p_replace, false) THEN v_exam_ids
      ELSE ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(exam_compatibility, '{}') || v_exam_ids) AS x WHERE trim(x) <> '' ORDER BY x)
    END,
    updated_at = now()
  WHERE id = ANY(p_question_ids) AND deleted_at IS NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF COALESCE(p_replace, false) THEN
    DELETE FROM public.exam_question_mapping eqm
    USING public.exam_versions ev
    WHERE eqm.exam_version_id = ev.id
      AND eqm.question_id = ANY(p_question_ids)
      AND NOT (ev.exam_id = ANY(v_exam_ids));
  END IF;

  INSERT INTO public.exam_question_mapping(exam_version_id, subject_id, question_id)
  SELECT DISTINCT ev.id, q.subject_pool, q.id
  FROM public.questions q
  JOIN public.exam_versions ev ON ev.exam_id = ANY(v_exam_ids) AND ev.is_active = true
  WHERE q.id = ANY(p_question_ids) AND q.deleted_at IS NULL
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_mapped = ROW_COUNT;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (
    v_uid, v_role, 'bulk_assign_exam_compat', 'question', 'bulk:' || v_updated::text,
    'Assigned exam_compatibility (' || array_to_string(v_exam_ids, ',') || ') on ' || v_updated || ' question(s)'
  );

  RETURN jsonb_build_object('ok', true, 'updated', v_updated, 'mapped', v_mapped, 'exam_ids', v_exam_ids);
END;
$$;

-- 3. One-Click Sync Across Exam Categories & Subjects (ensures active exam_versions, exam_question_mapping & exam_compatibility)
CREATE OR REPLACE FUNCTION public.sync_questions_to_exam_categories_cms(
  p_category_id text DEFAULT NULL,
  p_make_public boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_pg_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
  v_actor_role text := CASE WHEN v_uid IS NOT NULL THEN public.get_user_role(v_uid) ELSE 'system_migration' END;
  v_cat text := NULLIF(lower(trim(COALESCE(p_category_id, ''))), '');
  v_updated_qs int := 0;
  v_mapped int := 0;
  v_public_exams int := 0;
BEGIN
  IF v_pg_role IN ('anon', 'authenticated') OR v_jwt_role IN ('anon', 'authenticated') THEN
    IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
      RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
    END IF;
  END IF;

  PERFORM set_config('app.cms_workflow_context', 'rpc', true);

  WITH subject_exam_map(subject_pool, exam_id) AS (
    VALUES
      -- quant
      ('quant', 'ssc_cgl'), ('quant', 'ssc_chsl'), ('quant', 'ssc_mts'), ('quant', 'ssc_gd'), ('quant', 'ssc_cpo'),
      ('quant', 'rrb_ntpc'), ('quant', 'rrb_ntpc_ug'), ('quant', 'rrb_group_d'), ('quant', 'rrb_alp'), ('quant', 'rrb_technician'),
      ('quant', 'ibps_po'), ('quant', 'ibps_clerk'), ('quant', 'sbi_po'), ('quant', 'sbi_clerk'),
      ('quant', 'ctet'), ('quant', 'uptet'), ('quant', 'up_police'), ('quant', 'upsssc_pet'), ('quant', 'up_lekhpal'),
      ('quant', 'afcat'), ('quant', 'cds'), ('quant', 'gate_cs'),
      -- reasoning
      ('reasoning', 'ssc_cgl'), ('reasoning', 'ssc_chsl'), ('reasoning', 'ssc_mts'), ('reasoning', 'ssc_gd'), ('reasoning', 'ssc_cpo'),
      ('reasoning', 'rrb_ntpc'), ('reasoning', 'rrb_ntpc_ug'), ('reasoning', 'rrb_group_d'), ('reasoning', 'rrb_alp'), ('reasoning', 'rrb_technician'),
      ('reasoning', 'ibps_po'), ('reasoning', 'ibps_clerk'), ('reasoning', 'sbi_po'), ('reasoning', 'sbi_clerk'),
      ('reasoning', 'up_police'), ('reasoning', 'afcat'), ('reasoning', 'technical_recruitment'),
      -- english
      ('english', 'ssc_cgl'), ('english', 'ssc_chsl'), ('english', 'ssc_mts'), ('english', 'ssc_cpo'),
      ('english', 'ibps_po'), ('english', 'ibps_clerk'), ('english', 'sbi_po'), ('english', 'sbi_clerk'),
      ('english', 'ctet'), ('english', 'uptet'), ('english', 'upsssc_pet'), ('english', 'nda'), ('english', 'cds'), ('english', 'afcat'),
      -- ga
      ('ga', 'ssc_cgl'), ('ga', 'ssc_chsl'), ('ga', 'ssc_mts'), ('ga', 'ssc_gd'), ('ga', 'ssc_cpo'),
      ('ga', 'rrb_ntpc'), ('ga', 'rrb_ntpc_ug'), ('ga', 'rrb_group_d'), ('ga', 'rrb_alp'), ('ga', 'rrb_technician'),
      ('ga', 'ctet'), ('ga', 'uptet'), ('ga', 'up_police'), ('ga', 'upsssc_pet'), ('ga', 'up_lekhpal'),
      ('ga', 'afcat'), ('ga', 'nda'), ('ga', 'cds'),
      -- science
      ('science', 'rrb_group_d'), ('science', 'rrb_alp'), ('science', 'rrb_technician'), ('science', 'rrb_ntpc'), ('science', 'rrb_ntpc_ug'),
      ('science', 'ssc_cgl'), ('science', 'ssc_chsl'), ('science', 'ssc_mts'), ('science', 'ssc_gd'), ('science', 'ssc_cpo'),
      ('science', 'upsssc_pet'), ('science', 'up_police'), ('science', 'up_lekhpal'),
      ('science', 'nda'), ('science', 'cds'), ('science', 'afcat'), ('science', 'ctet'), ('science', 'uptet'),
      -- home_science
      ('home_science', 'up_tgt_home_science'), ('home_science', 'up_tgt_general'), ('home_science', 'up_pgt'),
      -- hindi
      ('hindi', 'ssc_gd'), ('hindi', 'ctet'), ('hindi', 'uptet'), ('hindi', 'up_police'), ('hindi', 'upsssc_pet'),
      ('hindi', 'up_lekhpal'), ('hindi', 'up_tgt_general'), ('hindi', 'up_pgt'),
      -- computer
      ('computer', 'gate_cs'), ('computer', 'technical_recruitment'), ('computer', 'computer_awareness'), ('computer', 'ccc'),
      ('computer', 'ssc_cgl'), ('computer', 'ssc_chsl'), ('computer', 'rrb_ntpc'),
      -- teaching
      ('teaching', 'ctet'), ('teaching', 'uptet'), ('teaching', 'up_tgt_general'), ('teaching', 'up_pgt')
  ),
  target_exams AS (
    SELECT DISTINCT e.id, e.stage
    FROM public.exams e
    JOIN subject_exam_map m ON m.exam_id = e.id
    WHERE e.is_archived = false
      AND (v_cat IS NULL OR e.category_id = v_cat)
  )
  INSERT INTO public.exam_versions(exam_id, version, verification_status, stage, duration_min, language_policy, is_active)
  SELECT te.id, 1, 'practice_draft', COALESCE(NULLIF(te.stage, ''), 'Stage I'), 60, 'bilingual', true
  FROM target_exams te
  WHERE NOT EXISTS (
    SELECT 1 FROM public.exam_versions ev WHERE ev.exam_id = te.id AND ev.is_active = true
  )
  ON CONFLICT (exam_id, version) DO UPDATE SET is_active = true;

  WITH subject_exam_map(subject_pool, exam_id) AS (
    VALUES
      ('quant', 'ssc_cgl'), ('quant', 'ssc_chsl'), ('quant', 'ssc_mts'), ('quant', 'ssc_gd'), ('quant', 'ssc_cpo'),
      ('quant', 'rrb_ntpc'), ('quant', 'rrb_ntpc_ug'), ('quant', 'rrb_group_d'), ('quant', 'rrb_alp'), ('quant', 'rrb_technician'),
      ('quant', 'ibps_po'), ('quant', 'ibps_clerk'), ('quant', 'sbi_po'), ('quant', 'sbi_clerk'),
      ('quant', 'ctet'), ('quant', 'uptet'), ('quant', 'up_police'), ('quant', 'upsssc_pet'), ('quant', 'up_lekhpal'),
      ('quant', 'afcat'), ('quant', 'cds'), ('quant', 'gate_cs'),
      ('reasoning', 'ssc_cgl'), ('reasoning', 'ssc_chsl'), ('reasoning', 'ssc_mts'), ('reasoning', 'ssc_gd'), ('reasoning', 'ssc_cpo'),
      ('reasoning', 'rrb_ntpc'), ('reasoning', 'rrb_ntpc_ug'), ('reasoning', 'rrb_group_d'), ('reasoning', 'rrb_alp'), ('reasoning', 'rrb_technician'),
      ('reasoning', 'ibps_po'), ('reasoning', 'ibps_clerk'), ('reasoning', 'sbi_po'), ('reasoning', 'sbi_clerk'),
      ('reasoning', 'up_police'), ('reasoning', 'afcat'), ('reasoning', 'technical_recruitment'),
      ('english', 'ssc_cgl'), ('english', 'ssc_chsl'), ('english', 'ssc_mts'), ('english', 'ssc_cpo'),
      ('english', 'ibps_po'), ('english', 'ibps_clerk'), ('english', 'sbi_po'), ('english', 'sbi_clerk'),
      ('english', 'ctet'), ('english', 'uptet'), ('english', 'upsssc_pet'), ('english', 'nda'), ('english', 'cds'), ('english', 'afcat'),
      ('ga', 'ssc_cgl'), ('ga', 'ssc_chsl'), ('ga', 'ssc_mts'), ('ga', 'ssc_gd'), ('ga', 'ssc_cpo'),
      ('ga', 'rrb_ntpc'), ('ga', 'rrb_ntpc_ug'), ('ga', 'rrb_group_d'), ('ga', 'rrb_alp'), ('ga', 'rrb_technician'),
      ('ga', 'ctet'), ('ga', 'uptet'), ('ga', 'up_police'), ('ga', 'upsssc_pet'), ('ga', 'up_lekhpal'),
      ('ga', 'afcat'), ('ga', 'nda'), ('ga', 'cds'),
      ('science', 'rrb_group_d'), ('science', 'rrb_alp'), ('science', 'rrb_technician'), ('science', 'rrb_ntpc'), ('science', 'rrb_ntpc_ug'),
      ('science', 'ssc_cgl'), ('science', 'ssc_chsl'), ('science', 'ssc_mts'), ('science', 'ssc_gd'), ('science', 'ssc_cpo'),
      ('science', 'upsssc_pet'), ('science', 'up_police'), ('science', 'up_lekhpal'),
      ('science', 'nda'), ('science', 'cds'), ('science', 'afcat'), ('science', 'ctet'), ('science', 'uptet'),
      ('home_science', 'up_tgt_home_science'), ('home_science', 'up_tgt_general'), ('home_science', 'up_pgt'),
      ('hindi', 'ssc_gd'), ('hindi', 'ctet'), ('hindi', 'uptet'), ('hindi', 'up_police'), ('hindi', 'upsssc_pet'),
      ('hindi', 'up_lekhpal'), ('hindi', 'up_tgt_general'), ('hindi', 'up_pgt'),
      ('computer', 'gate_cs'), ('computer', 'technical_recruitment'), ('computer', 'computer_awareness'), ('computer', 'ccc'),
      ('computer', 'ssc_cgl'), ('computer', 'ssc_chsl'), ('computer', 'rrb_ntpc'),
      ('teaching', 'ctet'), ('teaching', 'uptet'), ('teaching', 'up_tgt_general'), ('teaching', 'up_pgt')
  ),
  desired AS (
    SELECT
      q.id AS question_id,
      q.subject_pool,
      ARRAY_AGG(DISTINCT m.exam_id ORDER BY m.exam_id) AS compat_exams
    FROM public.questions q
    JOIN subject_exam_map m ON m.subject_pool = q.subject_pool
    JOIN public.exams e ON e.id = m.exam_id AND e.is_archived = false
    WHERE q.deleted_at IS NULL
      AND q.review_status <> 'archived'
      AND (v_cat IS NULL OR e.category_id = v_cat)
    GROUP BY q.id, q.subject_pool
  ),
  upd AS (
    UPDATE public.questions q
    SET
      exam_compatibility = ARRAY(
        SELECT DISTINCT x FROM unnest(COALESCE(q.exam_compatibility, '{}') || d.compat_exams) AS x WHERE trim(x) <> '' ORDER BY x
      ),
      updated_at = now()
    FROM desired d
    WHERE q.id = d.question_id
      AND NOT (COALESCE(q.exam_compatibility, '{}') @> d.compat_exams)
    RETURNING q.id
  )
  SELECT COUNT(*) INTO v_updated_qs FROM upd;

  WITH subject_exam_map(subject_pool, exam_id) AS (
    VALUES
      ('quant', 'ssc_cgl'), ('quant', 'ssc_chsl'), ('quant', 'ssc_mts'), ('quant', 'ssc_gd'), ('quant', 'ssc_cpo'),
      ('quant', 'rrb_ntpc'), ('quant', 'rrb_ntpc_ug'), ('quant', 'rrb_group_d'), ('quant', 'rrb_alp'), ('quant', 'rrb_technician'),
      ('quant', 'ibps_po'), ('quant', 'ibps_clerk'), ('quant', 'sbi_po'), ('quant', 'sbi_clerk'),
      ('quant', 'ctet'), ('quant', 'uptet'), ('quant', 'up_police'), ('quant', 'upsssc_pet'), ('quant', 'up_lekhpal'),
      ('quant', 'afcat'), ('quant', 'cds'), ('quant', 'gate_cs'),
      ('reasoning', 'ssc_cgl'), ('reasoning', 'ssc_chsl'), ('reasoning', 'ssc_mts'), ('reasoning', 'ssc_gd'), ('reasoning', 'ssc_cpo'),
      ('reasoning', 'rrb_ntpc'), ('reasoning', 'rrb_ntpc_ug'), ('reasoning', 'rrb_group_d'), ('reasoning', 'rrb_alp'), ('reasoning', 'rrb_technician'),
      ('reasoning', 'ibps_po'), ('reasoning', 'ibps_clerk'), ('reasoning', 'sbi_po'), ('reasoning', 'sbi_clerk'),
      ('reasoning', 'up_police'), ('reasoning', 'afcat'), ('reasoning', 'technical_recruitment'),
      ('english', 'ssc_cgl'), ('english', 'ssc_chsl'), ('english', 'ssc_mts'), ('english', 'ssc_cpo'),
      ('english', 'ibps_po'), ('english', 'ibps_clerk'), ('english', 'sbi_po'), ('english', 'sbi_clerk'),
      ('english', 'ctet'), ('english', 'uptet'), ('english', 'upsssc_pet'), ('english', 'nda'), ('english', 'cds'), ('english', 'afcat'),
      ('ga', 'ssc_cgl'), ('ga', 'ssc_chsl'), ('ga', 'ssc_mts'), ('ga', 'ssc_gd'), ('ga', 'ssc_cpo'),
      ('ga', 'rrb_ntpc'), ('ga', 'rrb_ntpc_ug'), ('ga', 'rrb_group_d'), ('ga', 'rrb_alp'), ('ga', 'rrb_technician'),
      ('ga', 'ctet'), ('ga', 'uptet'), ('ga', 'up_police'), ('ga', 'upsssc_pet'), ('ga', 'up_lekhpal'),
      ('ga', 'afcat'), ('ga', 'nda'), ('ga', 'cds'),
      ('science', 'rrb_group_d'), ('science', 'rrb_alp'), ('science', 'rrb_technician'), ('science', 'rrb_ntpc'), ('science', 'rrb_ntpc_ug'),
      ('science', 'ssc_cgl'), ('science', 'ssc_chsl'), ('science', 'ssc_mts'), ('science', 'ssc_gd'), ('science', 'ssc_cpo'),
      ('science', 'upsssc_pet'), ('science', 'up_police'), ('science', 'up_lekhpal'),
      ('science', 'nda'), ('science', 'cds'), ('science', 'afcat'), ('science', 'ctet'), ('science', 'uptet'),
      ('home_science', 'up_tgt_home_science'), ('home_science', 'up_tgt_general'), ('home_science', 'up_pgt'),
      ('hindi', 'ssc_gd'), ('hindi', 'ctet'), ('hindi', 'uptet'), ('hindi', 'up_police'), ('hindi', 'upsssc_pet'),
      ('hindi', 'up_lekhpal'), ('hindi', 'up_tgt_general'), ('hindi', 'up_pgt'),
      ('computer', 'gate_cs'), ('computer', 'technical_recruitment'), ('computer', 'computer_awareness'), ('computer', 'ccc'),
      ('computer', 'ssc_cgl'), ('computer', 'ssc_chsl'), ('computer', 'rrb_ntpc'),
      ('teaching', 'ctet'), ('teaching', 'uptet'), ('teaching', 'up_tgt_general'), ('teaching', 'up_pgt')
  )
  INSERT INTO public.exam_question_mapping(exam_version_id, subject_id, question_id)
  SELECT DISTINCT ev.id, q.subject_pool, q.id
  FROM public.questions q
  JOIN subject_exam_map m ON m.subject_pool = q.subject_pool
  JOIN public.exams e ON e.id = m.exam_id AND e.is_archived = false
  JOIN public.exam_versions ev ON ev.exam_id = e.id AND ev.is_active = true
  WHERE q.deleted_at IS NULL
    AND q.review_status <> 'archived'
    AND (v_cat IS NULL OR e.category_id = v_cat)
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_mapped = ROW_COUNT;

  IF COALESCE(p_make_public, true) THEN
    WITH pub_exams AS (
      UPDATE public.exams e
      SET is_public = true
      WHERE e.is_archived = false
        AND e.is_public = false
        AND (v_cat IS NULL OR e.category_id = v_cat)
        AND EXISTS (
          SELECT 1 FROM public.questions q
          WHERE q.deleted_at IS NULL
            AND q.review_status = 'published'
            AND e.id = ANY(q.exam_compatibility)
        )
      RETURNING e.id
    )
    SELECT COUNT(*) INTO v_public_exams FROM pub_exams;
  END IF;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (
    v_uid, v_actor_role, 'sync_exam_category_questions', 'category', COALESCE(v_cat, 'all'),
    'Synced exam_compatibility on ' || v_updated_qs || ' question(s), ' || v_mapped || ' exam mappings, ' || v_public_exams || ' public exam(s)'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'category_id', COALESCE(v_cat, 'all'),
    'updated_questions', v_updated_qs,
    'inserted_mappings', v_mapped,
    'exams_made_public', v_public_exams
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bulk_assign_question_exam_compat_cms(text[], text[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_assign_question_exam_compat_cms(text[], text[], boolean) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.sync_questions_to_exam_categories_cms(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_questions_to_exam_categories_cms(text, boolean) TO authenticated, service_role;

-- 4. Idempotent backfill for already-imported questions across all 7 Exam Categories
SELECT public.sync_questions_to_exam_categories_cms(NULL, true);

NOTIFY pgrst, 'reload schema';

COMMIT;
