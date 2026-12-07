# Mock Setu 4.0 — Question Bank, Difficulty & Blueprint Architecture Guide

## 1. Supported Subject Pools & Target Distribution (Section 4)
All 9 required subjects are enforced in PostgreSQL ([010_phase2_content_architecture.sql](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/010_phase2_content_architecture.sql)) and validated in [validation.js](file:///Users/anaypatel/Downloads/MOCK%20SETU/src/lib/validation.js):

| Subject Pool Key | Subject Area | Generated Batch Inventory | Starter Bank (`question_bank_v2.json`) | Combined Local Validated | Target Goal |
| --- | --- | ---: | ---: | ---: | ---: |
| `quant` | Quantitative Aptitude | 2,000 | 30 | 2,030 | 2,000 |
| `reasoning` | Reasoning Ability | 2,000 | 30 | 2,030 | 2,000 |
| `ga` | General Knowledge & Current Affairs | 1,500 | 40 | 1,540 | 1,500 |
| `science` | General Science | 1,000 | 20 | 1,020 | 1,000 |
| `english` | English Language | 1,000 | 25 | 1,025 | 1,000 |
| `hindi` | Hindi Language | 750 | 0 | 750 | 750 |
| `computer` | Computer Awareness | 750 | 0 | 750 | 750 |
| `home_science` | Home Science | 500 | 20 | 520 | 500 |
| `teaching` | Teaching Aptitude | 500 | 0 | 500 | 500 |
| **Total** | **9 Subjects** | **10,000** | **165** | **10,165** | **10,000** |

## 2. Provenance & PYQ Classification Policy (Section 7)
- `verified_pyq`: Requires verified conducting body exam ID, year, stage, and source citation/URL.
- `authorized_pyq_resource`: Authorized third-party reference resource with source attribution.
- `original_practice`: Original practice content created for conceptual mastery (never labeled as PYQ).
- `pyq_pattern_original`: Original questions modeled on verified exam patterns.
- `unverified_submission`: Newly submitted unreviewed items; blocked from automated publishing.
- **Language Purity:** `english` and `hindi` language-test pools preserve target language fidelity rather than adding revealing translations.

## 3. Resumable Generation, Audit & Ingestion Commands

```bash
# 1. Generate or resume specific 500-item batch slices cleanly (default: batches 1..20)
npm run generate:batches
# Resumable example:
node scripts/generate-question-batches.mjs --from 11 --to 20

# 2. Generate 105 Full Mocks, 216 Sectional Tests, and 520 Topic Drills referencing unique IDs
npm run generate:blueprints

# 3. Run automated content quality auditor (duplicates, options, math formulas, translations, blueprints)
npm run audit:content

# 4. Run dry-run CLI importer validation
npm run import:dry-run

# 5. Push starter + batches + blueprints to live Supabase (all enter draft / pending_review)
SUPABASE_URL="https://<your-project>.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<service-role-key>" \
node scripts/import-to-supabase.mjs --with-batches --with-all-blueprints --write-report
```
