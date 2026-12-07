# Changelog

## [3.0.1] - 2026-12-07
### Security, Database, CMS & Production Readiness Fixes
- **Database Permissions & Anti-Enumeration (`002_rls_and_grants.sql`, `005_workflow_and_cms_rpcs.sql`, `PRODUCTION_FIX.sql`):**
  - Restored `SELECT` on `public.public_published_tests_summary` for `anon`, `authenticated`, and `service_role` after broad table privilege revocation.
  - Added zero-argument `public.current_user_is_staff()` for `anon`-safe RLS policy evaluation and hardened `get_user_role(uuid)` / `has_staff_role(uuid, text[])` to block arbitrary user role discovery.
  - Replaced `GRANT ALL` with narrow table privileges, explicitly revoking `TRUNCATE`, `REFERENCES`, and `TRIGGER` from `anon` and `authenticated`, and making `questions`, `question_versions`, `tests`, `test_versions`, `test_sections`, `test_question_mapping`, `review_events`, and `audit_logs` write-protected via RPC + PostgreSQL `BEFORE` workflow triggers.
  - Fixed `pgcrypto` compatibility (`extensions` schema setup + `SET search_path = public, private_assessment, extensions`).
  - Made all RLS policies idempotent (`DROP POLICY IF EXISTS`) and added non-destructive `PRODUCTION_FIX.sql`.
- **Secure Importer & Full Admin Test Builder (`scripts/import-to-supabase.mjs`, `src/features/admin/adminView.js`):**
  - Replaced direct REST `private_assessment` access with `service_role`-only `import_question_service` / `import_test_blueprint_service` RPCs.
  - Added full Admin CMS workflows for editing questions (`get_question_for_cms`), creating/versioning tests (`upsert_test_cms`), configuring section quotas (`save_test_sections_cms`), mapping questions (`set_test_question_mapping_cms`), updating exam visibility (`upsert_exam_cms`), and managing resources.
- **Diagnostics, Node 22 & Sitemap (`src/lib/backendDiagnostics.js`, `package.json`, `scripts/generate-sitemap.mjs`):**
  - Replaced generic backend unavailable message with distinct diagnostics for missing config, invalid API key, missing migrations (`PGRST205`), permission/RLS (`42501`), and network errors.
  - Configured Node `22.x` in `package.json`, enforced absolute `https://` URLs in `public/sitemap.xml` and `public/robots.txt`, and wired real headless Chromium CDP E2E tests (`npm run test:browser`).

## [3.0.0] - 2026-12-06
### Changed & Upgraded for Public Production Launch
- **Migrated to Vite + Modular Vanilla JS (`src/`):** Removed Stage A client-side answer keys (`public/data/`, `public/js/`, root `data.js`) from deployable frontend bundles; configured `vite.config.js`, `package-lock.json`, `vercel.json` (`framework: "vite"`, `outputDirectory: "dist"`), and strict CSP/security headers.
- **Hardened Supabase PostgreSQL Backend (`supabase/migrations/001..004`):**
  - Isolated answer keys and explanations inside `private_assessment.answer_keys` with zero `anon`/`authenticated` access.
  - Added `owner`, `admin`, `editor`, `reviewer`, `learner` role hierarchy in `public.user_roles`.
  - Implemented `SECURITY DEFINER` RPCs (`register_guest_session`, `start_attempt`, `get_attempt_questions`, `save_responses`, `finalize_attempt`, `get_result`, `get_review`, `get_rank`, `upsert_question_cms`, `transition_question_status`, `publish_test`, `submit_issue_report`, `export_my_data`, `delete_my_account_data`).
  - Added server deadline verification, sectional-lock enforcement, optimistic `sync_seq`, `FOR UPDATE` atomic submission, exact rational arithmetic, option permutation remapping, and rank cohort suppression (`< 10`).
- **Production Frontend Features (`src/`):**
  - Added Supabase Auth (login, email-verified signup gated by `VITE_ENABLE_PUBLIC_SIGNUP`, password reset, optional Google OAuth), server-authorized guest sessions, and honest service-unavailable recovery (no silent demo fallback).
  - Integrated KaTeX math rendering (`trust: false`), Chart.js analytics, QR sharing (`qrcode`), History API SEO/robots metadata, and protected `/admin` CMS.
- **Verification Suite:** Added `tests/unit/core.test.mjs`, live PostgreSQL 16 RLS/RPC concurrency suite `supabase/tests/rls_and_rpc.test.mjs`, `scripts/verify-dist.mjs`, and `tests/e2e/smoke-http.test.mjs`.
