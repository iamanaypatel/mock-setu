# Content Review & Inventory Report — Mock Setu 3.0

## 1. Supplied Private Starter Bank Inventory (`content/private-imports/`)

Validated cleanly via `node scripts/import-to-supabase.mjs --dry-run` (**165 valid, 0 invalid**):

| Subject Pool | Question Count | Review Status | Origin |
|---|---:|---|---|
| `quant` | 30 | `pending_review` | `original_practice` |
| `reasoning` | 30 | `pending_review` | `original_practice` |
| `english` | 25 | `pending_review` | `original_practice` |
| `ga` | 40 | `pending_review` | `original_practice` |
| `science` | 20 | `pending_review` | `original_practice` |
| `home_science` | 20 | `pending_review` | `original_practice` |
| **Total** | **165** | **165 Pending Review** | **0 Published** |

## 2. Audit Findings & Content Gaps (Blockers for Public Launch)
1. **Zero Human-Reviewed Published Questions Yet:** All 165 starter items remain `pending_review` and must NOT be published until a subject-matter reviewer verifies answer accuracy, Hindi/English translation alignment, and explanation clarity.
2. **Pool Coverage vs Exam Quotas:**
   - Full-length quotas for `ibps_po` / `sbi_clerk` (30 English, 35 Quant, 35 Reasoning), `ssc_cpo` (50 per section), `rrb_group_d` (25 Science), and `up_tgt_home_science` (125 items) **cannot** be met by the starter bank alone.
   - The four blueprints in `content/private-imports/practice_test_blueprints.json` (`ssc-style-practice-01`, `rrb-ntpc-style-practice-01`, `home-science-mini-01`, `general-science-mini-01`) reuse overlapping questions from the same 165-item pool across tests and are foundation-level practice items, **not** official patterns or representative full-difficulty papers.
3. **No Official PYQs or Verified Exam Patterns Included:**
   - `004_seed_taxonomy.sql` keeps all 18 candidate exams `is_public = false` until reviewed questions and verified official notification metadata (`source_url`, `notice_date`, `cycle`, `last_verified_date`) are attached.
   - `PYQ Library`, `Study Material`, and `Current Affairs` remain honestly empty until authorized, attributed, fact-checked materials are published.

## 3. Editorial Publishing Workflow
1. Import batch via `scripts/import-to-supabase.mjs` or `/admin` dry-run importer (`review_status = 'pending_review'`).
2. Reviewer inspects each item in `/admin` (`in_review` -> `approved`) verifying single unambiguous correct answer, EN/HI accuracy, and explanation quality.
3. Verify official exam notice on `ssc.gov.in`, `ibps.in`, `sbi.co.in`, official RRB portals, or `ctet.nic.in` and record citation in `exam_versions`.
4. Build test sections in `/admin` and run `publish_test` RPC (which enforces exact section quotas and blocks unapproved questions).
