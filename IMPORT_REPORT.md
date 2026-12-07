# Mock Setu 4.0 — Starter Question & Blueprint Import Report (Milestone 2A)

- **Importer Script:** [`scripts/import-to-supabase.mjs`](scripts/import-to-supabase.mjs) (uses server-only `SUPABASE_SERVICE_ROLE_KEY` -> `import_question_service` & `import_test_blueprint_service`)
- **Starter Input:** [`content/private-imports/question_bank_v2.json`](content/private-imports/question_bank_v2.json) (**165** questions) + [`content/private-imports/practice_test_blueprints.json`](content/private-imports/practice_test_blueprints.json) (**8** blueprints)
- **Live Remote Project:** `dsikcfkynxwfngaflpzy` (`https://dsikcfkynxwfngaflpzy.supabase.co`)

---

## 1. Local Importer Dry-Run Metrics vs. Live Remote DB Counts

Because the local workspace contains only public `VITE_*` variables in `.env.local` (no `SUPABASE_SERVICE_ROLE_KEY` is stored on disk), **all live remote DB question/test writes remain PENDING operator execution** after applying `supabase/PENDING_MIGRATIONS.sql`.

| Metric | Local Dry-Run Result | Live Remote DB Status |
| --- | ---: | --- |
| Starter input questions (`question_bank_v2.json`) | **165** | **Pending Operator Import** (0 public published tests live) |
| Validated passing schema, dedup, math & bilingual checks | **165 / 165** | — |
| Validation / mapping / answer / translation errors | **0** | — |
| Duplicate IDs or duplicate content fingerprints | **0** | — |
| Starter test blueprints (`practice_test_blueprints.json`) | **8 / 8 valid** | **Pending Operator Sync** (`--with-blueprints`) |
| Pre-existing expansion batch items in repo (`batches/batch-01..20.json`) | **10,000 / 10,000 valid** | **Deferred to Phase 2B+** (per Milestone 2A scope) |

---

## 2. Subject Breakdown (165 Starter Bank)

| Subject Pool (`subjects.id`) | Valid Starter Count | Review Status Enforced on Import | Origin |
| --- | ---: | --- | --- |
| `quant` | 30 | `pending_review` | `original_practice` |
| `reasoning` | 30 | `pending_review` | `original_practice` |
| `english` | 25 | `pending_review` | `original_practice` |
| `ga` | 40 | `pending_review` | `original_practice` |
| `science` | 20 | `pending_review` | `original_practice` |
| `home_science` | 20 | `pending_review` | `original_practice` |
| **Total Starter Questions** | **165** | **`pending_review` (`165 / 165`)** | **`original_practice`** |

---

## 3. Importer Security & Idempotency Properties Verified

- **CLI Importer (`scripts/import-to-supabase.mjs`):**
  - Validates every item via `validateQuestionInput` and `computeQuestionFingerprint` before any network call.
  - Forces `res.question.reviewStatus = 'pending_review'` regardless of JSON values (cannot bypass reviewer sign-off).
  - Calls `import_question_service` (granted **strictly** to `service_role`; revoked from `anon` and `authenticated`).
  - Re-running on unchanged items returns `{ ok: true, unchanged: true }` without creating unnecessary question versions or resetting existing `approved`/`published` statuses.
- **Browser Admin Bulk Import ([`src/features/admin/adminImportSection.js`](src/features/admin/adminImportSection.js)):**
  - Supports `.json`, `.csv`, and `.xlsx` (`read-excel-file/browser`) upload + column mapping + validation/duplicate preview + CSV error report download.
  - Imports validated rows via `upsert_question_cms` strictly into `pending_review` (role-enforced server-side).
