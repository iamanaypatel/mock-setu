# Mock Setu 4.0 — Role Permissions Matrix

All permissions are enforced **server-side** inside PostgreSQL `SECURITY DEFINER` RPCs and Row-Level Security (RLS) policies, never solely in frontend JavaScript.

| Capability / RPC / Table | Anon (Guest) | Learner | Editor | Reviewer | Admin | Owner |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Public Discovery (`categories`, `exams`, `public_published_tests_summary`, published `resources`, published `announcements`, `site_settings`) | Read | Read | Read | Read | Read | Read |
| Start Attempt & CBT Participation (`start_attempt`, `save_responses`, `finalize_attempt`) | Guest-scoped | Active only* | Active only* | Active only* | Active only* | Active only* |
| Private Answer Keys (`private_assessment.answer_keys`) | Denied | Denied | Read/Write draft via CMS only | Read via `get_question_for_cms` | Full via CMS | Full via CMS |
| Access `/admin` Console & `get_admin_dashboard_analytics_cms` | Denied | Denied (403) | Allowed | Allowed | Allowed | Allowed |
| Global Search (`global_admin_search_cms`) | Denied | Denied | Content only (No Users) | Content only (No Users) | Full (incl. Users) | Full (incl. Users) |
| Taxonomy CRUD (`upsert_category_cms`, `upsert_subject_cms`, `upsert_topic_cms`, `upsert_subtopic_cms`) | Denied | Denied | Allowed | Exam verification updates | Allowed | Allowed |
| Official Blueprint Verification (`verification_status = 'verified'`) | Denied | Denied | Denied | Allowed | Allowed | Allowed |
| Question Create/Edit/Clone/Bulk Metadata/Import (`upsert_question_cms`, `clone_question_cms`, `bulk_assign_question_metadata_cms`) | Denied | Denied | Allowed (capped at `pending_review`) | View/Transition only | Allowed | Allowed |
| Approve / Publish / Archive / Restore Questions (`transition_question_status`, `bulk_transition_question_status_cms`) | Denied | Denied | Only `draft`/`pending_review` | Allowed | Allowed | Allowed |
| Test Builder (`upsert_test_cms`, `save_test_sections_cms`, `set_test_question_mapping_cms`) | Denied | Denied | Allowed | View only | Allowed | Allowed |
| Publish Mock Test (`publish_test`) | Denied | Denied | Denied | Allowed | Allowed | Allowed |
| Study Material Upload & Edit (`upsert_resource_cms`, Storage `study-materials` INSERT) | Denied | Denied | Draft/`pending_review` | Allowed (+ DELETE upload) | Allowed (+ DELETE upload) | Allowed (+ DELETE upload) |
| Support Issues (`list_issues_cms`, `update_issue_report_cms`) | Denied | Own report only | Allowed | Allowed | Allowed | Allowed |
| Student Directory & Details (`list_user_directory_cms`, `get_student_detail_cms`) | Denied | Denied | Denied | Denied | Allowed | Allowed |
| Restrict / Restore Student Accounts (`set_user_account_status_cms`) | Denied | Denied | Denied | Denied | Allowed (except Owners) | Allowed |
| Announcements & Public Site Settings (`upsert_announcement_cms`, `upsert_site_settings_cms`) | Denied | Denied | Denied | Denied | Allowed | Allowed |
| Audit Logs (`list_audit_logs_cms`) | Denied | Denied | Denied | Allowed | Allowed | Allowed |
| Export Bundle Metadata (`admin_export_bundle_cms(..., false)`) | Denied | Denied | Allowed | Allowed | Allowed | Allowed |
| Export Bundle **With Protected Answer Keys** (`admin_export_bundle_cms(..., true)`) | Denied | Denied | **Denied** | **Denied** | Allowed | Allowed |
| Assign Roles (`set_user_role_cms`) | Denied | Denied | Denied | Denied | `learner`, `editor`, `reviewer` only (Cannot touch `owner`) | All roles (Last owner protected) |

*\* Note: Restricted accounts (`profiles.account_status = 'restricted'`) are blocked at `start_attempt()` with `ACCOUNT_RESTRICTED`.*
