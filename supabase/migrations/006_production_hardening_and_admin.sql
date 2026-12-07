-- Mock Setu 3.0 — Incremental Migration 006:
-- Owner Protection, Admin Overview KPIs, Role Directory, Exam/Taxonomy CMS,
-- Passage/Media Question Versioning, Bulk Transitions, & Student Mistake Notebook.
-- Safe & idempotent for execution on existing Supabase databases (001-005 already applied).

BEGIN;

-- 1. Enforce strict Owner Protection on public.user_roles (prevents non-owner admins from deleting/demoting owner or removing the last owner)
CREATE OR REPLACE FUNCTION private_assessment.enforce_owner_protection()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_pg_role text := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_jwt_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
  v_is_service boolean := (
    v_pg_role IN ('service_role', 'none', 'postgres', 'supabase_admin')
    AND v_jwt_role NOT IN ('anon', 'authenticated')
  );
  v_caller_is_owner boolean := false;
  v_owner_count int := 0;
BEGIN
  IF v_caller IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles WHERE user_id = v_caller AND role = 'owner'
    ) INTO v_caller_is_owner;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.role = 'owner' AND NOT v_is_service AND NOT v_caller_is_owner THEN
      RAISE EXCEPTION 'FORBIDDEN: Only an owner can remove an owner role';
    END IF;
    IF OLD.role = 'owner' THEN
      SELECT COUNT(*) INTO v_owner_count FROM public.user_roles WHERE role = 'owner';
      IF v_owner_count <= 1 AND NOT v_is_service THEN
        RAISE EXCEPTION 'OWNER_PROTECTION: Cannot remove the last remaining owner';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'owner' AND NOT v_is_service AND NOT v_caller_is_owner THEN
      RAISE EXCEPTION 'FORBIDDEN: Only an existing owner or authorized operator SQL can assign owner';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF (OLD.role = 'owner' OR NEW.role = 'owner') AND NOT v_is_service AND NOT v_caller_is_owner THEN
      RAISE EXCEPTION 'FORBIDDEN: Non-owner administrators cannot modify or assign the owner role';
    END IF;
    IF OLD.role = 'owner' AND NEW.role <> 'owner' THEN
      SELECT COUNT(*) INTO v_owner_count FROM public.user_roles WHERE role = 'owner';
      IF v_owner_count <= 1 AND NOT v_is_service THEN
        RAISE EXCEPTION 'OWNER_PROTECTION: Cannot demote the last remaining owner';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_owner_protection ON public.user_roles;
CREATE TRIGGER trg_enforce_owner_protection
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION private_assessment.enforce_owner_protection();

