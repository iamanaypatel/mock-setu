# Production Launch Checklist — Mock Setu 3.0

Do **NOT** announce or open Mock Setu for public learners until every item below is checked and verified:

## A. Code, Security & Build Gates (Verified Locally)
- [x] Vite production build succeeds (`npm run build`) with `sourcemap: false`
- [x] `dist/` scan passes (`scripts/verify-dist.mjs`): 0 answer keys, 0 secrets, 0 private imports, 0 `.sql` files
- [x] Unit tests pass (`npm run test:unit`: 4/4)
- [x] Local PostgreSQL 16 RLS, role isolation, deadline, section lock, concurrency & rational math tests pass (`npm run test:rls`: 6/6)
- [x] Production `vite preview` SPA route & asset smoke test passes (`npm run test:e2e`: 1/1)

## B. External Infrastructure & Owner Configuration (Required Before Launch)
- [ ] Create live Supabase Free project and apply `supabase/migrations/001..004`
- [ ] Deploy Supabase Edge Functions (`guest-session`, `start-attempt`, `submit-attempt`, `admin-import`, `sitemap`)
- [ ] Bootstrap real Owner UUID in `public.user_roles` and enable MFA on owner/admin/reviewer accounts
- [ ] Configure production custom SMTP in Supabase Auth (or keep `VITE_ENABLE_PUBLIC_SIGNUP=false`) and set redirect URLs
- [ ] Configure Vercel Hobby environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL`, `VITE_SUPPORT_CONTACT`) and deploy
- [ ] Run cross-browser E2E smoke test against the live deployed `.vercel.app` + live Supabase project (signup/login, guest attempt, two-user RLS isolation, share link in incognito)

## C. Content & Legal Gates (Required Before Launch)
- [ ] Import and human-review starter questions + expand to >= 2 full-length reviewed papers + >= 6 sectional tests for initial launch exam(s) (e.g., SSC CGL Tier 1, RRB NTPC CBT 1, UP TGT Home Science)
- [ ] Verify official exam notification URLs/dates in `exam_versions` for every public exam
- [ ] Replace draft Privacy Policy & Terms operator placeholders with real controller/contact identity and complete legal review
