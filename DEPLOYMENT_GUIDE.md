# Mock Setu 4.0 — Phase 1 Production Deployment Guide

Follow these steps in order so existing authentication, custom Gmail SMTP, OAuth PKCE, and learner attempts stay uninterrupted:

## Step 1: Database Migrations `009` & `010` (Supabase SQL Editor)
1. Open your production Supabase Dashboard -> **SQL Editor**.
2. Execute [supabase/migrations/009_enterprise_admin_panel.sql](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/009_enterprise_admin_panel.sql) and then [supabase/migrations/010_phase2_content_architecture.sql](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/010_phase2_content_architecture.sql) cleanly. (Both are strictly incremental & idempotent; never run `DROP` on existing content/user tables.)
3. Confirm Storage bucket `study-materials` exists under **Storage** (5 MB cap, PDF/PNG/JPEG/WEBP allowed).
4. Verify your own owner role remains active in `public.user_roles`.

## Step 2: Frontend Deployment (`https://mock-setu-jet.vercel.app`)
Vercel Hobby auto-deploys from `main` or manually via:
```bash
npx -y vercel deploy --prod --yes
```
Ensure environment variables remain set in Vercel Project Settings:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_ENABLE_GOOGLE_OAUTH=true`
- `VITE_ENABLE_PUBLIC_SIGNUP=true`

## Step 3: Optional CLI Bulk Question Bank & Blueprint Ingestion
To ingest the validated 165 starter + 10,000 batch questions across all 9 subjects and draft Full/Sectional/Topic blueprints (`pending_review` / `draft`):
```bash
export SUPABASE_URL="https://<your-project>.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
node scripts/import-to-supabase.mjs --with-batches --with-all-blueprints --write-report
```
(Or upload JSON/CSV/XLSX directly inside `/admin` -> **Bulk Import**.)

## Step 4: Post-Deploy Verification Checklist
1. Visit `https://mock-setu-jet.vercel.app/` -> confirm homepage renders categories/tests with zero errors.
2. Sign in with Google OAuth / Email+Password as Owner/Admin and navigate to `/admin`.
3. Verify **Dashboard**, **Exams & Taxonomy**, **Question Bank**, **Mock Test Builder**, **Students & Roles**, **Announcements & Website Settings**, **Reporting Analytics**, and **Audit Logs & Export** load live database state cleanly.
4. Publish/toggle a homepage announcement or featured test and confirm live updates appear cleanly on `/` without logging any console errors.
