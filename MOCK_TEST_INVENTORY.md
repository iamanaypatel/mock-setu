# Mock Setu 4.0 — Phase 2B Mock Test Inventory

- **Blueprint Directory:** [`content/phase-2b/blueprints/`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/phase-2b/blueprints)
- **PYQ & Syllabus Portal References:** [`content/phase-2b/pyq_resources.json`](file:///Users/anaypatel/Downloads/MOCK%20SETU/content/phase-2b/pyq_resources.json)
- **Total Tests Configured:** **48 draft test blueprints** (`3` Full-Length Mocks, `15` Sectional Tests, `30` Topic-Wise Practice Tests) + **4** PYQ/Syllabus portal reference records.
- **Publication Status:** **100% `pending_review` / `draft` locally** (`0` published tests live in Supabase `public_published_tests_summary` pending service-role import and admin pattern verification).

## 1. Full-Length Mock Tests (`full_mocks.json` — 3 Blueprints)

| Slug | Title | Exam ID | Qs | Max Marks | Marking (`+/-`) | Duration | Sections | Review Status |
| --- | --- | --- | ---: | ---: | --- | ---: | --- | --- |
| `ssc-cgl-full-mock-01` | SSC CGL Tier-I Full-Length Mock Test 01 | `ssc_cgl` | 100 | 200 | `+2 / -1/2` | 60 min | `reasoning:25`, `ga:25`, `quant:25`, `english:25` | `pending_review` |
| `rrb-ntpc-full-mock-01` | RRB NTPC (Graduate) CBT-1 Full-Length Mock Test 01 | `rrb_ntpc` | 100 | 100 | `+1 / -1/3` | 90 min | `ga:40`, `quant:30`, `reasoning:30` | `pending_review` |
| `up-tgt-home-science-full-mock-01` | UP TGT Home Science Full-Length Mock Test 01 | `up_tgt_home_science` | 125 | 500 | `+4 / 0` | 120 min | `home_science:125` | `pending_review` |

## 2. Sectional Mock Tests (`sectional_tests.json` — 15 Blueprints)

| Slug | Title | Exam ID | Pool | Qs | Dur | Marking (`+/-`) | Difficulty | Status |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `sectional-quant-01` | Quantitative Aptitude Sectional Test 01 (Foundation & Arithmetic) | `ssc_cgl` | `quant` | 25 | 20m | `+2 / -1/2` | `easy` | `pending_review` |
| `sectional-quant-02` | Quantitative Aptitude Sectional Test 02 (Commercial Math & Ratio) | `rrb_ntpc` | `quant` | 25 | 22m | `+1 / -1/3` | `mixed` | `pending_review` |
| `sectional-quant-03` | Quantitative Aptitude Sectional Test 03 (Advanced, Algebra & Mensuration) | `ssc_chsl` | `quant` | 25 | 22m | `+2 / -1/2` | `mixed` | `pending_review` |
| `sectional-reasoning-01` | Reasoning Ability Sectional Test 01 (Verbal & Pattern Drill) | `ssc_cgl` | `reasoning` | 25 | 18m | `+2 / -1/2` | `easy` | `pending_review` |
| `sectional-reasoning-02` | Reasoning Ability Sectional Test 02 (Analytical & Direction/Ranking) | `rrb_ntpc` | `reasoning` | 25 | 20m | `+1 / -1/3` | `easy` | `pending_review` |
| `sectional-reasoning-03` | Reasoning Ability Sectional Test 03 (Syllogism & Seating Puzzles) | `ibps_po` | `reasoning` | 25 | 20m | `+1 / -1/4` | `mixed` | `pending_review` |
| `sectional-ga-01` | General Knowledge Sectional Test 01 (History, Polity & Indian Heritage) | `ssc_cgl` | `ga` | 25 | 15m | `+2 / -1/2` | `easy` | `pending_review` |
| `sectional-ga-02` | General Knowledge Sectional Test 02 (Geography, Economy & Environment) | `rrb_ntpc` | `ga` | 25 | 15m | `+1 / -1/3` | `easy` | `pending_review` |
| `sectional-science-01` | General Science Sectional Test 01 (Physics & Everyday Chemistry) | `rrb_ntpc` | `science` | 25 | 18m | `+1 / -1/3` | `easy` | `pending_review` |
| `sectional-science-02` | General Science Sectional Test 02 (Biology, Health & Mixed Science) | `rrb_group_d` | `science` | 25 | 18m | `+1 / -1/3` | `mixed` | `pending_review` |
| `sectional-english-01` | English Language Sectional Test 01 (Grammar & Error Spotting) | `ssc_cgl` | `english` | 25 | 15m | `+2 / -1/2` | `mixed` | `pending_review` |
| `sectional-english-02` | English Language Sectional Test 02 (Vocabulary, Idioms & Reading) | `ibps_po` | `english` | 25 | 15m | `+1 / -1/4` | `mixed` | `pending_review` |
| `sectional-home-science-01` | Home Science Sectional Test 01 (Food, Nutrition & Clinical Dietetics) | `up_tgt_home_science` | `home_science` | 25 | 25m | `+4 / 0` | `mixed` | `pending_review` |
| `sectional-home-science-02` | Home Science Sectional Test 02 (Human Development & Family Studies) | `up_tgt_home_science` | `home_science` | 25 | 25m | `+4 / 0` | `mixed` | `pending_review` |
| `sectional-home-science-03` | Home Science Sectional Test 03 (Textiles, Resource Management & Extension) | `up_tgt_home_science` | `home_science` | 25 | 25m | `+4 / 0` | `mixed` | `pending_review` |

## 3. Topic-Wise Practice Tests (`topic_tests.json` — 30 Blueprints)

| # | Slug | Title | Pool | Exam ID | Qs | Dur | Marking | Diff |
| ---: | --- | --- | --- | --- | ---: | ---: | --- | --- |
| 1 | `topic-quant-percentage` | Percentage Topic Practice | `quant` | `ssc_cgl` | 9 | 10m | `+2/-1/2` | `easy` |
| 2 | `topic-quant-profit-loss` | Profit, Loss & Discount Practice | `quant` | `ssc_cgl` | 9 | 10m | `+2/-1/2` | `easy` |
| 3 | `topic-quant-ratio-proportion` | Ratio & Proportion Practice | `quant` | `ssc_cgl` | 9 | 10m | `+2/-1/2` | `mixed` |
| 4 | `topic-quant-averages` | Averages & Ages Practice | `quant` | `rrb_ntpc` | 9 | 10m | `+1/-1/3` | `easy` |
| 5 | `topic-quant-interest` | Simple & Compound Interest Practice | `quant` | `ssc_cgl` | 13 | 15m | `+2/-1/2` | `mixed` |
| 6 | `topic-quant-time-work` | Time, Work & Pipes Practice | `quant` | `ssc_cgl` | 8 | 10m | `+2/-1/2` | `hard` |
| 7 | `topic-quant-speed-distance` | Time, Speed, Trains & Boats Practice | `quant` | `rrb_ntpc` | 10 | 12m | `+1/-1/3` | `easy` |
| 8 | `topic-quant-algebra-geometry` | Algebra, Geometry & Mensuration Practice | `quant` | `ssc_cgl` | 20 | 24m | `+2/-1/2` | `mixed` |
| 9 | `topic-reasoning-series` | Number & Alphabet Series Practice | `reasoning` | `ssc_cgl` | 15 | 15m | `+2/-1/2` | `easy` |
| 10 | `topic-reasoning-analogy` | Analogy & Classification Practice | `reasoning` | `ssc_cgl` | 15 | 15m | `+2/-1/2` | `mixed` |
| 11 | `topic-reasoning-coding` | Coding-Decoding Practice | `reasoning` | `rrb_ntpc` | 13 | 12m | `+1/-1/3` | `mixed` |
| 12 | `topic-reasoning-direction-ranking` | Direction Sense, Order & Ranking Practice | `reasoning` | `ssc_cgl` | 15 | 15m | `+2/-1/2` | `easy` |
| 13 | `topic-reasoning-syllogism-puzzles` | Syllogism, Blood Relations & Seating Puzzles | `reasoning` | `ibps_po` | 15 | 18m | `+1/-1/4` | `mixed` |
| 14 | `topic-ga-history` | Indian History & National Movement Practice | `ga` | `ssc_cgl` | 14 | 10m | `+2/-1/2` | `easy` |
| 15 | `topic-ga-geography` | Indian & World Geography Practice | `ga` | `rrb_ntpc` | 14 | 10m | `+1/-1/3` | `easy` |
| 16 | `topic-ga-polity-economy` | Indian Polity, Economy & Ecology Practice | `ga` | `ssc_cgl` | 15 | 12m | `+2/-1/2` | `mixed` |
| 17 | `topic-science-physics` | General Physics Topic Practice | `science` | `rrb_ntpc` | 17 | 14m | `+1/-1/3` | `mixed` |
| 18 | `topic-science-chemistry` | General Chemistry Topic Practice | `science` | `rrb_group_d` | 16 | 14m | `+1/-1/3` | `easy` |
| 19 | `topic-science-biology` | Biology, Nutrition & Diseases Practice | `science` | `rrb_ntpc` | 17 | 14m | `+1/-1/3` | `mixed` |
| 20 | `topic-english-grammar-errors` | English Grammar & Error Spotting Practice | `english` | `ssc_cgl` | 18 | 14m | `+2/-1/2` | `mixed` |
| 21 | `topic-english-vocab-reading` | English Vocabulary, Spelling & RC Practice | `english` | `ssc_chsl` | 18 | 14m | `+2/-1/2` | `easy` |
| 22 | `topic-hindi-vyakaran-sandhi` | Hindi Sandhi, Samas & Grammar Practice | `hindi` | `up_police` | 18 | 15m | `+2/-1/2` | `mixed` |
| 23 | `topic-hindi-shabdavali` | Hindi Synonyms, Antonyms & Idioms Practice | `hindi` | `upsssc_pet` | 12 | 10m | `+1/-1/4` | `mixed` |
| 24 | `topic-hs-food-nutrition` | Home Science: Food & Nutrition Practice | `home_science` | `up_tgt_home_science` | 20 | 20m | `+4/0` | `mixed` |
| 25 | `topic-hs-human-development` | Home Science: Human & Child Development | `home_science` | `up_tgt_home_science` | 20 | 20m | `+4/0` | `mixed` |
| 26 | `topic-hs-textiles-clothing` | Home Science: Textiles & Clothing Practice | `home_science` | `up_tgt_home_science` | 20 | 20m | `+4/0` | `mixed` |
| 27 | `topic-hs-resource-management` | Home Science: Resource Management & Ergonomics | `home_science` | `up_tgt_home_science` | 20 | 20m | `+4/0` | `mixed` |
| 28 | `topic-hs-extension-education` | Home Science: Extension Education & Health | `home_science` | `up_tgt_home_science` | 20 | 20m | `+4/0` | `mixed` |
| 29 | `topic-computer-fundamentals-office` | Computer Fundamentals, OS & MS Office Practice | `computer` | `ssc_cgl` | 15 | 12m | `+2/-1/2` | `mixed` |
| 30 | `topic-computer-networking-dbms-security` | Computer Networking, DBMS & Cybersecurity | `computer` | `ssc_chsl` | 15 | 12m | `+2/-1/2` | `mixed` |

## 4. PYQ & Syllabus Portal References (`pyq_resources.json` — 4 Records)

1. **SSC CGL Tier-I Official Exam Pattern & PYQ Archive Guide** (`kind: 'pyq'`, `exam_id: 'ssc_cgl'`, `source_url: 'https://ssc.gov.in/'`, `review_status: 'pending_review'`)
2. **RRB NTPC Graduate (CEN 05/2024) CBT-1 Official Pattern & PYQ Guide** (`kind: 'pyq'`, `exam_id: 'rrb_ntpc'`, `source_url: 'https://www.rrbcdg.gov.in/'`, `review_status: 'pending_review'`)
3. **UP TGT Home Science Official Exam Scheme & Paper Archive Guide** (`kind: 'pyq'`, `exam_id: 'up_tgt_home_science'`, `source_url: 'https://upessc.up.gov.in/'`, `review_status: 'pending_review'`)
4. **UP TGT Home Science Detailed Unit-Wise Syllabus Reference (5 Core Units)** (`kind: 'syllabus'`, `exam_id: 'up_tgt_home_science'`, `source_url: 'https://upessc.up.gov.in/'`, `review_status: 'pending_review'`)
