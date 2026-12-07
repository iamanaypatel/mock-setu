# Production Launch Checklist — Mock Setu 3.0

Do **NOT** announce public learner registration until every gate below is verified complete:

## A. Code, Security, Build & Local Verification (Verified Complete)
- [x] Vite production build succeeds (`npm run build`, Node `22.x`) with `sourcemap: false`, 11 absolute `https://` URLs in `public/sitemap.xml`, and `Sitemap:` in `public/robots.txt`
- [x] Build hygiene scan passes (`scripts/verify-dist.mjs`: 72 artifacts verified, 0 keys, 0 `.sql`, 0 secrets, 0 source maps)
- [x] Unit tests pass (`npm run test:unit`: 7/7)
- [x] Ephemeral PostgreSQL 16 RLS, owner protection, privilege separation, concurrency & Migration `006` tests pass (`npm run test:rls`: 10/10)
- [x] HTTP smoke test passes (`npm run test:e2e`: 1/1)
- [x] Headless Chrome CDP browser E2E passes across 6 viewports (`360px, 390px, 768px, 1024px, 1440px, 1920px`) (`npm run test:browser`: 4/4)
- [x] 165-question starter bank audited (`MS-0001`–`MS-0165`) and validated (`QUESTION_IMPORT_REPORT.md`: 165 valid, 0 invalid, 0 missing Hindi translations)
- [x] Production deployment active on Vercel Hobby (`https://mock-setu-jet.vercel.app`, Node `22.x`)

## B. Operator Execution Required on Live Supabase (`dsikcfkynxwfngaflpzy`)
- [ ] Run incremental migration [006_production_hardening_and_admin.sql](supabase/migrations/006_production_hardening_and_admin.sql) in **Supabase SQL Editor**
- [ ] Create real Owner user in Supabase Auth (with MFA) and execute [OWNER_SETUP.sql](OWNER_SETUP.sql)
- [ ] Configure Supabase Auth **Site URL** (`https://mock-setu-jet.vercel.app`) & **Redirect URLs** (`https://mock-setu-jet.vercel.app/**`)
- [ ] Run private question + blueprint import locally using `SUPABASE_SERVICE_ROLE_KEY`:
      `SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" SUPABASE_SERVICE_ROLE_KEY="..." node scripts/import-to-supabase.mjs --with-blueprints --write-report`
- [ ] Configure custom transactional SMTP provider before changing `VITE_ENABLE_PUBLIC_SIGNUP=true`

## C. Content Review & Live E2E Acceptance Before Public Opening
- [ ] Approve imported questions inside `https://mock-setu-jet.vercel.app/admin` and publish initial tests via `publish_test`
- [ ] Mark reviewed exams public (`is_public = true`) and verify official source URLs/dates in `exam_versions`
- [ ] Run live authenticated end-to-end verification (owner login, admin panel, student signup/login, guest CBT submission, refresh recovery, score/review isolation, cross-device test URL) and cross-browser Firefox/WebKit check
- [ ] Replace legal template operator identity details in Privacy Policy / Terms if launching formally to minors or general public
