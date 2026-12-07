# Production Launch Checklist — Mock Setu 3.0

Do **NOT** announce or open Mock Setu for public learners until every item below is checked and verified:

## A. Code, Security & Build Gates (Verified Locally After Final Edit)
- [x] Vite production build & sitemap generation succeed (`npm run build`, Node `22.x` engine configured) with `sourcemap: false` and absolute `https://` `sitemap.xml` / `robots.txt`
- [x] `dist/` scan passes (`scripts/verify-dist.mjs`): 72 production artifacts checked, 0 answer keys, 0 secrets, 0 private imports, 0 `.sql` files, 0 source maps
- [x] Unit tests pass (`npm run test:unit`: 6/6) covering rational scoring, validation, bilingual policy, CBT engine, backend diagnostics, and sitemap URLs
- [x] Local PostgreSQL 16 RLS, privilege separation, workflow bypass triggers, CMS test builder RPCs, leaderboard unlock (`>= 10`), and idempotent `PRODUCTION_FIX.sql` re-run pass (`npm run test:rls`: 9/9)
- [x] Production `vite preview` HTTP smoke test passes (`npm run test:e2e`: 1/1)
- [x] Real Headless Chrome CDP browser E2E test passes (`npm run test:browser`: 4/4) across desktop (`1440x900`) and mobile (`360x780`)

## B. External Infrastructure & Owner Configuration (Required Before Launch)
- [ ] Run `PRODUCTION_FIX.sql` (or `supabase/migrations/001..005` in order) inside **Supabase Dashboard → SQL Editor** on project `dsikcfkynxwfngaflpzy`
- [ ] Configure Supabase Auth Site URL & Redirect URLs (`https://mock-setu-jet.vercel.app/**`)
- [ ] Bootstrap real Owner UUID in `public.user_roles` and enable MFA on owner/admin/reviewer accounts
- [ ] Import starter bank (`SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-to-supabase.mjs --with-blueprints`)
- [ ] Optional: Deploy Supabase Edge Functions (`guest-session`, `start-attempt`, `submit-attempt`, `admin-import`, `sitemap`)
- [ ] Configure production custom SMTP in Supabase Auth before enabling `VITE_ENABLE_PUBLIC_SIGNUP=true`
- [x] Configure Vercel Hobby environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL`, `VITE_ENABLE_PUBLIC_SIGNUP`, `VITE_ENABLE_GOOGLE_OAUTH`, `VITE_SUPPORT_CONTACT`) and deploy live build
- [ ] Run end-to-end authenticated user test against the live deployed `.vercel.app` + migrated Supabase project (signup/login, guest attempt, two-user RLS isolation, CMS approve/publish flow, shared link)

## C. Content & Legal Gates (Required Before Launch)
- [ ] Human-review starter questions + expand to >= 2 full-length reviewed papers + >= 6 sectional tests for initial launch exam(s)
- [ ] Verify official exam notification URLs/dates in `exam_versions` for every public exam
- [ ] Replace draft Privacy Policy & Terms operator placeholders with real controller/contact identity and complete legal review
