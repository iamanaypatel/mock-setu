# Changelog

## [4.0.0] - 2026-12-07
### Mock Setu 4.0 — 100k+ Scale Architecture, 5,000-Question Bilingual Expansion, Complete CMS, Analytics Dashboard & Safe Installable PWA
- **Database Scale, Keyset Search & Analytics (`supabase/migrations/008_mock_setu_4_scale_and_analytics.sql`, `supabase/ALL_IN_ONE_SETUP.sql`):**
  - Added composite B-tree and GIN full-text indexes (`idx_questions_cms_keyset`, `idx_questions_status_pool_diff_updated`, `idx_question_versions_fts`, `idx_attempts_user_status_submitted`, `idx_resources_kind_status_updated`) for 100,000+ question performance.
  - Added keyset-paginated `list_questions_paginated_cms` (zero `OFFSET` scans), full bilingual resource workflow RPCs (`upsert_resource_cms`, `list_resources_cms`), learner activity metrics inside `list_user_directory_cms`, and `get_student_dashboard_analytics()` (consecutive IST study streaks, daily/weekly goals, Chart.js subject mastery stats, weak-topic accuracy rankings, and answer-key-free bookmark previews).
  - Upgraded `start_attempt()` to support targeted published-only `questionIds` (`mistake_revision` / bookmark practice) and optional `topic` filters while preserving fixed-test rankings and rational scoring.
- **5,000-Question Bilingual Content Expansion Pipeline (`scripts/generate-question-batches.mjs`, `scripts/question-banks/`, `scripts/import-to-supabase.mjs`):**
  - Built deterministic domain generators yielding 5,000 validated bilingual (`EN` + `HI`) `original_practice` questions (10 × 500-item `pending_review` batches across Quant 1,600, Reasoning 1,600, Science 700, English 500, GA 300, and Home Science 300) with zero duplicates across all 5,165 total starter + expansion questions.
  - Upgraded `import-to-supabase.mjs` with `--with-batches`, `--batch`, concurrent RPC worker pooling, and updated `QUESTION_IMPORT_REPORT.md` generation.
- **Complete Admin CMS, Student Dashboard & Discovery Hubs (`src/features/admin/`, `src/features/practice/`, `src/features/catalog/`):**
  - Added dedicated Tab `5. Resources & PYQs` (`adminResourcesSection.js`), upgraded Tab `1. Questions` & Test Builder Question Picker to keyset + FTS search, removed 100k full-table scan in Bulk Import, and surfaced learner attempt stats in Users & Roles.
  - Upgraded `dashboardView.js` + `dashboardAnalyticsSection.js` with Study Streaks, Daily/Weekly target bars, Subject-wise Chart.js performance chart, Weak-Topic Revision recommendations, Bookmark question stems + practice, and exact Mistake Notebook reattempt (`start_attempt` with missed `questionIds`).
  - Added mode filter tabs & search on `/test-series` and unified Study Material tabs (`Notes`, `Formulas & Shortcuts`, `Exam Syllabus`) + search/subject filters on `/study`, `/pyqs`, and `/current-affairs`.
- **Safe Installable PWA, Open Graph & SEO (`public/manifest.webmanifest`, `public/sw.js`, `public/assets/icon-192.png`, `public/assets/icon-512.png`, `index.html`, `src/lib/router.js`, `vercel.json`):**
  - Generated 192px & 512px PNG PWA icons, added manifest/Open Graph metadata, updated dynamic OG meta sync, excluded PWA files from Vercel SPA fallback rewrites, and enforced strict Service Worker exclusions bypassing auth, REST APIs, and private/interactive pages.

