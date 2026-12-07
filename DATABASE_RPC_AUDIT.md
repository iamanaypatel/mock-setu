# Mock Setu 4.0 — Database & Frontend RPC Audit (Milestone 2A)

- **Project:** Mock Setu (`https://mock-setu-jet.vercel.app`)
- **Supabase Project ID:** `dsikcfkynxwfngaflpzy` (`https://dsikcfkynxwfngaflpzy.supabase.co`)
- **Audit Method:** Cross-referenced all **76** `client.rpc(...)` call sites in `src/` against all **54** `CREATE OR REPLACE FUNCTION` definitions in `supabase/migrations/001..010.sql`, and probed live PostgREST endpoints using the public project API key.

---

## 1. Diagnosis of Reported Error: `public.get_admin_dashboard_analytics_cms(p_days)`

### Observed Live Probe Result (2026-12-07)
- Probing `POST /rest/v1/rpc/get_admin_dashboard_analytics_cms` with `{ "p_days": 30 }`, `{ "p_days": 7 }`, `{ "p_days": 30, "p_start_date": null, "p_end_date": null }`, and `{}` all returned:
  `401 {"code":"42501","message":"permission denied for function get_admin_dashboard_analytics_cms"}`.
- By contrast, when PostgREST cannot resolve a function or parameter signature in its schema cache, it returns `404 PGRST202` before PostgreSQL checks `EXECUTE` permissions (verified directly on `bulk_transition_question_status_cms` and `list_resources_cms`).

