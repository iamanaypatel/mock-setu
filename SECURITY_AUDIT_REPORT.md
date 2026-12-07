# Security Audit Report — Mock Setu 4.0

**Audit Scope:** Full PostgreSQL Schema (`001`–`008`), RLS Policies, `SECURITY DEFINER` RPCs, Trigger Guards, Vite Frontend, Auth Flows (PKCE + 6-Digit Email OTP), Safe PWA (`manifest.webmanifest` + `sw.js`), 5,165-Item Private Import Isolation, and Vercel HTTP Headers.  
**Verification Date:** 2026-12-07

---

## 1. Critical Vulnerabilities Found & Remediated Across 3.0 -> 4.0

| Finding | Severity | Remediation | Verification Evidence |
| --- | --- | --- | --- |
| Broad `REVOKE ALL ON ALL TABLES` stripped `SELECT` on `public_published_tests_summary` | High | Restored `GRANT SELECT ON public.public_published_tests_summary TO anon, authenticated, service_role` after table revocations (`002`) | Verified in PostgreSQL 16 `rls_and_rpc.test.mjs` & live Supabase REST (`200 OK`) |
| Anonymous catalog RLS failed on `has_staff_role(auth.uid())`; `get_user_role(uid)` allowed role enumeration | High | Added zero-arg `current_user_is_staff()`, restricted `get_user_role(uuid)` & `has_staff_role(uuid)` (`002`) | Verified `anon` reads catalog while `get_user_role(other_uid)` raises `FORBIDDEN` |
| `GRANT ALL` leaked `TRUNCATE`, `REFERENCES`, `TRIGGER` to `authenticated` | High | Removed `GRANT ALL`, issued explicit minimal DML grants, revoked unsafe privileges (`002`) | `information_schema.role_table_grants` check returns **0** rows |
| Direct table mutations could bypass question review & `publish_test` gates | Critical | Revoked direct writes on workflow tables + enforced `BEFORE` triggers (`002`, `005`) | Direct mutations fail with `permission denied` or `WORKFLOW_BYPASS_DENIED` |
| Non-owner `admin` could update/delete existing `owner` role row | Critical | Added `trg_enforce_owner_protection` trigger + `set_user_role_cms` owner guard (`006`) | Tested in `rls_and_rpc.test.mjs` (admin denied `FORBIDDEN`, last owner protected) |
| PostgREST thenable builders crashed on `.catch()` during auth callback/profile sync | High | Replaced invalid promise chaining with `async/await` & `try/catch` (`authService.js`, `cbtView.js`) | Verified in `core.test.mjs` static hygiene scan (`15/15`) |
| Duplicate PKCE code exchange & fragile email recovery links prefetched by mail scanners | Critical | Unified single client + automatic URL detection (`detectSessionInUrl`), plus switched password reset to 6-digit Email OTP (`reset_password.html` uses `{{ .Token }}`) | Verified in `core.test.mjs` & `browser-e2e.test.mjs` (`4/4`) |
| CMS full-table scans (`SELECT id` / `OFFSET` pagination) would degrade at 100k+ questions | Medium | Added Migration `008` composite + GIN FTS indexes (`idx_questions_cms_keyset`, `idx_question_versions_fts`) and keyset-paginated `list_questions_paginated_cms`; chunked duplicate checks in CMS Bulk Import | Verified in PG 16 (`rls_and_rpc.test.mjs` Migration `008` non-overlapping keyset pages) |
| PWA caching could accidentally store authenticated pages, tokens, or answer keys | Critical | `public/sw.js` strictly bypasses non-GET, cross-origin (`*.supabase.co`), `Authorization` requests, navigations (`mode === 'navigate'`), `/rest/`, `/auth/`, `/admin`, `/dashboard`, `/attempt`, `/results` — caching ONLY static `/assets/*` & `manifest.webmanifest` | Verified by `verify-dist.mjs` + `smoke-http.test.mjs` + `vercel.json` `Cache-Control: no-cache, no-store` on `/sw.js` |
| Student mistake reattempt / bookmark previews must never leak unpublished items or answer keys | High | `get_student_dashboard_analytics()` returns published bookmark stems only (zero `answer_keys` join); `start_attempt` validates `questionIds` against `review_status = 'published' AND deleted_at IS NULL` | Verified in PG 16 Migration `008` test (`UNPUB-M8-1` excluded, `correct_index` absent) |

---

## 2. Database, RBAC & Isolation Matrix

| Control Area | Implementation | Verified Status |
| --- | --- | --- |
| Answer-Key Isolation | Stored strictly in `private_assessment.answer_keys` (zero `anon`/`authenticated` grants); exposed only post-submission inside `get_review` / `get_my_mistakes` | Verified in PostgreSQL 16 (`12/12`) |
| Cross-User Attempt & Analytics Isolation | `attempts`, `attempt_items`, `responses`, `attempt_results`, `get_my_mistakes`, `get_student_dashboard_analytics` enforce `auth.uid() = user_id` or SHA-256 `guest_token` match | Verified in PostgreSQL 16 (`12/12`) |
| Server-Side Timing & Rational Scoring | `save_responses` rejects `now() > deadline_at`, locked sections, stale `sync_seq`; `finalize_attempt` uses `FOR UPDATE` + exact GCD fraction math | Verified in PostgreSQL 16 (`12/12`) |
| Resource Workflow Security | `upsert_resource_cms` sanitizes `source_url` (`^https?://`), restricts editors to `pending_review` max, allows reviewers/admins/owners to publish, writes `audit_logs` | Verified in PostgreSQL 16 (`12/12`) |
| Rate Limiting & Owner Protection | `private_assessment.check_rate_limit` throttles guest starts (`15/day`), user starts (`60/hr`), reports (`20/hr`); `trg_enforce_owner_protection` locks `owner` rows | Verified in PostgreSQL 16 (`12/12`) |

---

## 3. Frontend, Bundle Hygiene & HTTP Security Matrix

| Control Area | Implementation | Verified Status |
| --- | --- | --- |
| XSS & Injection Prevention | All UI text assigned via DOM `textContent`; KaTeX uses `trust: false`; question/resource validators reject `<script>`, `<iframe>`, `on*=`, and `javascript:` URLs | Tested (`core.test.mjs`, `browser-e2e.test.mjs`) |
| Bundle Secret & 5,165-Item Bank Isolation | `vite.config.js` disables production source maps; `scripts/verify-dist.mjs` checks all `dist/` artifacts for `SUPABASE_SERVICE_ROLE_KEY`, `.sql`, `.map`, `MS-0001`, and `MS4-*` batch IDs | Passed (`78` artifacts clean) |
| Vercel CSP & Headers | Strict CSP (`default-src 'self'`, `script-src 'self'`, `manifest-src 'self'`, `worker-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `nosniff`, `X-Robots-Tag: noindex` on private routes, `/sw.js` & `/manifest.webmanifest` excluded from SPA fallback rewrites | Configured in `vercel.json` |
| External Operator Configuration Gates | Live Supabase requires running `008` (plus `006`/`007` if not yet executed), running CLI `import-to-supabase.mjs`, approving/publishing in `/admin`, & uploading 8 email templates | Documented in `LAUNCH_CHECKLIST.md` & `PRODUCTION_DEPLOYMENT_GUIDE.md` |
