# Mock Setu 4.0 — Phase 2B Content Import & Blueprint Audit Report

- **Generated:** 2026-12-08T16:30:08.677Z
- **Execution Mode:** `dry-run (validated locally, no remote database write)`
- **Live Remote Baseline (`dsikcfkynxwfngaflpzy`):** `165` starter questions published; `0` Phase 2B questions pushed live during CLI verification because `SUPABASE_SERVICE_ROLE_KEY` is intentionally absent from workspace `.env.local`.

## 1. Local Validation Metrics

| Metric | Count |
| --- | ---: |
| Starter baseline validated (`question_bank_v2.json`) | 165 |
| Phase 2B new questions validated (`content/phase-2b/batch-*.json`) | 370 |
| **Combined Unique Question Inventory** | **535** |
| Validation / schema errors | 0 |
| Duplicate ID or content fingerprints | 0 |
| Phase 2B Full-Length Mock Blueprints validated | 3 |
| Phase 2B Sectional Blueprints validated | 15 |
| Phase 2B Topic-Wise Blueprints validated | 30 |
| **Total Phase 2B Draft Blueprints Validated (`pending_review`)** | **48** |
| Phase 2B PYQ & Syllabus Portal References (`pending_review`) | 4 |
| Live questions newly pushed during this run | 0 |
| Live draft blueprints synced during this run | 0 |

## 2. Cumulative Subject Breakdown

| Subject Pool | Starter Live | Phase 2B New | Combined Validated |
| --- | ---: | ---: | ---: |
| `computer` | 0 | 30 | **30** |
| `english` | 25 | 25 | **50** |
| `ga` | 40 | 20 | **60** |
| `hindi` | 0 | 30 | **30** |
| `home_science` | 20 | 105 | **125** |
| `quant` | 30 | 70 | **100** |
| `reasoning` | 30 | 60 | **90** |
| `science` | 20 | 30 | **50** |
| `teaching` | 0 | 0 | **0** |

## 3. Sequential Batch Summary (`<= 50` Questions / Batch)

| Batch File | Questions | Easy / Med / Hard | Review Status | Sync State |
| --- | ---: | --- | --- | --- |
| `content/phase-2b/batch-001.json` | 50 | 5 / 30 / 15 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-002.json` | 50 | 3 / 32 / 15 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-003.json` | 50 | 4 / 29 / 17 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-004.json` | 50 | 6 / 33 / 11 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-005.json` | 50 | 3 / 35 / 12 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-006.json` | 50 | 1 / 33 / 16 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-007.json` | 35 | 0 / 21 / 14 | `pending_review` | Dry-run validated (not pushed live) |
| `content/phase-2b/batch-008.json` | 35 | 11 / 17 / 7 | `pending_review` | Dry-run validated (not pushed live) |

## 4. Operator Live Import Command

Run with `SUPABASE_SERVICE_ROLE_KEY` after applying `supabase/migrations/011_exam_category_question_sync.sql`:

```bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --phase-2b --phase-2b-blueprints --write-phase2b-report
```
