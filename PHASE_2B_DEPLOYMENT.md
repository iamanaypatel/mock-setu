# Mock Setu 4.0 — Phase 2B Deployment & Operator Synchronization Guide

- **Deployment Timestamp:** 2026-12-08
- **Production URL:** https://mock-setu-jet.vercel.app
- **Vercel Deployment URL:** https://mock-setu-elo12ga09-error-426.vercel.app (`Ready in 38s`, inspected at `https://vercel.com/error-426/mock-setu/DwD9kWFCfp6YSnrFoak6Qq2CSYaU`)
- **Supabase Project ID:** `dsikcfkynxwfngaflpzy`

## 1. Live Production Verification (Frontend)

Verified immediately after Vercel production deployment:
- `GET https://mock-setu-jet.vercel.app/` -> `HTTP 200` (`Mock Setu | Practice Smarter. Prepare With Confidence.`)
- `GET https://mock-setu-jet.vercel.app/test-series` -> `HTTP 200` (includes Difficulty filter, complete `EXAM_PATTERNS` exam selector, Max Marks badges, share links, and logged-in attempt resume indicators)
- `GET https://mock-setu-jet.vercel.app/pyqs` -> `HTTP 200` (includes Official Portal Provenance badges for verified/pending resources)
- `GET https://mock-setu-jet.vercel.app/custom-test` -> `HTTP 200`
- `GET https://mock-setu-jet.vercel.app/admin` -> `HTTP 200`

## 2. Live Database vs Local Content Repository State

- **Supabase Auth / SMTP / OTP:** Untouched and preserved (`dsikcfkynxwfngaflpzy`).
- **Live Question Bank (`count_custom_practice_pool`):** `165` published starter questions live (`quant: 30, reasoning: 30, ga: 40, science: 20, english: 25, home_science: 20, hindi: 0, computer: 0`).
- **Live Published Tests / Resources:** `0` published mock tests and `0` resources currently live remotely until the operator executes the service-role import and completes `/admin` review sign-off.
- **Local Phase 2B Repository Assets (Validated):**
  - `370` new bilingual/language-pure questions across `batch-001.json` .. `batch-008.json` (`<= 50` Qs per batch; `535` cumulative validated bank with `0` validation errors and `0` near-duplicates)
  - `48` draft blueprints (`3` Full Mocks, `15` Sectionals, `30` Topic-Wise Tests) in [`content/phase-2b/blueprints/`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/phase-2b/blueprints)
  - `4` PYQ / Syllabus official portal reference entries in [`content/phase-2b/pyq_resources.json`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/phase-2b/pyq_resources.json)

## 3. Exact Non-Destructive Operator Runbook (Supabase Sync)

1. **Apply Pending Exam Sync Migration (`011`):**
   - Run [`supabase/migrations/011_exam_category_question_sync.sql`](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/011_exam_category_question_sync.sql) in the Supabase SQL Editor for project `dsikcfkynxwfngaflpzy`.
   - Reload schema cache in SQL Editor: `NOTIFY pgrst, 'reload schema';`
2. **Import Phase 2B Content into Live `pending_review` / `draft` Queue:**
   ```bash
   SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
   SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
   node scripts/import-to-supabase.mjs --phase-2b --phase-2b-blueprints --write-phase2b-report
   ```
   *(Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code or `.env.local`.)*
3. **Human Review & Gradual Staged Publish in `/admin`:**
   - Review batches `001`–`008` in **Question Bank CMS**, transition reviewed items from `pending_review` -> `approved` -> `published`, and sync exam tags via `sync_questions_to_exam_categories_cms`.
   - Verify direct official PDF notifications on `ssc.gov.in`, `www.rrbcdg.gov.in`, and `upessc.up.gov.in` (which returned `HTTP 502` from the automated sandbox proxy), attach confirmed links/PDFs to `/admin` exam patterns and PYQ resources, then publish Sectional, Topic-Wise, and Full-Length tests incrementally.
