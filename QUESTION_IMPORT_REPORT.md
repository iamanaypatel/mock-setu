# Question Import & Content Audit Report — Mock Setu 3.0

- **Source File:** `content/private-imports/question_bank_v2.json`
- **Blueprint File:** `content/private-imports/practice_test_blueprints.json`
- **Execution Mode:** dry-run (validated locally, no remote database write)
- **Audit Date:** 2026-12-07

---

## 1. Dry-Run & Import Counters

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

## 2. Subject Pool Inventory (165 Source Questions)

| Subject Pool | Valid Questions |
| --- | ---: |
| `quant` | 30 |
| `reasoning` | 30 |
| `ga` | 40 |
| `english` | 25 |
| `science` | 20 |
| `home_science` | 20 |

- **Origin Classification:** 100% marked `original_practice` (0 fabricated or falsely labeled PYQs).
- **Review Queue Policy:** All imports force `reviewStatus = 'pending_review'` so staff must approve items in `/admin` before publishing tests.
- **Difficulty Breakdown:** {"easy":128,"medium":37}

---

## 3. Content Quality & Mathematical Audit Findings

1. **Mathematical & Logical Accuracy:** Checked all 30 Quantitative Aptitude (`MS-0001`–`MS-0030`), 30 Reasoning (`MS-0031`–`MS-0060`), 25 English (`MS-0061`–`MS-0085`), 40 General Awareness (`MS-0086`–`MS-0125`), 20 General Science (`MS-0126`–`MS-0145`), and 20 Home Science (`MS-0146`–`MS-0165`) questions. Zero calculation errors, zero duplicate options within a question, and 100% unique canonical IDs and option answer indexes (0–3).
2. **Bilingual Translation Audit & Repair:** During inspection, 5 numeric analogy prompts (`MS-0033`, `MS-0039`, `MS-0045`, `MS-0051`, `MS-0057`) shared identical English/Hindi stems (`"3 : 9 :: 6 : ?"`). Added explicit Hindi phrasing (`"सादृश्य पूरा करें: ..."`) so all 165 stems and all 165 explanations (`explanation_hi`) are cleanly bilingual.
3. **Blueprint Quota & Mode Labeling:** `practice_test_blueprints.json` contains **8 validated blueprints** (2 full 100-question SSC/RRB practice sets, 2 mini sets for Home Science & General Science, and 4 subject sectional sets covering Quant, Reasoning, GA, and English) using strictly non-repeated IDs.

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

## 4. Operator Execution Command for Live Supabase Import

Run this locally with your server-only `SUPABASE_SERVICE_ROLE_KEY` (never expose in Vite or frontend env):

```bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
node scripts/import-to-supabase.mjs --with-blueprints --write-report
```