## [3.0.7] - 2026-12-07
### Email OTP Password Recovery & Anti-Prefetch Recovery Email Template
- **OTP-Based Password Recovery Workflow (`src/features/auth/authService.js`, `src/features/auth/authView.js`, `src/lib/config.js`, `src/i18n/strings.js`, `src/styles/main.css`):**
  - Replaced prefetch-vulnerable clickable recovery links with Supabase Email OTP verification (`resetPasswordForEmail()` → `verifyOtp({ email, token, type: 'recovery' })` → verified recovery session check → `updateUser({ password })` → automatic post-recovery `signOut()` + redirect to `/login?reset=success`).
  - Added configurable OTP digit length (`VITE_SUPABASE_OTP_LENGTH`, `6`–`8`, default `6`), multi-digit accessible OTP grid with full clipboard paste + keyboard navigation, 60s resend countdown, Show/Hide password toggles, live 4-level password strength indicator, match hint, loading indicators, and complete English + Hindi UI/errors.
  - Hardened security against account enumeration (`user_not_found` masked), duplicate sends/verifications (`otpSendInFlight`, `otpVerifyInFlight`), invalid/expired OTPs, and rate limits (`429`), with zero sensitive password/OTP/token logging.
- **Recovery Session Isolation (`src/main.js`, `src/components/shell.js`, `src/features/practice/dashboardView.js`, `src/features/admin/adminView.js`):**
  - Isolated `ctx.state.passwordRecovery === true` sessions from regular portal navigation, header badges, `/dashboard`, and `/admin` until password update and re-login complete.
- **Anti-Prefetch Recovery Email Template (`supabase/email-templates/reset_password.html`, `scripts/send-welcome-email.mjs`, `EMAIL_SETUP.md`):**
  - Removed clickable `{{ .ConfirmationURL }}` from `reset_password.html` (preventing Gmail/antivirus HTTP prefetchers from burning the single-use recovery OTP) and featured `{{ .Token }}` OTP verification prominently with Mock Setu branding.

## [3.0.6] - 2026-12-07
### Branded Authentication Emails, PNG Logo Export & Authorized Welcome Workflow
- **Email-Safe Brand PNG Logos (`scripts/generate_logo.py`, `public/assets/logo.png`, `public/assets/logo-mark.png`, `scripts/verify-dist.mjs`):**
  - Exported high-DPI Mock Setu horizontal PNG (`logo.png`) and icon PNG (`logo-mark.png`) alongside `.webp`/`.svg` so emails render cleanly across Gmail, Apple Mail, and Outlook Desktop, and added `dist/assets/logo.png` verification.
- **8 Responsive Branded HTML Email Templates (`supabase/email-templates/`):**
  - Created inline-CSS responsive HTML templates using Mock Setu logo (`{{ .SiteURL }}/assets/logo.png`), royal blue `#1D4ED8` accent, `#FFFFFF` card layout, MSO roundrect buttons, security notices, and footer links for all flows: `confirm_signup.html`, `reset_password.html`, `magic_link.html`, `invite_user.html`, `change_email.html`, `reauthentication.html`, `password_changed.html`, and `welcome_email.html`.
- **Separately Authorized Welcome Email Workflow (`supabase/functions/welcome-email/index.ts`, `scripts/send-welcome-email.mjs`, `EMAIL_SETUP.md`):**
  - Built protected `welcome-email` Edge Function (requires constant-time server webhook secret `WELCOME_WEBHOOK_SECRET` or verified `owner`/`admin` JWT; deduplicates via `public.audit_logs`) and zero-secret server CLI/template verifier (`scripts/send-welcome-email.mjs`), plus comprehensive `EMAIL_SETUP.md` covering Custom SMTP (`Mock Setu`), Gmail App Password low-volume testing, Brevo/Resend DNS + click-tracking removal for PKCE links, and delivery checklist.

## [3.0.5] - 2026-12-07
### Permanent PKCE Verifier & Single-Strategy Automatic Callback Fix
- **Single Shared Client & Consistent Persistent Storage (`src/lib/supabase.js`):**
  - Enforced global singleton slot (`globalThis.__mockSetuSupabaseSingleton`), deterministic `storageKey` (`sb-<project-ref>-auth-token`), persistent `localStorage`-backed `getPersistentBrowserStorage()`, `flowType: 'pkce'`, `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: true`, plus exported `ensureAuthInitialized()` (`client.auth.initialize()`).
