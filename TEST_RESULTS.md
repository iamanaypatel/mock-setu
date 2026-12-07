# Test Results Report — Mock Setu 3.0

**Latest Full Execution:** 2026-12-07 (local Node `v24.19.0`, PostgreSQL `16.15`, Google Chrome Headless CDP, Vercel Production HTTP checks).  
*All local automated tests executed cleanly (`exit code 0`) against the current repository state. External live authenticated flows against remote Supabase are explicitly separated below.*

---

## 1. Automated Suite Summary (`npm test`)

| Suite | Command | Result | Exact Scope & Verified Assertions |
| --- | --- | --- | --- |
| Question Dry-Run Validation | `node scripts/import-to-supabase.mjs --dry-run --write-report` | **165 / 165 valid** | 0 invalid, 0 duplicate IDs, 0 duplicate fingerprints, 0 missing translations, 8 blueprints (`0` blueprint errors) |
| Unit Tests (`tests/unit/core.test.mjs`) | `npm run test:unit` | **7 / 7 passed** | Rational GCD scoring, XSS/`mediaUrl` validation, bilingual `english_only` override, CBT 5-state palette + lock + skew, 5-class backend error diagnostics, absolute sitemap URLs |
| PostgreSQL 16 Security & RPC Suite (`supabase/tests/rls_and_rpc.test.mjs`) | `npm run test:rls` | **10 / 10 passed** | Ephemeral PG 16 cluster (`initdb`): answer-key denial, role enumeration blocked, zero `TRUNCATE`/`REFERENCES`/`TRIGGER` grants, workflow trigger blocks, `pgcrypto` in `extensions`, 5-way concurrent `finalize_attempt`, expired deadline block, guest isolation, cohort rank suppression (`<10`) & unlock (`>=10`), `PRODUCTION_FIX.sql` double-run idempotency, Migration `006` owner protection, admin stats, bulk transitions, exam pattern CMS, & mistake notebook |
| Production Build & Artifact Scan | `npm run build` | **Passed (`72` artifacts)** | Sitemap generation (11 absolute `https://` URLs), Vite build (`103` modules, `sourcemap: false`), 0 key/SQL/secret leaks in `dist/` |
| HTTP Route & Asset Smoke (`tests/e2e/smoke-http.test.mjs`) | `npm run test:e2e` | **1 / 1 passed** | Compiled `dist/` SPA routes (`/`, `/exams`, `/exams/ssc-cgl`, `/test/ssc-style-practice-01`, `/admin`), `logo.webp`, and `robots.txt` return HTTP `200` |
| Real Headless Chrome E2E (`tests/e2e/browser-e2e.test.mjs`) | `npm run test:browser` | **4 / 4 passed** | Desktop & mobile logo/asset rendering, live `/custom-test` hydration, `/login?recovery=1` recovery form, `/contact`, `/admin` auth block, zero horizontal overflow across **all 6 viewports** (`360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`), mobile drawer toggle, language toggle, 0 uncaught JS errors |

---

## 2. Live Infrastructure Checks Observed

| Target Endpoint | Check Performed | Result Observed | Interpretation |
| --- | --- | --- | --- |
| `https://mock-setu-jet.vercel.app/` | HTTPS GET | `200 OK` | Live Vercel Hobby production frontend serves cleanly |
| `https://mock-setu-jet.vercel.app/sitemap.xml` | HTTPS GET | `200 OK` (`11` `https://` URLs) | Absolute canonical sitemap deployed |
| `https://mock-setu-jet.vercel.app/robots.txt` | HTTPS GET | `200 OK` (`Sitemap:` present) | Crawl rules & sitemap link active |
| `https://dsikcfkynxwfngaflpzy.supabase.co/rest/v1/categories?select=id&limit=3` | Live Supabase REST GET (`anon` publishable key) | `200 OK` (`[{"id":"ssc"},{"id":"banking"},{"id":"railways"}]`) | Migrations `001`–`005` confirmed active for `categories` |
| `https://dsikcfkynxwfngaflpzy.supabase.co/rest/v1/public_published_tests_summary?select=test_id&limit=1` | Live Supabase REST GET (`anon` publishable key) | `200 OK` (`[]`) | `public_published_tests_summary` readable by `anon`; 0 tests published yet |

---

## 3. Feature Readiness Breakdown & Gaps Requiring Operator Execution

| Feature Area | Status | Notes |
| --- | --- | --- |
| CBT Engine, Scoring, Palette, Refresh & Offline Cache | **Implemented and tested** | Verified via unit tests + real PostgreSQL 16 RPC concurrency suite |
| Security Policies, Owner Protection & Importer RPCs | **Implemented and tested** | Verified on local PostgreSQL 16 (including Migration `006`) |
| Production Frontend Bundle, SEO & Responsive Viewports (`360–1920px`) | **Implemented and tested** | Verified in real Headless Chromium CDP (`tests/e2e/browser-e2e.test.mjs`) |
| Migration `006` on Live Supabase Project (`dsikcfkynxwfngaflpzy`) | **Implemented but not tested live** | Operator must execute [006_production_hardening_and_admin.sql](supabase/migrations/006_production_hardening_and_admin.sql) |
| Owner Account Bootstrap (`OWNER_SETUP.sql`) | **Blocked by operator configuration** | Operator email/UUID & MFA required in Supabase Auth -> SQL Editor |
| Live Import of 165 Questions & Publishing Tests | **Blocked by operator configuration** | Requires operator's `SUPABASE_SERVICE_ROLE_KEY` to run `import-to-supabase.mjs --with-blueprints` and approve/publish in `/admin` |
| Firefox & WebKit Browser Runs + Live Authenticated Student/Owner E2E | **Implemented but not tested live** | Only Chromium binary is installed in this environment (Playwright/Firefox/WebKit absent); execute cross-browser matrix after running `006` + `OWNER_SETUP.sql` + publishing >= 1 test |
