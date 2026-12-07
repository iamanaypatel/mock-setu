-- Mock Setu 4.0 — Milestone 2A Read-Only Database Verification Script
-- Target: Supabase PostgreSQL (project dsikcfkynxwfngaflpzy or local test DB)
-- Usage: Run in Supabase Dashboard -> SQL Editor OR psql. Makes ZERO schema/data changes.

-- 1. Required Schemas
SELECT
  n.nspname AS schema_name,
  CASE WHEN n.nspname IS NOT NULL THEN 'PRESENT' ELSE 'MISSING' END AS status
FROM (VALUES ('public'), ('private_assessment'), ('auth')) AS expected(schema_name)
LEFT JOIN pg_namespace n ON n.nspname = expected.schema_name
ORDER BY expected.schema_name;

-- 2. Required Tables & RLS Status
WITH expected_tables(schema_name, table_name) AS (
  VALUES
    ('public', 'profiles'),
    ('public', 'user_roles'),
    ('public', 'categories'),
    ('public', 'exams'),
    ('public', 'exam_versions'),
    ('public', 'subjects'),
    ('public', 'topics'),
    ('public', 'subtopics'),
    ('public', 'questions'),
    ('public', 'question_versions'),
    ('public', 'exam_question_mapping'),
    ('public', 'test_series'),
    ('public', 'tests'),
    ('public', 'test_versions'),
    ('public', 'test_sections'),
    ('public', 'test_question_mapping'),
    ('public', 'guest_sessions'),
    ('public', 'attempts'),
    ('public', 'attempt_items'),
    ('public', 'responses'),
    ('public', 'attempt_results'),
    ('public', 'bookmarks'),
    ('public', 'issue_reports'),
    ('public', 'resources'),
    ('public', 'review_events'),
    ('public', 'audit_logs'),
    ('public', 'rate_limits'),
    ('public', 'announcements'),
    ('public', 'site_settings'),
    ('public', 'import_batches'),
    ('private_assessment', 'answer_keys')
)
SELECT
  et.schema_name || '.' || et.table_name AS qualified_table,
  (c.oid IS NOT NULL) AS exists_in_db,
  COALESCE(c.relrowsecurity, false) AS rls_enabled,
  has_table_privilege('anon', et.schema_name || '.' || et.table_name, 'SELECT') AS anon_select,
  has_table_privilege('anon', et.schema_name || '.' || et.table_name, 'INSERT') AS anon_insert,
  has_table_privilege('authenticated', et.schema_name || '.' || et.table_name, 'DELETE') AS auth_delete
FROM expected_tables et
LEFT JOIN pg_namespace n ON n.nspname = et.schema_name
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = et.table_name AND c.relkind IN ('r', 'p')
ORDER BY et.schema_name, et.table_name;

-- 3. Required Critical Columns Across Migrations 006..010
WITH expected_columns(schema_name, table_name, column_name, introduced_in) AS (
  VALUES
    ('public', 'profiles', 'avatar_url', '007'),
    ('public', 'profiles', 'account_status', '009'),
    ('public', 'profiles', 'restriction_reason', '009'),
    ('public', 'categories', 'is_archived', '009'),
    ('public', 'exams', 'description_en', '009'),
    ('public', 'exams', 'is_featured', '009'),
    ('public', 'exams', 'is_archived', '009'),
    ('public', 'exam_versions', 'total_questions', '009'),
    ('public', 'exam_versions', 'total_marks', '009'),
    ('public', 'exam_versions', 'conducting_org', '010'),
    ('public', 'exam_versions', 'official_notification_url', '010'),
    ('public', 'exam_versions', 'official_syllabus_url', '010'),
    ('public', 'questions', 'subtopic', '009'),
    ('public', 'questions', 'exam_compatibility', '010'),
    ('public', 'questions', 'pyq_exam_id', '010'),
    ('public', 'questions', 'pyq_year', '010'),
    ('public', 'questions', 'estimated_time_sec', '010'),
    ('public', 'questions', 'batch_id', '010'),
    ('private_assessment', 'answer_keys', 'formula_en', '010'),
    ('private_assessment', 'answer_keys', 'shortcut_en', '010'),
    ('private_assessment', 'answer_keys', 'common_mistakes_en', '010'),
    ('public', 'resources', 'attachment_url', '009'),
    ('public', 'resources', 'event_date', '010'),
    ('public', 'resources', 'ca_category', '010'),
    ('public', 'resources', 'linked_question_ids', '010')
)
SELECT
  ec.schema_name || '.' || ec.table_name || '.' || ec.column_name AS column_path,
  ec.introduced_in,
  (isc.column_name IS NOT NULL) AS exists_in_db
FROM expected_columns ec
LEFT JOIN information_schema.columns isc
  ON isc.table_schema = ec.schema_name
  AND isc.table_name = ec.table_name
  AND isc.column_name = ec.column_name
ORDER BY ec.introduced_in, ec.table_name, ec.column_name;

-- 4. Required Scale Indexes (008..010)
SELECT
  idx.index_name,
  (pi.indexname IS NOT NULL) AS exists_in_db
FROM (
  VALUES
    ('idx_questions_cms_keyset'),
    ('idx_questions_status_pool_diff_updated'),
    ('idx_questions_topic_status'),
    ('idx_qv_question_version'),
    ('idx_question_versions_fts'),
    ('idx_attempts_user_status_submitted'),
    ('idx_responses_attempt_saved'),
    ('idx_resources_kind_status_updated'),
    ('idx_questions_subtopic'),
    ('idx_questions_origin'),
    ('idx_questions_exam_compat'),
    ('idx_questions_pyq_lookup'),
    ('idx_questions_batch_id')
) AS idx(index_name)
LEFT JOIN pg_indexes pi ON pi.schemaname = 'public' AND pi.indexname = idx.index_name
ORDER BY idx.index_name;

