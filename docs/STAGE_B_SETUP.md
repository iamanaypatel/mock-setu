# Mock Setu 2.0 — Stage B Public Backend Setup & Deployment Guide

> **Status:** Stage B schema, Row-Level Security (RLS), Edge Functions, and `SupabaseRepository` adapter are provided as ready-to-deploy source artifacts. **No cloud Supabase project has been provisioned or deployed from this workspace.**

## 1. Architecture Overview
- **Frontend:** Static files (`index.html`, `styles.css`, `src/`, `assets/`) hosted on any static HTTPS CDN (Cloudflare Pages, Vercel static, Netlify, GitHub Pages).
- **Database & Auth:** Supabase PostgreSQL (`supabase/migrations/001_initial_schema.sql`) + Supabase Auth (optional sign-in for synced history; signed guest tokens for guest attempts).
- **Server Logic:** Supabase Edge Functions (`start-attempt`, `submit-attempt`, `admin-import`) enforcing:
  - Server-side `now()` deadlines
  - Stripped answer keys (`correct_index`, `explanation_*`) during active attempts
  - Row-locked `FOR UPDATE` submission preventing concurrent double-scoring
  - Exact rational SQL arithmetic (`score_num / score_den`)
  - Role-based admin authorization via `public.roles` and `public.audit_logs`.

## 2. Environment Setup
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Fill in `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY`.
3. Never expose `SUPABASE_SERVICE_ROLE_KEY` in `src/` or browser HTML/JS.

## 3. Local Supabase Development Steps
1. Install the Supabase CLI and start local Docker stack:
   ```bash
   supabase init
   supabase start
   ```
2. Apply the SQL migration:
   ```bash
   supabase db reset
   ```
3. Serve Edge Functions locally:
   ```bash
   supabase functions serve --env-file .env
   ```
4. Configure frontend runtime overrides before `src/main.js` loads (e.g., via hosting-injected config script):
   ```html
   <script>
     window.MOCK_SETU_CONFIG = {
       backendMode: 'supabase',
       supabaseUrl: 'https://your-project-ref.supabase.co',
       supabaseAnonKey: 'your-public-anon-key',
       showLocalAdmin: false
     };
   </script>
   ```

## 4. Production Deployment Checklist
- Deploy migrations with `supabase db push`.
- Deploy functions with `supabase functions deploy start-attempt submit-attempt admin-import`.
- Seed `subjects`, `exams`, `exam_versions`, `questions`, `question_versions`, and `tests` via an authorized admin account listed in `public.roles`.
- Verify `PUBLIC_SHOW_LOCAL_ADMIN=false` on public hosting.
- Publish accurate Privacy Policy and Terms matching your actual data controller contact and retention schedule.
