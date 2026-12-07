# Production Launch Checklist — Mock Setu 3.0

Do **NOT** announce public learner registration until every gate below is verified complete:

## A. Code, Security, Build & Local Verification (Verified Complete)
- [x] Vite production build succeeds (`npm run build`, Node `22.x`) with `sourcemap: false`, 11 absolute `https://` URLs in `public/sitemap.xml`, and `Sitemap:` in `public/robots.txt`
- [x] Build hygiene scan passes (`scripts/verify-dist.mjs`: 72 artifacts verified, 0 keys, 0 `.sql`, 0 secrets, 0 source maps)
- [x] Unit tests pass (`npm run test:unit`: 15/15 — includes Google avatar sanitization, verified-DB-role redirect/open-redirect protection, strict PostgREST thenables + session restoration, consistent persistent `storageKey`, same-origin OAuth resolution, automatic PKCE callback strategy + typed error recovery, full Email OTP password recovery lifecycle with invalid/expired/rate/enumeration/session checks, 8-template verification, and static source hygiene check)
- [x] Ephemeral PostgreSQL 16 RLS, owner protection, privilege separation, concurrency & Migrations `006`–`007` tests pass (`npm run test:rls`: 11/11)
- [x] HTTP smoke test passes (`npm run test:e2e`: 1/1)
- [x] Headless Chrome CDP browser E2E passes across 6 viewports (`360px, 390px, 768px, 1024px, 1440px, 1920px`) plus `/login` Google OAuth/Register/Email-OTP Reset/Show-Hide-Password/Strength-Meter/Reset-Success, Hindi `360px` auth view, & `/auth/callback` recovery checks (`npm run test:browser`: 4/4)
- [x] 165-question starter bank audited (`MS-0001`–`MS-0165`) and validated (`QUESTION_IMPORT_REPORT.md`: 165 valid, 0 invalid, 0 missing Hindi translations)
- [x] Supabase Auth PKCE integration completed (`Continue with Google`, email registration/verification/resend, password reset/recovery, identity linking, Google name/avatar header/profile UI, verified role redirects) with `VITE_ENABLE_GOOGLE_OAUTH=true` & `VITE_ENABLE_PUBLIC_SIGNUP=true`
- [x] Branded HTML authentication emails (`supabase/email-templates/`, 8 flows) + PNG brand logos (`public/assets/logo.png`) + authorized backend `welcome-email` Edge Function + `EMAIL_SETUP.md` guide verified against `#1D4ED8`, `#FFFFFF`, mobile responsiveness & XSS escaping

## B. Operator Execution Required on Live Supabase (`dsikcfkynxwfngaflpzy`)
- [ ] Run incremental migration [006_production_hardening_and_admin.sql](supabase/migrations/006_production_hardening_and_admin.sql) in **Supabase SQL Editor** (if not yet executed)
- [ ] Run incremental migration [007_auth_profiles_and_avatars.sql](supabase/migrations/007_auth_profiles_and_avatars.sql) in **Supabase SQL Editor** (installs auto-profile + Google avatar + default `'learner'` trigger without overwriting owner/staff roles)
- [ ] Create real Owner user in Supabase Auth (with MFA) and execute [OWNER_SETUP.sql](OWNER_SETUP.sql)
- [ ] Configure Supabase Auth **Site URL** (`https://mock-setu-jet.vercel.app`) & **Redirect URLs** (`https://mock-setu-jet.vercel.app/auth/callback`, `https://mock-setu-jet.vercel.app/**`), and verify Google Cloud OAuth Authorized Redirect URI (`https://dsikcfkynxwfngaflpzy.supabase.co/auth/v1/callback`)
- [ ] Run private question + blueprint import locally using `SUPABASE_SERVICE_ROLE_KEY`:
      `SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" SUPABASE_SERVICE_ROLE_KEY="..." node scripts/import-to-supabase.mjs --with-blueprints --write-report`
- [ ] Upload all 8 templates from `supabase/email-templates/` into **Supabase Dashboard → Authentication → Email Templates / Notifications**, configure Custom SMTP (`Mock Setu`), disable link tracking, and deploy `supabase/functions/welcome-email` ([EMAIL_SETUP.md](EMAIL_SETUP.md))
- [ ] Configure custom transactional SMTP provider under **Authentication → SMTP Settings** for high-volume email verification & password resets

## C. Content Review & Live E2E Acceptance Before Public Opening
- [ ] Approve imported questions inside `https://mock-setu-jet.vercel.app/admin` and publish initial tests via `publish_test`
- [ ] Mark reviewed exams public (`is_public = true`) and verify official source URLs/dates in `exam_versions`
- [ ] Run live authenticated end-to-end verification (owner login, `/admin` panel, Continue with Google OAuth, student signup + email confirmation, identity linking, guest CBT submission, refresh recovery, score/review isolation) and cross-browser Firefox/WebKit check
- [ ] Replace legal template operator identity details in Privacy Policy / Terms if launching formally to minors or general public
