# Mock Setu 4.0 — Milestone 2A Deployment & Operator Execution Guide

Follow these steps strictly in order to synchronize the live Supabase project (`dsikcfkynxwfngaflpzy`) and Vercel frontend (`https://mock-setu-jet.vercel.app`) without altering working authentication, OAuth, Gmail SMTP, or existing owner/student records.

---

## Step 1 — Synchronize Live Supabase Database (Operator Action in SQL Editor)

1. Open **Supabase Dashboard -> Project `dsikcfkynxwfngaflpzy` -> SQL Editor**.
2. Paste and execute the entire contents of **[`supabase/PENDING_MIGRATIONS.sql`](supabase/PENDING_MIGRATIONS.sql)**.
   - Applies missing `008` scale indexes, `list_resources_cms()`, `get_student_dashboard_analytics()`
   - Guarantees `get_admin_dashboard_analytics_cms(int, date, date)` and `bulk_transition_questions_cms(text[], text, text)` grants
   - Applies complete `010` Phase 2 content architecture (9 subjects, 7 categories, 30 exams, 48 topics, PYQ/pedagogy columns, `import_batches`, `map_questions_to_exam_cms`, `record_import_batch_cms`, `count_custom_practice_pool`, upgraded `start_attempt`, `upsert_*` RPCs)
   - Runs `NOTIFY pgrst, 'reload schema';` at the end.
3. Paste and execute **[`supabase/verification/phase_2a_verify.sql`](supabase/verification/phase_2a_verify.sql)** (read-only) and confirm:
   - All **31** expected tables return `exists_in_db = t` and all `public.*` tables have `rls_enabled = t`
   - All **25** columns and **13** indexes return `exists_in_db = t`
   - All **54** RPCs return `exists_in_db = t` with expected `anon_exec` / `auth_exec` / `service_exec` privileges
   - Taxonomy counts show `categories = 7`, `subjects = 9`, `exams = 30`, `topics = 48` (plus any custom rows you already added).

---

## Step 2 — Deploy Updated Frontend Bundle to Vercel

Ensure [`vercel.json`](vercel.json) and environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL`, `VITE_ENABLE_GOOGLE_OAUTH=true`, `VITE_ENABLE_PUBLIC_SIGNUP=true`) remain intact, then push `main` / deploy the built frontend so the Admin fixes (`adminDashboardSection.js`, `adminView.js`, `adminQuestionsSection.js`, `adminTestsSection.js`, `adminTaxonomySection.js`, `adminGovernanceSection.js`) go live:

```bash
git push origin main
# (or if deploying manually via Vercel CLI)
# npx vercel --prod
```

---

## Step 3 — Import the 165 Starter Questions & 8 Practice Drafts (Milestone 2A Scope Only)

Run **only** the starter 165-question bank + 8 starter blueprints first (do **not** pass `--with-batches` until Phase 2B review begins):

```bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --write-report
```

Expected initial import result:
- `165` starter questions created in `pending_review` (`quant: 30`, `reasoning: 30`, `english: 25`, `ga: 40`, `science: 20`, `home_science: 20`)
- `8` practice test blueprints synced in `status = 'draft'` (`ssc-style-practice-01`, `rrb-ntpc-style-practice-01`, `home-science-mini-01`, `general-science-mini-01`, `quant-sectional-01`, `reasoning-sectional-01`, `ga-sectional-01`, `english-sectional-01`).

---

## Step 4 — Post-Deployment Functional Verification Checklist

1. Sign in as **Owner/Admin** on `https://mock-setu-jet.vercel.app/admin`:
   - Confirm **Administration Dashboard** loads live KPI cards, charts, date filters (`Today` / `7 Days` / `30 Days`), and notification bell with **zero** `PGRST202` errors.
   - Open **Study Materials** (`list_resources_cms`) and confirm no schema error.
   - Open **Review Queue** -> inspect starter questions -> approve sample items cleanly; test bulk selection -> **Submit for Review / Bulk Approve** (`bulk_transition_questions_cms`).
   - Open **Exams & Taxonomy** -> create/verify pattern versions -> open **Mock Test Builder** -> publish an approved starter draft test (e.g. `home-science-mini-01` after approving `MS-0146..MS-0165` and marking `up_tgt_home_science` public if desired).
2. Sign in as **Student / Guest** and complete a full CBT attempt end-to-end:
   - Start test -> answer/clear/mark for review -> switch EN/HI -> reload browser to confirm recovery -> submit -> verify server score, explanations, bookmarks, mistakes notebook, and study streaks.
3. Verify Auth regression:
   - Google OAuth PKCE sign-in, Email/Password sign-in, new user registration (`learner` role only), Email verification, Forgot Password 6-digit OTP reset, Session persistence, and Logout.
