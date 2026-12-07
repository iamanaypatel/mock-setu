# Mock Setu 4.0 — Enterprise Admin Panel Operations Guide

Access the console at `/admin` (verified dynamically on the server via PostgreSQL RPC `get_user_role`). Unauthenticated visitors or non-staff accounts (`learner`) are denied server-side (`403 — Access Denied`).

## 1. Navigation & Global Tools
- **Collapsible Sidebar & Mobile Drawer:** Toggle desktop rail collapse (`72px` icon mode vs `260px` full nav) or slide-out navigation drawer on viewports `< 960px`.
- **Breadcrumbs:** Displays `Mock Setu Admin > Section Group > Current Module`.
- **Global Search (`Ctrl`/focus search bar):** Searches across Questions, Mock Tests, Exams, Resources, and (for Owner/Admin only) Users via `global_admin_search_cms`. Selecting any item jumps directly to its workspace.
- **Notification Center (Bell):** Aggregates actionable queues: pending review questions, open learner issue reports, and draft study resources.

## 2. Dashboard (`Dashboard`)
- Shows live database KPIs (Registered Students, Active Students, Avg Student Accuracy, Question Bank breakdown, Review Queue count, Mock Tests, Taxonomy depth, Open Issues).
- Filter metrics by **Today**, **7 Days**, **30 Days**, or a **Custom Date Range**.
- Interactive **Chart.js** graphs visualize registrations vs. attempts, question creation vs. publishing activity, popular published tests, and attempt completion status.

## 3. Exams & Taxonomy (`Exams & Taxonomy`)
Manage the complete hierarchy cleanly without leaving the CMS:
- **Categories:** Create/edit slugs, bilingual EN/HI titles, display sort order, and Archive/Restore categories.
- **Exams & Official Blueprint Versions:** Configure Category mapping, bilingual titles & descriptions, Featured flag (`is_featured`), Public visibility (`is_public`), Archive/Restore, Total Questions, Total Marks, Sectional Timing, Sectional Lock, CBT instructions, and official source verification (`source_title`, `source_url`, `verification_status`).
- **Subjects, Topics & Subtopics:** Create/edit subjects, subject topics (`topics`), and topic subtopics (`subtopics`).

## 4. Question Bank & Review Queue (`Question Bank` & `Review Queue`)
- **Paginated Search & Filters:** Server-side keyset cursor pagination (`list_questions_paginated_cms`) filtering by Subject Pool, Workflow Status, Difficulty, Origin (`original_practice`, `verified_pyq`, `user_authored`, `legacy_migrated`), Topic, and Subtopic.
- **Bilingual Editor & Live KaTeX Preview:** Edit Passage (EN/HI), Stem (EN/HI), 4 Options (EN/HI), Protected Answer Key (`correctIndex` stored strictly in `private_assessment.answer_keys`), Explanations (EN/HI), Source citation, Media URL, Tags, and Subtopic.
- **Clone as Draft & Archive Restore:** Clone any question into a fresh `draft` (`clone_question_cms`) or restore `archived` items back to `draft`.
- **Bulk Operations:** Select multiple rows to assign Topic, Subtopic, or Tags (`bulk_assign_question_metadata_cms`), submit to `pending_review`, approve, publish, or archive.
- **Student CBT Preview:** Inspect bilingual switching, passage layout, diagram image, options, and math rendering exactly as students see it.
- **Review Queue Workflow:** Reviewers inspect protected answer keys/explanations alongside `review_events` audit history, mark `in_review`, send back to `draft` with required correction notes, approve (`approved`), or publish (`published`).

## 5. Multi-Format Bulk Import Wizard (`Bulk Import`)
- Download starter templates directly from `/content/templates/question_import_template.json` or `/content/templates/question_import_template.csv`.
- Upload `.json`, `.csv`, or **Excel `.xlsx`** (parsed client-side via `read-excel-file/browser`), or paste raw CSV/JSON text.
- Set default Subject Pool, Topic, and Subtopic; interactively map spreadsheet columns and toggle `0-3 / A-D` vs `1-4` answer key encoding.
- Run **Validate & Preview** to detect missing fields, XSS patterns, invalid options, or ID/content duplicates against the database, download `import-errors.csv` if needed, and execute chunked server ingestion. Every bulk-imported question enters `pending_review`.

## 6. 6-Step Mock Test Builder (`Mock Test Builder`)
1. **Basic Info:** Slug, Mode (`full_mock`, `sectional`, `topic`, `speed_mini`, `daily_practice`, `untimed_learning`, `pyq`), Exam Blueprint alignment, bilingual titles/descriptions, Public & Featured flags.
2. **Pattern & Marking:** Duration, exact rational marking (`positiveNum`/`positiveDen`, `negativeNum`/`negativeDen`), Sectional Lock/Timing, Ranked Eligibility, Untimed Learning option, Option Shuffling, and bilingual CBT instructions.
3. **Sections:** Configure section subjects, titles, question quotas, and language policies (`bilingual`, `english_only`, `hindi_only`).
4. **Question Picker:** Search approved/published questions manually OR click **Auto-Pick Missing Quota** (`auto_select_questions_for_section_cms`) displaying live available question counts.
5. **Pre-Flight Validation & CBT Preview:** Verifies all section quotas match mapped questions.
6. **Persist, Publish & Share:** Saves new draft version cleanly without modifying already-attempted snapshots; Reviewers/Admins/Owners can publish via `publish_test` and copy the public student URL (`/test/<slug>`).

## 7. Students & Roles (`Students & Roles` — Owner & Admin Only)
- Inspect student directory, selected target exams, attempt counts, accuracy averages, and issue report counts.
- Open **Student Detail Modal** (`get_student_detail_cms`) to review recent attempt history & issues (no password hashes or tokens are ever exposed).
- **Restrict / Restore Access:** Restrict or restore student attempt privileges with mandatory audited reason (`set_user_account_status_cms`), enforced server-side inside `start_attempt`.
- **Assign Roles:** Promote/demote between `learner`, `editor`, `reviewer`, and (for Owners) `admin`/`owner`.

## 8. Study Materials (`Study Materials`)
- Manage all 8 resource types: `notes`, `chapter_notes`, `pyq`, `syllabus`, `current_affairs`, `formula`, `practice_instructions`, and `article`.
- Upload **PDF, PNG, JPG, or WEBP attachments (max 5 MB)** directly to the `study-materials` Supabase Storage bucket with MIME & size verification.

## 9. Reported Issues, Announcements & Website Settings, Analytics & Audit Governance
- **Reported Issues:** Filter open learner tickets, assign to yourself, record resolution notes, and jump directly to the reported question.
- **Announcements & Site Settings (Owner/Admin):** Publish homepage announcements (`announcement`, `test_release`, `exam_notice`, `maintenance`) and update public platform branding, maintenance banner, hero copy, support email, social links, footer disclaimer, and feature flags.
- **Reporting Analytics:** Inspect test completion rates, subject/difficulty accuracy charts, most skipped/reported questions, and export safe CSV reports.
- **Audit Logs & Export Governance:** Search immutable `audit_logs`, download scoped content exports (answer keys gated strictly to Owner/Admin), and follow CLI `pg_dump` full backup procedures documented in [DATABASE_CHANGES.md](file:///Users/anaypatel/Downloads/MOCK%20SETU/DATABASE_CHANGES.md).