- **Single-Strategy Automatic Callback Resolution & Same-Origin OAuth (`src/features/auth/authService.js`, `src/main.js`):**
  - Removed conflicting manual `client.auth.exchangeCodeForSession()` from `completeAuthCallback` so only Supabase's built-in `detectSessionInUrl` exchanges each single-use PKCE authorization code once; surfaced `initialize()` errors explicitly and cleaned spent `?code=` / `?sb_flow_id=` URL params (`cleanSpentCallbackUrl`) without disturbing `flow=recovery` / `recovery=1` / `flow=signup`.
  - Updated `resolveAppOrigin()` to match the active browser origin (`window.location.origin`) so PKCE code verifiers stored on initiation and OAuth callbacks share the exact same `localStorage` partition.
  - Added module-level OAuth request lock (`acquireOAuthLock`) and button disabling on both `#auth-google-btn` and `Link Google Account` (`dashboardView.js`), single per-client `onAuthStateChange` guard, and strict `await ensureAuthInitialized(client)` ordering before profile loading, DB role detection, or dashboard routing in `src/main.js`.
  - Classified `PKCE_VERIFIER_MISSING`, `PKCE_RECOVERY_VERIFIER_MISSING`, `PKCE_SIGNUP_VERIFIER_MISSING`, and `AUTH_CODE_EXPIRED` in `authView.js` with direct retry actions (`Continue with Google Again`, `Request New Reset Link`, `Back to Sign In`).
- **Verification:** Expanded `tests/unit/core.test.mjs` (`13/13` including zero manual `exchangeCodeForSession` scan) and `tests/e2e/browser-e2e.test.mjs` (`4/4` including missing-verifier URL cleanup and recovery UI checks).

## [3.0.4] - 2026-12-07
### Fix PostgREST `.catch()` Crash (`t.rpc(...).catch is not a function`) & Auth Lifecycle Hardening
- **Root-Cause PostgREST Builder Fix (`src/features/auth/authService.js`, `src/features/cbt/cbtView.js`):**
  - Replaced invalid `.catch()` chaining on Supabase PostgREST thenables (`client.rpc('get_user_role', ...)`, `client.from('profiles')...maybeSingle()`, and `client.rpc('save_responses', ...)`) with `async`/`await`, `try`/`catch`, and explicit `{ data, error }` inspection (`fetchVerifiedUserRole`, `fetchUserProfile`, `syncUserProfileSafe`).
  - Added RLS-scoped fallback query on `public.user_roles` if `get_user_role` RPC returns an error while defaulting unprivileged/new users safely to `'learner'` and preserving `'owner'`/`'admin'`/`'editor'`/`'reviewer'` database roles.
- **Callback Deduplication, Race Prevention & Deadlock Avoidance (`src/features/auth/authService.js`, `src/main.js`, `src/features/auth/authView.js`, `src/features/practice/dashboardView.js`, `src/features/admin/adminView.js`):**
  - Coalesced in-flight & completed `/auth/callback` executions in `completeAuthCallback` by callback URL/code key (preventing duplicate single-use PKCE `exchangeCodeForSession` failures) and cleared callback state on `signOutUser()`.
  - Distinguished explicit sign-out (`providedSession === null`) from default `getSession()` hydration (`undefined`), coalesced concurrent `ctx.refreshAuth` calls with an epoch guard, and isolated `onAuthStateChange` via deferred macrotask while skipping duplicate route re-renders on `/auth/callback`.
  - Wrapped Sign Out actions in `try`/`catch` with button disabled states and added regression tests (`12/12` unit suite).

## [3.0.3] - 2026-12-07
### Production Google OAuth, Student Signup, PKCE Callback & Role Routing
- **Incremental Migration `007_auth_profiles_and_avatars.sql`:**
  - Added sanitized `avatar_url` column (`http`/`https` check) to `public.profiles`.
  - Installed `private_assessment.handle_new_auth_user()` trigger on `auth.users` (`AFTER INSERT OR UPDATE OF raw_user_meta_data`) to automatically create/sync student profile names and Google avatars and strictly assign default `'learner'` role (`ON CONFLICT DO NOTHING` — existing `owner`/`admin`/`editor`/`reviewer` roles are never overwritten and client/OAuth role metadata is ignored), plus non-destructive backfill.
