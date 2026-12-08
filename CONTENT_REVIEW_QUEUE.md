# Mock Setu 4.0 — Content Review Queue & Live Sync Status

- **Workspace Audit Timestamp:** 2026-12-08
- **Target Live Project:** Supabase `dsikcfkynxwfngaflpzy` (`https://mock-setu-jet.vercel.app`)

## 1. Clear Separation: Local Verified Files vs Live Remote Database

| Entity Category | Live Remote Database (`dsikcfkynxwfngaflpzy`) | Local Validated Repository (`content/phase-2b/`) | Action Needed for Go-Live |
| --- | --- | --- | --- |
| Starter Question Bank (`MS-0001..MS-0165`) | **165** (`published`) | 165 (`question_bank_v2.json`) | None (already live & verified) |
| Phase 2B New Questions (`MS2B-0001..MS2B-0370`) | **0** pushed live yet | **370** across `batch-001..008.json` (`pending_review`) | Run service-role CLI import -> review & bulk approve in `/admin` -> publish |
| Full-Length Mock Blueprints | **0** pushed live yet | **3** (`pending_review`) | Import blueprints -> attach/verify official notice PDF -> publish in `/admin` |
| Sectional Test Blueprints | **0** pushed live yet | **15** (`pending_review`) | Import blueprints -> verify reviewed questions -> publish in `/admin` |
| Topic-Wise Practice Test Blueprints | **0** pushed live yet | **30** (`pending_review`) | Import blueprints -> verify reviewed questions -> publish in `/admin` |
| PYQ & Syllabus Portal References | **0** published live (`resources`) | **4** (`pending_review`) | Import via CLI -> attach official notice links in `/admin` -> publish |
| Exam Category & Compatibility RPCs (`011`) | **Pending remote SQL apply** (`404 PGRST202` observed in live probe) | [`supabase/migrations/011_exam_category_question_sync.sql`](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/011_exam_category_question_sync.sql) | Apply migration `011` in Supabase SQL Editor & `NOTIFY pgrst, 'reload schema'` |

## 2. Staged Human Review & Publication Workflow

1. **Pre-Publish Safety Invariant:** Neither `scripts/import-to-supabase.mjs` nor [`import_question_service`](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/006_production_hardening_and_admin.sql#L379) nor [`import_test_blueprint_service`](file:///Users/anaypatel/Downloads/MOCK%20SETU/supabase/migrations/006_production_hardening_and_admin.sql#L825) auto-publishes newly imported questions or tests. All 370 Phase 2B questions, 48 blueprints, and 4 PYQ reference records enter strictly in `pending_review` / `draft`.
2. **Batch Review Queue Order (`<= 50` Qs per Batch):**
   - `batch-001.json` (50 Quant) -> `batch-002.json` (20 Quant + 30 Reasoning) -> `batch-003.json` (30 Reasoning + 20 GA) -> `batch-004.json` (30 Science + 20 English) -> `batch-005.json` (5 English + 30 Hindi + 15 Computer) -> `batch-006.json` (15 Computer + 35 Home Science) -> `batch-007.json` (35 Home Science) -> `batch-008.json` (35 Home Science Pattern Extension).
3. **Full-Length Exam Pattern Verification Gate:**
   - Because direct egress requests from this workstation to `ssc.gov.in`, `www.rrbcdg.gov.in`, `upessc.up.gov.in`, and `upsessb.pariksha.nic.in` returned `HTTP 502`, staff MUST verify current official PDF circulars directly in browser before moving `ssc-cgl-full-mock-01`, `rrb-ntpc-full-mock-01`, and `up-tgt-home-science-full-mock-01` from `draft` -> `published`.
