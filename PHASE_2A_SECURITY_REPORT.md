# Mock Setu 4.0 — Database & Application Security Audit (Milestone 2A)

- **Audit Date:** 2026-12-07
- **Database Target:** PostgreSQL 16 (`supabase/migrations/001..010` + `supabase/PENDING_MIGRATIONS.sql`) & Live Project `dsikcfkynxwfngaflpzy`
- **Verification Scripts:** [`supabase/tests/rls_and_rpc.test.mjs`](supabase/tests/rls_and_rpc.test.mjs) (14/14 pass) & [`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql)

---

## 1. Schema Isolation & Answer Key Protection

1. **`private_assessment.answer_keys` Isolation (`002_rls_and_grants.sql`):**
   - `REVOKE ALL ON SCHEMA private_assessment FROM PUBLIC, anon, authenticated;`
   - `REVOKE ALL ON ALL TABLES IN SCHEMA private_assessment FROM PUBLIC, anon, authenticated;`
   - Verified via live REST/PG16 tests: both `anon` and `authenticated` (even Admin/Owner client queries via PostgREST) cannot query `private_assessment.answer_keys` directly.
   - Only `SECURITY DEFINER` RPCs with strict `SET search_path` read answer keys during scoring (`finalize_attempt`), review after submission (`get_review`), mistake notebook (`get_my_mistakes`), or authorized staff CMS editing/export (`get_question_for_cms`, `admin_export_bundle_cms` with `p_include_keys`).
2. **Pre-Submit Answer Key Leakage Prevention:**
   - Verified in `rls_and_rpc.test.mjs`: `start_attempt()` and `get_attempt_questions()` return randomized option permutations and exclude `correct_index` and `explanation_en`/`explanation_hi`.
   - `get_review()` and `get_result()` reject calls (`FORBIDDEN`) while attempt status is still `in_progress`.

---

## 2. Row-Level Security (RLS) & Least-Privilege Grants

- Verified via `phase_2a_verify.sql` across PostgreSQL 16:
  - **30 / 30** tables in `public` have `relrowsecurity = true`.
  - **Zero** `anon` `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, or `TRIGGER` privileges across all 31 tables.
  - Live remote PostgREST probe verified `questions`, `audit_logs`, `profiles`, `issue_reports` all return `401 42501 permission denied` for unauthenticated `anon` queries.
  - `public.public_published_tests_summary` uses `WITH (security_invoker = true)` and exposes strictly published public test metadata.

---

## 3. Role Hierarchy & Workflow Tamper Protection

- **Roles (`public.user_roles`):** `owner`, `admin`, `reviewer`, `editor`, `learner`.
- **Automatic Default Role Trigger (`007_auth_profiles_and_avatars.sql`):**
  - `private_assessment.handle_new_auth_user()` assigns **strictly `'learner'`** (`ON CONFLICT (user_id) DO NOTHING`), ignoring client metadata or OAuth role claims and preserving existing `owner`/`admin`/`editor`/`reviewer` rows.
- **Owner Protection Trigger (`006_production_hardening_and_admin.sql`):**
  - `private_assessment.enforce_owner_protection()` blocks non-owner admins from deleting, demoting, or assigning `'owner'`, and prevents removing/demoting the last remaining owner.
- **Workflow Integrity Triggers (`002_rls_and_grants.sql`):**
  - `trg_enforce_question_workflow`, `trg_enforce_tests_workflow`, and `trg_enforce_test_versions_workflow` block direct table writes or status jumps bypassing `transition_question_status()`, `upsert_question_cms()`, `upsert_test_cms()`, or `publish_test()`.
  - Editors cannot self-approve or self-publish (`upsert_question_cms` and `transition_question_status` cap Editor transitions at `pending_review`).
- **Role-Based Account Restriction (`009` + `010`):**
  - `set_user_account_status_cms` restricts new `start_attempt()` calls server-side (`ACCOUNT_RESTRICTED`) without deleting user history; non-owners cannot restrict owners; `list_user_directory_cms` / `set_user_role_cms` require `owner`/`admin`.

---

## 4. Function Hardening (`SECURITY DEFINER`, `search_path`, RPC Grants)

- Audited all **54** functions in `phase_2a_verify.sql`:
  - **54 / 54** set explicit `search_path` (e.g. `SET search_path = public, private_assessment, extensions`).
  - **Privileged Write/Admin RPCs:** Revoked from `PUBLIC` and `anon`; granted only to `authenticated, service_role` with internal `has_staff_role(...)` / `get_user_role(...)` checks.
  - **Service-Only Importers:** `import_question_service` and `import_test_blueprint_service` are revoked from `PUBLIC, anon, authenticated` and granted strictly to `service_role`.
  - **`get_rank`:** Suppresses public rank when eligible signed-in first-attempt cohort size `< 10` (`{"suppressed": true}`) — verified live (`200 OK`) and in PG 16 tests.

---

## 5. Application Layer, Auth & Frontend Hygiene

- **HTTP Security Headers ([`vercel.json`](vercel.json)):** Strict CSP (`script-src 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- **XSS & Formula Injection Protection:** DOM helpers escape/avoid unsafe `innerHTML`; KaTeX renders via safe text helpers; `validateQuestionInput` blocks `<script>` / `javascript:` URLs; `csvEscapeCell` prefixes `=`, `+`, `-`, `@` formulas with `'`.
- **Auth & PKCE Preservation:** Source hygiene test (`tests/unit/core.test.mjs`) verifies zero PostgREST `.catch()` / `.finally()` chains, zero manual `exchangeCodeForSession()` calls conflicting with Supabase auto-detection, same-origin OAuth redirect handling, and 6-digit email OTP recovery verification without altering working Google OAuth / Gmail SMTP configuration.
- **Production Bundle Hygiene:** `scripts/verify-dist.mjs` checked 94 built artifacts in `dist/` with 0 leaked keys/service secrets and 0 source maps.
