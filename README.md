# Mock Setu 3.0

**Mock Setu** is an independent, bilingual (English / हिंदी) Indian competitive-exam Computer-Based Test (CBT) practice platform built with Vite, modular Vanilla ES Modules, Supabase PostgreSQL (RLS + restricted `private_assessment` answer-key schema + atomic RPCs), and Supabase Auth.

> **Launch Status:** Production architecture, database migrations, RLS policies, RPCs, Vite build pipeline, and security tests are implemented and verified locally. **Not yet public-launch-ready** until an operator connects a live Supabase project, provisions the owner admin role, configures transactional email (or disables public signup), and completes human subject-expert review of imported questions & official exam patterns.

## Architecture Overview

- **Frontend (`index.html`, `src/`, `public/assets/`)**: Vite-bundled modular Vanilla JS, semantic HTML5, responsive light-surface CSS (`360px`–`1440px`), bundled KaTeX, Chart.js, and QRCode. History API SPA routes (`/`, `/exams`, `/exams/:slug`, `/test-series`, `/test/:slug`, `/custom-test`, `/daily`, `/pyqs`, `/study`, `/current-affairs`, `/attempt/:id`, `/results/:id`, `/leaderboard/:versionId`, `/dashboard`, `/bookmarks`, `/mistakes`, `/profile`, `/login`, `/admin`, `/about`, `/contact`, `/privacy`, `/terms`, `/disclaimer`).
- **Backend (`supabase/migrations/001..004`, `supabase/functions/`)**:
  - `private_assessment.answer_keys`: Strictly isolated schema with zero `anon`/`authenticated` grants.
  - Hardened `SECURITY DEFINER` RPCs: `register_guest_session`, `start_attempt`, `get_attempt_questions`, `save_responses`, `finalize_attempt` (row-locked `FOR UPDATE` + exact GCD rational arithmetic), `get_result`, `get_review`, `get_rank` (cohort >= 10, excludes guests/retakes/custom), `upsert_question_cms`, `transition_question_status`, `publish_test` (quota + review gate), `submit_issue_report`, `export_my_data`, `delete_my_account_data`.
  - Edge Functions: `guest-session`, `start-attempt`, `submit-attempt`, `admin-import`, `sitemap`.
- **Private Content Pipeline (`content/private-imports/`, `scripts/import-to-supabase.mjs`)**: Kept strictly outside `public/` and `dist/`. Imports directly into `pending_review`.

## Quick Commands

```bash
# Install dependencies cleanly from lockfile
npm ci

# Start local Vite dev server (requires .env.local with VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY)
npm run dev

# Run all automated checks (unit tests, real PostgreSQL 16 RLS/RPC tests, production build + leak scan, preview HTTP smoke test)
npm test

# Production build & dist/ security verification
npm run build

# Dry-run validate private starter question bank
node scripts/import-to-supabase.mjs --dry-run
```

## Key Documentation
- [DEPLOYMENT.md](DEPLOYMENT.md) — Supabase setup, SQL migrations, first-owner bootstrap, Auth/SMTP, Vercel Hobby config, and rollback.
- [SECURITY.md](SECURITY.md) — Threat model, RLS boundaries, answer-key isolation, CSP headers, and guest session controls.
- [CONTENT_REVIEW.md](CONTENT_REVIEW.md) — Starter bank audit (`165` pending-review items), editorial gates, and official pattern policy.
- [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md) — Mandatory launch gates before opening to public learners.
- [CHANGELOG.md](CHANGELOG.md) — Release history.
