# Production Deployment & Operations Guide — Mock Setu 3.0

**Architecture:** Vercel Hobby (Frontend Vite Static + SPA Rewrites) + Supabase Free (PostgreSQL 15/16 + Auth + RLS + `SECURITY DEFINER` RPCs) + GitHub.

> **Important Free-Tier Notice:** Configured strictly for personal/non-commercial deployment on Vercel Hobby and Supabase Free. Inactive Supabase Free projects pause after 7 days of zero activity; never run synthetic heartbeat traffic.

---

## 1. Existing Database Upgrade (Migrations 001–005 Already Executed)

**Do NOT blindly rerun migrations 001–005 on an already-migrated database.** Run **only** the incremental migrations in order:

1. Open **Supabase Dashboard → SQL Editor** (`https://dsikcfkynxwfngaflpzy.supabase.co`).
2. Paste and execute **`supabase/migrations/006_production_hardening_and_admin.sql`** (if not yet executed):
   - Adds `trg_enforce_owner_protection` (blocks non-owner admins from deleting or demoting an owner).
   - Installs `get_admin_overview_stats_cms`, `list_user_directory_cms`, `set_user_role_cms`, `bulk_transition_questions_cms`, `upsert_category_cms`, `upsert_subject_cms`, `upsert_topic_cms`, `upsert_exam_full_cms`, `get_my_mistakes`, and passage/image support.
3. Paste and execute **`supabase/migrations/007_auth_profiles_and_avatars.sql`**:
   - Adds sanitized `avatar_url` column (`http`/`https` check) on `public.profiles`.
   - Installs `private_assessment.handle_new_auth_user()` trigger on `auth.users` to auto-create student profiles, sync Google name/avatar, and assign `'learner'` role only (`ON CONFLICT DO NOTHING`, keeping existing `owner`/`admin`/`editor`/`reviewer` roles intact and ignoring OAuth/frontend role claims).
   - Executes `NOTIFY pgrst, 'reload schema';`.

*(For a brand-new empty Supabase project, execute `supabase/migrations/001` through `007` in order, or `PRODUCTION_FIX.sql` followed by `006_production_hardening_and_admin.sql` and `007_auth_profiles_and_avatars.sql`.)*

---

## 2. Bootstrap the Primary Owner Account (`OWNER_SETUP.sql`)

1. Open **Supabase Dashboard → Authentication → Users** and create/sign in with your real personal owner email and strong password (enable MFA).
2. Open **`OWNER_SETUP.sql`**, replace `<YOUR_OWNER_EMAIL>` with that exact email, and run it once in **SQL Editor**.
   - Verifies/creates your `public.profiles` row.
   - Grants `owner` inside `public.user_roles`.
   - Writes an immutable `audit_logs` entry (`bootstrap_owner`).
3. Confirm sign-in works at `https://mock-setu-jet.vercel.app/login` and `/admin` opens the Owner Dashboard (`0. Overview`, `5. Users & Roles`).

---

## 3. Import the 165 Questions & Draft Blueprints Securely

Run locally using your server-only `SUPABASE_SERVICE_ROLE_KEY` (never expose it in `.env.local` as `VITE_*` or push to GitHub):

```bash
# Step A: Verify dry-run validation metrics locally
node scripts/import-to-supabase.mjs --dry-run --write-report

# Step B: Execute live atomic import into private_assessment + pending_review queue
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --write-report
```

---

## 4. Review, Approve & Publish Tests

1. Sign in as Owner at `https://mock-setu-jet.vercel.app/admin`.
2. Open **1. Questions & Review**:
   - Inspect questions, stems, Hindi translations, and explanations.
   - Select reviewed items and click **Bulk Approve** (`transition_question_status`).
3. Open **3. Test Builder & Publish**:
   - Inspect imported draft blueprints (`ssc-style-practice-01`, `rrb-ntpc-style-practice-01`, `quant-sectional-01`, `reasoning-sectional-01`, `ga-sectional-01`, `english-sectional-01`, `home-science-mini-01`, `general-science-mini-01`) or create custom tests.
   - Click **Verify Quotas & Publish Test** (`publish_test` RPC verifies exact section quotas and `approved`/`published` status on every question).
   - Alternatively, from CLI: `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/manage-tests.mjs publish --slug <slug>`.
4. Open **4. Exams & Taxonomy** and mark exams public (`is_public = true`) after verifying exam patterns/sources.

---

## 5. Authentication, Google OAuth (PKCE) & Email Configuration

1. In **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `https://mock-setu-jet.vercel.app`
   - **Redirect URLs (add all four exact entries):**
     - `https://mock-setu-jet.vercel.app/auth/callback`
     - `https://mock-setu-jet.vercel.app/**`
     - `http://localhost:5173/auth/callback` (local dev)
     - `http://localhost:5173/**` (local dev)
2. In **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs**:
   - Ensure **Authorized redirect URIs** includes `https://dsikcfkynxwfngaflpzy.supabase.co/auth/v1/callback`.
   - Store the Google Client ID and Client Secret **only** inside **Supabase Dashboard → Authentication → Providers → Google** (never expose Client Secret in frontend files or Vercel env).
3. With `VITE_ENABLE_PUBLIC_SIGNUP=true` and `VITE_ENABLE_GOOGLE_OAUTH=true` active on Vercel:
   - New Email & Google signups automatically create `public.profiles` and assign `'learner'` via Migration `007`.
   - Students can link Google to an existing email account from `/dashboard` (`Link Google Account`) cleanly without duplicate accounts.
   - Always sign in via canonical `https://mock-setu-jet.vercel.app` (or `http://localhost:5173` locally) because browser `localStorage` isolates PKCE verifiers strictly by origin; avoid starting OAuth on temporary `*.vercel.app` preview subdomains unless that preview origin is also added to Supabase Redirect URLs.
   - Configure a custom transactional SMTP provider under **Authentication → SMTP Settings** (Resend, AWS SES, Postmark, Brevo, etc.) and upload all 8 branded templates from `supabase/email-templates/` using [`EMAIL_SETUP.md`](EMAIL_SETUP.md) before large-scale public traffic so verification and password-reset emails do not hit Supabase's default hourly rate cap.

---

## 6. Vercel Hobby Deployment Configuration

- **Framework Preset:** `Vite`
- **Node.js Version:** `22.x` (pinned in `package.json` `"engines": { "node": "22.x" }`)
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Configured Public Environment Variables:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL`, `VITE_ENABLE_PUBLIC_SIGNUP`, `VITE_ENABLE_GOOGLE_OAUTH`, `VITE_SUPPORT_CONTACT`

---

## 7. Backup & Rollback Strategy

1. **Before Any Migration:** Take a logical dump using `pg_dump` (via direct Postgres connection string or Supabase Dashboard daily backup):
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --file="backup_$(date +%Y%m%d_%H%M).dump"
   ```
2. **Rollback Schema Issues:** Restore into a clean staging branch first (`pg_restore`) and run `npm run test:rls`. Because `001`–`007` never drop or truncate user tables, schema fixes can also be rolled forward cleanly via `008_*.sql`.
3. **Frontend Instant Rollback:** In Vercel Dashboard → **Deployments**, click **Promote to Production** on any prior verified deployment.
