# Mock Setu 4.0 — 165-Question Starter Bank Validation Report (Milestone 2A)

- **Audit Date:** 2026-12-07
- **Primary Curated Starter File:** [`content/private-imports/question_bank_v2.json`](content/private-imports/question_bank_v2.json)
- **Legacy Raw Source Directory:** [`content/private-imports/legacy_imports/`](content/private-imports/legacy_imports/) (`quant.json`, `reasoning.json`, `english.json`, `ga.json`, `science.json`, `home_science.json`)
- **Starter Draft Test Blueprints:** [`content/private-imports/practice_test_blueprints.json`](content/private-imports/practice_test_blueprints.json)

---

## 1. Starter Inventory Reconciliation (Exact 165 Source Questions)

Every one of the 165 raw legacy questions in `legacy_imports/*.json` (`30 + 30 + 25 + 40 + 20 + 20 = 165`) maps 1-for-1 (stem-verified `165 / 165` match) into `question_bank_v2.json` (`MS-0001` through `MS-0165`):

| Subject Pool | Legacy File Count | Curated V2 IDs | Count | Topics Covered |
| --- | ---: | --- | ---: | --- |
| `quant` (Quantitative Aptitude) | 30 | `MS-0001`–`MS-0030` | 30 | `percentage` (5), `profit_loss` (5), `simple_interest` (5), `speed_distance` (5), `ratio` (5), `average` (5) |
| `reasoning` (Reasoning) | 30 | `MS-0031`–`MS-0060` | 30 | `series` (10), `ranking` (5), `analogy` (5), `coding` (5), `direction` (5) |
| `english` (English Language) | 25 | `MS-0061`–`MS-0085` | 25 | `grammar` (14), `vocabulary` (8), `spelling` (3) |
| `ga` (General Awareness) | 40 | `MS-0086`–`MS-0125` | 40 | `history` (10), `geography` (10), `polity` (8), `computers` (5), `economics` (4), `science_awareness` (3) |
| `science` (General Science) | 20 | `MS-0126`–`MS-0145` | 20 | `physics` (7), `chemistry` (7), `biology` (6) |
| `home_science` (Home Science) | 20 | `MS-0146`–`MS-0165` | 20 | `nutrition` (10), `textiles` (3), `food_safety` (2), `child_development` (2), `resource_management` (2), `food_preservation` (1) |
| **Total Starter Inventory** | **165** | `MS-0001`–`MS-0165` | **165** | **29 topic slugs across 6 starter subjects** |

- **Origin & Difficulty Mix (Starter 165):**
  - `origin`: `original_practice` (`165 / 165` — zero unverified or fabricated PYQs).
  - `reviewStatus`: `pending_review` (`165 / 165` — enforces editorial approval before student visibility).
  - `difficulty`: `easy` (`128`), `medium` (`37`).

---

## 2. Multi-Layer Validation Results (All 165 Starter Questions)

| Validation Dimension | Method | Result |
| --- | --- | --- |
| Schema & Field Completeness (`validateQuestionInput`) | Verified required IDs, `subjectPool`, `topic`, `difficulty`, `origin`, 4 non-empty `options_en` & `options_hi`, integer `correctIndex` in `0..3` | **165 / 165 Pass (0 errors)** |
| Duplicate ID & Content Detection (`computeQuestionFingerprint`) | Checked normalized stem + option hashes across all 165 items | **0 duplicate IDs, 0 duplicate fingerprints** |
| Option Uniqueness (`options_en` & `options_hi`) | Checked all 4 options distinct per language | **165 / 165 Pass (0 option collisions)** |
| Deterministic Math & Reasoning Verification | Programmatically recalculated all 60 Quant (`percentage`, `profit_loss`, `simple_interest`, `speed_distance`, `ratio`, `average`) + Reasoning (`AP series`, `GP series`, `left/right ranking`, `square analogy`, `+1 Caesar coding`, `N-S net distance`) problems independently against `options_en[correctIndex]` | **60 / 60 Verified Exact (0 calculation errors)** |
| Conceptual & Fact Review (`english`, `ga`, `science`, `home_science`) | Manual & rule-based check of all 105 conceptual items (`MS-0061`–`MS-0165`, including BMI `64 / 1.6^2 = 25`, Grass Pea/ODAP neurolathyrism, Article 17, Part IVA, Brahmo Samaj 1828, Zn+HCl->H2, etc.) | **105 / 105 Clean; 1 minor Hindi stem parity fix applied (`MS-0064`)** |
| Explanations & Bilingual Completeness | Verified substantive `explanation_en` and `explanation_hi`, and distinct Hindi translations across all bilingual subjects | **165 / 165 Pass (0 placeholder explanations)** |
| XSS / Sanitization Check | Verified zero executable HTML/script payloads or invalid `javascript:` URLs | **165 / 165 Pass** |