### Root Cause & Permanent Fix
1. **Why the error occurred on live `/admin`:** Either `009_enterprise_admin_panel.sql` had not yet been applied or PostgREST schema cache had not reloaded (`NOTIFY pgrst, 'reload schema'`) when `/admin` invoked `get_admin_dashboard_analytics_cms({ p_days })`, **or** optional trailing parameter lookup hit a pre-009 / stale cache.
2. **Fixes Applied:**
   - Updated [`src/features/admin/adminDashboardSection.js`](src/features/admin/adminDashboardSection.js) and [`src/features/admin/adminView.js`](src/features/admin/adminView.js) to pass explicit 3-parameter payloads (`{ p_days, p_start_date: ... || null, p_end_date: ... || null }`) matching SQL signature `(p_days int DEFAULT 30, p_start_date date DEFAULT NULL, p_end_date date DEFAULT NULL)` cleanly without partial-arg ambiguity, and added clear `PGRST202` remediation messaging (never faking KPI metrics).
   - Included idempotent `CREATE OR REPLACE FUNCTION public.get_admin_dashboard_analytics_cms(int, date, date)`, `REVOKE/GRANT`, and `NOTIFY pgrst, 'reload schema'` in [`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql).

---

## 2. Live Remote RPC Audit & Confirmed Bugs Found

| RPC Name | Defined In | Frontend Callers | Live Remote Status (`anon` probe) | Diagnosis & Remediation |
| --- | --- | --- | --- | --- |
| `bulk_transition_question_status_cms` | _Missing in SQL_ (`006` has `bulk_transition_questions_cms`) | `src/features/admin/adminQuestionsSection.js` (4 bulk actions) | `404 PGRST202` (`hint: Perhaps you meant bulk_transition_questions_cms`) | **Confirmed Bug Fixed:** Updated all 4 calls in `adminQuestionsSection.js` to call `bulk_transition_questions_cms` with `p_notes: null` and clear `selectedIds` on success. Live `bulk_transition_questions_cms` returned `401 42501` (present remotely). |
| `list_resources_cms` | `008_mock_setu_4_scale_and_analytics.sql` | `src/features/admin/adminResourcesSection.js:205` | `404 PGRST202` (not in schema cache) | **Remote Missing (`008` skipped):** Breaks Admin Study Materials list. Included in `supabase/PENDING_MIGRATIONS.sql` (Part A). |
| `get_student_dashboard_analytics` | `008_mock_setu_4_scale_and_analytics.sql` | `src/features/practice/dashboardView.js:191` | `404 PGRST202` (not in schema cache) | **Remote Missing (`008` skipped):** Breaks student study streaks & analytics. Included in `supabase/PENDING_MIGRATIONS.sql` (Part A). |
| `count_custom_practice_pool` | `010_phase2_content_architecture.sql` | `src/features/catalog/catalogApi.js:107` | `404 PGRST202` (not in schema cache) | **Remote Missing (`010` pending):** Breaks Custom Mock Builder pool count. Included in `supabase/PENDING_MIGRATIONS.sql` (Part C). |
| `map_questions_to_exam_cms` | `010_phase2_content_architecture.sql` | Service / Phase 2 CMS | `404 PGRST202` | **Remote Missing (`010` pending):** Included in `supabase/PENDING_MIGRATIONS.sql` (Part C). |
| `record_import_batch_cms` | `010_phase2_content_architecture.sql` | CLI / CMS Batch Tracker | `404 PGRST202` | **Remote Missing (`010` pending):** Included in `supabase/PENDING_MIGRATIONS.sql` (Part C). |
| `get_admin_dashboard_analytics_cms` | `009_enterprise_admin_panel.sql` | `adminDashboardSection.js:33`, `adminView.js:273` | `401 42501` (present; blocked for `anon`) | Hardened callers to pass 3 args explicitly + guaranteed in `PENDING_MIGRATIONS.sql` (Part B). |
| `get_user_role`, `get_admin_overview_stats_cms`, `upsert_category_cms`, `upsert_exam_full_cms`, `upsert_subtopic_cms`, `upsert_subject_cms`, `upsert_topic_cms`, `upsert_question_cms`, `get_question_for_cms`, `list_questions_paginated_cms`, `transition_question_status`, `clone_question_cms`, `bulk_assign_question_metadata_cms`, `upsert_test_cms`, `save_test_sections_cms`, `set_test_question_mapping_cms`, `get_test_builder_state_cms`, `auto_select_questions_for_section_cms`, `list_user_directory_cms`, `get_student_detail_cms`, `set_user_account_status_cms`, `set_user_role_cms`, `upsert_resource_cms`, `list_issues_cms`, `update_issue_report_cms`, `upsert_announcement_cms`, `upsert_site_settings_cms`, `get_admin_reporting_analytics_cms`, `global_admin_search_cms`, `list_audit_logs_cms`, `admin_export_bundle_cms`, `import_test_blueprint_service`, `upsert_exam_cms`, `get_my_mistakes` | `002`–`009` (`010` upgrades `upsert_question_cms`, `get_question_for_cms`, `upsert_exam_full_cms`, `upsert_resource_cms`) | Admin CMS & Student Dashboard | `401 42501` (present remotely; strictly revoked from `anon`) | All 34 exist remotely; `010` upgrades to 4 CMS RPCs are included in `PENDING_MIGRATIONS.sql` Part C. |
| `start_attempt`, `get_attempt_questions`, `save_responses` (with `p_responses`), `finalize_attempt`, `get_result`, `get_review`, `submit_issue_report`, `export_my_data`, `publish_test` | `003` (`010` upgrades `start_attempt`) | CBT Runner, Catalog, Results, Static Pages | `400 P0001` (`AUTH_REQUIRED` / `NOT_FOUND` / `FORBIDDEN`) | Executed cleanly past PostgREST schema resolution into PostgreSQL business/auth validation! (`start_attempt` upgrade in `PENDING_MIGRATIONS.sql` Part C.) |
| `get_rank` | `003_rpcs.sql` | `resultsView.js:40`, `leaderboardView.js:32` | `200 OK` (`{"suppressed":true,...}`) | Healthy; cohort threshold suppression verified live. |

---

## 3. Additional Frontend CMS & Diagnostics Defects Fixed in This Audit

1. [`src/features/admin/adminTestsSection.js`](src/features/admin/adminTestsSection.js): `loadDirectory()` previously discarded Supabase query errors (`tRes.error || evRes.error || sRes.error`); added explicit `directoryError` banner rendering.
2. [`src/features/admin/adminTaxonomySection.js`](src/features/admin/adminTaxonomySection.js): Archive/Restore Exam button previously omitted `exam_versions` metadata (which reset `total_questions`, `total_marks`, `verification_status`, and official source citations to defaults) and only read `:1` versions instead of `is_active`; fixed to resolve the active `exam_versions` row and preserve all pattern metadata (plus role-check warning if a non-reviewer attempts to toggle a `verified` exam). Also surfaced `verRes`/`subRes`/`topRes`/`subtopRes` errors.
3. [`src/features/admin/adminGovernanceSection.js`](src/features/admin/adminGovernanceSection.js): Fixed misleading audit log action filter placeholder (`upsert_question_cms` -> `upsert_question`).
4. [`src/lib/backendDiagnostics.js`](src/lib/backendDiagnostics.js): Updated missing-migration and permission remediation hints to cite `supabase/PENDING_MIGRATIONS.sql` and `NOTIFY pgrst, 'reload schema'`.

---

## 4. Verification Status

- Verified all **54** RPC signatures, `SECURITY DEFINER`, `search_path`, and `anon`/`authenticated`/`service_role` execute grants in PostgreSQL 16 via [`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql).
- Verified `npm run test:unit` (24/24 pass) and `npm run test:rls` (14/14 pass) against real local PostgreSQL 16.