-- 5. Complete RPC Signature, Security, search_path & Grant Audit
WITH expected_rpcs(fn_name, introduced_in, expect_anon_exec) AS (
  VALUES
    ('get_user_role', '002', false),
    ('has_staff_role', '002', true),
    ('current_user_is_staff', '002', true),
    ('register_guest_session', '003', true),
    ('start_attempt', '010', true),
    ('get_attempt_questions', '003', true),
    ('save_responses', '003', true),
    ('finalize_attempt', '003', true),
    ('get_result', '003', true),
    ('get_review', '003', true),
    ('get_rank', '003', true),
    ('submit_issue_report', '003', true),
    ('export_my_data', '003', false),
    ('delete_my_account_data', '003', false),
    ('publish_test', '003', false),
    ('transition_question_status', '009', false),
    ('get_test_builder_state_cms', '005', false),
    ('save_test_sections_cms', '005', false),
    ('set_test_question_mapping_cms', '005', false),
    ('import_question_service', '010', false),
    ('get_admin_overview_stats_cms', '006', false),
    ('set_user_role_cms', '006', false),
    ('bulk_transition_questions_cms', '006', false),
    ('upsert_subject_cms', '006', false),
    ('upsert_topic_cms', '006', false),
    ('get_my_mistakes', '006', false),
    ('list_resources_cms', '008', false),
    ('get_student_dashboard_analytics', '008', false),
    ('get_admin_dashboard_analytics_cms', '009', false),
    ('upsert_category_cms', '009', false),
    ('upsert_exam_full_cms', '010', false),
    ('upsert_subtopic_cms', '009', false),
    ('upsert_question_cms', '010', false),
    ('get_question_for_cms', '010', false),
    ('list_questions_paginated_cms', '009', false),
    ('clone_question_cms', '009', false),
    ('bulk_assign_question_metadata_cms', '009', false),
    ('upsert_test_cms', '009', false),
    ('auto_select_questions_for_section_cms', '009', false),
    ('list_user_directory_cms', '009', false),
    ('get_student_detail_cms', '009', false),
    ('set_user_account_status_cms', '009', false),
    ('upsert_resource_cms', '010', false),
    ('list_issues_cms', '009', false),
    ('update_issue_report_cms', '009', false),
    ('upsert_announcement_cms', '009', false),
    ('upsert_site_settings_cms', '009', false),
    ('get_admin_reporting_analytics_cms', '009', false),
    ('global_admin_search_cms', '009', false),
    ('list_audit_logs_cms', '009', false),
    ('admin_export_bundle_cms', '009', false),
    ('map_questions_to_exam_cms', '010', false),
    ('record_import_batch_cms', '010', false),
    ('count_custom_practice_pool', '010', true)
)
SELECT
  er.fn_name,
  er.introduced_in,
  p.oid IS NOT NULL AS exists_in_db,
  pg_get_function_identity_arguments(p.oid) AS identity_args,
  p.prosecdef AS is_security_definer,
  array_to_string(p.proconfig, ', ') AS proconfig,
  CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('anon', p.oid, 'EXECUTE') ELSE NULL END AS anon_exec,
  CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('authenticated', p.oid, 'EXECUTE') ELSE NULL END AS auth_exec,
  CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('service_role', p.oid, 'EXECUTE') ELSE NULL END AS service_exec
FROM expected_rpcs er
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_proc p ON p.pronamespace = n.oid AND p.proname = er.fn_name
ORDER BY er.introduced_in, er.fn_name;

-- 6. Workflow & Security Triggers Check
SELECT
  t.tgname AS trigger_name,
  n.nspname || '.' || c.relname AS table_name,
  p.proname AS function_name,
  t.tgenabled AS enabled_state
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE NOT t.tgisinternal
  AND (
    (n.nspname = 'public' AND t.tgname IN ('trg_enforce_question_workflow', 'trg_enforce_tests_workflow', 'trg_enforce_test_versions_workflow', 'trg_enforce_owner_protection'))
    OR (n.nspname = 'auth' AND c.relname = 'users')
  )
ORDER BY n.nspname, c.relname, t.tgname;

-- 7. Safe Content & Role Inventory Counts
SELECT 'categories' AS metric, COUNT(*)::bigint AS count FROM public.categories
UNION ALL SELECT 'subjects', COUNT(*) FROM public.subjects
UNION ALL SELECT 'exams', COUNT(*) FROM public.exams
UNION ALL SELECT 'topics', COUNT(*) FROM public.topics
UNION ALL SELECT 'subtopics', COUNT(*) FROM public.subtopics
UNION ALL SELECT 'questions_total_active', COUNT(*) FROM public.questions WHERE deleted_at IS NULL
UNION ALL SELECT 'questions_draft', COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'draft'
UNION ALL SELECT 'questions_pending_review', COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'pending_review'
UNION ALL SELECT 'questions_approved', COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'approved'
UNION ALL SELECT 'questions_published', COUNT(*) FROM public.questions WHERE deleted_at IS NULL AND review_status = 'published'
UNION ALL SELECT 'tests_total', COUNT(*) FROM public.tests
UNION ALL SELECT 'tests_published', COUNT(*) FROM public.tests WHERE status = 'published'
UNION ALL SELECT 'resources_total', COUNT(*) FROM public.resources
UNION ALL SELECT 'user_roles_owner', COUNT(*) FROM public.user_roles WHERE role = 'owner'
UNION ALL SELECT 'user_roles_admin', COUNT(*) FROM public.user_roles WHERE role = 'admin'
ORDER BY metric;
