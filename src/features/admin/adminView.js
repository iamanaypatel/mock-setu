/**
 * Protected Admin CMS (/admin):
 * Server-enforced role verification (owner | admin | editor | reviewer) via get_user_role RPC & PostgreSQL RLS.
 * Includes: Real Overview KPIs, Question CMS (with Passages/Media/Duplicates/Bulk Review), Dry-Run Bulk Import,
 * Full Test Builder & Publish Gate, Categories/Subjects/Topics/Exam Patterns CRUD, User Role Directory, & Audit Logs.
 */
import { el, formatDateTime, renderMathSafeText } from '../../lib/dom.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import {
  ALLOWED_DIFFICULTIES,
  ALLOWED_ORIGINS,
  ALLOWED_POOLS,
  computeQuestionFingerprint,
  dryRunImport,
  validateQuestionInput,
} from '../../lib/validation.js';
import { navigate } from '../../lib/router.js';
import { openModal, showToast } from '../../components/shell.js';
import { signOutUser } from '../auth/authService.js';

const TEST_MODES = ['full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq'];
const LANGUAGE_POLICIES = ['bilingual', 'english_only', 'hindi_only'];

export async function renderAdminView(ctx) {
  const { user } = ctx.state;
  const client = getSupabaseClient();

  if (!user || ctx.state.passwordRecovery) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Authentication Required' }),
      el('p', {
        className: 'muted',
        text: ctx.state.passwordRecovery
          ? 'Complete password reset first and sign in normally to access CMS administration.'
          : 'Sign in with an authorized staff account to access the CMS.',
      }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        text: ctx.state.passwordRecovery ? 'Continue Password Reset' : 'Sign In',
        onClick: () => navigate(ctx.state.passwordRecovery ? '/login?recovery=1' : '/login'),
      }),
    ]);
  }

  // Re-verify role directly from server RPC on mount (never trust client-side state alone)
  const { data: verifiedRole, error: roleErr } = await client.rpc('get_user_role', { p_uid: user.id });
  if (roleErr || !['owner', 'admin', 'editor', 'reviewer'].includes(verifiedRole)) {
    return el('div', { className: 'card notice-banner danger stack-md' }, [
      el('h1', { text: '403 — Access Denied' }),
      el('p', { text: roleErr ? roleErr.message : `Your account role (${verifiedRole || 'learner'}) is not authorized for /admin CMS operations.` }),
      el('button', { type: 'button', className: 'btn btn-sm', text: 'Return to Dashboard', onClick: () => navigate('/dashboard') }),
    ]);
  }

  const canEdit = ['owner', 'admin', 'editor'].includes(verifiedRole);
  const canApprove = ['owner', 'admin', 'reviewer'].includes(verifiedRole);
  const canManageRoles = ['owner', 'admin'].includes(verifiedRole);

  let activeTab = 'overview';
  const root = el('div', { className: 'stack-lg' });
  const tabContent = el('div', { className: 'stack-md' });
  const tabsBar = el('div', { className: 'tabs-bar' });

  function renderTabs() {
    const tabs = [
      { id: 'overview', label: '0. Overview' },
      { id: 'questions', label: '1. Questions & Review' },
      { id: 'import', label: '2. Bulk Import' },
      { id: 'tests', label: '3. Test Builder & Publish' },
      { id: 'exams', label: '4. Exams & Taxonomy' },
      ...(canManageRoles ? [{ id: 'users', label: '5. Users & Roles' }] : []),
      { id: 'audit', label: `${canManageRoles ? '6' : '5'}. Issues & Audit Log` },
    ];
    tabsBar.replaceChildren(
      ...tabs.map((tb) =>
        el('button', {
          type: 'button',
          className: `btn btn-sm ${activeTab === tb.id ? 'btn-primary' : ''}`,
          text: tb.label,
          onClick: () => {
            activeTab = tb.id;
            renderTabs();
            void loadTab();
          },
        })
      )
    );
  }

  async function renderOverviewTab() {
    const { data: stats, error } = await client.rpc('get_admin_overview_stats_cms');
    if (error || !stats) {
      tabContent.replaceChildren(el('div', { className: 'notice-banner danger', text: error?.message || 'Unable to load admin overview statistics (ensure migration 006 is applied).' }));
      return;
    }
    const kpi = (label, value, sub = '') =>
      el('div', { className: 'card-pale stack-sm' }, [
        el('div', { className: 'small muted', text: label }),
        el('strong', { style: { fontSize: '1.45rem' }, text: String(value ?? 0) }),
        sub ? el('div', { className: 'small muted', text: sub }) : null,
      ]);

    tabContent.replaceChildren(
      el('div', { className: 'card stack-md' }, [
        el('h2', { text: 'Live Platform Overview (Verified Database Counts)' }),
        el('div', { className: 'grid-4' }, [
          kpi('Registered Students', stats.registered_students, `Active 30d: ${stats.active_students}`),
          kpi('Total Questions', stats.total_questions, `Published: ${stats.published_questions} • Pending: ${stats.pending_questions}`),
          kpi('Exams & Tests', `${stats.public_exams}/${stats.total_exams} exams`, `Published Tests: ${stats.published_tests} • Drafts: ${stats.draft_tests}`),
          kpi('Attempts & Issues', stats.completed_attempts, `Open Issues: ${stats.open_issues} / ${stats.total_issues}`),
        ]),
        el('h3', { text: 'Recent Administrative Activities' }),
        (stats.recent_activities || []).length === 0
          ? el('p', { className: 'small muted', text: 'No administrative audit activity logged yet.' })
          : el('ul', { className: 'small muted', style: { margin: 0, paddingLeft: '18px' } }, (stats.recent_activities || []).map((l) =>
              el('li', { text: `${formatDateTime(l.created_at)} — [${l.actor_role}] ${l.action} on ${l.entity_type}:${l.entity_id} (${l.summary})` })
            )),
      ])
    );
  }

  async function renderQuestionsTab() {
    let poolFilter = '';
    let statusFilter = '';
    let search = '';
    let page = 0;
    const pageSize = 20;
    const selectedIds = new Set();
    const tableWrap = el('div', { className: 'stack-md' });

    function openQuestionModal(existing = null, existingFps = new Set()) {
      const form = existing
        ? {
            ...existing,
            passage_en: existing.passage_en || '',
            passage_hi: existing.passage_hi || '',
            mediaUrl: existing.mediaUrl || '',
            options_en: Array.isArray(existing.options_en) ? [...existing.options_en] : ['', '', '', ''],
            options_hi: Array.isArray(existing.options_hi) ? [...existing.options_hi] : ['', '', '', ''],
            tags: Array.isArray(existing.tags) ? [...existing.tags] : [],
            reviewStatus: existing.reviewStatus === 'published' ? 'pending_review' : (existing.reviewStatus || 'pending_review'),
          }
        : {
            id: `MS-${Date.now().toString(36).toUpperCase()}`,
            subjectPool: 'quant',
            topic: 'general',
            difficulty: 'medium',
            question_en: '',
            question_hi: '',
            passage_en: '',
            passage_hi: '',
            mediaUrl: '',
            options_en: ['', '', '', ''],
            options_hi: ['', '', '', ''],
            correctIndex: 0,
            explanation_en: '',
            explanation_hi: '',
            origin: 'original_practice',
            tags: [],
            reviewStatus: 'pending_review',
          };
      const errEl = el('p', { className: 'small', style: { color: 'var(--danger)' } });
      openModal({
        title: existing ? `Edit Question ${existing.id} (Creates New Version)` : 'Create Question Version',
        bodyNodes: [
          el('div', { className: 'form-grid' }, [
            el('input', { type: 'text', value: form.id, readOnly: Boolean(existing), placeholder: 'Canonical ID', onInput: (e) => { form.id = e.target.value; } }),
            el('select', { onChange: (e) => { form.subjectPool = e.target.value; } }, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === form.subjectPool }))),
            el('input', { type: 'text', value: form.topic, placeholder: 'Topic', onInput: (e) => { form.topic = e.target.value; } }),
            el('select', { onChange: (e) => { form.difficulty = e.target.value; } }, ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d, selected: d === form.difficulty }))),
            el('select', { onChange: (e) => { form.origin = e.target.value; } }, ALLOWED_ORIGINS.map((o) => el('option', { value: o, text: o, selected: o === form.origin }))),
            el('input', { type: 'text', value: (form.tags || []).join(', '), placeholder: 'Tags (comma-separated)', onInput: (e) => { form.tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); } }),
          ]),
          el('input', { type: 'url', value: form.mediaUrl || '', placeholder: 'Optional Image URL (https://...)', onInput: (e) => { form.mediaUrl = e.target.value; } }),
          el('textarea', { value: form.passage_en || '', placeholder: 'Optional Comprehension Passage EN', onInput: (e) => { form.passage_en = e.target.value; } }),
          el('textarea', { value: form.passage_hi || '', placeholder: 'Optional Comprehension Passage HI', onInput: (e) => { form.passage_hi = e.target.value; } }),
          el('textarea', { value: form.question_en, placeholder: 'Question EN (supports $KaTeX$)', onInput: (e) => { form.question_en = e.target.value; } }),
          el('textarea', { value: form.question_hi, placeholder: 'Question HI', onInput: (e) => { form.question_hi = e.target.value; } }),
          el('div', { className: 'grid-2' }, [
            el('div', { className: 'stack-sm' }, [0, 1, 2, 3].map((i) => el('input', { type: 'text', value: form.options_en[i] || '', placeholder: `EN Opt ${i + 1}`, onInput: (e) => { form.options_en[i] = e.target.value; } }))),
            el('div', { className: 'stack-sm' }, [0, 1, 2, 3].map((i) => el('input', { type: 'text', value: form.options_hi[i] || '', placeholder: `HI Opt ${i + 1}`, onInput: (e) => { form.options_hi[i] = e.target.value; } }))),
          ]),
          el('select', { onChange: (e) => { form.correctIndex = Number(e.target.value); } }, [0, 1, 2, 3].map((i) => el('option', { value: String(i), text: `Correct Index: ${i} (${String.fromCharCode(65 + i)})`, selected: i === Number(form.correctIndex) }))),
          el('textarea', { value: form.explanation_en || '', placeholder: 'Explanation EN', onInput: (e) => { form.explanation_en = e.target.value; } }),
          el('textarea', { value: form.explanation_hi || '', placeholder: 'Explanation HI', onInput: (e) => { form.explanation_hi = e.target.value; } }),
          errEl,
        ],
        actions: [
          { label: 'Cancel' },
          {
            label: 'Save New Version',
            variant: 'btn-primary',
            onClick: async () => {
              const check = validateQuestionInput(form);
              if (!check.ok) {
                errEl.textContent = check.errors.join(' | ');
                return false;
              }
              if (!existing) {
                const fp = computeQuestionFingerprint(check.question);
                if (existingFps.has(fp)) {
                  errEl.textContent = 'Duplicate warning: another active question matches this stem + options.';
                  return false;
                }
              }
              const { error } = await client.rpc('upsert_question_cms', { p_payload: check.question });
              if (error) {
                errEl.textContent = error.message;
                return false;
              }
              showToast(`Saved ${check.question.id}`);
              await fetchPage();
              return true;
            },
          },
        ],
      });
    }

    async function runBulkTransition(targetStatus) {
      if (selectedIds.size === 0) return;
      const { data, error } = await client.rpc('bulk_transition_questions_cms', {
        p_question_ids: Array.from(selectedIds),
        p_to_status: targetStatus,
      });
      if (error) {
        showToast(error.message);
        return;
      }
      showToast(`Bulk ${targetStatus}: updated ${data?.updated ?? 0}, skipped ${data?.skipped ?? 0}`);
      selectedIds.clear();
      await fetchPage();
    }

    async function fetchPage() {
      let query = client
        .from('questions')
        .select('*, question_versions(*)', { count: 'exact' })
        .is('deleted_at', null)
        .order('updated_at', { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);

      if (poolFilter) query = query.eq('subject_pool', poolFilter);
      if (statusFilter) query = query.eq('review_status', statusFilter);
      if (search.trim()) query = query.ilike('id', `%${search.trim()}%`);

      const { data: rows, count, error } = await query;
      if (error) {
        tableWrap.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
        return;
      }

      const fps = new Set((rows || []).map((q) => {
        const ver = (q.question_versions || []).find((v) => v.version === q.current_version) || q.question_versions?.[0];
        return computeQuestionFingerprint({ subjectPool: q.subject_pool, question_en: ver?.question_en, options_en: ver?.options_en });
      }));

      tableWrap.replaceChildren(
        el('div', { className: 'space-between' }, [
          el('div', { className: 'flex-row' }, [
            el('span', { className: 'small muted', text: `Total matching: ${count ?? 0}` }),
            selectedIds.size > 0
              ? el('div', { className: 'flex-row' }, [
                  el('span', { className: 'badge badge-blue', text: `${selectedIds.size} selected` }),
                  el('button', { type: 'button', className: 'btn btn-sm', text: 'Bulk In Review', onClick: () => void runBulkTransition('in_review') }),
                  canApprove ? el('button', { type: 'button', className: 'btn btn-sm', text: 'Bulk Approve', onClick: () => void runBulkTransition('approved') }) : null,
                  canApprove ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Bulk Publish', onClick: () => void runBulkTransition('published') }) : null,
                  canApprove ? el('button', { type: 'button', className: 'btn btn-sm', text: 'Bulk Archive', onClick: () => void runBulkTransition('archived') }) : null,
                ])
              : null,
          ]),
          canEdit
            ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+ New Question', onClick: () => openQuestionModal(null, fps) })
            : null,
        ]),
        el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [
              el('th', {}, el('input', {
                type: 'checkbox',
                'aria-label': 'Select all rows',
                checked: (rows || []).length > 0 && (rows || []).every((r) => selectedIds.has(r.id)),
                onChange: (e) => {
                  if (e.target.checked) (rows || []).forEach((r) => selectedIds.add(r.id));
                  else (rows || []).forEach((r) => selectedIds.delete(r.id));
                  void fetchPage();
                },
              })),
              el('th', { text: 'ID / Ver' }),
              el('th', { text: 'Pool / Topic' }),
              el('th', { text: 'Preview (EN)' }),
              el('th', { text: 'Status' }),
              el('th', { text: 'Workflow Actions' }),
            ])),
            el('tbody', {}, (rows || []).map((q) => {
              const ver = (q.question_versions || []).find((v) => v.version === q.current_version) || q.question_versions?.[0];
              const previewNode = el('td', {});
              previewNode.appendChild(renderMathSafeText((ver?.question_en || '').slice(0, 95)));
              return el('tr', {}, [
                el('td', {}, el('input', {
                  type: 'checkbox',
                  checked: selectedIds.has(q.id),
                  onChange: (e) => {
                    if (e.target.checked) selectedIds.add(q.id);
                    else selectedIds.delete(q.id);
                    void fetchPage();
                  },
                })),
                el('td', { text: `${q.id} (v${q.current_version})` }),
                el('td', { text: `${q.subject_pool} / ${q.topic}` }),
                previewNode,
                el('td', {}, el('span', { className: q.review_status === 'published' ? 'badge badge-green' : 'badge badge-warn', text: q.review_status })),
                el('td', {}, el('div', { className: 'flex-row' }, [
                  canEdit
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Edit',
                        onClick: async () => {
                          const { data: fullQ, error: qErr } = await client.rpc('get_question_for_cms', { p_question_id: q.id });
                          if (qErr) showToast(qErr.message);
                          else openQuestionModal(fullQ, fps);
                        },
                      })
                    : null,
                  ['draft', 'pending_review'].includes(q.review_status)
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'In Review',
                        onClick: async () => {
                          const { error: trErr } = await client.rpc('transition_question_status', { p_question_id: q.id, p_to_status: 'in_review' });
                          if (trErr) showToast(trErr.message);
                          else await fetchPage();
                        },
                      })
                    : null,
                  canApprove && ['pending_review', 'in_review'].includes(q.review_status)
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Approve',
                        onClick: async () => {
                          const { error: trErr } = await client.rpc('transition_question_status', { p_question_id: q.id, p_to_status: 'approved' });
                          if (trErr) showToast(trErr.message);
                          else await fetchPage();
                        },
                      })
                    : null,
                  canApprove && q.review_status === 'approved'
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-primary btn-sm',
                        text: 'Publish',
                        onClick: async () => {
                          const { error: trErr } = await client.rpc('transition_question_status', { p_question_id: q.id, p_to_status: 'published' });
                          if (trErr) showToast(trErr.message);
                          else await fetchPage();
                        },
                      })
                    : null,
                  canApprove && q.review_status !== 'archived'
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Archive',
                        onClick: async () => {
                          const { error: trErr } = await client.rpc('transition_question_status', { p_question_id: q.id, p_to_status: 'archived' });
                          if (trErr) showToast(trErr.message);
                          else await fetchPage();
                        },
                      })
                    : null,
                ])),
              ]);
            })),
          ]),
        ]),
        el('div', { className: 'flex-row', style: { justifyContent: 'center' } }, [
          el('button', { type: 'button', className: 'btn btn-sm', disabled: page === 0, text: 'Prev', onClick: () => { page -= 1; void fetchPage(); } }),
          el('span', { className: 'small', text: `Page ${page + 1}` }),
          el('button', { type: 'button', className: 'btn btn-sm', disabled: (rows || []).length < pageSize, text: 'Next', onClick: () => { page += 1; void fetchPage(); } }),
        ])
      );
    }

    tabContent.replaceChildren(
      el('div', { className: 'card-pale form-grid' }, [
        el('input', { type: 'search', placeholder: 'Filter by Question ID...', onInput: (e) => { search = e.target.value; page = 0; void fetchPage(); } }),
        el('select', { onChange: (e) => { poolFilter = e.target.value; page = 0; void fetchPage(); } }, [
          el('option', { value: '', text: 'All Subject Pools' }),
          ...ALLOWED_POOLS.map((p) => el('option', { value: p, text: p })),
        ]),
        el('select', { onChange: (e) => { statusFilter = e.target.value; page = 0; void fetchPage(); } }, [
          el('option', { value: '', text: 'All Review Statuses' }),
          ...['draft', 'pending_review', 'in_review', 'approved', 'published', 'archived'].map((s) => el('option', { value: s, text: s })),
        ]),
      ]),
      tableWrap
    );
    await fetchPage();
  }

  async function renderImportTab() {
    let rawText = '';
    let targetPool = 'quant';
    let preview = null;
    const outBox = el('div', { className: 'stack-md' });
    const textarea = el('textarea', {
      style: { minHeight: '150px', fontFamily: 'monospace', fontSize: '0.84rem' },
      placeholder: 'Upload or paste JSON/CSV batch. All imported rows enter pending_review queue.',
      onInput: (e) => { rawText = e.target.value; },
    });

    tabContent.replaceChildren(
      el('div', { className: 'card stack-md' }, [
        el('h2', { text: 'Private Bulk Import (Dry Run -> Pending Review)' }),
        el('div', { className: 'form-grid' }, [
          el('input', {
            type: 'file',
            accept: '.json,.csv',
            onChange: async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              rawText = await f.text();
              textarea.value = rawText;
            },
          }),
          el('select', { onChange: (e) => { targetPool = e.target.value; } }, ALLOWED_POOLS.map((p) => el('option', { value: p, text: `Default pool: ${p}` }))),
        ]),
        textarea,
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Validate & Preview Batch',
          onClick: async () => {
            const { data: existingRows } = await client.from('questions').select('id');
            const existingIds = new Set((existingRows || []).map((r) => r.id));
            preview = dryRunImport(rawText, existingIds, new Set(), { targetPool });
            if (!preview.ok) {
              outBox.replaceChildren(el('div', { className: 'notice-banner danger', text: preview.fatalError }));
              return;
            }
            const totalCount = preview.valid.length + preview.duplicates.length + preview.errors.length;
            outBox.replaceChildren(
              el('div', { className: 'card-pale stack-sm' }, [
                el('div', { className: 'flex-row' }, [
                  el('span', { className: 'badge', text: `Total Input: ${totalCount}` }),
                  el('span', { className: 'badge badge-green', text: `Valid: ${preview.valid.length}` }),
                  el('span', { className: 'badge badge-warn', text: `Duplicates skipped: ${preview.duplicates.length}` }),
                  el('span', { className: 'badge badge-danger', text: `Invalid / Errors: ${preview.errors.length}` }),
                ]),
                preview.errors.length
                  ? el('ul', { className: 'small', style: { color: 'var(--danger)' } }, preview.errors.slice(0, 15).map((e) => el('li', { text: `Row ${e.row}: ${e.reasons.join('; ')}` })))
                  : null,
                el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-sm',
                  disabled: preview.valid.length === 0 || !canEdit,
                  text: `Import ${preview.valid.length} Questions to Pending Review`,
                  onClick: async () => {
                    let okCount = 0;
                    for (const q of preview.valid) {
                      const { error } = await client.rpc('upsert_question_cms', { p_payload: q });
                      if (error) {
                        showToast(`Failed on ${q.id}: ${error.message}`);
                        return;
                      }
                      okCount += 1;
                    }
                    showToast(`Imported ${okCount} item(s) to pending_review`);
                    outBox.replaceChildren(el('div', { className: 'notice-banner success', text: `Imported ${okCount} items into pending_review queue.` }));
                  },
                }),
              ])
            );
          },
        }),
        outBox,
      ])
    );
  }

  async function renderTestsTab() {
    let selectedTestId = null;
    const builderArea = el('div', { className: 'stack-md' });
    const listArea = el('div', { className: 'stack-md' });

    const [{ data: subjects }, { data: exams }] = await Promise.all([
      client.from('subjects').select('*').order('name_en'),
      client.from('exams').select('id, title_en, exam_versions(id, version)').order('title_en'),
    ]);
    const subjectList = subjects || [];
    const examVersionOptions = [];
    for (const ex of exams || []) {
      for (const ev of ex.exam_versions || []) {
        examVersionOptions.push({ id: ev.id, label: `${ex.title_en} (v${ev.version})` });
      }
    }

    async function loadBuilder(testId = null) {
      selectedTestId = testId;
      let state = null;
      if (testId) {
        const { data, error } = await client.rpc('get_test_builder_state_cms', { p_test_id: testId });
        if (error) {
          builderArea.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
          return;
        }
        state = data;
      }

      const t = state?.test || null;
      const v = state?.version || null;
      const form = {
        id: t?.id || null,
        slug: t?.slug || `mock-${Date.now().toString(36)}`,
        title_en: t?.title_en || '',
        title_hi: t?.title_hi || '',
        mode: t?.mode || 'full_mock',
        examVersionId: t?.exam_version_id || '',
        isFixed: t?.is_fixed ?? true,
        isRankedEligible: t?.is_ranked_eligible ?? true,
        isPublic: t?.is_public ?? true,
        durationMin: v?.duration_min ?? 60,
        positiveNum: v?.positive_num ?? 2,
        positiveDen: v?.positive_den ?? 1,
        negativeNum: v?.negative_num ?? 1,
        negativeDen: v?.negative_den ?? 2,
        sectionalTiming: v?.sectional_timing ?? false,
        sectionalLock: v?.sectional_lock ?? false,
        answeredMarkedCountsAsAttempted: v?.answered_marked_counts_as_attempted ?? true,
        shuffleOptions: v?.shuffle_options ?? false,
        instructions_en: v?.instructions_en || '',
        instructions_hi: v?.instructions_hi || '',
      };

      let sections = (state?.sections || []).map((s) => ({ ...s }));
      if (sections.length === 0) {
        sections = [
          { id: null, subject_id: subjectList[0]?.id || 'quant', title_en: 'Quantitative Aptitude', title_hi: 'मात्रात्मक अभिरुचि', required_count: 10, duration_min: '', language_policy: 'bilingual' },
        ];
      }

      let mappings = (state?.mappings || []).map((m) => ({ ...m }));
      let activeSectionId = sections[0]?.id || null;
      let pickerPool = '';
      let pickerTopic = '';
      let pickerDiff = '';
      let pickerApprovedOnly = true;
      let pickerSearch = '';

      const sectionsBox = el('div', { className: 'stack-sm' });
      const mappingBox = el('div', { className: 'stack-md' });
      const publishBox = el('div', { className: 'stack-sm' });

      function renderSectionsEditor() {
        const isVersionPublished = Boolean(v?.published_at);
        sectionsBox.replaceChildren(
          el('div', { className: 'space-between' }, [
            el('h3', { text: 'Step 2: Configure Test Sections & Quotas' }),
            canEdit && t && !isVersionPublished
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: '+ Add Section',
                  onClick: () => {
                    sections.push({
                      id: null,
                      subject_id: subjectList[0]?.id || 'quant',
                      title_en: `Section ${sections.length + 1}`,
                      title_hi: `भाग ${sections.length + 1}`,
                      required_count: 10,
                      duration_min: '',
                      language_policy: 'bilingual',
                    });
                    renderSectionsEditor();
                  },
                })
              : null,
          ]),
          !t ? el('p', { className: 'small muted', text: 'Save Step 1 test metadata first to unlock section and question mapping.' }) : null,
          isVersionPublished ? el('p', { className: 'notice-banner warn small', text: 'Current version is published. Save Step 1 first to branch a new draft version cleanly.' }) : null,
          ...sections.map((sec, idx) =>
            el('div', { className: 'card-pale form-grid' }, [
              el('select', { onChange: (e) => { sec.subject_id = e.target.value; } }, (subjectList.length ? subjectList : ALLOWED_POOLS.map((id) => ({ id, name_en: id }))).map((sub) => el('option', { value: sub.id, text: `${sub.id} — ${sub.name_en}`, selected: sub.id === sec.subject_id }))),
              el('input', { type: 'text', value: sec.title_en || '', placeholder: 'Section Title EN', onInput: (e) => { sec.title_en = e.target.value; } }),
              el('input', { type: 'text', value: sec.title_hi || '', placeholder: 'Section Title HI', onInput: (e) => { sec.title_hi = e.target.value; } }),
              el('input', { type: 'number', min: '1', max: '200', value: String(sec.required_count || 1), placeholder: 'Quota Count', onInput: (e) => { sec.required_count = Number(e.target.value); } }),
              el('input', { type: 'number', min: '0', max: '300', value: sec.duration_min != null ? String(sec.duration_min) : '', placeholder: 'Min (opt)', onInput: (e) => { sec.duration_min = e.target.value ? Number(e.target.value) : null; } }),
              el('select', { onChange: (e) => { sec.language_policy = e.target.value; } }, LANGUAGE_POLICIES.map((lp) => el('option', { value: lp, text: lp, selected: lp === sec.language_policy }))),
              sections.length > 1 && canEdit && t && !isVersionPublished
                ? el('button', { type: 'button', className: 'btn btn-sm', text: 'Remove', onClick: () => { sections.splice(idx, 1); renderSectionsEditor(); } })
                : null,
            ])
          ),
          t && canEdit && !isVersionPublished
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: 'Save Sections',
                onClick: async () => {
                  const { error } = await client.rpc('save_test_sections_cms', { p_test_id: t.id, p_sections: sections });
                  if (error) showToast(error.message);
                  else {
                    showToast('Saved sections configuration');
                    await loadBuilder(t.id);
                    await refreshTestsList();
                  }
                },
              })
            : null
        );
      }

      async function renderMappingWorkbench() {
        const isVersionPublished = Boolean(v?.published_at);
        const savedSections = sections.filter((s) => Boolean(s.id));
        if (!t || savedSections.length === 0) {
          mappingBox.replaceChildren(
            el('div', { className: 'stack-sm' }, [
              el('h3', { text: 'Step 3: Question Mapping Workbench' }),
              el('p', { className: 'small muted', text: 'Save Steps 1 & 2 before mapping questions into sections.' }),
            ])
          );
          renderPublishChecklist();
          return;
        }

        if (!activeSectionId || !savedSections.some((s) => s.id === activeSectionId)) {
          activeSectionId = savedSections[0].id;
        }

        let qQuery = client
          .from('questions')
          .select('id, subject_pool, topic, difficulty, review_status, current_version, question_versions(question_en, version)')
          .is('deleted_at', null)
          .order('updated_at', { ascending: false })
          .limit(60);

        if (pickerApprovedOnly) qQuery = qQuery.in('review_status', ['approved', 'published']);
        if (pickerPool) qQuery = qQuery.eq('subject_pool', pickerPool);
        if (pickerDiff) qQuery = qQuery.eq('difficulty', pickerDiff);
        if (pickerTopic.trim()) qQuery = qQuery.ilike('topic', `%${pickerTopic.trim()}%`);
        if (pickerSearch.trim()) qQuery = qQuery.ilike('id', `%${pickerSearch.trim()}%`);

        const { data: candidates, error: cErr } = await qQuery;
        const mappedIds = new Set(mappings.map((m) => m.question_id));
        const activeMappings = mappings.filter((m) => m.section_id === activeSectionId);

        const diffCounts = { easy: 0, medium: 0, hard: 0 };
        for (const m of mappings) if (diffCounts[m.difficulty] !== undefined) diffCounts[m.difficulty] += 1;

        mappingBox.replaceChildren(
          el('div', { className: 'space-between' }, [
            el('h3', { text: 'Step 3: Map Questions to Sections' }),
            el('span', { className: 'small muted', text: `Difficulty Mix — Easy: ${diffCounts.easy}, Medium: ${diffCounts.medium}, Hard: ${diffCounts.hard}` }),
          ]),
          el('div', { className: 'tabs-bar' }, savedSections.map((sec) => {
            const countInSec = mappings.filter((m) => m.section_id === sec.id).length;
            const met = countInSec === sec.required_count;
            return el('button', {
              type: 'button',
              className: `btn btn-sm ${activeSectionId === sec.id ? 'btn-primary' : ''}`,
              text: `${sec.title_en} (${countInSec}/${sec.required_count}${met ? ' ✓' : ''})`,
              onClick: () => { activeSectionId = sec.id; void renderMappingWorkbench(); },
            });
          })),
          el('div', { className: 'grid-2' }, [
            el('div', { className: 'card-pale stack-sm' }, [
              el('strong', { text: `Mapped in Selected Section (${activeMappings.length})` }),
              ...activeMappings.map((m) =>
                el('div', { className: 'space-between', style: { borderBottom: '1px solid var(--border)', paddingBottom: '6px' } }, [
                  el('span', { className: 'small', text: `${m.question_id} [${m.difficulty || 'med'}, ${m.review_status || 'unknown'}] — ${(m.question_en || '').slice(0, 48)}` }),
                  canEdit && !isVersionPublished
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Remove',
                        onClick: () => {
                          mappings = mappings.filter((x) => x.question_id !== m.question_id);
                          void renderMappingWorkbench();
                        },
                      })
                    : null,
                ])
              ),
              activeMappings.length === 0 ? el('p', { className: 'small muted', text: 'No questions mapped to this section yet.' }) : null,
            ]),
            el('div', { className: 'card-pale stack-sm' }, [
              el('strong', { text: 'Question Bank Picker' }),
              el('div', { className: 'form-grid' }, [
                el('input', { type: 'search', value: pickerSearch, placeholder: 'Filter ID...', onInput: (e) => { pickerSearch = e.target.value; void renderMappingWorkbench(); } }),
                el('input', { type: 'search', value: pickerTopic, placeholder: 'Filter topic...', onInput: (e) => { pickerTopic = e.target.value; void renderMappingWorkbench(); } }),
                el('select', { onChange: (e) => { pickerPool = e.target.value; void renderMappingWorkbench(); } }, [
                  el('option', { value: '', text: 'All Pools', selected: pickerPool === '' }),
                  ...ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: pickerPool === p })),
                ]),
                el('select', { onChange: (e) => { pickerDiff = e.target.value; void renderMappingWorkbench(); } }, [
                  el('option', { value: '', text: 'All Difficulties', selected: pickerDiff === '' }),
                  ...ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d, selected: pickerDiff === d })),
                ]),
                el('label', { className: 'small flex-row' }, [
                  el('input', { type: 'checkbox', checked: pickerApprovedOnly, onChange: (e) => { pickerApprovedOnly = e.target.checked; void renderMappingWorkbench(); } }),
                  'Approved / Published only',
                ]),
              ]),
              cErr ? el('p', { className: 'small', style: { color: 'var(--danger)' }, text: cErr.message }) : null,
              ...(candidates || []).slice(0, 20).map((cand) => {
                const ver = (cand.question_versions || []).find((x) => x.version === cand.current_version) || cand.question_versions?.[0];
                const already = mappedIds.has(cand.id);
                return el('div', { className: 'space-between', style: { borderBottom: '1px solid var(--border)', paddingBottom: '6px' } }, [
                  el('span', { className: 'small', text: `${cand.id} (${cand.subject_pool}/${cand.topic}, ${cand.difficulty}) — ${(ver?.question_en || '').slice(0, 40)}` }),
                  canEdit && !isVersionPublished
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        disabled: already,
                        text: already ? 'Mapped' : '+ Add',
                        onClick: () => {
                          mappings.push({
                            section_id: activeSectionId,
                            question_id: cand.id,
                            difficulty: cand.difficulty,
                            review_status: cand.review_status,
                            question_en: ver?.question_en || '',
                          });
                          void renderMappingWorkbench();
                        },
                      })
                    : null,
                ]);
              }),
            ]),
          ]),
          canEdit && !isVersionPublished
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: `Save Question Mapping (${mappings.length} total)`,
                onClick: async () => {
                  const payload = mappings.map((m) => ({ section_id: m.section_id, question_id: m.question_id }));
                  const { error } = await client.rpc('set_test_question_mapping_cms', { p_test_id: t.id, p_mappings: payload });
                  if (error) showToast(error.message);
                  else {
                    showToast(`Saved ${payload.length} mapped questions`);
                    await loadBuilder(t.id);
                    await refreshTestsList();
                  }
                },
              })
            : null
        );
        renderPublishChecklist();
      }

      function renderPublishChecklist() {
        const savedSections = sections.filter((s) => Boolean(s.id));
        const allQuotasMet = savedSections.length > 0 && savedSections.every((sec) => mappings.filter((m) => m.section_id === sec.id).length === sec.required_count);
        const allApproved = mappings.length > 0 && mappings.every((m) => ['approved', 'published'].includes(m.review_status));
        publishBox.replaceChildren(
          el('h3', { text: 'Step 4: Publish Verification Gate' }),
          el('div', { className: 'flex-row' }, [
            el('span', { className: `badge ${t ? 'badge-green' : 'badge-warn'}`, text: `Test Status: ${t?.status || 'unsaved'}` }),
            el('span', { className: `badge ${allQuotasMet ? 'badge-green' : 'badge-warn'}`, text: `Quotas: ${allQuotasMet ? 'All Matched ✓' : 'Incomplete'}` }),
            el('span', { className: `badge ${allApproved ? 'badge-green' : 'badge-warn'}`, text: `Approvals: ${allApproved ? 'All Approved ✓' : 'Pending Review'}` }),
          ]),
          t && canApprove && t.status !== 'published'
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: 'Verify Quotas & Publish Test',
                onClick: async () => {
                  const { error } = await client.rpc('publish_test', { p_test_id: t.id });
                  if (error) showToast(error.message);
                  else {
                    showToast(`Published ${t.slug}!`);
                    await loadBuilder(t.id);
                    await refreshTestsList();
                  }
                },
              })
            : null
        );
      }

      builderArea.replaceChildren(
        el('div', { className: 'card stack-md' }, [
          el('div', { className: 'space-between' }, [
            el('h2', { text: t ? `Test Builder: ${t.title_en} (v${t.current_version})` : 'Create New Mock Test' }),
            el('button', { type: 'button', className: 'btn btn-sm', text: 'Close Builder', onClick: () => { selectedTestId = null; builderArea.replaceChildren(); } }),
          ]),
          el('h3', { text: 'Step 1: Test Metadata & Marking Scheme' }),
          el('div', { className: 'form-grid' }, [
            el('input', { type: 'text', value: form.slug, placeholder: 'URL Slug', onInput: (e) => { form.slug = e.target.value; } }),
            el('input', { type: 'text', value: form.title_en, placeholder: 'Title EN', onInput: (e) => { form.title_en = e.target.value; } }),
            el('input', { type: 'text', value: form.title_hi, placeholder: 'Title HI', onInput: (e) => { form.title_hi = e.target.value; } }),
            el('select', { onChange: (e) => { form.mode = e.target.value; } }, TEST_MODES.map((m) => el('option', { value: m, text: m, selected: m === form.mode }))),
            el('select', { onChange: (e) => { form.examVersionId = e.target.value; } }, [
              el('option', { value: '', text: 'Unlinked Exam Blueprint (Optional)', selected: !form.examVersionId }),
              ...examVersionOptions.map((ev) => el('option', { value: ev.id, text: ev.label, selected: ev.id === form.examVersionId })),
            ]),
            el('input', { type: 'number', min: '0', max: '300', value: String(form.durationMin), placeholder: 'Duration (min)', onInput: (e) => { form.durationMin = Number(e.target.value); } }),
            el('input', { type: 'number', min: '1', max: '20', value: String(form.positiveNum), placeholder: '+Marks Num', onInput: (e) => { form.positiveNum = Number(e.target.value); } }),
            el('input', { type: 'number', min: '1', max: '10', value: String(form.positiveDen), placeholder: '+Marks Den', onInput: (e) => { form.positiveDen = Number(e.target.value); } }),
            el('input', { type: 'number', min: '0', max: '20', value: String(form.negativeNum), placeholder: '-Penalty Num', onInput: (e) => { form.negativeNum = Number(e.target.value); } }),
            el('input', { type: 'number', min: '1', max: '10', value: String(form.negativeDen), placeholder: '-Penalty Den', onInput: (e) => { form.negativeDen = Number(e.target.value); } }),
          ]),
          el('textarea', { value: form.instructions_en, placeholder: 'Test Instructions EN (optional)', onInput: (e) => { form.instructions_en = e.target.value; } }),
          el('textarea', { value: form.instructions_hi, placeholder: 'Test Instructions HI (optional)', onInput: (e) => { form.instructions_hi = e.target.value; } }),
          el('div', { className: 'flex-row' }, [
            el('label', { className: 'small flex-row' }, [el('input', { type: 'checkbox', checked: form.isPublic, onChange: (e) => { form.isPublic = e.target.checked; } }), 'Public Catalog']),
            el('label', { className: 'small flex-row' }, [el('input', { type: 'checkbox', checked: form.isRankedEligible, onChange: (e) => { form.isRankedEligible = e.target.checked; } }), 'Ranked Eligible']),
            el('label', { className: 'small flex-row' }, [el('input', { type: 'checkbox', checked: form.sectionalTiming, onChange: (e) => { form.sectionalTiming = e.target.checked; } }), 'Sectional Timing']),
            el('label', { className: 'small flex-row' }, [el('input', { type: 'checkbox', checked: form.sectionalLock, onChange: (e) => { form.sectionalLock = e.target.checked; } }), 'Sectional Lock']),
            el('label', { className: 'small flex-row' }, [el('input', { type: 'checkbox', checked: form.shuffleOptions, onChange: (e) => { form.shuffleOptions = e.target.checked; } }), 'Shuffle Options']),
          ]),
          canEdit
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: t ? 'Save Test Metadata / New Draft Version' : 'Create Test Draft',
                onClick: async () => {
                  const { data: saved, error } = await client.rpc('upsert_test_cms', { p_payload: form });
                  if (error) showToast(error.message);
                  else {
                    showToast(`Saved ${saved.slug} (v${saved.version})`);
                    await refreshTestsList();
                    await loadBuilder(saved.test_id);
                  }
                },
              })
            : null,
          sectionsBox,
          mappingBox,
          publishBox,
        ])
      );

      renderSectionsEditor();
      await renderMappingWorkbench();
    }

    async function refreshTestsList() {
      const { data: tests, error } = await client
        .from('tests')
        .select('*, test_versions(*)')
        .order('created_at', { ascending: false });

      if (error) {
        listArea.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
        return;
      }

      listArea.replaceChildren(
        el('div', { className: 'card stack-md' }, [
          el('div', { className: 'space-between' }, [
            el('div', {}, [
              el('h2', { text: 'Test Builder & Publishing Queue' }),
              el('p', { className: 'small muted', text: 'Create tests, configure sections, map approved questions, and run server-enforced publish_test verification.' }),
            ]),
            canEdit
              ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+ Create New Test', onClick: () => void loadBuilder(null) })
              : null,
          ]),
          el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [
                el('th', { text: 'Slug / Ver' }),
                el('th', { text: 'Title' }),
                el('th', { text: 'Mode' }),
                el('th', { text: 'Status' }),
                el('th', { text: 'Actions' }),
              ])),
              el('tbody', {}, (tests || []).map((tst) =>
                el('tr', {}, [
                  el('td', { text: `${tst.slug} (v${tst.current_version})` }),
                  el('td', { text: tst.title_en }),
                  el('td', { text: tst.mode }),
                  el('td', {}, el('span', { className: tst.status === 'published' ? 'badge badge-green' : 'badge badge-warn', text: tst.status })),
                  el('td', {}, el('div', { className: 'flex-row' }, [
                    el('button', {
                      type: 'button',
                      className: 'btn btn-sm',
                      text: selectedTestId === tst.id ? 'Editing' : 'Configure / Map',
                      onClick: () => void loadBuilder(tst.id),
                    }),
                    canApprove && tst.status !== 'published'
                      ? el('button', {
                          type: 'button',
                          className: 'btn btn-primary btn-sm',
                          text: 'Verify Quotas & Publish',
                          onClick: async () => {
                            const { error: pubErr } = await client.rpc('publish_test', { p_test_id: tst.id });
                            if (pubErr) showToast(pubErr.message);
                            else {
                              showToast(`Published ${tst.slug}`);
                              await refreshTestsList();
                              if (selectedTestId === tst.id) await loadBuilder(tst.id);
                            }
                          },
                        })
                      : null,
                  ])),
                ])
              )),
            ]),
          ]),
        ])
      );
    }

    tabContent.replaceChildren(listArea, builderArea);
    await refreshTestsList();
  }

  async function renderExamsTab() {
    const [{ data: categories }, { data: subjects }, { data: exams }, { data: resources }] = await Promise.all([
      client.from('categories').select('*').order('sort_order'),
      client.from('subjects').select('*').order('name_en'),
      client.from('exams').select('*, exam_versions(*)').order('title_en'),
      client.from('resources').select('*').order('created_at', { ascending: false }).limit(30),
    ]);

    function openExamPatternModal(existing = null) {
      const ver = existing ? ((existing.exam_versions || []).find((v) => v.is_active) || existing.exam_versions?.[0]) : null;
      const form = {
        id: existing?.id || '',
        slug: existing?.slug || '',
        category_id: existing?.category_id || categories?.[0]?.id || 'ssc',
        title_en: existing?.title_en || '',
        title_hi: existing?.title_hi || '',
        stage: existing?.stage || 'Tier-I',
        is_public: existing?.is_public ?? false,
        verification_status: ver?.verification_status || 'practice_draft',
        duration_min: ver?.duration_min ?? 60,
        positive_num: ver?.positive_num ?? 2,
        positive_den: ver?.positive_den ?? 1,
        negative_num: ver?.negative_num ?? 1,
        negative_den: ver?.negative_den ?? 2,
        sectional_timing: ver?.sectional_timing ?? false,
        sectional_lock: ver?.sectional_lock ?? false,
        source_title: ver?.source_title || '',
        source_url: ver?.source_url || '',
        notes_en: ver?.notes_en || '',
      };
      const errEl = el('p', { className: 'small', style: { color: 'var(--danger)' } });
      openModal({
        title: existing ? `Edit Exam & Pattern: ${existing.title_en}` : 'Create New Exam Track',
        bodyNodes: [
          el('div', { className: 'form-grid' }, [
            el('input', { type: 'text', value: form.id, readOnly: Boolean(existing), placeholder: 'Exam ID (e.g. ssc_cgl)', onInput: (e) => { form.id = e.target.value; } }),
            el('input', { type: 'text', value: form.slug, placeholder: 'URL Slug', onInput: (e) => { form.slug = e.target.value; } }),
            el('select', { onChange: (e) => { form.category_id = e.target.value; } }, (categories || []).map((c) => el('option', { value: c.id, text: c.name_en, selected: c.id === form.category_id }))),
            el('input', { type: 'text', value: form.title_en, placeholder: 'Title EN', onInput: (e) => { form.title_en = e.target.value; } }),
            el('input', { type: 'text', value: form.title_hi, placeholder: 'Title HI', onInput: (e) => { form.title_hi = e.target.value; } }),
            el('input', { type: 'text', value: form.stage, placeholder: 'Stage (e.g. Tier-I)', onInput: (e) => { form.stage = e.target.value; } }),
            el('input', { type: 'number', min: '1', max: '300', value: String(form.duration_min), placeholder: 'Duration (min)', onInput: (e) => { form.duration_min = Number(e.target.value); } }),
            el('select', { onChange: (e) => { form.verification_status = e.target.value; } }, ['draft', 'practice_draft', ...(canApprove ? ['verified'] : []), 'archived'].map((s) => el('option', { value: s, text: s, selected: s === form.verification_status }))),
          ]),
          el('div', { className: 'form-grid' }, [
            el('input', { type: 'number', min: '1', value: String(form.positive_num), placeholder: '+Num', onInput: (e) => { form.positive_num = Number(e.target.value); } }),
            el('input', { type: 'number', min: '1', value: String(form.positive_den), placeholder: '+Den', onInput: (e) => { form.positive_den = Number(e.target.value); } }),
            el('input', { type: 'number', min: '0', value: String(form.negative_num), placeholder: '-Num', onInput: (e) => { form.negative_num = Number(e.target.value); } }),
            el('input', { type: 'number', min: '1', value: String(form.negative_den), placeholder: '-Den', onInput: (e) => { form.negative_den = Number(e.target.value); } }),
          ]),
          el('input', { type: 'text', value: form.source_title, placeholder: 'Official Notice Title (if verified)', onInput: (e) => { form.source_title = e.target.value; } }),
          el('input', { type: 'url', value: form.source_url, placeholder: 'Official Source URL (https://...)', onInput: (e) => { form.source_url = e.target.value; } }),
          el('textarea', { value: form.notes_en, placeholder: 'Pattern Notes EN', onInput: (e) => { form.notes_en = e.target.value; } }),
          el('label', { className: 'small flex-row' }, [el('input', { type: 'checkbox', checked: form.is_public, onChange: (e) => { form.is_public = e.target.checked; } }), 'Public Exam Visibility']),
          errEl,
        ],
        actions: [
          { label: 'Cancel' },
          {
            label: 'Save Exam & Pattern',
            variant: 'btn-primary',
            onClick: async () => {
              const { error } = await client.rpc('upsert_exam_full_cms', { p_payload: form });
              if (error) {
                errEl.textContent = error.message;
                return false;
              }
              showToast('Saved exam and pattern version');
              await renderExamsTab();
              return true;
            },
          },
        ],
      });
    }

    const catForm = { id: '', name_en: '', name_hi: '' };
    const subForm = { id: '', name_en: '', name_hi: '' };
    const topicForm = { subject_id: subjects?.[0]?.id || 'quant', slug: '', name_en: '', name_hi: '' };
    const resForm = { kind: 'notes', exam_id: exams?.[0]?.id || '', subject_id: 'quant', title_en: '', body_en: '' };

    tabContent.replaceChildren(
      el('div', { className: 'stack-md' }, [
        el('div', { className: 'card stack-md' }, [
          el('div', { className: 'space-between' }, [
            el('h2', { text: 'Exam Tracks, Official Verification & Pattern Config' }),
            canEdit ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+ New Exam Track', onClick: () => openExamPatternModal(null) }) : null,
          ]),
          el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [el('th', { text: 'ID' }), el('th', { text: 'Exam' }), el('th', { text: 'Pattern' }), el('th', { text: 'Public' }), el('th', { text: 'Actions' })])),
              el('tbody', {}, (exams || []).map((ex) => {
                const ver = (ex.exam_versions || []).find((v) => v.is_active) || ex.exam_versions?.[0];
                return el('tr', {}, [
                  el('td', { text: ex.id }),
                  el('td', { text: ex.title_en }),
                  el('td', { text: ver ? `${ver.verification_status} (${ver.duration_min}m)` : 'none' }),
                  el('td', { text: ex.is_public ? 'Public ✓' : 'Private' }),
                  el('td', {}, el('div', { className: 'flex-row' }, [
                    el('button', { type: 'button', className: 'btn btn-sm', text: 'Edit Pattern', onClick: () => openExamPatternModal(ex) }),
                    el('button', {
                      type: 'button',
                      className: 'btn btn-sm',
                      text: ex.is_public ? 'Make Private' : 'Make Public',
                      onClick: async () => {
                        const { error } = await client.rpc('upsert_exam_cms', { p_exam_id: ex.id, p_is_public: !ex.is_public });
                        if (error) showToast(error.message);
                        else await renderExamsTab();
                      },
                    }),
                  ])),
                ]);
              })),
            ]),
          ]),
        ]),

        canEdit
          ? el('div', { className: 'card stack-md' }, [
              el('h2', { text: 'Categories, Subjects & Topics Management' }),
              el('div', { className: 'grid-3' }, [
                el('div', { className: 'card-pale stack-sm' }, [
                  el('strong', { text: `Add / Update Category (${(categories || []).length})` }),
                  el('input', { type: 'text', placeholder: 'ID (e.g. ssc)', onInput: (e) => { catForm.id = e.target.value; } }),
                  el('input', { type: 'text', placeholder: 'Name EN', onInput: (e) => { catForm.name_en = e.target.value; } }),
                  el('input', { type: 'text', placeholder: 'Name HI', onInput: (e) => { catForm.name_hi = e.target.value; } }),
                  el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    text: 'Save Category',
                    onClick: async () => {
                      const { error } = await client.rpc('upsert_category_cms', { p_payload: catForm });
                      if (error) showToast(error.message);
                      else { showToast('Saved category'); await renderExamsTab(); }
                    },
                  }),
                ]),
                el('div', { className: 'card-pale stack-sm' }, [
                  el('strong', { text: `Add / Update Subject (${(subjects || []).length})` }),
                  el('input', { type: 'text', placeholder: 'ID (e.g. quant)', onInput: (e) => { subForm.id = e.target.value; } }),
                  el('input', { type: 'text', placeholder: 'Name EN', onInput: (e) => { subForm.name_en = e.target.value; } }),
                  el('input', { type: 'text', placeholder: 'Name HI', onInput: (e) => { subForm.name_hi = e.target.value; } }),
                  el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    text: 'Save Subject',
                    onClick: async () => {
                      const { error } = await client.rpc('upsert_subject_cms', { p_payload: subForm });
                      if (error) showToast(error.message);
                      else { showToast('Saved subject'); await renderExamsTab(); }
                    },
                  }),
                ]),
                el('div', { className: 'card-pale stack-sm' }, [
                  el('strong', { text: 'Add / Update Topic' }),
                  el('select', { onChange: (e) => { topicForm.subject_id = e.target.value; } }, (subjects || []).map((s) => el('option', { value: s.id, text: s.name_en }))),
                  el('input', { type: 'text', placeholder: 'Topic slug (e.g. geometry)', onInput: (e) => { topicForm.slug = e.target.value; } }),
                  el('input', { type: 'text', placeholder: 'Topic Name EN', onInput: (e) => { topicForm.name_en = e.target.value; } }),
                  el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    text: 'Save Topic',
                    onClick: async () => {
                      const { error } = await client.rpc('upsert_topic_cms', { p_payload: topicForm });
                      if (error) showToast(error.message);
                      else { showToast('Saved topic'); await renderExamsTab(); }
                    },
                  }),
                ]),
              ]),
            ])
          : null,

        el('div', { className: 'card stack-md' }, [
          el('h2', { text: `Study & Current Affairs Resources (${(resources || []).length})` }),
          canEdit
            ? el('div', { className: 'card-pale stack-sm' }, [
                el('div', { className: 'form-grid' }, [
                  el('select', { onChange: (e) => { resForm.kind = e.target.value; } }, ['notes', 'pyq', 'syllabus', 'current_affairs', 'formula'].map((k) => el('option', { value: k, text: k }))),
                  el('select', { onChange: (e) => { resForm.exam_id = e.target.value; } }, (exams || []).map((ex) => el('option', { value: ex.id, text: ex.title_en }))),
                  el('select', { onChange: (e) => { resForm.subject_id = e.target.value; } }, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p }))),
                  el('input', { type: 'text', placeholder: 'Resource Title EN', onInput: (e) => { resForm.title_en = e.target.value; } }),
                ]),
                el('textarea', { placeholder: 'Body / Summary EN', onInput: (e) => { resForm.body_en = e.target.value; } }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-sm',
                  text: canApprove ? 'Save & Publish Resource' : 'Submit Resource to Pending Review',
                  onClick: async () => {
                    if (!resForm.title_en.trim()) return;
                    const { error } = await client.from('resources').insert({
                      kind: resForm.kind,
                      exam_id: resForm.exam_id || null,
                      subject_id: resForm.subject_id || null,
                      title_en: resForm.title_en.trim(),
                      summary_en: resForm.body_en.slice(0, 180),
                      body_en: resForm.body_en.trim(),
                      review_status: canApprove ? 'published' : 'pending_review',
                      created_by: user.id,
                    });
                    if (error) showToast(error.message);
                    else { showToast('Saved resource'); await renderExamsTab(); }
                  },
                }),
              ])
            : null,
          ...(resources || []).map((r) =>
            el('div', { className: 'space-between card-pale' }, [
              el('span', { className: 'small', text: `[${r.kind}] ${r.title_en} (${r.review_status})` }),
              canApprove && r.review_status !== 'published'
                ? el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    text: 'Publish',
                    onClick: async () => {
                      const { error } = await client.from('resources').update({ review_status: 'published' }).eq('id', r.id);
                      if (error) showToast(error.message);
                      else await renderExamsTab();
                    },
                  })
                : null,
            ])
          ),
        ]),
      ])
    );
  }

  async function renderUsersTab() {
    let search = '';
    const listWrap = el('div', { className: 'stack-sm' });

    async function fetchUsers() {
      const { data, error } = await client.rpc('list_user_directory_cms', { p_search: search, p_limit: 50 });
      if (error) {
        listWrap.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
        return;
      }
      const roleOptions = verifiedRole === 'owner'
        ? ['owner', 'admin', 'editor', 'reviewer', 'learner']
        : ['admin', 'editor', 'reviewer', 'learner'];

      listWrap.replaceChildren(
        el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [
              el('th', { text: 'Email' }),
              el('th', { text: 'Display Name' }),
              el('th', { text: 'Current Role' }),
              el('th', { text: 'Assign Role' }),
            ])),
            el('tbody', {}, (data || []).map((uRow) => {
              const targetIsOwner = uRow.role === 'owner';
              const lockedForAdmin = targetIsOwner && verifiedRole !== 'owner';
              let nextRole = uRow.role;
              return el('tr', {}, [
                el('td', { text: uRow.email || uRow.user_id }),
                el('td', { text: uRow.display_name }),
                el('td', {}, el('span', { className: targetIsOwner ? 'badge badge-blue' : 'badge', text: uRow.role })),
                el('td', {}, lockedForAdmin
                  ? el('span', { className: 'small muted', text: 'Owner protected' })
                  : el('div', { className: 'flex-row' }, [
                      el('select', { onChange: (e) => { nextRole = e.target.value; } }, roleOptions.map((r) => el('option', { value: r, text: r, selected: r === uRow.role }))),
                      el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Apply',
                        onClick: async () => {
                          const { error: setErr } = await client.rpc('set_user_role_cms', {
                            p_target_user_id: uRow.user_id,
                            p_role: nextRole,
                          });
                          if (setErr) showToast(setErr.message);
                          else {
                            showToast(`Updated role to ${nextRole}`);
                            await fetchUsers();
                          }
                        },
                      }),
                    ])),
              ]);
            })),
          ]),
        ])
      );
    }

    tabContent.replaceChildren(
      el('div', { className: 'card stack-md' }, [
        el('h2', { text: 'Role Management & Owner Protection' }),
        el('p', { className: 'small muted', text: 'Administrators can assign admin/editor/reviewer/learner roles, while only an owner can assign, modify, or remove an owner.' }),
        el('input', { type: 'search', placeholder: 'Search user email, display name, or role...', onInput: (e) => { search = e.target.value; void fetchUsers(); } }),
        listWrap,
      ])
    );
    await fetchUsers();
  }

  async function renderAuditTab() {
    const [{ data: reports }, { data: logs }] = await Promise.all([
      client.from('issue_reports').select('*').order('created_at', { ascending: false }).limit(25),
      client.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(30),
    ]);
    tabContent.replaceChildren(
      el('div', { className: 'stack-md' }, [
        el('section', { className: 'card stack-sm' }, [
          el('h2', { text: `Issue Reports (${(reports || []).length})` }),
          ...(reports || []).map((r) =>
            el('div', { className: 'space-between card-pale' }, [
              el('div', {}, [
                el('strong', { text: `${r.question_id || 'General'} — ${r.reason}` }),
                el('div', { className: 'small muted', text: r.notes || '' }),
              ]),
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: r.status === 'resolved' ? 'Resolved ✓' : 'Resolve',
                onClick: async () => {
                  const { error } = await client.from('issue_reports').update({ status: 'resolved', resolved_by: user.id }).eq('id', r.id);
                  if (error) showToast(error.message);
                  else await renderAuditTab();
                },
              }),
            ])
          ),
        ]),
        el('section', { className: 'card stack-sm' }, [
          el('h2', { text: `Audit Log (${(logs || []).length})` }),
          el('ul', { className: 'small muted', style: { margin: 0, paddingLeft: '18px' } }, (logs || []).map((l) =>
            el('li', { text: `${formatDateTime(l.created_at)} — [${l.actor_role}] ${l.action} on ${l.entity_type}:${l.entity_id} (${l.summary})` })
          )),
        ]),
      ])
    );
  }

  async function loadTab() {
    if (activeTab === 'overview') await renderOverviewTab();
    else if (activeTab === 'questions') await renderQuestionsTab();
    else if (activeTab === 'import') await renderImportTab();
    else if (activeTab === 'tests') await renderTestsTab();
    else if (activeTab === 'exams') await renderExamsTab();
    else if (activeTab === 'users' && canManageRoles) await renderUsersTab();
    else await renderAuditTab();
  }

  root.appendChild(
    el('div', { className: 'space-between' }, [
      el('div', {}, [
        el('h1', { text: 'Mock Setu CMS Administration' }),
        el('div', { className: 'flex-row' }, [
          el('span', { className: 'badge badge-blue', text: `Authenticated Role: ${verifiedRole}` }),
          el('span', { className: 'small muted', text: ctx.state.profile?.display_name || user.email }),
        ]),
      ]),
      el('div', { className: 'flex-row' }, [
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Student View', onClick: () => navigate('/dashboard') }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Sign Out',
          onClick: async (ev) => {
            const btn = ev.currentTarget;
            btn.disabled = true;
            try {
              await signOutUser();
              await ctx.refreshAuth(null);
              navigate('/');
            } catch (err) {
              btn.disabled = false;
              showToast(err?.message || 'Failed to sign out');
            }
          },
        }),
      ]),
    ])
  );
  root.appendChild(tabsBar);
  root.appendChild(tabContent);
  renderTabs();
  await loadTab();
  return root;
}
