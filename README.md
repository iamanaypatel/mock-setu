# Mock Setu 3.0

**Mock Setu** is an independent, bilingual (English / हिंदी) Indian competitive-exam Computer-Based Test (CBT) practice platform built with Vite, modular Vanilla ES Modules, Supabase PostgreSQL (RLS + restricted `private_assessment` schema + atomic RPCs), and Supabase Auth.

- **Live Frontend:** [https://mock-setu-jet.vercel.app](https://mock-setu-jet.vercel.app)
- **Target Hosting:** Vercel Hobby (Node `22.x`, non-commercial personal launch) + Supabase Free

> **Honest Launch Status:** All source code, security policies, `006` incremental hardening, real PostgreSQL 16 security tests (`10/10`), headless Chromium 6-viewport browser E2E (`4/4`), build artifact checks (`72` artifacts), and Vercel production deployment are verified complete. Final public launch requires executing [006_production_hardening_and_admin.sql](supabase/migrations/006_production_hardening_and_admin.sql) and [OWNER_SETUP.sql](OWNER_SETUP.sql) in your Supabase SQL Editor, running the private importer with `SUPABASE_SERVICE_ROLE_KEY`, approving questions in `/admin`, and publishing your initial tests.

---

## Architecture & Key Features

- **Protected Assessment Storage (`supabase/migrations/001`–`006`)**:
  - `private_assessment.answer_keys` has zero direct `anon`/`authenticated` privileges.
  - Hardened `SECURITY DEFINER` RPCs enforce server deadlines (`save_responses`), sectional locks, `FOR UPDATE` row-locked exact rational GCD scoring (`finalize_attempt`), option permutation remapping (`get_review`), minimum cohort rank suppression (`< 10`, `get_rank`), and owner demotion protection (`trg_enforce_owner_protection`).
- **Admin CMS (`/admin`)**:
  - Real PostgreSQL dashboard KPIs (`get_admin_overview_stats_cms`), question authoring with optional comprehension passages, validated `mediaUrl` images & `$KaTeX$` math, bulk review transitions (`bulk_transition_questions_cms`), CSV/JSON dry-run import, full test & section builder (`upsert_test_cms`, `save_test_sections_cms`, `set_test_question_mapping_cms`, `publish_test`), category/subject/topic/exam pattern editor, role directory (`list_user_directory_cms`, `set_user_role_cms`), issue resolution, and immutable audit logs.
- **Learner Experience (`/`, `/exams`, `/test/:slug`, `/custom-test`, `/attempt/:id`, `/results/:id`, `/dashboard`, `/mistakes`, `/profile`)**:
  - Verified login + password recovery (`PASSWORD_RECOVERY`), guest practice with SHA-256 session tokens, 5-state CBT palette with IndexedDB offline recovery + online reconnect sync, Chart.js section/difficulty/topic analytics, Mistake Notebook with weak-topic revision tests, shareable custom config URLs, and JSON export/account data deletion.

---

## Quick Commands

```bash
# 1. Clean dependency install
npm ci

# 2. Local dev server (uses .env.local VITE_* variables)
npm run dev

# 3. Full verification (unit, PG 16 RLS/006, sitemap+build+leak scan, HTTP smoke, headless Chromium E2E)
npm test

# 4. Validate 165-question starter bank & generate QUESTION_IMPORT_REPORT.md
node scripts/import-to-supabase.mjs --dry-run --write-report

# 5. Live private import (requires server-only SUPABASE_SERVICE_ROLE_KEY)
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --write-report

# 6. CLI Test Management utility (list | sync-blueprints | publish --slug <slug>)
node scripts/manage-tests.mjs list
```

---

## Project Documentation & Deliverables

- [OWNER_SETUP.sql](OWNER_SETUP.sql) — Safe one-time SQL to grant primary `owner` role after creating your user in Supabase Auth.
- [supabase/migrations/006_production_hardening_and_admin.sql](supabase/migrations/006_production_hardening_and_admin.sql) — Incremental production upgrade adding owner protection, overview KPIs, role directory, passage/media support, exam pattern CMS, & mistake notebook.
- [PRODUCTION_DEPLOYMENT_GUIDE.md](PRODUCTION_DEPLOYMENT_GUIDE.md) — Step-by-step live upgrade, Auth/SMTP setup, Vercel Hobby (`Node 22.x`), backup & rollback.
- [SECURITY_AUDIT_REPORT.md](SECURITY_AUDIT_REPORT.md) — Full vulnerability & authorization audit summary.
- [QUESTION_IMPORT_REPORT.md](QUESTION_IMPORT_REPORT.md) — Audit & dry-run validation metrics across all 165 bilingual starter items and 8 test blueprints.
- [TEST_RESULTS.md](TEST_RESULTS.md) — Exact observed outputs from unit, PostgreSQL 16, Chrome CDP, and live HTTP checks.
- [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md) — Pre-launch verification gates.
- [CHANGELOG.md](CHANGELOG.md) — Version history.
