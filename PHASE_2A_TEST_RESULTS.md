# Mock Setu 4.0 — Milestone 2A Verification & Test Results

- **Execution Date:** 2026-12-07
- **Workspace:** `/Users/anaypatel/Downloads/MOCK SETU`
- **Live Target Tested Read-Only:** `https://dsikcfkynxwfngaflpzy.supabase.co` & `https://mock-setu-jet.vercel.app`

> **Reporting Separation Rule:** Local simulated PostgreSQL 16 / Node / Chrome tests are reported separately from read-only live remote checks and pending operator post-migration manual verification. Zero unverified claims are reported as passing on remote production.

---

## 1. Local Automated Verification Suite (Verified Passing After Final Edits)

| Suite / Command | Passed | Failed | Skipped | Coverage Summary |
| --- | ---: | ---: | ---: | --- |
| `npm run test:unit` | **24** | 0 | 0 | Rational fraction scoring, schema/XSS validation, `dryRunImport`, bilingual resolver, `ServerCbtEngine` state machine, backend error classification, sitemap URLs, OAuth PKCE & post-auth RBAC routing, 6-digit OTP lifecycle, source hygiene scan (zero `.catch()`/`.finally()`, zero manual `exchangeCodeForSession`), email template validation, bulk tabular CSV/XLSX mapping, formula neutralization, lazy admin bundle check, Milestone 2A RPC/math hygiene, and starter + batch blueprint uniqueness. |
| `npm run test:rls` | **14** | 0 | 0 | Real local PostgreSQL 16 tests: `anon`/`learner` `answer_keys` isolation, `publish_test` quota & review gates, full CBT lifecycle (`start_attempt` -> `save_responses` -> section lock -> deadline rejection -> concurrent `finalize_attempt` -> `get_review` permutation remap), rank suppression `< 10` & unlock `>= 10`, guest token isolation, owner protection trigger, auto profile/avatar + `learner` role trigger, keyset pagination, full `draft -> in_review -> draft -> archived -> draft -> approved -> published` audit flow, account restriction blocking `start_attempt`, custom pool counting, and Phase 2 taxonomy/PYQ/reuse metadata. |
| `npm run build` | **94** artifacts | 0 | 0 | `vite build` + `generate-sitemap.mjs` (12 URLs) + `verify-dist.mjs` security scan (`0` leaked keys/secrets, `0` source maps). |
| `npm run test:e2e` | **1** | 0 | 0 | Built `dist/` HTTP SPA routing & static asset smoke test. |
| `npm run test:browser` | **4** | 0 | 0 | Headless Google Chrome CDP E2E across `360px`..`1920px` viewports: DOM render, assets (`logo.webp`), zero overflow, interactive navigation (`/about`, `/contact`, `/custom-test`, `/login?recovery=1`, `/admin` auth gate), mobile drawer, EN/HI switcher, zero uncaught exceptions. |
| `npm run audit:content` | **10,165 / 10,165** | 0 | 0 | Starter 165 (`MS-0001`–`MS-0165`) + 10,000 expansion items + 4 blueprint files (`totalBpIssues = 0`). |
| `node scripts/import-to-supabase.mjs --dry-run --with-blueprints` | **165 / 165** + **8 / 8** blueprints | 0 | 0 | 100% valid starter bank & 8 starter practice blueprints (`0` duplicate IDs, `0` content collisions, `0` translation gaps, `0` answer errors). |

---

## 2. Simulated Remote DB Delta & Idempotency Verification (Local PostgreSQL 16)

- Seeded an ephemeral database with `001`–`007` + `009` (omitting `008` and `010`, mirroring live project `dsikcfkynxwfngaflpzy`):
  - Pre-delta verification caught exact missing items (`list_resources_cms`, `get_student_dashboard_analytics`, `import_batches`, `010` columns/RPCs).
  - Applied [`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql) **Run #1** -> Pass (`0` errors).
  - Applied [`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql) **Run #2** -> Pass (**100% idempotent**, `0` errors).
  - Ran read-only [`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql): verified **3/3** schemas, **31/31** tables (**30/30** `public` tables RLS-enabled), **25/25** columns, **13/13** scale indexes, **54/54** `SECURITY DEFINER` RPCs with explicit `search_path` and least-privilege grants, **5/5** critical triggers (`enabled_state = O`), `7` categories, `9` subjects, `30` exams, `48` topics.

---

## 3. Live Remote Database & Hosting Probes (Read-Only Observed State)

| Target Check | Result | Finding |
| --- | --- | --- |
| Live `POST /rest/v1/rpc/get_admin_dashboard_analytics_cms` (`{ "p_days": 30 }`) | `401 42501` | Function & schema cache now present remotely (`anon` denied by `GRANT`); frontend hardened to pass 3 explicit args (`p_days`, `p_start_date`, `p_end_date`). |
| Live `POST /rest/v1/rpc/bulk_transition_question_status_cms` | `404 PGRST202` | Confirmed mismatched name in `adminQuestionsSection.js`; SQL has `bulk_transition_questions_cms` (`401 42501`). **Fixed in frontend.** |
| Live `list_resources_cms`, `get_student_dashboard_analytics`, `count_custom_practice_pool`, `map_questions_to_exam_cms`, `record_import_batch_cms`, `import_batches` | `404 PGRST202/205` | Missing remotely (`008` skipped & `010` pending) -> **Fixed in `supabase/PENDING_MIGRATIONS.sql`**. |
| Live public `categories`, `subjects`, `site_settings`, `get_rank`, RLS on `questions` / `audit_logs` | `200` / `401` | Public taxonomy readable (`categories=6`, `subjects=6`, `site_settings=1`); staff/learner tables strictly blocked for `anon`. |

---

## 4. Pending Operator / Authenticated Browser Tests (Blocked Locally by Missing Service Role / Staff Credentials)

1. Executing [`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql) + [`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql) in live Supabase SQL Editor for `dsikcfkynxwfngaflpzy`.
2. Running live starter import (`SUPABASE_SERVICE_ROLE_KEY` required -> not in workspace `.env.local`) for the 165 starter questions & 8 draft tests.
3. Live authenticated manual QA in browser against `https://mock-setu-jet.vercel.app` covering: `/admin` KPIs, Question Review approval, publishing a starter test, full live CBT submission, Google OAuth, and 6-digit OTP reset.
