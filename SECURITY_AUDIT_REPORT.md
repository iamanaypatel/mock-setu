# Security Audit Report — Mock Setu 3.0

**Audit Scope:** Full PostgreSQL Schema, RLS Policies, `SECURITY DEFINER` RPCs, Trigger Guards, Vite Frontend, Auth Flows, Private Importer, and Vercel HTTP Headers.  
**Verification Date:** 2026-12-07

---

## 1. Critical Vulnerabilities Found & Remediated

| Finding | Severity | Remediation | Verification Evidence |
| --- | --- | --- | --- |
| Broad `REVOKE ALL ON ALL TABLES` stripped `SELECT` on `public_published_tests_summary` | High | Moved `GRANT SELECT ON public.public_published_tests_summary TO anon, authenticated, service_role` after table revocations (`002_rls_and_grants.sql`) | Verified in PostgreSQL 16 `rls_and_rpc.test.mjs` & live Supabase probe (`VIEW_HTTP:200`) |
| Anonymous catalog RLS failed on `has_staff_role(auth.uid())`; `get_user_role(uid)` allowed role enumeration | High | Added zero-arg `current_user_is_staff()` for `anon`-safe RLS, restricted `get_user_role(uuid)` to own UID / admin / owner / service_role (`002_rls_and_grants.sql`) | Verified `anon` reads catalog while `get_user_role(other_uid)` fails with `FORBIDDEN` and `has_staff_role(other_uid)` returns `false` |
| `GRANT ALL` leaked `TRUNCATE`, `REFERENCES`, `TRIGGER` to `authenticated` | High | Removed `GRANT ALL`, issued explicit minimal DML grants, explicitly revoked `TRUNCATE, REFERENCES, TRIGGER` (`002_rls_and_grants.sql`) | `information_schema.role_table_grants` check returns **0** rows |
| Direct table mutations could bypass question review & `publish_test` gates | Critical | Revoked direct `INSERT/UPDATE/DELETE` on `questions`, `question_versions`, `tests`, `test_versions`, `test_sections`, `test_question_mapping`, `review_events`, `audit_logs`; enforced `BEFORE` triggers (`002`, `005`) | Direct updates raise `permission denied` or `WORKFLOW_BYPASS_DENIED` |
| Non-owner `admin` could update/delete existing `owner` role row | Critical | Added `trg_enforce_owner_protection` trigger + `set_user_role_cms` owner guard preventing non-owner deletion/demotion and last-owner removal (`006`) | Tested in `rls_and_rpc.test.mjs` Migration 006 suite (admin denied `FORBIDDEN`, last owner protected `OWNER_PROTECTION`) |
| `pgcrypto` functions failed unless `extensions` schema was in `search_path` | High | Added `extensions` schema initialization (`001`) + pinned `SET search_path = public, private_assessment, extensions` (`003`, `005`, `006`) | Guest SHA-256 token issuance/resolution succeeds in isolated schema |
| Private CLI importer targeted unexposed `private_assessment` PostgREST schema | High | Switched [import-to-supabase.mjs](scripts/import-to-supabase.mjs) to `service_role`-only `import_question_service` RPC (`005`, `006`) | `anon` & `owner` denied `permission denied`; `service_role` succeeds idempotently |

---

## 2. Database & API Security Matrix

| Control Area | Implementation | Verified Status |
| --- | --- | --- |
| Answer-Key Isolation | Stored strictly in `private_assessment.answer_keys` (zero `anon`/`authenticated` grants); joined only inside `finalize_attempt` & post-submission `get_review` | Implemented and tested (local PG 16) |
| Cross-User Attempt Isolation | `attempts`, `attempt_items`, `responses`, `attempt_results`, `get_my_mistakes` check `auth.uid() = user_id` or SHA-256 `guest_token` match | Implemented and tested (local PG 16) |
| Server-Side Timing & Concurrency | `save_responses` rejects `now() > deadline_at`, locked sections, stale `sync_seq`; `finalize_attempt` uses `FOR UPDATE` + exact GCD rational arithmetic | Implemented and tested (local PG 16) |
| Rate Limiting & Abuse Controls | `private_assessment.check_rate_limit` throttles guest token creation (`30/hr`), attempt starts (`15/day` guest, `60/hr` user), and issue reports (`20/hr`) | Implemented and tested (local PG 16) |
| Audit Logging | `upsert_question_cms`, `transition_question_status`, `publish_test`, `set_user_role_cms`, `upsert_*_cms`, and `import_question_service` write immutable rows to `audit_logs` | Implemented and tested (local PG 16) |

---

## 3. Frontend & Deployment Security Matrix

| Control Area | Implementation | Verified Status |
| --- | --- | --- |
| XSS & Injection Prevention | All UI text assigned via DOM `textContent`; KaTeX uses `trust: false`; question validator rejects `<script>`, `<iframe>`, `on*=`, and `javascript:` media URLs | Implemented and tested (`tests/unit/core.test.mjs`, `browser-e2e.test.mjs`) |
| Bundle Secret & Answer Hygiene | `vite.config.js` disables production source maps; `scripts/verify-dist.mjs` checks all `dist/` artifacts for `SUPABASE_SERVICE_ROLE_KEY`, `.sql`, `.map`, and private question bank leaks | Implemented and tested (`72` artifacts clean) |
| Security HTTP Headers | `vercel.json` enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `X-Robots-Tag: noindex, nofollow` on sensitive routes | Configured & deployed on Vercel Hobby |
| Password Reset & Auth Safety | Client signup gated behind `VITE_ENABLE_PUBLIC_SIGNUP` until SMTP verified; recovery tokens handled on `/login?recovery=1`; zero hardcoded passwords | Implemented & UI recovery tested |
| Unresolved External Gates | Live Supabase requires executing `006`, `OWNER_SETUP.sql`, Auth redirect URLs, and importing/approving starter bank | **Blocked by operator configuration** |
