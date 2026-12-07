# Production Deployment & Operations Guide — Mock Setu 4.0

**Architecture:** Vercel Hobby (Frontend Vite Static + Safe PWA + SPA Rewrites) + Supabase Free (PostgreSQL 15/16 + Auth + RLS + `SECURITY DEFINER` RPCs) + GitHub.

> **Important Free-Tier Notice:** Configured strictly for personal/non-commercial deployment on Vercel Hobby and Supabase Free. Inactive Supabase Free projects pause after 7 days of zero activity; never run synthetic heartbeat traffic.

---

## 1. Existing Database Upgrade (Non-Destructive Incremental Migrations)

**Do NOT rerun migrations 001–005 on your existing migrated database.** Run only any incremental migrations not yet applied, in order, inside **Supabase Dashboard → SQL Editor** (`https://dsikcfkynxwfngaflpzy.supabase.co`):

1. **`supabase/migrations/006_production_hardening_and_admin.sql`** (if not yet executed): Owner protection, admin KPIs, taxonomy/exam pattern CMS, mistake notebook.
2. **`supabase/migrations/007_auth_profiles_and_avatars.sql`** (if not yet executed): Auto student profile + sanitized Google avatar + `'learner'` default role trigger.
3. **`supabase/migrations/008_mock_setu_4_scale_and_analytics.sql`** (**New in 4.0**):
   - Installs composite & GIN full-text indexes for **100,000+ question scalability** (`idx_questions_cms_keyset`, `idx_question_versions_fts`, etc.).
   - Installs keyset-paginated `list_questions_paginated_cms` (zero `OFFSET` scans), full bilingual resource CMS (`upsert_resource_cms`, `list_resources_cms`), enriched `list_user_directory_cms`, student streak/subject-mastery/bookmark analytics (`get_student_dashboard_analytics`), and targeted `questionIds` / `topic` filtering in `start_attempt`.
   - Preserves all existing data, OAuth sessions, 6-digit Email OTP settings, roles, and answer-key isolation.

*(Note: For a brand-new empty PostgreSQL/Supabase instance, **`supabase/ALL_IN_ONE_SETUP.sql`** contains consolidated setup for migrations `001` through `008` cleanly.)*

---

## 2. Import Starter 165 Questions, Blueprints & Optional 5,000-Question Batches

Run locally using your server-only `SUPABASE_SERVICE_ROLE_KEY` (never expose it in `VITE_*` client variables or commit secrets):

```bash
# Step A: Verify dry-run validation metrics locally (validates starter 165 + 5,000 batches)
npm run import:dry-run

# Step B: Import the validated 165 starter bank + 8 draft test blueprints
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --write-report

# Step C (Staged Expansion): Import 500-item bilingual batches (pending_review queue)
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --batch content/private-imports/batches/batch-01.json

# Or import all 10 batches (5,000 items) at once into pending_review:
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --with-batches --write-report
```

---

## 3. Admin Review, Resource Publishing & Test Publication

1. Sign in as Owner/Reviewer at `https://mock-setu-jet.vercel.app/admin`.
2. **Tab `1. Questions & Review`:** Search by ID, topic, or English/Hindi stem keywords, filter by pool/difficulty/status across 100k+ scale, inspect bilingual translations/explanations, and click **Approve** or **Bulk Approve**.
3. **Tab `3. Test Builder & Publish`:** Open imported draft blueprints (`ssc-style-practice-01`, `rrb-ntpc-style-practice-01`, sectional & mini sets) or build new full-length/sectional/topic/PYQ tests -> **Verify Quotas & Publish Test** (`publish_test`).
4. **Tab `4. Exams & Taxonomy`:** Verify official source URLs/dates on `exam_versions` and toggle `Make Public` on ready exams.
5. **Tab `5. Resources & PYQs`:** Create, edit, and publish bilingual Study Notes, Formula Sheets, Exam Syllabi, Verified PYQs (with official `source_url` & `fact_checked_at`), and Current Affairs.
6. **Tab `6. Users & Roles`:** Review learner mock counts & accuracy metrics alongside staff/owner role controls.

---

## 4. Authentication, Custom Gmail SMTP & 6-Digit Email OTP

- Preserve existing working Google OAuth PKCE settings (`https://mock-setu-jet.vercel.app/auth/callback`), custom Gmail SMTP sender (`Mock Setu`), 6-digit OTP recovery (`VITE_SUPABASE_OTP_LENGTH=6`), and branded templates in `supabase/email-templates/` (upload via **Supabase Dashboard → Authentication → Email Templates**, using `{{ .Token }}` OTP inside `reset_password.html`). Details in [`EMAIL_SETUP.md`](EMAIL_SETUP.md).

---

## 5. Vercel Hobby Deployment & Safe PWA Headers

- **Framework:** `Vite` (`outputDirectory: "dist"`, `buildCommand: "npm run build"`, Node `22.x`).
- **PWA Safety (`vercel.json` + `public/sw.js`):** `/manifest.webmanifest` and `/sw.js` are excluded from SPA HTML rewrites; `/sw.js` carries `Cache-Control: no-cache, no-store, must-revalidate` and strictly caches only static `/assets/*` while bypassing `/admin`, `/dashboard`, `/attempt`, `/results`, `/auth/`, and `/rest/`.
