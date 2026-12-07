# Production Launch Checklist — Mock Setu 4.0

Do **NOT** announce public learner registration until every gate below is verified complete:

## A. Code, Scalability, Content & Security (Verified Complete)
- [x] Vite production build succeeds (`npm run build`, Node `22.x`) with `sourcemap: false`, 12 absolute `https://` URLs in `public/sitemap.xml`, `og:*` Open Graph tags, `manifest.webmanifest`, `192x192` & `512x512` PNG icons, and safe static-only `sw.js`
- [x] Build hygiene scan passes (`scripts/verify-dist.mjs`: `78` artifacts verified, 0 keys, 0 `.sql`, 0 source maps, 0 `MS-0001`/`MS4-*` leaks, and `sw.js` bypass assertions)
- [x] Unit tests pass (`npm run test:unit`: `tests/unit/core.test.mjs` + `tests/unit/batches.test.mjs` validating all 165 starter items + 10 × 500 expansion batches = 5,165 bilingual questions + 8 blueprints)
- [x] PostgreSQL 16 RLS, owner protection, privilege separation, concurrency & Migrations `001`–`008` tests pass (`npm run test:rls`: 12/12 — includes keyset cursor pagination, FTS stem search, Resource CMS RBAC, study streaks, subject mastery, bookmark isolation, and targeted `mistake_revision` attempt security)
- [x] HTTP smoke test passes (`npm run test:e2e`: SPA routes, `/study`, `/pyqs`, `/current-affairs`, Open Graph tags, `manifest.webmanifest`, PNG icons, safe `sw.js`)
- [x] Real Headless Chrome CDP browser E2E passes (`npm run test:browser`: 4/4 across `360px`–`1920px` viewports)
- [x] Auth flows preserved intact (working Google OAuth PKCE, Email/Password signup & verification, 6-digit Gmail OTP recovery, identity linking, role routing)

## B. Operator Execution Required on Live Supabase (`dsikcfkynxwfngaflpzy`)
- [ ] Run incremental migration [008_mock_setu_4_scale_and_analytics.sql](supabase/migrations/008_mock_setu_4_scale_and_analytics.sql) in **Supabase SQL Editor** (plus `006`/`007` if not yet executed)
- [ ] Verify Owner account (`OWNER_SETUP.sql`) and MFA enabled
- [ ] Run live question + blueprint import locally using server-only `SUPABASE_SERVICE_ROLE_KEY`:
      `SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" SUPABASE_SERVICE_ROLE_KEY="..." node scripts/import-to-supabase.mjs --with-blueprints --write-report`
      *(and stage batches `batch-01.json`..`batch-10.json` via `--with-batches` or `--batch ...`)*
- [ ] Confirm Supabase Auth email templates from `supabase/email-templates/` and custom SMTP settings (`EMAIL_SETUP.md`)

## C. Content Review & Live E2E Acceptance Before Public Opening
- [ ] Open `/admin`: approve starter + batch items (`1. Questions & Review`), publish blueprints (`3. Test Builder & Publish`), toggle public exams (`4. Exams & Taxonomy`), and publish starter Notes/Formulas/Syllabus/Verified PYQs (`5. Resources & PYQs`)
- [ ] Run live smoke checks after publishing >= 1 test: guest CBT flow, student dashboard streaks & Chart.js accuracy chart, exact Mistake Reattempt, leaderboard cohort ranking (`>= 10` eligible learners), and PWA installability prompt on Chrome mobile/desktop
- [ ] Replace legal template operator identity details in `src/routes/staticPages.js` Privacy Policy / Terms before general public announcement
