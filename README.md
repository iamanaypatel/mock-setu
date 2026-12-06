# Mock Setu 2.0

A reliable, mobile-responsive, bilingual (English / हिंदी) Indian competitive-exam Computer-Based Test (CBT) practice platform.

## Architecture Overview

- **Stage A (Implemented & Runnable Locally):** Pure HTML5, CSS3, and modular Vanilla ES Modules (`src/`), with IndexedDB primary persistence (`mock_setu_db_v2`) and automatic `localStorage` fallback. Zero paid services, zero sign-in required, and zero external runtime npm dependencies.
- **Stage B (Deployable Backend Artifacts Included — Not Cloud-Deployed):** Supabase PostgreSQL migration (`supabase/migrations/001_initial_schema.sql`) with Row-Level Security (RLS) across 18 tables + Edge Functions (`start-attempt`, `submit-attempt`, `admin-import`) + `SupabaseRepository` adapter (`src/repositories/supabase-repository.js`). See [docs/STAGE_B_SETUP.md](docs/STAGE_B_SETUP.md).

## Feature Status Matrix

| Feature Area | Status | Notes |
|---|---|---|
| Pure light theme & responsive UI (360–1440px) | Complete (Stage A) | Strict flat palette, Devanagari fallback font stack, 44px touch targets, print CSS |
| Bilingual UI & CBT toggle (EN / हिंदी) | Complete (Stage A) | Preserves selected answers across toggle; respects English-only section policy |
| All 8 preserved V1 exams + expanded catalog | Complete (Stage A) | `ssc_cgl`, `ssc_chsl`, `ssc_gd`, `ssc_cpo`, `ibps_po`, `sbi_clerk`, `rrb_ntpc`, `rrb_group_d` + draft catalog entries |
| All 8 test modes & quota enforcement | Complete (Stage A) | Full-length quota check, shorter practice fallback, blueprints, sectional, topic, mini, untimed, wrong revision, bookmarks, custom |
| Authentic 5-status CBT engine | Complete (Stage A) | Not Visited, Not Answered, Answered, Marked, Answered & Marked (`✓`), wall-clock deadline timer, autosave, crash/refresh recovery, sectional locks, keyboard shortcuts |
| Exact rational scoring & review | Complete (Stage A) | Exact fraction math (3 wrong at `-1/3` = exact `-1`), breakdowns, weak-topic hints, explanations, error reporting, immutable attempt snapshots |
| Local Admin Workspace | Complete (Local Demo) | Search/filter/pagination, edit history, soft delete, JSON/CSV import preview & rollback, backup export. Hidden in production mode |
| Server-enforced auth, hidden keys, multi-user sync | Stage B Artifacts Only | SQL migrations, RLS policies, and Deno Edge Functions ready to deploy to Supabase (not deployed live) |

## Quick Start (Stage A Local Run)

No `npm install` is needed. Requires Node.js `>= 20` (or Python 3).

```bash
# Option 1: Built-in Node static server
npm start
# Opens on http://127.0.0.1:4173

# Option 2: Python static server
python3 -m http.server 4173
```

> **Note:** Open via `http://127.0.0.1:4173` rather than `file://` so native browser ES modules load cleanly.

## Canonical Question Schema (V2)

Questions stored in `data/question_bank_v2.json` and the IndexedDB `questions` store use:

- `id`: Stable canonical string ID (e.g. `MS-0001`)
- `subjectPool`: `quant` | `reasoning` | `ga` | `english` | `science` | `home_science` | `hindi_english_gd`
- `topic`, `difficulty` (`easy` | `medium` | `hard`), `type` (`single_mcq`)
- `question_en`, `question_hi`
- `options_en` (4 unique non-empty strings), `options_hi` (4 unique non-empty strings)
- `correctIndex` (integer `0–3`)
- `explanation_en`, `explanation_hi` (optional strings)
- `origin` (`original_practice` | `starter_demo` | `user_authored` | `verified_pyq`)
- `sourceTitle`, `sourceUrl`, `reviewStatus` (`draft` | `pending_review` | `published` | `archived`)
- `tags`, `version`, `currentAffairsExpiresAt`, `factCheckedAt`, `deletedAt`, `history`

## Content Import & V1 Migration

- **Automatic Non-Destructive V1 Migration:** On startup, if `mock_setu_question_bank_v1` exists in `localStorage`, Mock Setu saves an untouched backup to `mock_setu_v1_backup`, converts V1 entries into canonical V2 records with stable `v1_*` IDs, preserves all user edits, and merges the 165-question starter bank (`question_bank_v2.json`) and 4 practice blueprints (`practice_test_blueprints.json`) idempotently.
- **V2 Bundle JSON Import:** Upload `data/question_bank_v2.json` in **Admin Panel → Import / Export / Backup**. Questions automatically route by `subjectPool`.
- **Legacy Array JSON Import:** Upload files from `data/legacy_imports/` (`quant.json`, `reasoning.json`, `ga.json`, `english.json`, `science.json`, `home_science.json`) after choosing the matching target `subjectPool`. Do not import `english.json` blindly into `hindi_english_gd`.
- **CSV Import:** Columns supported: `id,subjectPool,topic,difficulty,question_en,question_hi,opt_en_0,opt_en_1,opt_en_2,opt_en_3,opt_hi_0,opt_hi_1,opt_hi_2,opt_hi_3,correctIndex,explanation_en,explanation_hi,reviewStatus,tags`.

## Running Tests

```bash
# Unit & integration tests (Node built-in test runner)
npm run test:unit

# End-to-end headless Google Chrome CDP browser suite
npm run test:e2e

# All checks
npm test
```

## External Dependencies & Assets

- **Runtime Dependencies:** None (zero third-party runtime JS/CSS libraries or remote fonts).
- **Local Assets:** Custom SVG brand logo, mobile mark, and favicon in `assets/`. Starter bank and blueprints in `data/`.
- **Stage B Dependencies (for deployment):** Supabase project (PostgreSQL + Auth + Deno Edge Functions) and static HTTPS hosting.

## Known Limitations

- **Stage A Security:** Browser-side Admin controls and locally stored answer keys are inspectable via browser DevTools and are not shared across devices.
- **Starter Content Status:** The 165 starter MCQs and 4 blueprints remain labeled `pending_review` / `original_practice` until reviewed and published by a subject expert; no official PYQs or study PDFs are bundled yet (honest empty states are shown in `#/pyq` and `#/material`).
- **Stage B Deployment:** SQL migrations and Edge Functions are included in `supabase/` and validated structurally, but have not been deployed to a live cloud Supabase instance.
