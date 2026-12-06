/**
 * Protected Admin CMS (/admin):
 * Server-enforced role verification (owner | admin | editor | reviewer) via get_user_role RPC & PostgreSQL RLS.
 */
import { el, formatDateTime, renderMathSafeText } from '../../lib/dom.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { ALLOWED_DIFFICULTIES, ALLOWED_ORIGINS, ALLOWED_POOLS, dryRunImport, validateQuestionInput } from '../../lib/validation.js';
import { navigate } from '../../lib/router.js';
import { openModal, showToast } from '../../components/shell.js';

export async function renderAdminView(ctx) {
  const { user, staffRole } = ctx.state;
  const client = getSupabaseClient();

  if (!user) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Authentication Required' }),
      el('p', { className: 'muted', text: 'Sign in with an authorized staff account to access the CMS.' }),
      el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Sign In', onClick: () => navigate('/login') }),
    ]);
  }

  // Re-verify role directly from server RPC on mount
  const { data: verifiedRole } = await client.rpc('get_user_role', { p_uid: user.id });
  if (!['owner', 'admin', 'editor', 'reviewer'].includes(verifiedRole)) {
    return el('div', { className: 'card notice-banner danger stack-md' }, [
      el('h1', { text: '403 — Access Denied' }),
      el('p', { text: `Your account role (${verifiedRole || 'learner'}) is not authorized for /admin CMS operations.` }),
      el('button', { type: 'button', className: 'btn btn-sm', text: 'Return to Dashboard', onClick: () => navigate('/dashboard') }),
    ]);
  }

  let activeTab = 'questions';
  const root = el('div', { className: 'stack-lg' });
  const tabContent = el('div', { className: 'stack-md' });
  const tabsBar = el('div', { className: 'tabs-bar' });

  function renderTabs() {
    const tabs = [
      { id: 'questions', label: '1. Questions & Review Queue' },
      { id: 'import', label: '2. Bulk Import (Dry Run)' },
      { id: 'tests', label: '3. Test Builder & Publish Gate' },
      { id: 'exams', label: '4. Exam Verification & Resources' },
      { id: 'audit', label: '5. Issues & Audit Log' },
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

  async function renderQuestionsTab() {
    let poolFilter = '';
    let statusFilter = '';
    let search = '';
    let page = 0;
    const pageSize = 20;
    const tableWrap = el('div', { className: 'stack-md' });

    function openQuestionModal(existing = null) {
      const form = existing
        ? { ...existing }
        : {
            id: `MS-${Date.now().toString(36).toUpperCase()}`,
            subjectPool: 'quant',
            topic: 'general',
            difficulty: 'medium',
            question_en: '',
            question_hi: '',
            options_en: ['', '', '', ''],
            options_hi: ['', '', '', ''],
            correctIndex: 0,
            explanation_en: '',
            explanation_hi: '',
            origin: 'original_practice',
            reviewStatus: 'pending_review',
            tags: [],
          };
      const errEl = el('p', { className: 'small', style: { color: 'var(--danger)' } });
      openModal({
        title: existing ? `Edit Question ${existing.id}` : 'Create Question Version',
        bodyNodes: [
          el('div', { className: 'form-grid' }, [
            el('input', { type: 'text', value: form.id, readOnly: Boolean(existing), placeholder: 'Canonical ID', onInput: (e) => { form.id = e.target.value; } }),
            el('select', { onChange: (e) => { form.subjectPool = e.target.value; } }, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === form.subjectPool }))),
            el('input', { type: 'text', value: form.topic, placeholder: 'Topic', onInput: (e) => { form.topic = e.target.value; } }),
            el('select', { onChange: (e) => { form.difficulty = e.target.value; } }, ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d, selected: d === form.difficulty }))),
            el('select', { onChange: (e) => { form.origin = e.target.value; } }, ALLOWED_ORIGINS.map((o) => el('option', { value: o, text: o, selected: o === form.origin }))),
          ]),
          el('textarea', { value: form.question_en, placeholder: 'Question EN (supports $KaTeX$)', onInput: (e) => { form.question_en = e.target.value; } }),
          el('textarea', { value: form.question_hi, placeholder: 'Question HI', onInput: (e) => { form.question_hi = e.target.value; } }),
          el('div', { className: 'grid-2' }, [
            el('div', { className: 'stack-sm' }, [0, 1, 2, 3].map((i) => el('input', { type: 'text', value: form.options_en[i] || '', placeholder: `EN Opt ${i + 1}`, onInput: (e) => { form.options_en[i] = e.target.value; } }))),
            el('div', { className: 'stack-sm' }, [0, 1, 2, 3].map((i) => el('input', { type: 'text', value: form.options_hi[i] || '', placeholder: `HI Opt ${i + 1}`, onInput: (e) => { form.options_hi[i] = e.target.value; } }))),
          ]),
          el('select', { onChange: (e) => { form.correctIndex = Number(e.target.value); } }, [0, 1, 2, 3].map((i) => el('option', { value: String(i), text: `Correct Index: ${i} (${String.fromCharCode(65 + i)})`, selected: i === form.correctIndex }))),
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

      const canApprove = ['owner', 'admin', 'reviewer'].includes(verifiedRole);
      tableWrap.replaceChildren(
        el('div', { className: 'space-between' }, [
          el('span', { className: 'small muted', text: `Total matching: ${count ?? 0}` }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+ New Question', onClick: () => openQuestionModal(null) }),
        ]),
        el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [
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
                el('td', { text: `${q.id} (v${q.current_version})` }),
                el('td', { text: `${q.subject_pool} / ${q.topic}` }),
                previewNode,
                el('td', {}, el('span', { className: q.review_status === 'published' ? 'badge badge-green' : 'badge badge-warn', text: q.review_status })),
                el('td', {}, el('div', { className: 'flex-row' }, [
                  el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    text: 'In Review',
                    onClick: async () => {
                      await client.rpc('transition_question_status', { p_question_id: q.id, p_to_status: 'in_review' });
                      await fetchPage();
                    },
                  }),
                  canApprove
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
                  canApprove && q.review_status !== 'published'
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
            outBox.replaceChildren(
              el('div', { className: 'card-pale stack-sm' }, [
                el('div', { className: 'flex-row' }, [
                  el('span', { className: 'badge badge-green', text: `Valid: ${preview.valid.length}` }),
                  el('span', { className: 'badge badge-warn', text: `Duplicates skipped: ${preview.duplicates.length}` }),
                  el('span', { className: 'badge badge-danger', text: `Errors: ${preview.errors.length}` }),
                ]),
                preview.errors.length
                  ? el('ul', { className: 'small', style: { color: 'var(--danger)' } }, preview.errors.slice(0, 15).map((e) => el('li', { text: `Row ${e.row}: ${e.reasons.join('; ')}` })))
                  : null,
                el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-sm',
                  disabled: preview.valid.length === 0,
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
    const { data: tests } = await client.from('tests').select('*, test_versions(*)').order('created_at', { ascending: false });
    const canPublish = ['owner', 'admin', 'reviewer'].includes(verifiedRole);
    tabContent.replaceChildren(
      el('div', { className: 'card stack-md' }, [
        el('h2', { text: 'Test Publishing & Quota Enforcement' }),
        el('p', { className: 'small muted', text: 'publish_test RPC verifies exact section quotas and requires every mapped item to be approved or published.' }),
        el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'Slug' }), el('th', { text: 'Title' }), el('th', { text: 'Status' }), el('th', { text: 'Action' })])),
            el('tbody', {}, (tests || []).map((tst) =>
              el('tr', {}, [
                el('td', { text: tst.slug }),
                el('td', { text: tst.title_en }),
                el('td', {}, el('span', { className: tst.status === 'published' ? 'badge badge-green' : 'badge badge-warn', text: tst.status })),
                el('td', {}, canPublish && tst.status !== 'published'
                  ? el('button', {
                      type: 'button',
                      className: 'btn btn-primary btn-sm',
                      text: 'Verify Quotas & Publish',
                      onClick: async () => {
                        const { error } = await client.rpc('publish_test', { p_test_id: tst.id });
                        if (error) showToast(error.message);
                        else {
                          showToast(`Published ${tst.slug}`);
                          await renderTestsTab();
                        }
                      },
                    })
                  : el('span', { className: 'small muted', text: tst.status })),
              ])
            )),
          ]),
        ]),
      ])
    );
  }

  async function renderExamsTab() {
    const { data: exams } = await client.from('exams').select('*, exam_versions(*)').order('title_en');
    tabContent.replaceChildren(
      el('div', { className: 'card stack-md' }, [
        el('h2', { text: 'Exam Public Visibility & Official Verification' }),
        el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'ID' }), el('th', { text: 'Exam' }), el('th', { text: 'Public' }), el('th', { text: 'Toggle' })])),
            el('tbody', {}, (exams || []).map((ex) =>
              el('tr', {}, [
                el('td', { text: ex.id }),
                el('td', { text: ex.title_en }),
                el('td', { text: ex.is_public ? 'Public ✓' : 'Private' }),
                el('td', {}, el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: ex.is_public ? 'Make Private' : 'Make Public',
                  onClick: async () => {
                    await client.from('exams').update({ is_public: !ex.is_public }).eq('id', ex.id);
                    await renderExamsTab();
                  },
                })),
              ])
            )),
          ]),
        ]),
      ])
    );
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
                  await client.from('issue_reports').update({ status: 'resolved', resolved_by: user.id }).eq('id', r.id);
                  await renderAuditTab();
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
    if (activeTab === 'questions') await renderQuestionsTab();
    else if (activeTab === 'import') await renderImportTab();
    else if (activeTab === 'tests') await renderTestsTab();
    else if (activeTab === 'exams') await renderExamsTab();
    else await renderAuditTab();
  }

  root.appendChild(
    el('div', { className: 'space-between' }, [
      el('div', {}, [
        el('h1', { text: 'Mock Setu CMS Administration' }),
        el('span', { className: 'badge badge-blue', text: `Authenticated Role: ${verifiedRole}` }),
      ]),
    ])
  );
  root.appendChild(tabsBar);
  root.appendChild(tabContent);
  renderTabs();
  await loadTab();
  return root;
}
