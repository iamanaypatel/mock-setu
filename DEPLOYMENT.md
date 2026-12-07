# Deployment Guide — Mock Setu 3.0 (Supabase Free + Vercel Hobby)

> Target stack: **Supabase Free** (PostgreSQL + Auth + Edge Functions) and **Vercel Hobby** (personal, non-commercial use only). Review [Vercel Hobby terms](https://vercel.com/docs/plans/hobby) and [Supabase pricing & inactivity rules](https://supabase.com/pricing) before public launch. Inactive Supabase Free projects pause after 7 days without activity; do not use synthetic traffic to bypass platform policies.

---

## 1. Create, Repair & Migrate Supabase Project

1. Use your existing Supabase Free project (`https://dsikcfkynxwfngaflpzy.supabase.co`, or create one in `ap-south-1` Mumbai).
2. **Fastest safe option for an existing or fresh database:** run **`PRODUCTION_FIX.sql`** once in **Supabase Dashboard → SQL Editor** (or via `psql`).
   - `PRODUCTION_FIX.sql` is atomic (`BEGIN; ... COMMIT;`), idempotent (`CREATE IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS`), non-destructive (zero `DROP TABLE`, `TRUNCATE`, or `DELETE`), restores `SELECT` on `public_published_tests_summary`, hardens `get_user_role`/`has_staff_role`, removes `TRUNCATE`/`REFERENCES`/`TRIGGER` privileges, installs `pgcrypto` `extensions` schema compatibility, adds workflow bypass triggers + full CMS RPCs, and executes `NOTIFY pgrst, 'reload schema'`.
3. **Incremental migration path (`supabase/migrations/`):** apply `001` through `005` in order:
   - `supabase/migrations/001_schema_and_security.sql`
   - `supabase/migrations/002_rls_and_grants.sql`
   - `supabase/migrations/003_rpcs.sql`
   - `supabase/migrations/004_seed_taxonomy.sql`
   - `supabase/migrations/005_workflow_and_cms_rpcs.sql`

## 2. Configure Auth & Mail Delivery

1. In **Supabase Dashboard → Authentication → URL Configuration**:
   - Set **Site URL** to your Vercel deployment URL (e.g. `https://<your-app>.vercel.app`).
   - Add **Redirect URLs**:
     - `https://<your-app>.vercel.app/**`
     - `http://localhost:5173/**` (development only)
2. **Email Signup Policy**:
   - Supabase's default built-in SMTP is rate-limited for development only.
   - Before setting `VITE_ENABLE_PUBLIC_SIGNUP=true`, configure a real custom SMTP provider in **Authentication → SMTP Settings**.
   - Until custom SMTP is configured, keep `VITE_ENABLE_PUBLIC_SIGNUP=false` (the login page cleanly informs visitors and allows existing accounts & Guest Practice).
3. **Google OAuth (Optional)**:
   - Configure Client ID/Secret in **Authentication → Providers → Google** and set `VITE_ENABLE_GOOGLE_OAUTH=true` only after testing callback URLs.

## 3. Bootstrap First Owner Admin (Secure SQL)

1. Sign in once using your real personal email in Auth (or create the user in Supabase **Authentication → Users**; enable MFA on your owner account).
2. Copy your UUID from `auth.users` and run in SQL Editor (never hardcode passwords or grant roles via client UI):

```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('<YOUR_REAL_AUTH_USER_UUID>', 'owner')
ON CONFLICT (user_id) DO UPDATE SET role = 'owner';
```

## 4. Import Starter Bank into Private Review Queue

Do NOT deploy `content/private-imports/` to Vercel. Run from your local machine using your server-only `SUPABASE_SERVICE_ROLE_KEY`:

```bash
SUPABASE_URL="https://<your-ref>.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>" \
node scripts/import-to-supabase.mjs
```

All 165 starter questions import atomically via the `service_role`-only `import_question_service` RPC (no `private_assessment` PostgREST schema exposure required) into `review_status = 'pending_review'`. Optionally pass `--with-blueprints` to create draft tests/sections/mappings before reviewing and approving items in `/admin` (`publish_test`).

## 5. Deploy Edge Functions (Optional Proxy Layer)

```bash
supabase functions deploy guest-session
supabase functions deploy start-attempt
supabase functions deploy submit-attempt
supabase functions deploy admin-import
supabase functions deploy sitemap
```

Set server-only secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PUBLIC_SITE_URL`) via `supabase secrets set`.

## 6. Deploy Vite Frontend to Vercel Hobby

1. Import this repository in Vercel (`vercel.com/new`).
2. Configure Project Settings (Node `22.x` in `package.json`, build settings in `vercel.json`):
   - **Node.js Version:** `22.x` (supported on Vercel Hobby)
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variables** in Vercel (Production & Preview separately):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `VITE_SITE_URL` (`https://<your-project>.vercel.app`)
   - `VITE_ENABLE_PUBLIC_SIGNUP` (`false` until custom SMTP is configured)
   - `VITE_ENABLE_GOOGLE_OAUTH` (`false` unless configured)
   - `VITE_SUPPORT_CONTACT` (real support email/form URL)
   - **NEVER** add `SUPABASE_SERVICE_ROLE_KEY` as a `VITE_*` variable!
4. Deploy and verify:
   - Open the generated `.vercel.app` URL directly on `/`, `/exams`, `/test-series`, `/admin` (403 for non-staff), and hard-refresh each route.

## 7. Backup, Restore & Rollback

- **Database Backup**: Schedule `pg_dump` exports via GitHub Actions or Supabase Dashboard backups before schema upgrades.
- **Restore**: Run `pg_restore` / `psql` against a clean staging database first, verify `npm run test:rls`, then promote.
- **Frontend Rollback**: In Vercel Dashboard → **Deployments**, click **Promote to Production** on the last verified deployment (1-click instant rollback).
