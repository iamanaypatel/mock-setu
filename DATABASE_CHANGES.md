# Mock Setu 4.0 — Database Schema & Migration Changes (`009`)

Incremental database changes are packaged idempotently in [009_enterprise_admin_panel.sql](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/009_enterprise_admin_panel.sql) and synchronized into [ALL_IN_ONE_SETUP.sql](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/ALL_IN_ONE_SETUP.sql).

> **Operator Action Required:** Run `supabase/migrations/009_enterprise_admin_panel.sql` in the **Supabase SQL Editor** for the production project. Existing tables, questions, user roles, OAuth settings, SMTP, and OTP flows remain intact and untouched. Frontend discovery (`fetchPublicDiscovery`) gracefully tolerates pre-migration databases without breaking the homepage.

## 1. Schema Extensions
- `public.categories`: Added `is_archived boolean NOT NULL DEFAULT false`.
- `public.exams`: Added `description_en`, `description_hi`, `is_featured`, `is_archived`.
- `public.exam_versions`: Added `total_questions`, `total_marks`, `instructions_en`, `instructions_hi`.
- `public.topics`: Added `is_archived boolean NOT NULL DEFAULT false`.
- `public.subtopics`: New table `(id, topic_id FK CASCADE, slug, name_en, name_hi, is_archived, created_at)` with `UNIQUE(topic_id, slug)`.
- `public.questions`: Added `subtopic text` + partial indexes `idx_questions_subtopic` and `idx_questions_origin`.
- `public.tests`: Added `description_en`, `description_hi`, `is_featured`.
- `public.profiles`: Added `account_status` (`'active' | 'restricted'`), `restriction_reason`, `restricted_at`, `restricted_by`.
- `public.resources`: Expanded `resources_kind_check` to `('notes', 'chapter_notes', 'pyq', 'syllabus', 'current_affairs', 'formula', 'practice_instructions', 'article')` + added `attachment_url`, `attachment_name`, `attachment_mime`.
- `public.issue_reports`: Added `assigned_to uuid REFERENCES auth.users(id)`.
- `public.announcements`: New table for homepage/portal banners (`announcement`, `test_release`, `exam_notice`, `maintenance`).
- `public.site_settings`: New singleton configuration table (`id = 'default'`) storing non-sensitive platform name, bilingual taglines, hero text, support email, maintenance notice, social links, footer notice, and feature flags.
- `storage.buckets` (`study-materials`): Configured `5242880` byte (5 MB) upload cap restricted to `application/pdf`, `image/png`, `image/jpeg`, `image/webp` with public read + staff-only upload/delete policies.

## 2. New & Upgraded RPCs (All `SECURITY DEFINER`, explicit `search_path`, revoked from `PUBLIC`/`anon`)
- **Attempts Gate:** `start_attempt` checks `profiles.account_status <> 'restricted'`.
- **Dashboard & Analytics:** `get_admin_dashboard_analytics_cms`, `get_admin_reporting_analytics_cms`, `global_admin_search_cms`.
- **Taxonomy:** `upsert_category_cms`, `upsert_exam_full_cms`, `upsert_subtopic_cms`.
- **Question CMS & Review:** `upsert_question_cms`, `get_question_for_cms`, `list_questions_paginated_cms` (dropped 9-arg signature to prevent overload ambiguity; 11-arg adds `p_origin`, `p_subtopic`), `transition_question_status`, `clone_question_cms`, `bulk_assign_question_metadata_cms`.
- **Test Builder:** `upsert_test_cms`, `auto_select_questions_for_section_cms`.
- **Student Management:** `list_user_directory_cms`, `get_student_detail_cms`, `set_user_account_status_cms`.
- **Content, Support, Settings & Governance:** `upsert_resource_cms`, `list_issues_cms`, `update_issue_report_cms`, `upsert_announcement_cms`, `upsert_site_settings_cms`, `list_audit_logs_cms`, `admin_export_bundle_cms`.

## 3. Full Database Backup & Restore CLI Procedure
Browser exports in `/admin` download portable CMS content bundles (JSON/CSV) and **do not** back up PostgreSQL schemas, triggers, `auth.users`, or Storage files. For complete database backups, operators should use `pg_dump` or Supabase Point-in-Time Recovery (PITR):

```bash
# Backup entire database cleanly (custom binary format):
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-acl -f mock-setu-backup-$(date +%F).dump

# Restore to a clean staging database:
pg_restore --clean --if-exists --no-owner --no-acl -d "$STAGING_DB_URL" mock-setu-backup-YYYY-MM-DD.dump
```
