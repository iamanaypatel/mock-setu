# Test Results Report — Mock Setu 4.0

**Latest Full Execution:** 2026-12-07 (local Node `v24.19.0`, PostgreSQL `16.15`, Google Chrome Headless CDP, Vercel Production HTTP probes).  
*All local automated tests executed cleanly (`exit code 0`) against the current Mock Setu 4.0 repository state. External live authenticated operations against remote Supabase requiring operator keys/review are explicitly separated below.*

---

## 1. Automated Suite Summary (`npm run import:dry-run && npm test`)

| Suite | Command | Result | Exact Scope & Verified Assertions |
| --- | --- | --- | --- |
| Question Dry-Run Validation (Starter + Expansion) | `npm run import:dry-run` (`node scripts/import-to-supabase.mjs --dry-run --with-batches --write-report`) | **5,165 / 5,165 valid** | 165 starter + 10 × 500 expansion batches (`5,000`), `0` invalid, `0` duplicate IDs, `0` duplicate stem+options fingerprints, `0` missing Hindi translations, `8` test blueprints (`0` errors) |
| Unit Tests (`tests/unit/*.test.mjs`) | `npm run test:unit` | **18 / 18 passed** | `core.test.mjs` (15 items: GCD fractions, XSS/media validation, `english_only` bilingual policy, CBT 5-state palette & skew/lock, diagnostics, sitemap URLs, Google avatar/PKCE/OTP recovery, static source hygiene, 8 email templates) + `batches.test.mjs` (1 blueprint audit) + `expansion-and-pwa.test.mjs` (2 items: 5,000-question batch audit + PWA manifest & safe `sw.js` exclusions) |
| PostgreSQL 16 Security & RPC Suite (`supabase/tests/rls_and_rpc.test.mjs`) | `npm run test:rls` | **12 / 12 passed** | Ephemeral PG 16 cluster (`initdb`): Migrations `001`–`008` idempotent apply; answer-key isolation; role enumeration blocks; zero `TRUNCATE`/`REFERENCES`/`TRIGGER` grants; owner protection; 5-way `finalize_attempt` race test; cohort rank suppression (`<10`) & unlock (`>=10`); Migration `008` scale indexes, keyset pagination, FTS search, Resource CMS RBAC, study streaks, subject accuracy, bookmark privacy & targeted `mistake_revision` (`UNPUB-M8-1` excluded) |
| Production Build & Artifact Scan | `npm run build` | **Passed (`78` artifacts)** | Sitemap generation (`12` absolute `https://` URLs), Vite build (`105` modules, `sourcemap: false`), 0 secret/SQL leaks, 0 `MS-0001`/`MS4-*` leaks, PWA icons (`192x192`, `512x512`), `manifest.webmanifest`, Open Graph meta tags & `sw.js` bypass assertions |
| HTTP Route & Asset Smoke (`tests/e2e/smoke-http.test.mjs`) | `npm run test:e2e` | **1 / 1 passed** | Compiled `dist/` SPA routes (`/`, `/exams`, `/exams/ssc-cgl`, `/test/ssc-style-practice-01`, `/study`, `/pyqs`, `/current-affairs`, `/admin`), Open Graph tags, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`, safe `sw.js`, `logo.webp`, and `robots.txt` return HTTP `200` |
| Real Headless Chrome E2E (`tests/e2e/browser-e2e.test.mjs`) | `npm run test:browser` | **4 / 4 passed** | Desktop & mobile logo/asset rendering, `/custom-test` query/topic hydration, `/study` (`Formula Sheets`, `Exam Syllabus`), `/test-series` (`Full-Length Mocks`, `Sectional`), PWA `manifest` & `og:title` verification, `/login` + `/login?recovery=1` + `/auth/callback` recovery/cleanup checks, `/contact`, `/admin` auth block, zero horizontal overflow across all 6 viewports (`360px`–`1920px`), mobile drawer & language switch, 0 uncaught JS errors |

---

## 2. Feature Readiness & Remaining External Operator Actions

| Feature Area | Status | Notes |
| --- | --- | --- |
| Migration `008` (100k+ scale indexes, keyset CMS search, Resource CMS, analytics & targeted mistake revision) | **Implemented and tested locally** | Verified on PG 16 (`12/12`); **operator must execute `008_mock_setu_4_scale_and_analytics.sql` in live Supabase SQL Editor** (after `006`/`007` if pending) |
| Starter 165 Questions, 8 Blueprints & 5,000 Bilingual Batches | **Validated locally** | Verified via `import:dry-run` (`5,165` valid) & unit suites; **live DB import requires operator `SUPABASE_SERVICE_ROLE_KEY`** |
| Publishing Tests, Exams & Study/Formula/Syllabus/PYQ Resources | **Implemented in `/admin` CMS & CLI** | Live `public_published_tests_summary` currently returns `[]` until operator imports content, approves in `/admin`, & calls `publish_test` |
| Safe Installable PWA (`manifest.webmanifest`, `sw.js`, PNG icons), Open Graph & SEO | **Implemented and tested** | Ready for live Vercel production deployment |
| Firefox & WebKit Browser Runs + Authenticated Post-Publish E2E | **Not executed locally** | Chromium binary only in local environment; run manual/CI Firefox/Safari verification & live authenticated smoke once operator publishes initial tests |
