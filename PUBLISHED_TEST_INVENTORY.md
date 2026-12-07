# Published Test & Blueprint Inventory — Mock Setu 4.0

**Audit Date:** 2026-12-07  
**Live Catalog Probe:** Verified via `GET https://dsikcfkynxwfngaflpzy.supabase.co/rest/v1/public_published_tests_summary` -> currently `[]` (0 published tests on live production until operator runs CLI import + approves/publishes tests in `/admin`).

---

## 1. Validated Practice Test Blueprints (`content/private-imports/practice_test_blueprints.json`)

All 8 draft test blueprints reference verified IDs from `question_bank_v2.json` (`MS-0001`–`MS-0165`) with **0** repeated questions inside any blueprint and honest `original_practice` origin classification:

| Blueprint Slug | Title | Mode | Sections | Questions | Duration | Live Status |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `ssc-style-practice-01` | SSC-style full practice set 01 | `full_mock` | 4 | 100 | 60 min | Ready for import -> approve -> `publish_test` |
| `rrb-ntpc-style-practice-01` | RRB NTPC-style full practice set 01 | `full_mock` | 3 | 100 | 90 min | Ready for import -> approve -> `publish_test` |
| `home-science-mini-01` | Home Science mini practice 01 | `speed_mini` | 1 | 20 | 25 min | Ready for import -> approve -> `publish_test` |
| `general-science-mini-01` | General Science mini practice 01 | `speed_mini` | 1 | 20 | 20 min | Ready for import -> approve -> `publish_test` |
| `quant-sectional-01` | Quantitative Aptitude Sectional Practice 01 | `sectional` | 1 | 30 | 25 min | Ready for import -> approve -> `publish_test` |
| `reasoning-sectional-01` | General Reasoning Sectional Practice 01 | `sectional` | 1 | 30 | 25 min | Ready for import -> approve -> `publish_test` |
| `ga-sectional-01` | General Awareness Sectional Practice 01 | `sectional` | 1 | 40 | 25 min | Ready for import -> approve -> `publish_test` |
| `english-sectional-01` | English Comprehension Sectional Practice 01 | `sectional` | 1 | 25 | 15 min | Ready for import -> approve -> `publish_test` |

---

## 2. Dynamic / Personalized Practice Modes Supported Automatically Once Questions Are Published

| Practice Mode | Server Entrypoint (`start_attempt`) | Scoring & Ranking Policy |
| --- | --- | --- |
| Daily Practice Quiz | `p_mode = 'daily_practice'` | Dynamic 10-question set from `quant`, `reasoning`, `ga` (excluded from cohort leaderboard) |
| Custom & Topic-Wise Practice | `p_mode = 'custom_shared'` / `'topic'` / `'untimed_learning'` | Filters strictly `review_status = 'published'`; respects optional `topic` and shareable query config |
| Exact Mistake Notebook Reattempt | `p_mode = 'mistake_revision'` | Loads exact missed `questionIds` (strictly filtering `published` & `deleted_at IS NULL`); never leaks answer keys during attempt |
| Bookmarked Questions Practice | `p_mode = 'mistake_revision'` | Launches untimed revision attempt across saved bookmarks (`published` only) |
