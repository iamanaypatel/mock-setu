# Mock Setu 4.0 — Examination Pattern Catalog & Official Portal Sources

> **Verification Discipline:** In strict compliance with Phase 2 Section 3, Mock Setu **does not fabricate** official notification PDFs, notice publication dates, shift dates, or historical cutoffs. Cycle-specific notifications remain explicitly labeled `needs_reverification` or `practice_draft` in the database and student UI until an authorized Reviewer/Admin updates official notification links in `/admin -> Exams & Taxonomy` (`upsert_exam_full_cms`).

Source registry lives in [examPatterns.js](file:///Users/anaypatel/Downloads/MOCK%20SETU/src/lib/examPatterns.js) and PostgreSQL table `public.exam_versions`:

| Category | Exam | Stage | Total Qs / Marks / Duration | Marking (+ / -) | Conducting Organization | Authority Portal URL | Pattern Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SSC | SSC CGL | Tier-I | 100 Q / 200 M / 60m | +2 / -0.50 | Staff Selection Commission | https://ssc.gov.in/ | `needs_reverification` |
| SSC | SSC CHSL | Tier-I | 100 Q / 200 M / 60m | +2 / -0.50 | Staff Selection Commission | https://ssc.gov.in/ | `needs_reverification` |
| SSC | SSC MTS | Session I + II | 90 Q / 270 M / 90m (Sec-timed) | +3 / 0 & -1 | Staff Selection Commission | https://ssc.gov.in/ | `needs_reverification` |
| SSC | SSC GD Constable | CBE | 80 Q / 160 M / 60m | +2 / -0.25 | Staff Selection Commission | https://ssc.gov.in/ | `needs_reverification` |
| SSC | SSC CPO | Paper-I | 200 Q / 200 M / 120m | +1 / -0.25 | Staff Selection Commission | https://ssc.gov.in/ | `needs_reverification` |
| Railways | RRB NTPC (Graduate) | CBT-1 | 100 Q / 100 M / 90m | +1 / -1/3 | RRBs | https://www.rrbcdg.gov.in/ | `needs_reverification` |
| Railways | RRB NTPC (Undergraduate) | CBT-1 (10+2) | 100 Q / 100 M / 90m | +1 / -1/3 | RRBs | https://www.rrbcdg.gov.in/ | `needs_reverification` |
| Railways | RRB Group D | CBT | 100 Q / 100 M / 90m | +1 / -1/3 | RRBs | https://www.rrbcdg.gov.in/ | `needs_reverification` |
| Railways | RRB ALP | CBT-1 | 75 Q / 75 M / 60m | +1 / -1/3 | RRBs | https://www.rrbcdg.gov.in/ | `needs_reverification` |
| Railways | RRB Technician Gr. III | CBT | 100 Q / 100 M / 90m | +1 / -1/3 | RRBs | https://www.rrbcdg.gov.in/ | `needs_reverification` |
| Banking | IBPS PO | Prelims | 100 Q / 100 M / 60m (Sec-lock) | +1 / -0.25 | IBPS | https://www.ibps.in/ | `needs_reverification` |
| Banking | IBPS Clerk / CSA | Prelims | 100 Q / 100 M / 60m (Sec-lock) | +1 / -0.25 | IBPS | https://www.ibps.in/ | `needs_reverification` |
| Banking | SBI PO | Prelims | 100 Q / 100 M / 60m (Sec-lock) | +1 / -0.25 | SBI | https://sbi.co.in/web/careers | `needs_reverification` |
| Banking | SBI Clerk | Prelims | 100 Q / 100 M / 60m (Sec-lock) | +1 / -0.25 | SBI | https://sbi.co.in/web/careers | `needs_reverification` |
| Teaching | CTET | Paper-I / II | 150 Q / 150 M / 150m | +1 / 0 | CBSE | https://ctet.nic.in/ | `needs_reverification` |
| Teaching | UPTET | Paper-I / II | 150 Q / 150 M / 150m | +1 / 0 | UPBEB / UPESSC | https://updeled.gov.in/ | `needs_reverification` |
| Teaching | UP TGT Home Science | Written | 125 Q / 500 M / 120m | +4 / 0 | UPESSC | https://upsessb.pariksha.nic.in/ | `needs_reverification` |
| Teaching | UP TGT Subject Tracks | Subject Written | 125 Q / 500 M / 120m | +4 / 0 | UPESSC | https://upsessb.pariksha.nic.in/ | `practice_draft` |
| Teaching | UP PGT | Subject Written | 125 Q / 425 M / 120m | +3.4 / 0 | UPESSC | https://upsessb.pariksha.nic.in/ | `practice_draft` |
| UP State | UP Police Constable | Written | 150 Q / 300 M / 120m | +2 / -0.50 | UPPRPB | https://uppbpb.gov.in/ | `needs_reverification` |
| UP State | UPSSSC PET | Preliminary | 100 Q / 100 M / 120m | +1 / -0.25 | UPSSSC | https://upsssc.gov.in/ | `needs_reverification` |
| UP State | UP Lekhpal | Mains | 100 Q / 100 M / 120m | +1 / -0.25 | UPSSSC | https://upsssc.gov.in/ | `needs_reverification` |
| Defence | NDA (GAT & Maths) | Practice Track | 150 Q / 600 M / 150m | +4 / -1.33 | UPSC | https://upsc.gov.in/ | `needs_reverification` |
| Defence | CDS | Practice Track | 120 Q / 100 M / 120m (Sec-lock) | +0.83 / -1/3 ratio | UPSC | https://upsc.gov.in/ | `needs_reverification` |
| Defence | AFCAT | Online Exam | 100 Q / 300 M / 120m | +3 / -1 | Indian Air Force / C-DAC | https://afcat.cdac.in/ | `needs_reverification` |
| Engg & CS | GATE Computer Science | CS MCQ Practice | 65 Q / 100 M / 180m | +1 or 2 / -1/3 or 2/3 | IISc / Organizing IIT | https://gate2026.iitg.ac.in/ | `practice_draft` |
| Engg & CS | Technical CS/IT Recruitment | Objective CBT | 100 Q / 100 M / 90m | +1 / -0.25 | NIELIT / Public Bodies | https://www.nielit.gov.in/ | `practice_draft` |
| Engg & CS | Computer Awareness Mastery | Drills | 50 Q / 50 M / 40m | +1 / -0.25 | Mock Setu Practice Blueprint | — | `practice_draft` |
| Engg & CS | NIELIT CCC Practice | Concept CBT | 100 Q / 100 M / 90m | +1 / 0 | NIELIT | https://student.nielit.gov.in/ | `needs_reverification` |
