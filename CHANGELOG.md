# Changelog

## [2.0.0] - 2026-12-06

### Added
- **Modular Architecture (`src/`):** Separated core logic (`catalog.js`, `scoring.js`, `timer.js`, `cbt-state.js`, `test-builder.js`, `importer.js`, `migration.js`, `sanitize.js`), storage repository (`LocalRepository` with IndexedDB + fallback, plus `SupabaseRepository`), hash router (`router.js`), and views.
- **Bilingual Brand & Content:** Replaced `[Mock Setu Logo]` placeholders with local SVG logo/mark/favicon assets (`assets/`), updated Homepage and informational pages (`About`, `Contact`, `Privacy`, `Terms`) with `website_content.md` EN/HI copy, and added HTML/CSS CBT preview card.
- **Expanded Catalog & Practice Manifests:** Preserved all 8 V1 exam IDs while adding candidate draft entries (SSC MTS/Selection Post/Stenographer, IBPS Clerk/RRB Office Assistant/SBI PO, RRB ALP, Teaching UP TGT Home Science/CTET, State Exams, Defence) with verification metadata and language policies, plus 4 fixed blueprints (`practice_test_blueprints.json`).
- **165-Question Starter Bank & V1 Migration:** Integrated `question_bank_v2.json` idempotently alongside non-destructive migration + backup of `mock_setu_question_bank_v1`.
- **8 Practice & Exam Modes:** Full-length quota-enforced mocks (with shorter-practice fallback), fixed blueprint tests with `#/test/<slug>` share routes, sectional tests, topic-wise practice, timed mini mocks, untimed learning mode, wrong-answer revision, bookmarked questions practice, and custom test builder.
- **Authentic 5-State CBT Engine:** Added `answered-marked` (purple + green check `✓`) status, wall-clock deadline timer (`deadlineMs`), crash/refresh autosave recovery, duplicate-tab warning, per-question active time tracking, sectional lock enforcement, mobile palette drawer, keyboard shortcuts, text scaling, fullscreen fallback, and final-question review prompt (no auto-wrap).
- **Exact Rational Scoring & Rich Review:** Fraction arithmetic (`1/3`, `1/2`, `1/4`) preventing `-0.99` rounding errors, subject/topic breakdowns, weak-topic recommendations, bilingual explanations, error reporting, bookmarks, printable score report, and frozen immutable attempt snapshots.
- **Dashboard & Local Admin Workspace:** Added attempt history, SVG accuracy chart, study goals, mistake notebook, personal data export/delete, search/filter/pagination, bulk workflow actions, V2/legacy/CSV import preview with per-row errors, and import rollback.
- **Stage B Backend Artifacts (`supabase/`):** Added 18-table SQL schema, strict RLS policies, atomic `submit_test_attempt` PostgreSQL RPC, Deno Edge Functions (`start-attempt`, `submit-attempt`, `admin-import`), `.env.example`, and setup guide.
- **Automated Test Suite (`tests/`):** Added unit, integration, Stage B security verification, and headless Chrome E2E browser tests.

### Fixed (vs V1)
- Fixed quota enforcement bug where `startMockTest` dumped all pool questions instead of honoring section quotas.
- Fixed timer drift/loss by replacing 1-second decrement `setInterval` with `deadlineMs` wall-clock timestamps and `visibilitychange` handling.
- Fixed `getQuestionStatus` masking `answered-marked` state and `Save & Next` wrapping from the last question to Q1.
- Fixed `btn-retake-mock` losing custom durations and RRB `0.33` floating-point penalty inaccuracy.
- Fixed bulk JSON importer accepting fractional `correctIndex` values, blank/duplicate options, and unsafe strings without preview or duplicate checks.
