# Mock Setu 4.0 — Database Migration Status Report (Milestone 2A)

- **Remote Supabase URL:** `https://dsikcfkynxwfngaflpzy.supabase.co` (project ref `dsikcfkynxwfngaflpzy`)
- **Audit Scope:** Read-only PostgREST REST/RPC inspection of live remote database + full local PostgreSQL 16 verification of [`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql) and [`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql).

---

## 1. Remote Migration Ledger (`001`–`010`) Observed Against Live Endpoint

| Migration File | Status on Live Remote DB | Observed Live Evidence |
| --- | --- | --- |
| `001_schema_and_security.sql` | **Applied** | Core tables (`categories`, `exams`, `exam_versions`, `subjects`, `topics`, `tests`, `resources`, `audit_logs`, `issue_reports`, `profiles`) respond cleanly. |
| `002_rls_and_grants.sql` | **Applied** | Unauthenticated `SELECT` on `questions`, `audit_logs`, `profiles`, `issue_reports` returns `401 42501 permission denied`; `public_published_tests_summary` returns `200 []`; `get_user_role` returns `401 42501`. |
| `003_rpcs.sql` | **Applied** | `start_attempt`, `finalize_attempt`, `get_attempt_questions`, `get_result`, `get_review`, `save_responses`, `submit_issue_report`, `export_my_data`, `publish_test` return PostgreSQL `400 P0001` business checks; `get_rank` returns `200 OK`. |
| `004_seed_taxonomy.sql` | **Applied** | `categories` returns 6 rows (`ssc`, `banking`, `railways`, `teaching`, `state`, `defence`); `subjects` returns 6 rows (`quant`, `reasoning`, `ga`, `english`, `science`, `home_science`); `exams` returns `200 []` for `anon` because `004` intentionally seeds all 18 exams with `is_public = false` until reviewed content exists. |
| `005_workflow_and_cms_rpcs.sql` | **Applied** | `upsert_test_cms`, `save_test_sections_cms`, `set_test_question_mapping_cms`, `get_test_builder_state_cms` all resolve remotely (`401 42501`). |
| `006_production_hardening_and_admin.sql` | **Applied** | `exam_versions` includes `effective_cycle`, `notice_date`, `source_title`, `source_url`, `section_counts` (`200 []`); `bulk_transition_questions_cms`, `import_test_blueprint_service`, `upsert_exam_cms`, `get_admin_overview_stats_cms`, `get_my_mistakes` resolve (`401 42501`). |
| `007_auth_profiles_and_avatars.sql` | **Applied** | `profiles.avatar_url` present (`401 42501` rather than `42703`); Auth trigger active per operator report that Google OAuth/Email/OTP work. |
| `008_mock_setu_4_scale_and_analytics.sql` | **PARTIAL / SKIPPED BEFORE 009** | `list_resources_cms` and `get_student_dashboard_analytics` BOTH return **`404 PGRST202`** (not redefined by `009`, proving `008` was not executed directly). Scale indexes from `008` are not verifiable via PostgREST and must be ensured idempotently. |
| `009_enterprise_admin_panel.sql` | **Applied** | `categories.is_archived`, `exams.is_featured`, `exams.is_archived`, `exam_versions.total_questions`, `questions.subtopic`, `tests.is_featured`, `resources.attachment_url`, `subtopics`, `announcements`, `site_settings`, and all `009` CMS RPCs (`get_admin_dashboard_analytics_cms`, `get_admin_reporting_analytics_cms`, `global_admin_search_cms`, `list_audit_logs_cms`, `admin_export_bundle_cms`, etc.) resolve remotely. |
| `010_phase2_content_architecture.sql` | **NOT APPLIED REMOTELY** | `subjects` has only 6 rows (`hindi`, `computer`, `teaching` missing); `import_batches` returns **`404 PGRST205`**; `count_custom_practice_pool`, `map_questions_to_exam_cms`, `record_import_batch_cms` return **`404 PGRST202`**; `010` columns (`exam_versions.conducting_org`, `questions.exam_compatibility`, `resources.ca_category`, etc.) return **`400 42703`** (`exam_versions.tier_name` / `questions.origin_type` / etc. were test-probe names, `010` actual columns such as `conducting_org` absent from `009`). |

---

## 2. Generated Safe Synchronization Artifacts

1. **[`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql)** *(Strictly Incremental & Idempotent Delta)*
   - **Never drops tables, never truncates content, never alters auth credentials, OAuth providers, SMTP/OTP settings, owner/admin roles, or student data.**
   - **Part A (from `008`):** 8 composite/FTS scale indexes (`CREATE INDEX IF NOT EXISTS ...`), `list_resources_cms(text, text, text, int)`, `get_student_dashboard_analytics()`, and strict `REVOKE/GRANT`s.
   - **Part B (from `006`/`009`):** Idempotent `CREATE OR REPLACE` for `get_admin_dashboard_analytics_cms(int, date, date)` and `bulk_transition_questions_cms(text[], text, text)` with exact `REVOKE/GRANT`s.
   - **Part C (from `010`):** Complete `010_phase2_content_architecture.sql` body (9 subjects, 7 categories, 30 exams, 48 seeded syllabus topics, PYQ/pedagogy columns & constraints, `import_batches` table with RLS, `map_questions_to_exam_cms`, `record_import_batch_cms`, `count_custom_practice_pool`, upgraded `upsert_question_cms`, `get_question_for_cms`, `import_question_service`, `upsert_exam_full_cms`, `upsert_resource_cms`, `start_attempt`, and `REVOKE/GRANT`s).
   - **Part D:** `NOTIFY pgrst, 'reload schema';` + `COMMIT;`.

2. **[`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql)** *(Read-Only Audit Queries)*
   - Inspects all 3 required schemas, all 31 tables + RLS flags + privilege matrix, 25 schema columns across `007`–`010`, 13 scale/GIN indexes, all 54 RPC functions (`prosecdef`, `proconfig` `search_path`, identity arguments, `anon`/`authenticated`/`service_role` execute privileges), workflow/auth/owner triggers, and content row counts without mutating any data.

---

## 3. Empirical Local PostgreSQL 16 Verification of Pending Delta

- Created an ephemeral local PostgreSQL 16 database matching live remote state (`001`–`007` + `009`, skipping `008` and `010`).
- Verified before running delta: `6` target RPCs missing (`list_resources_cms`, `get_student_dashboard_analytics`, `map_questions_to_exam_cms`, `record_import_batch_cms`, `count_custom_practice_pool`, plus `import_batches`).
- Executed `supabase/PENDING_MIGRATIONS.sql` **Run #1** -> Exited `0` cleanly.
- Executed `supabase/PENDING_MIGRATIONS.sql` **Run #2** -> Exited `0` cleanly (**100% idempotent**, zero constraint collisions or duplicate row errors).
- Executed `supabase/verification/phase_2a_verify.sql`:
  - **3/3** schemas present (`auth`, `private_assessment`, `public`)
  - **30/30** `public.*` tables have `rls_enabled = t`; `private_assessment.answer_keys` completely isolated (`anon_select = f`, `anon_insert = f`, `auth_delete = f`)
  - **25/25** target columns present
  - **13/13** scale indexes present
  - **54/54** RPCs present, `SECURITY DEFINER`, explicit `search_path`, exact `anon`/`authenticated`/`service_role` grants
  - Seeded counts verified: **7** categories, **9** subjects, **30** exams, **48** topics.