-- 2. Admin CMS: Real Database Overview Statistics
CREATE OR REPLACE FUNCTION public.get_admin_overview_stats_cms()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_recent jsonb;
BEGIN
  IF NOT public.has_staff_role(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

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
  FROM (
    SELECT * FROM public.audit_logs ORDER BY created_at DESC LIMIT 15
  ) a;

  RETURN jsonb_build_object(
    'registered_students', (
      SELECT COUNT(*) FROM public.profiles p
      LEFT JOIN public.user_roles ur ON ur.user_id = p.id
      WHERE p.deleted_at IS NULL AND COALESCE(ur.role, 'learner') = 'learner'
    ),
    'active_students', (
      SELECT COUNT(DISTINCT a.user_id)
      FROM public.attempts a
      WHERE a.user_id IS NOT NULL AND a.created_at >= now() - interval '30 days'
    ),
    'total_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL),
    'published_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'published'),
    'pending_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status IN ('draft', 'pending_review', 'in_review')),
    'approved_questions', (SELECT COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'approved'),
    'total_exams', (SELECT COUNT(*) FROM public.exams),
    'public_exams', (SELECT COUNT(*) FROM public.exams WHERE is_public = true),
    'published_tests', (SELECT COUNT(*) FROM public.tests WHERE status = 'published'),
    'draft_tests', (SELECT COUNT(*) FROM public.tests WHERE status <> 'published' AND status <> 'archived'),
    'completed_attempts', (SELECT COUNT(*) FROM public.attempts WHERE status = 'submitted'),
    'open_issues', (SELECT COUNT(*) FROM public.issue_reports WHERE status IN ('open', 'in_review')),
    'total_issues', (SELECT COUNT(*) FROM public.issue_reports),
    'recent_activities', v_recent
  );
END;
$$;

-- 3. Owner/Admin CMS: List User Directory & Safe Role Management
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

CREATE OR REPLACE FUNCTION public.set_user_role_cms(
  p_target_user_id uuid,
  p_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_caller_role text := public.get_user_role(v_uid);
  v_prev_role text;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Owner or Admin role required';
  END IF;

  IF p_role NOT IN ('owner', 'admin', 'editor', 'reviewer', 'learner') THEN
    RAISE EXCEPTION 'INVALID_ROLE: Unsupported role %', p_role;
  END IF;

  SELECT role INTO v_prev_role FROM public.user_roles WHERE user_id = p_target_user_id FOR UPDATE;
  IF (v_prev_role = 'owner' OR p_role = 'owner') AND v_caller_role <> 'owner' THEN
    RAISE EXCEPTION 'FORBIDDEN: Only an owner can assign or modify an owner role';
  END IF;

  INSERT INTO public.profiles(id, display_name)
  VALUES (p_target_user_id, 'User')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles(user_id, role, granted_by, updated_at)
  VALUES (p_target_user_id, p_role, v_uid, now())
  ON CONFLICT (user_id) DO UPDATE SET
    role = EXCLUDED.role,
    granted_by = v_uid,
    updated_at = now();

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_caller_role, 'set_user_role', 'user', p_target_user_id::text, COALESCE(v_prev_role, 'learner') || ' -> ' || p_role);

  RETURN jsonb_build_object('ok', true, 'user_id', p_target_user_id, 'role', p_role);
END;
$$;

-- 4. Upgrade Question RPCs to support bilingual passage_en/passage_hi and safe http/https media_url + Bulk Transition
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
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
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
    'passage_en', COALESCE(v_qv.passage_en, ''),
    'passage_hi', COALESCE(v_qv.passage_hi, ''),
    'mediaUrl', COALESCE(v_qv.media_url, ''),
    'options_en', v_qv.options_en,
    'options_hi', v_qv.options_hi,
    'correctIndex', v_ak.correct_index,
    'explanation_en', COALESCE(v_ak.explanation_en, ''),
    'explanation_hi', COALESCE(v_ak.explanation_hi, '')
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
  v_passage_en text := NULLIF(trim(COALESCE(p_payload->>'passage_en', '')), '');
  v_passage_hi text := NULLIF(trim(COALESCE(p_payload->>'passage_hi', '')), '');
  v_media text := NULLIF(trim(COALESCE(p_payload->>'mediaUrl', '')), '');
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

  IF v_media IS NOT NULL AND v_media !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_MEDIA_URL: mediaUrl must be http/https';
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
       AND v_cur_ver.question_hi = v_qhi
       AND v_cur_ver.options_en = v_opts_en
       AND COALESCE(v_cur_ver.passage_en, '') = COALESCE(v_passage_en, '')
       AND COALESCE(v_cur_ver.media_url, '') = COALESCE(v_media, '')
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
    question_id, version, question_en, question_hi, options_en, options_hi,
    passage_en, passage_hi, media_url
  ) VALUES (
    v_qid, v_next_ver, v_qen, v_qhi, v_opts_en, v_opts_hi,
    v_passage_en, v_passage_hi, v_media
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

-- 5. Full Category, Subject, Topic & Exam/Pattern Management CMS RPCs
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

  INSERT INTO public.categories(id, slug, name_en, name_hi, description_en, description_hi, sort_order, is_public)
  VALUES (
    v_id, v_slug, v_name_en, v_name_hi,
    COALESCE(p_payload->>'description_en', ''),
    COALESCE(p_payload->>'description_hi', ''),
    COALESCE((p_payload->>'sort_order')::int, 50),
    COALESCE((p_payload->>'is_public')::boolean, true)
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name_en = EXCLUDED.name_en,
    name_hi = EXCLUDED.name_hi,
    description_en = EXCLUDED.description_en,
    description_hi = EXCLUDED.description_hi,
    sort_order = EXCLUDED.sort_order,
    is_public = EXCLUDED.is_public;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_category', 'category', v_id, v_name_en);

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_subject_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_id text := lower(regexp_replace(trim(COALESCE(p_payload->>'id', '')), '[^a-z0-9_]+', '_', 'g'));
  v_name_en text := trim(COALESCE(p_payload->>'name_en', ''));
  v_name_hi text := trim(COALESCE(NULLIF(p_payload->>'name_hi', ''), v_name_en));
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;
  v_id := trim(both '_' FROM v_id);
  IF v_id = '' OR v_name_en = '' THEN
    RAISE EXCEPTION 'INVALID_SUBJECT: id and name_en required';
  END IF;

  INSERT INTO public.subjects(id, name_en, name_hi)
  VALUES (v_id, v_name_en, v_name_hi)
  ON CONFLICT (id) DO UPDATE SET
    name_en = EXCLUDED.name_en,
    name_hi = EXCLUDED.name_hi;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_subject', 'subject', v_id, v_name_en);

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_topic_cms(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_assessment, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.get_user_role(v_uid);
  v_sub text := trim(COALESCE(p_payload->>'subject_id', ''));
  v_slug text := lower(regexp_replace(trim(COALESCE(p_payload->>'slug', '')), '[^a-z0-9_]+', '_', 'g'));
  v_name_en text := trim(COALESCE(p_payload->>'name_en', ''));
  v_name_hi text := trim(COALESCE(NULLIF(p_payload->>'name_hi', ''), v_name_en));
  v_id uuid;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Editor, Admin, or Owner role required';
  END IF;
  v_slug := trim(both '_' FROM v_slug);
  IF v_sub = '' OR v_slug = '' OR v_name_en = '' THEN
    RAISE EXCEPTION 'INVALID_TOPIC: subject_id, slug, and name_en required';
  END IF;

  INSERT INTO public.topics(subject_id, slug, name_en, name_hi)
  VALUES (v_sub, v_slug, v_name_en, v_name_hi)
  ON CONFLICT (subject_id, slug) DO UPDATE SET
    name_en = EXCLUDED.name_en,
    name_hi = EXCLUDED.name_hi
  RETURNING id INTO v_id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_topic', 'topic', v_sub || ':' || v_slug, v_name_en);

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
  v_stage text := COALESCE(NULLIF(trim(p_payload->>'stage'), ''), 'Preliminary');
  v_is_public boolean := COALESCE((p_payload->>'is_public')::boolean, false);
  v_ver_status text := COALESCE(NULLIF(trim(p_payload->>'verification_status'), ''), 'practice_draft');
  v_dur int := GREATEST(1, COALESCE((p_payload->>'duration_min')::int, 60));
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
  v_ev_id uuid;
BEGIN
  IF NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'editor', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff role required';
  END IF;

  IF v_ver_status = 'verified' AND NOT public.has_staff_role(v_uid, ARRAY['owner', 'admin', 'reviewer']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only reviewer/admin/owner can mark exam_version verified';
  END IF;

  v_id := trim(both '_' FROM v_id);
  IF v_id = '' OR v_cat = '' OR v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_EXAM: id, category_id, and title_en required';
  END IF;

  IF v_src_url IS NOT NULL AND v_src_url !~* '^https?://' THEN
    RAISE EXCEPTION 'INVALID_URL: source_url must be http/https';
  END IF;

  INSERT INTO public.exams(id, slug, category_id, title_en, title_hi, stage, is_public)
  VALUES (v_id, trim(both '-' FROM v_slug), v_cat, v_title_en, v_title_hi, v_stage, v_is_public)
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    category_id = EXCLUDED.category_id,
    title_en = EXCLUDED.title_en,
    title_hi = EXCLUDED.title_hi,
    stage = EXCLUDED.stage,
    is_public = EXCLUDED.is_public;

  INSERT INTO public.exam_versions(
    exam_id, version, verification_status, source_title, source_url, stage,
    duration_min, sectional_timing, sectional_lock, language_policy,
    positive_num, positive_den, negative_num, negative_den,
    section_counts, notes_en, notes_hi, last_verified_date, is_active
  ) VALUES (
    v_id, 1, v_ver_status, v_src_title, v_src_url, v_stage,
    v_dur, v_sec_timing, v_sec_lock, v_lang_pol,
    v_pos_num, v_pos_den, v_neg_num, v_neg_den,
    v_sec_counts, v_notes_en, v_notes_hi,
    CASE WHEN v_ver_status = 'verified' THEN current_date ELSE NULL END,
    true
  )
  ON CONFLICT (exam_id, version) DO UPDATE SET
    verification_status = EXCLUDED.verification_status,
    source_title = EXCLUDED.source_title,
    source_url = EXCLUDED.source_url,
    stage = EXCLUDED.stage,
    duration_min = EXCLUDED.duration_min,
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
    last_verified_date = CASE WHEN EXCLUDED.verification_status = 'verified' THEN current_date ELSE public.exam_versions.last_verified_date END,
    is_active = true
  RETURNING id INTO v_ev_id;

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (v_uid, v_role, 'upsert_exam_full', 'exam', v_id, 'public=' || v_is_public::text || ', pattern=' || v_ver_status);

  RETURN jsonb_build_object('ok', true, 'exam_id', v_id, 'exam_version_id', v_ev_id);
END;
$$;

-- 6. Student Mistake Notebook RPC (strictly submitted attempts owned by caller)
CREATE OR REPLACE FUNCTION public.get_my_mistakes(
  p_topic text DEFAULT NULL,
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
  v_lim int := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 150);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Sign in to view your mistake notebook';
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(m_row), '[]'::jsonb)
    FROM (
      SELECT jsonb_build_object(
        'attempt_id', a.id,
        'test_title', a.title_snapshot,
        'submitted_at', a.submitted_at,
        'question_id', q.id,
        'subject_pool', q.subject_pool,
        'topic', q.topic,
        'difficulty', q.difficulty,
        'language_policy', ai.language_policy,
        'question_en', qv.question_en,
        'question_hi', qv.question_hi,
        'options_en', qv.options_en,
        'options_hi', qv.options_hi,
        'chosen_index', ai.option_permutation[r.saved_index + 1],
        'correct_index', ak.correct_index,
        'explanation_en', COALESCE(ak.explanation_en, ''),
        'explanation_hi', COALESCE(ak.explanation_hi, '')
      ) AS m_row
      FROM public.responses r
      JOIN public.attempts a ON a.id = r.attempt_id
      JOIN public.attempt_items ai ON ai.attempt_id = r.attempt_id AND ai.sort_order = r.question_index
      JOIN public.questions q ON q.id = ai.question_id
      JOIN public.question_versions qv ON qv.id = ai.question_version_id
      JOIN private_assessment.answer_keys ak ON ak.question_version_id = ai.question_version_id
      WHERE a.user_id = v_uid
        AND a.status = 'submitted'
        AND r.saved_index IS NOT NULL
        AND NOT (COALESCE(r.is_marked, false) AND NOT a.answered_marked_counts_as_attempted)
        AND ai.option_permutation[r.saved_index + 1] <> ak.correct_index
        AND (p_topic IS NULL OR trim(p_topic) = '' OR q.topic = trim(p_topic))
      ORDER BY a.submitted_at DESC, ai.sort_order ASC
      LIMIT v_lim
    ) sub
  );
END;
$$;

-- 7. Upgrade import_test_blueprint_service to support explicit mode, titles, exam link, instructions & public flags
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
  v_title_en text := trim(COALESCE(p_payload->>'title_en', p_payload->>'title', ''));
  v_title_hi text := trim(COALESCE(NULLIF(p_payload->>'title_hi', ''), v_title_en));
  v_mode text := COALESCE(NULLIF(trim(p_payload->>'testMode'), ''), NULLIF(trim(p_payload->>'mode'), ''), 'full_mock');
  v_exam_id text := NULLIF(trim(COALESCE(p_payload->>'examId', '')), '');
  v_exam_ver_id uuid := NULLIF(trim(COALESCE(p_payload->>'examVersionId', '')), '')::uuid;
  v_duration int := GREATEST(0, COALESCE((p_payload->>'durationMin')::int, 60));
  v_pos_num int := 1;
  v_pos_den int := 1;
  v_neg_num int := 0;
  v_neg_den int := 1;
  v_is_ranked boolean := COALESCE((p_payload->>'isRankedEligible')::boolean, true);
  v_is_public boolean := COALESCE((p_payload->>'isPublic')::boolean, true);
  v_sec_timing boolean := COALESCE((p_payload->>'sectionalTiming')::boolean, false);
  v_sec_lock boolean := COALESCE((p_payload->>'sectionalLock')::boolean, false);
  v_shuffle boolean := COALESCE((p_payload->>'shuffleOptions')::boolean, false);
  v_instr_en text := COALESCE(p_payload->>'instructions_en', '');
  v_instr_hi text := COALESCE(p_payload->>'instructions_hi', '');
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

  IF v_slug = '' OR v_title_en = '' THEN
    RAISE EXCEPTION 'INVALID_TEST: slug and title are required';
  END IF;

  IF v_mode NOT IN ('full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq', 'custom_shared') THEN
    v_mode := 'full_mock';
  END IF;

  IF v_exam_ver_id IS NULL AND v_exam_id IS NOT NULL THEN
    SELECT id INTO v_exam_ver_id FROM public.exam_versions WHERE exam_id = v_exam_id AND is_active = true ORDER BY version DESC LIMIT 1;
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
    INSERT INTO public.tests(
      slug, exam_version_id, title_en, title_hi, mode, is_fixed, is_ranked_eligible, is_public, status, current_version
    )
    VALUES (v_slug, v_exam_ver_id, v_title_en, v_title_hi, v_mode, true, v_is_ranked, v_is_public, 'draft', 1)
    RETURNING * INTO v_test;

    INSERT INTO public.test_versions(
      test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den,
      sectional_timing, sectional_lock, shuffle_options, instructions_en, instructions_hi
    )
    VALUES (
      v_test.id, 1, v_duration, v_pos_num, v_pos_den, v_neg_num, v_neg_den,
      v_sec_timing, v_sec_lock, v_shuffle, v_instr_en, v_instr_hi
    )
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
      CASE WHEN COALESCE(v_sec->>'subjectPool', '') = 'english' THEN 'english_only' ELSE COALESCE(NULLIF(v_sec->>'languagePolicy', ''), 'bilingual') END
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

-- Strict RPC grants
REVOKE EXECUTE ON FUNCTION public.get_admin_overview_stats_cms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_overview_stats_cms() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.list_user_directory_cms(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_user_directory_cms(text, int) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.set_user_role_cms(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role_cms(uuid, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.bulk_transition_questions_cms(text[], text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_transition_questions_cms(text[], text, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_category_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_category_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_subject_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_subject_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_topic_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_topic_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.upsert_exam_full_cms(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_exam_full_cms(jsonb) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_my_mistakes(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_mistakes(text, int) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