### Specific Fixes Applied During Milestone 2A Audit
1. **[`content/private-imports/question_bank_v2.json`](content/private-imports/question_bank_v2.json) (`MS-0064`):** Aligned the English sentence inside `question_hi` (`"The book is resting flat ___ the table."` matched EN stem where `"flat"` was previously omitted in HI).
2. **[`src/lib/qualityAudit.js`](src/lib/qualityAudit.js):** Extended `verifyDeterministicMath()` so automated CI audits now independently verify `Find X% of Y`, selling price, simple interest, distance, ratio shares, averages, arithmetic/geometric series, row ranking, square analogy, and `+1` letter coding in addition to `What is X% of Y?`.
3. **[`content/private-imports/practice_test_blueprints.json`](content/private-imports/practice_test_blueprints.json):** Added explicit bilingual `title_en` and `title_hi` section labels to sections in the first 4 starter blueprints (`ssc-style-practice-01`, `rrb-ntpc-style-practice-01`, `home-science-mini-01`, `general-science-mini-01`) so CBT section tabs show `"Quantitative Aptitude"` / `"मात्रात्मक अभिरुचि (गणित)"` instead of raw fallback `"Quant"` / `"Ga"`.

---

## 3. Initial Practice & Draft Test Verification (`practice_test_blueprints.json`)

All **8** starter test blueprints use `reviewStatus: "pending_review"` / draft workflow status (zero tests are auto-published) and reference strictly valid IDs from `MS-0001..MS-0165`:

| Blueprint Slug | Title | Mode (`testMode`) | Target Track (`examId`) | Questions | Duration | Marking | Labeling Check |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| `ssc-style-practice-01` | SSC-style full practice set 01 | `full_mock` | `ssc_cgl` | 100 (`25R+25GA+25Q+25E`) | 60 min | `+2 / -0.5` | Matches 100Q/60m pattern; clearly labeled practice config |
| `rrb-ntpc-style-practice-01` | RRB NTPC-style full practice set 01 | `full_mock` | `rrb_ntpc` | 100 (`30Q+30R+40GA`) | 90 min | `+1 / -1/3` | Matches 100Q/90m CBT-1 pattern; labeled practice config |
| `home-science-mini-01` | Home Science mini practice 01 | `speed_mini` | `up_tgt_home_science` | 20 (`20HS`) | 25 min | `+3 / 0` | Accurately labeled **mini practice**, not a 125Q full TGT exam |
| `general-science-mini-01` | General Science mini practice 01 | `speed_mini` | `rrb_ntpc` | 20 (`20Sci`) | 20 min | `+1 / 0` | Accurately labeled **mini practice** |
| `quant-sectional-01` | Quantitative Aptitude Sectional Practice 01 | `sectional` | `ssc_cgl` | 30 (`30Q`) | 25 min | `+2 / -0.5` | Sectional drill cleanly labeled |
| `reasoning-sectional-01` | General Reasoning Sectional Practice 01 | `sectional` | `ssc_cgl` | 30 (`30R`) | 25 min | `+2 / -0.5` | Sectional drill cleanly labeled |
| `ga-sectional-01` | General Awareness Sectional Practice 01 | `sectional` | `rrb_ntpc` | 40 (`40GA`) | 25 min | `+1 / -1/3` | Sectional drill cleanly labeled |
| `english-sectional-01` | English Comprehension Sectional Practice 01 | `sectional` | `ssc_cgl` | 25 (`25E`) | 15 min | `+2 / -0.5` | Sectional drill cleanly labeled |

*Note on repository context:* Pre-existing Phase 2 expansion batches (`content/private-imports/batches/batch-01..20.json`, 10,000 questions) also exist in the repository from prior commits and pass `npm run audit:content` (`10165 / 10165` passed). In accordance with Milestone 2A instructions, **no new bulk questions were generated**, and starter import prioritizes ONLY the **165** curated questions + **8** starter blueprints first.
