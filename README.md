# Mock Setu 2.0

**Live Deployment (Vercel):** https://mock-setu-jet.vercel.app  
**GitHub Repository:** https://github.com/iamanaypatel/mock-setu  
**Quick Share Practice Link:** https://mock-setu-jet.vercel.app/#/test/ssc-style-practice-01

## About

**Mock Setu** is an independent, mobile-responsive, bilingual (English / हिंदी) Indian competitive-exam Computer-Based Test (CBT) practice platform designed to help learners become familiar with computer-based exams and improve through structured practice. It is not affiliated with any government recruitment board.

> **मॉक सेतु** एक स्वतंत्र अभ्यास मंच है, जिसका उद्देश्य अभ्यर्थियों को कंप्यूटर आधारित परीक्षाओं से परिचित कराना और व्यवस्थित अभ्यास में सहायता करना है। यह किसी सरकारी भर्ती संस्था से संबद्ध नहीं है।

Original practice material is not an official paper or a guarantee of selection. Verify exam rules, syllabi, and dates with the relevant examination authority.

## Architecture & Live Vercel Deployment

- **Deployed Production Site (`public/` via `vercel.json`):** `vercel.json` sets `"framework": null` and `"outputDirectory": "public"`. The live deployment at https://mock-setu-jet.vercel.app serves the zero-build HTML5/CSS3/Vanilla ES Module Stage A application from `public/` (`public/index.html`, `public/styles.css`, `public/js/`, `public/data/`, `public/assets/`), while keeping raw starter banks (`content/`), docs (`docs/`), tests (`tests/`), and Stage B SQL/function artifacts (`supabase/`) outside the public root.
- **Stage A (Live & Runnable Locally):** Uses browser IndexedDB (`mock_setu_v2_db`) + `localStorage` fallback with zero paid services and zero sign-in required. See [docs/STAGE_A_GUIDE.md](docs/STAGE_A_GUIDE.md) and [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md).
- **Stage B (Backend Artifacts Only — Not Cloud-Deployed):** Supabase PostgreSQL migration (`supabase/migrations/001_initial_schema.sql`) and Edge Functions are included in `supabase/` as reference backend artifacts; they are not connected to a live cloud database. See [docs/STAGE_B_SETUP.md](docs/STAGE_B_SETUP.md).

### Local Preview & Stage A Verification

```bash
# Preview the exact deployed Stage A app locally
python3 -m http.server 8080 --directory public
# Open http://localhost:8080

# Validate static assets & run Stage A unit tests
node scripts/validate_static.mjs
node --test tests/core.test.mjs tests/edge_cases.test.mjs
```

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