- **Supabase PKCE Auth Client & OAuth Callback (`src/lib/supabase.js`, `src/lib/router.js`, `src/main.js`, `vercel.json`, `public/robots.txt`):**
  - Enabled `flowType: 'pkce'`, `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: true`.
  - Added `/auth/callback` route handling (`renderAuthCallbackView`) with `noindex, nofollow` headers and crawler disallow rules.
- **Auth Workflows, Identity Linking & Role Redirects (`src/features/auth/authService.js`, `src/features/auth/authView.js`):**
  - Enabled `VITE_ENABLE_GOOGLE_OAUTH=true` and `VITE_ENABLE_PUBLIC_SIGNUP=true` in `.env.local` and Vercel `Production`/`Preview`.
  - Implemented `Continue with Google` (`signInWithGoogle`), Email + Password sign in, new Student Registration with confirm password + email verification + resend verification button, Duplicate Account warning, Forgot Password + `/auth/callback?flow=recovery` password reset, Guest Practice entry, and `resolvePostAuthRoute` (`owner`/`admin`/`editor`/`reviewer` -> `/admin`, `learner` -> `/dashboard` with open-redirect blocking).
  - Added `linkGoogleIdentity()` and linked provider display inside `dashboardView.js`, sanitized Google avatar + name badge in `shell.js` header and dashboard, and `Student View` + `Sign Out` controls in `adminView.js`.
- **Verification:** Expanded `tests/unit/core.test.mjs` (`9/9`), `supabase/tests/rls_and_rpc.test.mjs` (`11/11` including Migration `007`), and `tests/e2e/browser-e2e.test.mjs` (`4/4`).

## [3.0.2] - 2026-12-07
### Launch Audit, Owner Protection, Full Admin CMS & Quality Assurance Deliverables
- **Incremental Migration `006_production_hardening_and_admin.sql` & `OWNER_SETUP.sql`:**
  - Enforced owner protection trigger (`trg_enforce_owner_protection`) blocking non-owner admins from deleting or demoting owners or removing the last remaining owner.
  - Added real database overview KPI RPC (`get_admin_overview_stats_cms`), user role directory RPCs (`list_user_directory_cms`, `set_user_role_cms`), bilingual comprehension passage & http/https `mediaUrl` support, bulk review transition RPC (`bulk_transition_questions_cms`), full taxonomy/exam pattern CMS RPCs (`upsert_category_cms`, `upsert_subject_cms`, `upsert_topic_cms`, `upsert_exam_full_cms`), and authenticated learner Mistake Notebook RPC (`get_my_mistakes`).
  - Added safe operator bootstrap script `OWNER_SETUP.sql`.
- **165-Question Content Audit, Blueprints & CLI Utilities:**
  - Verified all 165 items (`MS-0001`–`MS-0165`) and refined 5 numeric analogy Hindi prompts (`MS-0033`, `MS-0039`, `MS-0045`, `MS-0051`, `MS-0057`); added 4 subject sectional blueprints in `practice_test_blueprints.json`.
  - Upgraded `scripts/import-to-supabase.mjs` dry-run telemetry + `QUESTION_IMPORT_REPORT.md` output and added `scripts/manage-tests.mjs`.
- **Frontend Auth, Analytics, Mistake Notebook & Admin CMS:**
  - Added Supabase `PASSWORD_RECOVERY` handling on `/login?recovery=1` and password update inside `/profile` + preferred target exams (`enrolled_exam_ids`).
  - Added Overview KPI tab, Bulk question checkboxes, Passage/Media inputs, Category/Subject/Topic/Exam Pattern CRUD, and Users & Roles tab in `src/features/admin/adminView.js`.
  - Added Positive Marks, Avg Time/Q, Difficulty/Topic breakdowns, Strong/Weak topics, Weak-Topic Revision launcher, and Mistake Notebook view across `resultsView.js` and `dashboardView.js`.
  - Added searchable exam catalog, shareable custom config URL parameters on `/custom-test`, online reconnect response flush in `cbtView.js`, and skeleton loading states.
- **Reports & Extended Verification:** Created `SECURITY_AUDIT_REPORT.md`, `TEST_RESULTS.md`, `PRODUCTION_DEPLOYMENT_GUIDE.md`, and expanded `browser-e2e.test.mjs` across 6 viewports (`360–1920px`).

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
