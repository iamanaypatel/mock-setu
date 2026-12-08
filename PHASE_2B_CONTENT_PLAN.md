# Mock Setu 4.0 — Phase 2B Content & Mock Test Series Plan

- **Created:** 2026-12-08
- **Phase 2A Baseline Verified Live (`dsikcfkynxwfngaflpzy`):**
  - Live `count_custom_practice_pool`: **165** published starter questions (`quant`: 30, `reasoning`: 30, `ga`: 40, `science`: 20, `english`: 25, `home_science`: 20, `hindi`: 0, `computer`: 0).
  - Live `public_published_tests_summary`: **0** published tests; `resources`: **0** published resources; `exams` (`is_public = true`): **0** (`011_exam_category_question_sync.sql` not yet applied remotely; `008` + `010` ARE applied remotely).
  - Starter inventory difficulty baseline (`question_bank_v2.json`): **128 easy**, **37 medium**, **0 hard** (total **165**).

---

## 1. Cumulative Subject & Difficulty Deficit Math

Task 2 sets a core **500-question** cumulative bank baseline across 8 target subjects, PLUS authorizes pattern-driven adjustment where official examination patterns require more items:

| Subject Pool (`subjects.id`) | Verified Starter | Task 2 Baseline Target | Baseline New Deficit (`335`) | Pattern Adjustment (`+35` HS) | Final Cumulative Inventory |
| --- | ---: | ---: | ---: | ---: | ---: |
| `quant` | 30 | 100 | 70 | 0 | **100** |
| `reasoning` | 30 | 90 | 60 | 0 | **90** |
| `ga` | 40 | 60 | 20 | 0 | **60** |
| `science` | 20 | 50 | 30 | 0 | **50** |
| `english` | 25 | 50 | 25 | 0 | **50** |
| `hindi` | 0 | 30 | 30 | 0 | **30** |
| `home_science` | 20 | 90 | 70 | **+35** | **125** |
| `computer` | 0 | 30 | 30 | 0 | **30** |
| **Total** | **165** | **500** | **335** | **+35** | **535** |

### Why Home Science is Extended by +35 (`90 -> 125`, Total `535`)
- **Revised UPESSC TGT Scheme** uses `90` Home Science + `30` General Studies (`120` Qs).
- **UPSESSB Advt 01/2022 Legacy / Registered [`src/lib/examPatterns.js`](src/lib/examPatterns.js) Blueprint** requires **125** Home Science questions (`500` marks).
- Generating `batch-001`..`batch-007` (`335` questions) completes the exact **500-question core target** (`150 easy`, `250 moderate/medium`, `100 hard`); adding `batch-008` (`35` extra Home Science questions: `11 easy`, `17 medium`, `7 hard`) guarantees that even a **125-question UP TGT Home Science Full Mock Test 01** requires **zero** repeated questions and zero artificial filler!

### Difficulty Target Reconciliation (Task 6)
- Starter (`165`): `128 easy`, `37 medium`, `0 hard`.
- Batches `001`–`007` (`335`): **`22 easy` + `213 medium` + `100 hard`** -> Core `500` Cumulative = **`150 easy (30.0%)`**, **`250 medium (50.0%)`**, **`100 hard (20.0%)`**.
- Batch `008` (`35` Home Science extension): **`11 easy` + `17 medium` + `7 hard`** -> Overall `535` Cumulative = **`161 easy (30.1%)`**, **`267 medium (49.9%)`**, **`107 hard (20.0%)`**.

---

## 2. Sequential Resumable Batches (`content/phase-2b/`)

| Batch File | Count | Subject Breakdown | Difficulty (`E / M / H`) |
| --- | ---: | --- | --- |
| `batch-001.json` | 50 | `quant`: 50 (Number System, Simplification, %, Ratio, P&L, Avg, SI, CI, Time & Work, Pipes, Speed & Distance, Algebra) | 5 / 30 / 15 |
| `batch-002.json` | 50 | `quant`: 20 (Algebra, Geometry, Mensuration, DI) + `reasoning`: 30 (Number/Alpha Series, Analogy, Classification, Coding) | 3 / 32 / 15 |
| `batch-003.json` | 50 | `reasoning`: 30 (Blood Relations, Direction, Ranking, Syllogism, Seating, Puzzles, Statement-Conclusion) + `ga`: 20 (History, Geo, Polity, Economy, Env, Static GK) | 4 / 29 / 17 |
| `batch-004.json` | 50 | `science`: 30 (Physics, Chemistry, Biology, Human Body/Nutrition/Diseases, Everyday Science) + `english`: 20 (Grammar, Error Spotting, Sentence Improvement, Fillers, Idioms) | 6 / 33 / 11 |
| `batch-005.json` | 50 | `english`: 5 (Synonyms, Antonyms, 3 Reading Comprehension) + `hindi`: 30 (संधि, समास, पर्यायवाची, विलोम, उपसर्ग/प्रत्यय, मुहावरे, वाक्य शुद्धि, व्याकरण) + `computer`: 15 (Fundamentals, HW/SW, OS, MS Office) | 3 / 35 / 12 |
| `batch-006.json` | 50 | `computer`: 15 (Internet, Networking, DBMS, Cybersecurity) + `home_science`: 35 (Food & Nutrition, Home Management, Health & Hygiene, Human Development) | 1 / 33 / 16 |
| `batch-007.json` | 35 | `home_science`: 35 (Child Development, Textiles & Clothing, Extension Education, Resource Management) | 0 / 21 / 14 |
| `batch-008.json` | 35 | `home_science`: 35 (Complete coverage extension for 125-question UP TGT Advt 01/2022 Full Mock without question repeats) | 11 / 17 / 7 |
| **Total New** | **370** | `quant`: 70, `reasoning`: 60, `ga`: 20, `science`: 30, `english`: 25, `hindi`: 30, `computer`: 30, `home_science`: 105 | **33 / 230 / 107** |

---

## 3. Initial Test Series Blueprint Targets (`content/phase-2b/blueprints/`)

1. **Full-Length Mocks (`full_mocks.json` — 3 drafts in `pending_review`):**
   - `ssc-cgl-full-mock-01` (`100` Qs, `200` M, `60` min, `+2 / -0.50`: 25 Reasoning + 25 GA + 25 Quant + 25 English)
   - `rrb-ntpc-full-mock-01` (`100` Qs, `100` M, `90` min, `+1 / -1/3`: 40 GA + 30 Quant + 30 Reasoning)
   - `up-tgt-home-science-full-mock-01` (`125` Qs, `500` M, `120` min, `+4 / 0`: 125 Home Science; with note on revised UPESSC 90+30 scheme)
2. **Sectional Tests (`sectional_tests.json` — 15 drafts in `pending_review`):**
   - `quant` (3 × 25Q), `reasoning` (3 × 25Q), `ga` (2 × 25Q), `science` (2 × 25Q), `english` (2 × 25Q), `home_science` (3 × 25Q) = **zero overlap within any subject's sectional set**!
3. **Topic-Wise Practice Tests (`topic_tests.json` — 30 drafts in `pending_review`):**
   - Exact coverage across all 30 requested topics using non-repeated genuine questions matched to each topic (overlap explicitly tracked between tiers in `QUESTION_BANK_MANIFEST.json`).
