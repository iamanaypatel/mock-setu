# Mock Setu 4.0 — Phase 2B Question Bank Validation Report

- **Validation Tools Run:** `node scripts/phase2b/validate-phase2b.mjs --write-manifest`, `npm run test:unit`, `npm run audit:content`
- **Combined Question Bank Audited:** `535` active unique Phase 2B cumulative questions (`165` starter in [`content/private-imports/question_bank_v2.json`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/private-imports/question_bank_v2.json) + `370` Phase 2B authored across `8` batches in [`content/phase-2b/`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/phase-2b)), cross-checked for zero collisions against all `10,000` legacy archive items in [`content/private-imports/batches/`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/private-imports/batches).

## 1. Cumulative Inventory & Subject Target Compliance

| Subject Pool | Baseline Target | Starter (`v2`) | Phase 2B New | Combined Total | Status |
| --- | ---: | ---: | ---: | ---: | --- |
| `quant` | 100 | 30 | 70 | **100** | Met exact target |
| `reasoning` | 90 | 30 | 60 | **90** | Met exact target |
| `ga` | 60 | 40 | 20 | **60** | Met exact target |
| `science` | 50 | 20 | 30 | **50** | Met exact target |
| `english` | 50 | 25 | 25 | **50** | Met exact target |
| `hindi` | 30 | 0 | 30 | **30** | Met exact target |
| `home_science` | 90 (+35 ext) | 20 | 105 | **125** | Extended to 125 for UP TGT 125Q full mock parity |
| `computer` | 30 | 0 | 30 | **30** | Met exact target |
| **Total** | **500 (+35 ext)** | **165** | **370** | **535** | **0 errors, 0 near-duplicates** |

## 2. Difficulty & Answer Distribution Check

- **500-Question Core (`question_bank_v2.json` + `batch-001`..`batch-007`):**
  - Easy: **150** (`30.0%`)
  - Medium: **250** (`50.0%`)
  - Hard: **100** (`20.0%`)
- **Full 535-Question Cumulative Bank (including `batch-008` UP TGT extension):**
  - Easy: **161** (`30.1%`)
  - Medium: **267** (`49.9%`)
  - Hard: **107** (`20.0%`)
- **Correct Answer Position Spread (`0..3`):**
  - Option A (`0`): **136**
  - Option B (`1`): **137**
  - Option C (`2`): **130**
  - Option D (`3`): **132**

## 3. Quality, Math, Language Purity & Deduplication Gates

| Audit Check | Scope Checked | Result | Findings |
| --- | --- | --- | --- |
| Schema & XSS executable markup check (`validateQuestionInput`) | 535 Phase 2B cumulative + 10,000 archive | Passed | `0` malformed items, `0` unescaped event handlers (`on*=`) |
| Exact & normalized fingerprint deduplication | 535 Phase 2B vs starter + 10,000 archive | Passed | `0` ID collisions, `0` normalized stem+option collisions |
| Within-topic stem Jaccard near-duplicate check (`>= 0.88`) | All 535 cumulative items | Passed | `0` near-duplicate pairs (`nearDuplicates: 0`) |
| Deterministic quantitative sanity audit | 535 items (`auditQuestionSet` / `auditPhase2BInventory`) | Passed | `0` numerical mismatches |
| Language purity check (`tests/unit/phase2b-content.test.mjs`) | English (50) & Hindi (30) | Passed | English options contain `0` Devanagari leaks; Hindi stems/options use Devanagari script throughout |
| Rich pedagogy metadata check | All 370 Phase 2B items (`MS2B-0001..MS2B-0370`) | Passed | Every item includes bilingual `explanation_en`/`explanation_hi`, `formula_en`/`formula_hi`, `shortcut_en`/`shortcut_hi`, and `common_mistakes_en`/`common_mistakes_hi` |
| Provenance & publication gate | All 370 Phase 2B items | Passed | `100%` marked `origin: 'original_practice'` and `reviewStatus: 'pending_review'`; zero fabricated PYQ claims |
