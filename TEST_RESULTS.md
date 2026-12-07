# Test Results Report — Mock Setu 3.0

**Latest Full Execution:** 2026-12-07 (local Node `v24.19.0`, PostgreSQL `16.15`, Google Chrome Headless CDP, Vercel Production HTTP checks).  
*All local automated tests executed cleanly (`exit code 0`) against the current repository state. External live authenticated flows against remote Supabase are explicitly separated below.*

---

## 1. Automated Suite Summary (`npm test`)

| Suite | Command | Result | Exact Scope & Verified Assertions |
| --- | --- | --- | --- |
| Question Dry-Run Validation | `node scripts/import-to-supabase.mjs --dry-run --write-report` | **165 / 165 valid** | 0 invalid, 0 duplicate IDs, 0 duplicate fingerprints, 0 missing translations, 8 blueprints (`0` blueprint errors) |
| Unit Tests (`tests/unit/core.test.mjs`) | `npm run test:unit` | **15 / 15 passed** | Rational GCD scoring, XSS/`mediaUrl` validation, bilingual `english_only` override, CBT 5-state palette + lock + skew, 5-class backend error diagnostics, absolute sitemap URLs, Google avatar sanitization, verified DB role redirect & open-redirect prevention, strict PostgREST-thenable `loadAuthSession` + `user_roles` fallback + session restore, consistent `storageKey`/storage wrapper & same-origin OAuth resolver, automatic-URL-detection `completeAuthCallback` + typed PKCE recovery/expiry errors, static `src/` hygiene scan, full 8-flow HTML email branding/anti-prefetch/XSS verification, and Supabase OTP password recovery lifecycle (strength, invalid/expired/rate limits, anti-enumeration, verified recovery session, & post-reset sign-out) |
| PostgreSQL 16 Security & RPC Suite (`supabase/tests/rls_and_rpc.test.mjs`) | `npm run test:rls` | **11 / 11 passed** | Ephemeral PG 16 cluster (`initdb`): answer-key denial, role enumeration blocked, zero `TRUNCATE`/`REFERENCES`/`TRIGGER` grants, workflow trigger blocks, `pgcrypto` in `extensions`, 5-way concurrent `finalize_attempt`, expired deadline block, guest isolation, cohort rank suppression (`<10`) & unlock (`>=10`), `PRODUCTION_FIX.sql` double-run idempotency, Migration `006` (owner protection, KPIs, CMS, mistakes), Migration `007` (auto profile/avatar trigger, learner-only role enforcement even with forged owner metadata, owner preservation) |
| Production Build & Artifact Scan | `npm run build` | **Passed (`72` artifacts)** | Sitemap generation (11 absolute `https://` URLs), Vite build (`103` modules, `sourcemap: false`), 0 key/SQL/secret leaks in `dist/` |
| HTTP Route & Asset Smoke (`tests/e2e/smoke-http.test.mjs`) | `npm run test:e2e` | **1 / 1 passed** | Compiled `dist/` SPA routes (`/`, `/exams`, `/exams/ssc-cgl`, `/test/ssc-style-practice-01`, `/admin`), `logo.webp`, and `robots.txt` return HTTP `200` |
| Real Headless Chrome E2E (`tests/e2e/browser-e2e.test.mjs`) | `npm run test:browser` | **4 / 4 passed** | Desktop & mobile logo/asset rendering, live `/custom-test` hydration, `/login` Google OAuth button + Register/Forgot Password tabs + Guest Practice, `/login?recovery=1` form, `/auth/callback` error + missing PKCE verifier cleanup + Google/reset retry buttons, `/contact`, `/admin` auth block, zero horizontal overflow across **all 6 viewports** (`360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`), mobile drawer toggle, language toggle, 0 uncaught JS errors |

---

## 2. Live Infrastructure Checks Observed

