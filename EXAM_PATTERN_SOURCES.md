# Mock Setu 4.0 — Official Examination Pattern Verification & Sources (Phase 2B)

- **Verification Date:** 2026-12-08
- **Environment Accessibility Note:** Direct automated HTTP probes (`curl -sIL`) from this workspace egress proxy to `https://ssc.gov.in/`, `https://www.rrbcdg.gov.in/`, `https://upessc.up.gov.in/`, and `https://upsessb.pariksha.nic.in/` all returned **`HTTP/2 502`**. Search-indexed summaries were consulted via web search, and **zero unverified deep-link notification PDFs are fabricated**. Because direct official notification documents could not be fetched end-to-end from this workstation, prioritized full-length patterns remain marked `needs_reverification` in [`src/lib/examPatterns.js`](src/lib/examPatterns.js) and full-length mock tests are kept strictly **unpublished (`pending_review` / `draft`)** until an administrator attaches and verifies the official notification PDF in `/admin`.

---

## 1. Priority Examinations Verified (SSC CGL, RRB NTPC, UP TGT Home Science)

| Field | 1. SSC CGL | 2. RRB NTPC | 3A. UP TGT Home Science (Legacy Advt 01/2022) | 3B. UP TGT Home Science (Revised UPESSC Scheme) |
| --- | --- | --- | --- | --- |
| **Examination Name** | Combined Graduate Level (SSC CGL) | Non-Technical Popular Categories (RRB NTPC) | UP Trained Graduate Teacher — Home Science | UP Trained Graduate Teacher — Home Science |
| **Recruitment Cycle** | Verify active notice on `ssc.gov.in` | CEN 05/2024 (Graduate) & CEN 06/2024 (UG) | UPSESSB Advt 01/2022 (legacy cycle) | Revised UPESSC scheme reported for new cycles (verify on `upessc.up.gov.in`) |
| **Examination Stage** | Tier-I (Screening CBT); Tier-II Paper-I follows | CBT-1 (Screening Stage for both Graduate & UG) | Single Written Exam (OMR) | Single Written Exam (OMR) |
| **Conducting Authority** | Staff Selection Commission (SSC) | Railway Recruitment Boards (RRBs) | UPSESSB (now merged into UPESSC) | Uttar Pradesh Education Service Selection Commission (UPESSC) |
| **Official Portal URL** | https://ssc.gov.in/ | https://www.rrbcdg.gov.in/ (`rrbapply.gov.in`) | https://upsessb.pariksha.nic.in/ | https://upessc.up.gov.in/ |
| **Official Notification PDF URL** | Pending direct retrieval (`ssc.gov.in` returned HTTP 502 via proxy) | Pending direct retrieval (`rrbcdg.gov.in` returned HTTP 502 via proxy) | Pending direct retrieval (`upsessb.pariksha.nic.in` returned HTTP 502) | Pending direct retrieval (`upessc.up.gov.in` returned HTTP 502) |
| **Official Syllabus Reference** | Included inside Notice of Examination (`ssc.gov.in`) | Included inside CEN 05/2024 & 06/2024 (`rrbcdg.gov.in`) | Published Home Science syllabus (`upsessb.pariksha.nic.in` / `upessc.up.gov.in`) | Home Science core (6 units) + General Studies (`upessc.up.gov.in`) |
| **Total Questions** | **100 MCQs** (Tier-I) | **100 MCQs** (CBT-1) | **125 MCQs** | **120 MCQs** |
| **Total Marks** | **200 Marks** (Tier-I) | **100 Marks** (CBT-1) | **500 Marks** | **360 Marks** |
| **Duration** | **60 Minutes** (80m with scribe) | **90 Minutes** (120m with scribe) | **120 Minutes** (2 hours) | **120 Minutes** (2 hours) |
| **Positive Marking** | **+2** | **+1** | **+4** | **+3** |
| **Negative Marking** | **-0.50** (1/4 of question marks) | **-1/3** | **0** (No negative marking) | **-1** (1/3 penalty) |
| **Subject Distribution** | Reasoning: 25 (50M)<br>GA: 25 (50M)<br>Quant: 25 (50M)<br>English: 25 (50M) | GA: 40 (40M)<br>Maths: 30 (30M)<br>Reasoning: 30 (30M) | Home Science: 125 (500M) | Home Science: 90 (270M)<br>General Studies: 30 (90M) |
| **Sectional Timing / Lock** | No (cumulative 60 min) | No (cumulative 90 min) | No (cumulative 120 min) | No (cumulative 120 min) |
| **Language Policy** | Bilingual (EN/HI) except English Comprehension | Bilingual | Bilingual (Hindi & English) | Bilingual (Hindi & English) |
| **Pattern Status** | `needs_reverification` (unverified direct PDF; test kept draft) | `needs_reverification` (unverified direct PDF; test kept draft) | `needs_reverification` (legacy/revised cycle split; kept draft) | `needs_reverification` (revised cycle PDF confirmation pending) |
| **Verification Date** | 2026-12-08 | 2026-12-08 | 2026-12-08 | 2026-12-08 |

### SSC CGL Tier-II Reference Notes
- Search-indexed scheme confirms Tier-II Paper-I Session-I (2h 15m): Section-I (`Mathematical Abilities` 30 Q + `Reasoning & General Intelligence` 30 Q = 60 Q, 180 M, 1h), Section-II (`English Language` 45 Q + `General Awareness` 25 Q = 70 Q, 210 M, 1h), Section-III Module-1 (`Computer Knowledge Test` 20 Q, 60 M, 15m, qualifying). Marking in Paper-I: `+3` / `-1`. Kept as reference notes until direct official PDF verification.

---

## 2. Full Supported Catalog Registry (`public.exam_versions` Reference)

All additional exams in [`src/lib/examPatterns.js`](src/lib/examPatterns.js) maintain their honest verification labels (`needs_reverification` or `practice_draft`) until reviewed:
- **SSC:** `ssc_chsl` (100Q/200M/60m), `ssc_mts` (90Q/270M/90m sec-timed), `ssc_gd` (80Q/160M/60m), `ssc_cpo` (200Q/200M/120m) — `https://ssc.gov.in/`
- **Railways:** `rrb_ntpc_ug` (100Q/100M/90m), `rrb_group_d` (100Q/100M/90m), `rrb_alp` (75Q/75M/60m), `rrb_technician` (100Q/100M/90m) — `https://www.rrbcdg.gov.in/`
- **Banking:** `ibps_po`, `ibps_clerk`, `sbi_po`, `sbi_clerk` (100Q/100M/60m sec-locked) — `https://www.ibps.in/`, `https://sbi.co.in/web/careers`
- **Teaching:** `ctet`, `uptet` (150Q/150M/150m), `up_tgt_general` (125Q/500M/120m), `up_pgt` (125Q/425M/120m) — `https://ctet.nic.in/`, `https://updeled.gov.in/`, `https://upessc.up.gov.in/`
- **UP State:** `up_police` (150Q/300M/120m), `upsssc_pet` (100Q/100M/120m), `up_lekhpal` (100Q/100M/120m) — `https://uppbpb.gov.in/`, `https://upsssc.gov.in/`
- **Defence:** `nda` (150Q/600M/150m), `cds` (120Q/100M/120m sec-locked), `afcat` (100Q/300M/120m) — `https://upsc.gov.in/`, `https://afcat.cdac.in/`
- **Engg & CS:** `gate_cs`, `technical_recruitment`, `computer_awareness`, `ccc` — `https://student.nielit.gov.in/`, `https://www.nielit.gov.in/`
