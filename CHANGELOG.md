# Changelog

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