| Target Endpoint | Check Performed | Result Observed | Interpretation |
| --- | --- | --- | --- |
| `https://mock-setu-jet.vercel.app/` | HTTPS GET | `200 OK` | Live Vercel Hobby production frontend serves cleanly |
| `https://mock-setu-jet.vercel.app/sitemap.xml` | HTTPS GET | `200 OK` (`11` `https://` URLs) | Absolute canonical sitemap deployed |
| `https://mock-setu-jet.vercel.app/robots.txt` | HTTPS GET | `200 OK` (`Sitemap:` present, `/auth` disallowed) | Crawl rules & sitemap link active |
| `https://dsikcfkynxwfngaflpzy.supabase.co/auth/v1/settings` | Live Supabase Auth GET | `200 OK` (`email: true`, `google: true`, `disable_signup: false`, `mailer_autoconfirm: false`) | Google OAuth & Email signup enabled with email verification required |
| `https://dsikcfkynxwfngaflpzy.supabase.co/rest/v1/categories?select=id&limit=3` | Live Supabase REST GET (`anon` publishable key) | `200 OK` (`[{"id":"ssc"},{"id":"banking"},{"id":"railways"}]`) | Migrations `001`–`005` confirmed active for `categories` |
| `https://dsikcfkynxwfngaflpzy.supabase.co/rest/v1/public_published_tests_summary?select=test_id&limit=1` | Live Supabase REST GET (`anon` publishable key) | `200 OK` (`[]`) | `public_published_tests_summary` readable by `anon`; 0 tests published yet |

---

## 3. Feature Readiness Breakdown & Gaps Requiring Operator Execution

| Feature Area | Status | Notes |
| --- | --- | --- |
| CBT Engine, Scoring, Palette, Refresh & Offline Cache | **Implemented and tested** | Verified via unit tests + real PostgreSQL 16 RPC concurrency suite |
| Supabase Auth UI, Google OAuth (PKCE), Callback & Role Routing | **Implemented and tested locally** | Verified via unit tests, Chromium CDP UI checks, and live Supabase `auth/v1/settings` |
| Security Policies, Owner Protection, Importer & Profile Triggers (`006`, `007`) | **Implemented and tested locally** | Verified on local PostgreSQL 16 (`11/11`) |
| Production Frontend Bundle, SEO & Responsive Viewports (`360–1920px`) | **Implemented and tested** | Verified in real Headless Chromium CDP (`tests/e2e/browser-e2e.test.mjs`) |
| Migrations `006` & `007` on Live Supabase Project (`dsikcfkynxwfngaflpzy`) | **Implemented, operator execution required** | Execute `006_production_hardening_and_admin.sql` & `007_auth_profiles_and_avatars.sql` in SQL Editor |
| Live Interactive Google OAuth Sign-In & Email Verification Flow | **External OAuth callback requires manual browser test** | Configure `https://mock-setu-jet.vercel.app/auth/callback` in Supabase Redirect URLs & verify Google Console callback URI before completing interactive Google login |
| Branded Auth HTML Email Templates (8 flows) & Welcome Edge Function | **Implemented and tested locally** | Verified via `send-welcome-email.mjs --verify-all` & unit tests (`#1D4ED8`, `#FFFFFF`, `logo.png`, Go template variables, XSS escaping, Edge auth guard); live inbox delivery requires operator Custom SMTP & Dashboard template paste (`EMAIL_SETUP.md`) |
| Live Import of 165 Questions & Publishing Tests | **Blocked by operator configuration** | Requires operator's `SUPABASE_SERVICE_ROLE_KEY` to run `import-to-supabase.mjs --with-blueprints` and approve/publish in `/admin` |
| Firefox & WebKit Browser Runs + Authenticated Cross-Browser E2E | **Implemented, not executed in this environment** | Only Chromium binary is installed in this environment (Playwright/Firefox/WebKit absent); execute cross-browser matrix after applying `006`–`007` + publishing >= 1 test |
