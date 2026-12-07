# Question Import & Content Expansion Report — Mock Setu 4.0

- **Starter Bank:** `content/private-imports/question_bank_v2.json` (165 questions)
- **Expansion Batches:** `content/private-imports/batches/batch-*.json` (10000 questions across 20 batches)
- **Blueprint File:** `content/private-imports/practice_test_blueprints.json` (8 blueprints)
- **Execution Mode:** dry-run (validated locally, no remote database write)
- **Audit Date:** 2026-12-07

---

## 1. Starter Bank Dry-Run & Import Counters (165 Bilingual Questions)

| Metric | Count |
| --- | ---: |
| Total input questions | 165 |
| Valid questions | 165 |
| Invalid questions | 0 |
| Duplicate IDs | 0 |
| Duplicate stem + option fingerprints | 0 |
| Missing required fields | 0 |
| Missing Hindi translations | 0 |
| Invalid answer indexes | 0 |
| Subject mapping errors | 0 |
| Newly created / updated in live Supabase | 0 |
| Unchanged existing items in live Supabase | 0 |
| Draft test blueprints synced | 0 / 8 |

---

## 2. Subject Pool Inventory (165 Starter Questions)

| Subject Pool | Valid Questions |
| --- | ---: |
| `quant` | 30 |
| `reasoning` | 30 |
| `ga` | 40 |
| `science` | 20 |
| `english` | 25 |
| `hindi` | 0 |
| `computer` | 0 |
| `home_science` | 20 |
| `teaching` | 0 |

- **Origin Classification:** 100% marked `original_practice` (0 fabricated or falsely labeled PYQs).
- **Review Queue Policy:** All imports force `reviewStatus = 'pending_review'` so staff must approve items in `/admin` before publishing tests.
- **Difficulty Breakdown:** {"easy":128,"medium":37}

---

## 3. 5,000-Question Bilingual Expansion Batch Inventory

| Batch File | Input Items | Validated Items | Duplicates / Errors |
| --- | ---: | ---: | ---: |
| `batch-01.json` | 500 | 500 | 0 |
| `batch-02.json` | 500 | 500 | 0 |
| `batch-03.json` | 500 | 500 | 0 |
| `batch-04.json` | 500 | 500 | 0 |
| `batch-05.json` | 500 | 500 | 0 |
| `batch-06.json` | 500 | 500 | 0 |
| `batch-07.json` | 500 | 500 | 0 |
| `batch-08.json` | 500 | 500 | 0 |
| `batch-09.json` | 500 | 500 | 0 |
| `batch-10.json` | 500 | 500 | 0 |
| `batch-11.json` | 500 | 500 | 0 |
| `batch-12.json` | 500 | 500 | 0 |
| `batch-13.json` | 500 | 500 | 0 |
| `batch-14.json` | 500 | 500 | 0 |
| `batch-15.json` | 500 | 500 | 0 |
| `batch-16.json` | 500 | 500 | 0 |
| `batch-17.json` | 500 | 500 | 0 |
| `batch-18.json` | 500 | 500 | 0 |
| `batch-19.json` | 500 | 500 | 0 |
| `batch-20.json` | 500 | 500 | 0 |

- **Combined Total Validated:** **10165 bilingual questions** (0 duplicate IDs, 0 duplicate normalized stem+options, 100% `original_practice`, 100% `pending_review`).
- **Live Expansion Status:** Created/Updated `0`, Unchanged `0`.

---

## 4. Content Quality & Blueprint Inventory

1. **Mathematical & Logical Accuracy:** Checked all 30 Quantitative Aptitude (`MS-0001`–`MS-0030`), 30 Reasoning (`MS-0031`–`MS-0060`), 25 English (`MS-0061`–`MS-0085`), 40 General Awareness (`MS-0086`–`MS-0125`), 20 General Science (`MS-0126`–`MS-0145`), and 20 Home Science (`MS-0146`–`MS-0165`) starter items, plus all 10000 expansion items across 6 subject pools.
2. **Blueprint Quota & Mode Labeling:** `practice_test_blueprints.json` contains **8 validated blueprints** using non-repeated IDs.

| Blueprint Slug | Title | Mode | Sections | Questions | Duration |
| --- | --- | --- | ---: | ---: | ---: |
| `ssc-style-practice-01` | SSC-style full practice set 01 | `full_mock` | 4 | 100 | 60 min |
| `rrb-ntpc-style-practice-01` | RRB NTPC-style full practice set 01 | `full_mock` | 3 | 100 | 90 min |
| `home-science-mini-01` | Home Science mini practice 01 | `speed_mini` | 1 | 20 | 25 min |
| `general-science-mini-01` | General Science mini practice 01 | `speed_mini` | 1 | 20 | 20 min |
| `quant-sectional-01` | Quantitative Aptitude Sectional Practice 01 | `sectional` | 1 | 30 | 25 min |
| `reasoning-sectional-01` | General Reasoning Sectional Practice 01 | `sectional` | 1 | 30 | 25 min |
| `ga-sectional-01` | General Awareness Sectional Practice 01 | `sectional` | 1 | 40 | 25 min |
| `english-sectional-01` | English Comprehension Sectional Practice 01 | `sectional` | 1 | 25 | 15 min |

---

## 5. Operator Commands for Live Supabase Import

Import the starter 165-question bank + blueprints:

```bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --write-report
```

Import ALL 5,000 expansion batches alongside starter questions (into `pending_review`):

```bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --with-batches --write-report
```

Or import one 500-item batch at a time for staged human review:

```bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --batch content/private-imports/batches/batch-01.json
```
