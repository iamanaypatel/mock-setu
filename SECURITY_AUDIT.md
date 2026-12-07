# Mock Setu 4.0 — Security Audit Summary (`001`–`009`)

## 1. Access Control & Privilege Separation
- **Zero Client-Only Authorization:** `/admin` verifies the user's session role directly from PostgreSQL (`get_user_role` RPC) on mount AND every admin RPC (`upsert_*`, `list_*`, `transition_question_status`, `set_user_account_status_cms`, `admin_export_bundle_cms`, `upsert_site_settings_cms`, etc.) executes inside `SECURITY DEFINER` functions with strict `has_staff_role(...)` checks.
- **Role Hierarchy Isolation:**
  - `learner` and `anon` are completely blocked from `/admin` RPCs (verified in PostgreSQL 16 tests receiving `FORBIDDEN`).
  - `owner` accounts cannot be deleted, demoted, or restricted by `admin`, `editor`, or `reviewer` accounts.
  - `editor` accounts cannot publish questions (`reviewStatus` capped at `pending_review`), cannot verify official blueprints, cannot access user directories or user search (`global_admin_search_cms` returns `users: []` for editors), cannot read audit logs, and cannot export answer keys.
  - `reviewer` accounts can inspect, reject with audit comments, approve, and publish questions/tests/resources and read audit logs, while being blocked from user role/restriction changes, website settings, and answer-key export bundles.

## 2. Answer Key & Sensitive Data Protection
- Correct answer indexes (`correct_index`) and explanations live exclusively in schema `private_assessment.answer_keys`, which grants zero `SELECT` access to `anon` or `authenticated`.
- Student detail modal (`get_student_detail_cms`) exposes only profile metadata, exam selections, attempt scores, and reported issues — never authentication hashes, OAuth secrets, SMTP credentials, or tokens.
- Exported bundles strip `correctIndex` unless `p_include_keys = true` **and** the caller holds verified `owner` or `admin` role.

## 3. Input Validation, XSS, File Upload & Spreadsheet Export Safety
- **No Raw HTML Injection:** Admin and public UI modules render exclusively via safe DOM nodes (`el`, `textContent`, KaTeX `renderMathSafeText`). `validateQuestionInput` explicitly rejects `<script>`, `<iframe>`, `<object>`, `<embed>`, inline event handlers (`on*=`), `javascript:`, and `data:text/html`.
- **URL Validation:** Client (`sanitizeHttpUrl`) and PostgreSQL RPCs reject non-HTTP/HTTPS URLs (`javascript:`, etc.) for question diagrams, source URLs, resource attachments, announcement links, and footer social links.
- **CSV Formula Injection Mitigation:** Admin CSV exports (`csvEscapeCell` in `src/features/admin/adminUtils.js`) prefix any cell beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`), verified by unit tests.
- **Supabase Storage (`study-materials`) Constraints:** Upload bucket enforces 5 MB size cap and strictly allows `application/pdf`, `image/png`, `image/jpeg`, `image/webp`; client upload additionally verifies file MIME and size before invoking Storage API.

## 4. Database Privileges & Authentication Preservation
- Checked live PostgreSQL 16 `information_schema.role_table_grants`: `0` `TRUNCATE`, `REFERENCES`, or `TRIGGER` privileges exist on `public` for `anon` or `authenticated`.
- Every function created in `009` sets `SET search_path = public, ...` explicitly, drops prior conflicting overloads (`list_questions_paginated_cms` 9-arg -> 11-arg cleanly), and revokes `EXECUTE ... FROM PUBLIC, anon`.
- Working Google OAuth PKCE (`detectSessionInUrl: true`, single Supabase client), Email/Password login, Custom Gmail SMTP, and 6-digit Email OTP Password Recovery (`verifyOtp` + `updateUser`) remain completely untouched.
- Post-build scanner (`scripts/verify-dist.mjs`) verified **94 build artifacts**, `0` source maps, `0` `.sql` leaks, and `0` key/private-bank leaks in `dist/`.
