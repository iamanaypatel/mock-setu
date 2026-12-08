# Mock Setu 4.0 — Phase 2B Test Pattern & Overlap Validation Report

- **Validator Commands Executed:** `node scripts/phase2b/validate-phase2b.mjs --write-manifest`, `npm run test:unit`, `node scripts/import-to-supabase.mjs --dry-run --phase-2b --phase-2b-blueprints`
- **Overall Result:** **48 / 48 test blueprints valid (`0` structural, quota, missing-ID, or subject-mismatch errors)**.

## 1. Priority Full-Length Mock Pattern Verification

| Mock Blueprint | Expected Pattern ([`src/lib/examPatterns.js`](file:///Users/anaypatel/Downloads/MOCK%20SETU/src/lib/examPatterns.js)) | Configured Sections & Counts | Marks & Duration Match | Pattern Verification Gate |
| --- | --- | --- | --- | --- |
| `ssc-cgl-full-mock-01` | `ssc_cgl`: 100Q (25 Reasoning, 25 GA, 25 Quant, 25 English) / 200M / 60m / `+2 / -0.50` | `25 reasoning + 25 ga + 25 quant + 25 english = 100Q` | Exact (`+2 / -1/2`, 60m) | `needs_reverification` (kept `pending_review` until admin confirms `ssc.gov.in` notice PDF; direct proxy fetch returned `HTTP 502`) |
| `rrb-ntpc-full-mock-01` | `rrb_ntpc`: 100Q (40 GA, 30 Quant, 30 Reasoning) / 100M / 90m / `+1 / -1/3` | `40 ga + 30 quant + 30 reasoning = 100Q` | Exact (`+1 / -1/3`, 90m) | `needs_reverification` (kept `pending_review` until admin confirms `rrbcdg.gov.in` CEN PDF) |
| `up-tgt-home-science-full-mock-01` | `up_tgt_home_science`: 125 Home Science / 500M / 120m / `+4 / 0` (Advt 01/2022) | `125 home_science = 125Q` (uses all 125 unique Home Science items) | Exact (`+4 / 0`, 120m) | `needs_reverification` (kept `pending_review`; notes both legacy 125Q scheme and revised UPESSC 120Q = 90 HS + 30 GS scheme) |

## 2. Structural & Question Reuse Overlap Audit

| Tier Scope | Tests | Total Question Slots | Unique Question IDs Used | Intra-Test Duplicates | Within-Tier Overlaps | Notes |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Full-Length Mocks (`full_mocks.json`) | 3 | 325 | 319 | **0** | 6 | All 25 SSC Quant, 25 SSC Reasoning, 30 RRB Quant, 30 RRB Reasoning, 25 SSC English, and 125 UP TGT HS items are completely disjoint across mocks; only `6` items overlap between SSC CGL & RRB NTPC (`65` combined GA need vs `60` `ga` items in bank + pool spread). |
| Sectional Tests (`sectional_tests.json`) | 15 | 375 | 375 | **0** | **0** | Zero overlap across all 15 sectionals (`quant` x3 = 75/100, `reasoning` x3 = 75/90, `ga` x2 = 50/60, `science` x2 = 50/50, `english` x2 = 50/50, `home_science` x3 = 75/125). |
| Topic-Wise Practice Tests (`topic_tests.json`) | 30 | 449 | 449 | **0** | **0** | Zero overlap across all 30 topic tests; every question matches both its test `subjectPool` and topic taxonomy group. |
| **Combined All-Tier Utilization** | **48** | **1,149** | **522 / 535** | **0** | **627 cross-tier** | Full Mocks, Sectionals, and Topic Tests intentionally draw from the 535-item curated pool across separate practice tiers without ever repeating any question within any single test. |
