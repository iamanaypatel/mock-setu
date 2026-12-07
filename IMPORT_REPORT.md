# Mock Setu 4.0 — Content Validation & Bulk Import Report

## 1. Local Verified Content Inventory (Dry-Run Confirmed)
Executed `npm run import:dry-run` (`node scripts/import-to-supabase.mjs --dry-run --with-batches --write-report`) on 2026-12-07:

| Dataset | Location | Items Validated | Valid | Errors / Duplicates | Status |
| --- | --- | ---: | ---: | ---: | --- |
| Primary Starter Question Bank | `content/private-imports/question_bank_v2.json` | 165 | 165 | 0 | Ready for live DB import |
| Expansion Batch Pool (`batch-01`..`batch-10`) | `content/private-imports/batches/` | 5,000 | 5,000 | 0 | Ready for live DB import |
| Blueprint Practice Tests | `content/private-imports/practice_test_blueprints.json` | 8 | 8 | 0 | Blueprints validated |
| Downloadable JSON Template | `public/content/templates/question_import_template.json` | 2 | 2 | 0 | Verified by unit test & HTTP 200 E2E |
| Downloadable CSV Template | `public/content/templates/question_import_template.csv` | 2 | 2 | 0 | Verified by unit test & HTTP 200 E2E |

## 2. Live Database Status & Next Step
- **Notice:** Local `.env` does not store `SUPABASE_SERVICE_ROLE_KEY`, so the CLI live database ingestion was **not** executed directly against remote production from this environment.
- **How to Push Content to Production Supabase:**
  1. Ensure migrations `001`–`009` are applied in Supabase SQL Editor.
  2. Export your service-role key temporarily in your local terminal (never in client code or `.env` committed to Git):
     ```bash
     export SUPABASE_URL="https://<your-project>.supabase.co"
     export SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
     npm run import:private
     ```
  3. Alternatively, upload JSON, CSV, or `.xlsx` files directly inside `/admin` -> **Bulk Import**, preview duplicates, and ingest cleanly into `pending_review`.
  4. Review and approve imported items in `/admin` -> **Review Queue** or publish tests via **Mock Test Builder**.
