/**
 * Local Demo Admin Workspace:
 * - Questions Bank CRUD, search, pagination, preview, workflow (draft -> review -> published -> archived), bulk edit
 * - V2 / Legacy Array / CSV Import Preview with duplicate & per-row error inspection, Confirm, Rollback, Export
 * - Catalog & Blueprint editor (verification source metadata, quotas, rational negative marking)
 * - V1 Migration Inspector & Issue Reports inbox
 */
import { DIFFICULTIES, ORIGINS, REVIEW_STATUSES, STORAGE_KEYS } from '../config.js';
import { ALLOWED_POOLS, previewImportBatch, validateQuestion } from '../data/validation.js';
import { inspectV1Bank, runV1MigrationIfNeeded } from '../data/migration.js';
import { el, formatDateTime } from '../utils/dom.js';
import { showModal } from './shell.js';

export async function renderAdminView(ctx) {
  const { lang } = ctx.state;
  let activeTab = 'questions';
  const root = el('div', { className: 'stack-lg' });
  const tabContent = el('div', { className: 'stack-md' });

  // Unlock local admin explicitly if accessed via direct URL on non-local host
  try {
    localStorage.setItem(STORAGE_KEYS.LOCAL_ADMIN_UNLOCK, '1');
  } catch {
    // Ignore
  }

  root.appendChild(
    el('div', { className: 'notice-banner warn' }, [
      el('strong', { text: 'Local Demo Admin Workspace (Not Secure Multi-User Auth): ' }),
      el('span', { text: 'Edits apply to this browser only and answer keys can be inspected locally. Public multi-user deployments require Stage B server authorization & RLS.' }),
    ])
  );

  const tabsBar = el('div', { className: 'tabs-bar' });

  function renderTabs() {
    const tabs = [
      { id: 'questions', label: '1. Question Bank' },
      { id: 'import', label: '2. Import / Export & Rollback' },
      { id: 'catalog', label: '3. Exam Catalog & Metadata' },
      { id: 'migration', label: '4. V1 Migration, Reports & Audit' },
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
            void renderActiveTab();
          },
        })
      )
    );
  }

  async function renderQuestionsTab() {
    let search = '';
    let pool = '';
    let status = '';
    let difficulty = '';
    let page = 1;
    const pageSize = 15;
    const selectedIds = new Set();

    const wrap = el('div', { className: 'stack-md' });
    const tableContainer = el('div', { className: 'stack-md' });

    function openQuestionEditor(existing = null) {
      const form = existing
        ? { ...existing, options_en: [...existing.options_en], options_hi: [...existing.options_hi], tags: [...(existing.tags || [])] }
        : {
            id: `CUS-${Date.now().toString(36).toUpperCase()}`,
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
            sourceTitle: '',
            sourceUrl: '',
            tags: ['custom'],
          };
      const errEl = el('p', { className: 'small', style: { color: 'var(--danger)' } });

      showModal({
        title: existing ? `Edit Question ${existing.id}` : 'Add New Question',
        bodyNodes: [
          el('div', { className: 'form-grid' }, [
            el('div', {}, [
              el('label', { className: 'field-label', text: 'ID' }),
              el('input', { type: 'text', value: form.id, readOnly: Boolean(existing), onInput: (e) => { form.id = e.target.value; } }),
            ]),
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Subject Pool' }),
              el('select', { onChange: (e) => { form.subjectPool = e.target.value; } }, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === form.subjectPool }))),
            ]),
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Topic' }),
              el('input', { type: 'text', value: form.topic, onInput: (e) => { form.topic = e.target.value; } }),
            ]),
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Difficulty' }),
              el('select', { onChange: (e) => { form.difficulty = e.target.value; } }, DIFFICULTIES.map((d) => el('option', { value: d, text: d, selected: d === form.difficulty }))),
            ]),
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Review Status' }),
              el('select', { onChange: (e) => { form.reviewStatus = e.target.value; } }, REVIEW_STATUSES.map((s) => el('option', { value: s, text: s, selected: s === form.reviewStatus }))),
            ]),
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Origin' }),
              el('select', { onChange: (e) => { form.origin = e.target.value; } }, ORIGINS.map((o) => el('option', { value: o, text: o, selected: o === form.origin }))),
            ]),
          ]),
          el('label', { className: 'field-label', text: 'Question (English)' }),
          el('textarea', { value: form.question_en, onInput: (e) => { form.question_en = e.target.value; } }),
          el('label', { className: 'field-label', text: 'Question (Hindi)' }),
          el('textarea', { value: form.question_hi, onInput: (e) => { form.question_hi = e.target.value; } }),
          el('div', { className: 'grid-2' }, [
            el('div', { className: 'stack-sm' }, [0, 1, 2, 3].map((i) => el('input', { type: 'text', placeholder: `EN Option ${i + 1}`, value: form.options_en[i] || '', onInput: (e) => { form.options_en[i] = e.target.value; } }))),
            el('div', { className: 'stack-sm' }, [0, 1, 2, 3].map((i) => el('input', { type: 'text', placeholder: `HI Option ${i + 1}`, value: form.options_hi[i] || '', onInput: (e) => { form.options_hi[i] = e.target.value; } }))),
          ]),
          el('div', { className: 'form-grid' }, [
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Correct Option Index (0=A, 1=B, 2=C, 3=D)' }),
              el('select', { onChange: (e) => { form.correctIndex = Number(e.target.value); } }, [0, 1, 2, 3].map((i) => el('option', { value: String(i), text: `${i} (${String.fromCharCode(65 + i)})`, selected: i === form.correctIndex }))),
            ]),
            el('div', {}, [
              el('label', { className: 'field-label', text: 'Source URL (optional https://)' }),
              el('input', { type: 'url', value: form.sourceUrl || '', onInput: (e) => { form.sourceUrl = e.target.value; } }),
            ]),
          ]),
          el('label', { className: 'field-label', text: 'Explanation (English)' }),
          el('textarea', { value: form.explanation_en, onInput: (e) => { form.explanation_en = e.target.value; } }),
          el('label', { className: 'field-label', text: 'Explanation (Hindi)' }),
          el('textarea', { value: form.explanation_hi, onInput: (e) => { form.explanation_hi = e.target.value; } }),
          errEl,
        ],
        actions: [
          { label: 'Cancel' },
          {
            label: 'Save Question',
            variant: 'btn-primary',
            onClick: async () => {
              const check = validateQuestion(form, { rejectExecutable: true, poolResolver: (p) => ctx.catalog.resolveSubjectPool(p) });
              if (!check.ok) {
                errEl.textContent = check.errors.join(' | ');
                return false;
              }
              await ctx.repo.saveQuestion(check.question);
              await loadTable();
              return true;
            },
          },
        ],
      });
    }

    async function loadTable() {
      const list = await ctx.repo.getAllQuestions({
        includeArchived: true,
        search,
        subjectPool: pool || undefined,
        reviewStatus: status || undefined,
        difficulty: difficulty || undefined,
      });
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (page > totalPages) page = totalPages;
      const slice = list.slice((page - 1) * pageSize, page * pageSize);

      tableContainer.replaceChildren(
        el('div', { className: 'space-between' }, [
          el('span', { className: 'small muted', text: `Showing ${slice.length} of ${list.length} matching questions (Page ${page}/${totalPages})` }),
          el('div', { className: 'flex-row' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              disabled: selectedIds.size === 0,
              text: `Approve Selected (${selectedIds.size})`,
              onClick: async () => {
                for (const id of selectedIds) {
                  const q = await ctx.repo.getQuestionById(id);
                  if (q) await ctx.repo.saveQuestion({ ...q, reviewStatus: 'published' });
                }
                selectedIds.clear();
                await loadTable();
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              text: '+ Add Question',
              onClick: () => openQuestionEditor(null),
            }),
          ]),
        ]),
        el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [
              el('th', { text: 'Sel' }),
              el('th', { text: 'ID / Version' }),
              el('th', { text: 'Pool / Topic' }),
              el('th', { text: 'Question Preview' }),
              el('th', { text: 'Status' }),
              el('th', { text: 'Actions' }),
            ])),
            el('tbody', {}, slice.map((q) =>
              el('tr', {}, [
                el('td', {}, el('input', {
                  type: 'checkbox',
                  checked: selectedIds.has(q.id),
                  onChange: (ev) => {
                    if (ev.target.checked) selectedIds.add(q.id);
                    else selectedIds.delete(q.id);
                    void loadTable();
                  },
                })),
                el('td', { text: `${q.id} (v${q.version || 1})` }),
                el('td', { text: `${q.subjectPool} / ${q.topic}` }),
                el('td', { text: (q.question_en || q.question_hi || '').slice(0, 90) }),
                el('td', {}, el('span', { className: q.reviewStatus === 'published' ? 'badge badge-green' : 'badge badge-warn', text: q.reviewStatus })),
                el('td', {}, el('div', { className: 'flex-row' }, [
                  el('button', { type: 'button', className: 'btn btn-sm', text: 'Edit', onClick: () => openQuestionEditor(q) }),
                  q.reviewStatus !== 'published'
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Publish',
                        onClick: async () => {
                          await ctx.repo.saveQuestion({ ...q, reviewStatus: 'published' });
                          await loadTable();
                        },
                      })
                    : el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: 'Archive',
                        onClick: async () => {
                          await ctx.repo.saveQuestion({ ...q, reviewStatus: 'archived' });
                          await loadTable();
                        },
                      }),
                ])),
              ])
            )),
          ]),
        ]),
        el('div', { className: 'flex-row', style: { justifyContent: 'center' } }, [
          el('button', { type: 'button', className: 'btn btn-sm', disabled: page <= 1, text: 'Prev Page', onClick: () => { page -= 1; void loadTable(); } }),
          el('span', { className: 'small', text: `Page ${page} of ${totalPages}` }),
          el('button', { type: 'button', className: 'btn btn-sm', disabled: page >= totalPages, text: 'Next Page', onClick: () => { page += 1; void loadTable(); } }),
        ])
      );
    }

    wrap.appendChild(
      el('div', { className: 'card-pale form-grid' }, [
        el('input', { type: 'search', placeholder: 'Search ID, stem, topic...', onInput: (e) => { search = e.target.value; page = 1; void loadTable(); } }),
        el('select', { onChange: (e) => { pool = e.target.value; page = 1; void loadTable(); } }, [
          el('option', { value: '', text: 'All Subject Pools' }),
          ...ALLOWED_POOLS.map((p) => el('option', { value: p, text: p })),
        ]),
        el('select', { onChange: (e) => { status = e.target.value; page = 1; void loadTable(); } }, [
          el('option', { value: '', text: 'All Review Statuses' }),
          ...REVIEW_STATUSES.map((s) => el('option', { value: s, text: s })),
        ]),
        el('select', { onChange: (e) => { difficulty = e.target.value; page = 1; void loadTable(); } }, [
          el('option', { value: '', text: 'All Difficulties' }),
          ...DIFFICULTIES.map((d) => el('option', { value: d, text: d })),
        ]),
      ])
    );
    wrap.appendChild(tableContainer);
    await loadTable();
    tabContent.replaceChildren(wrap);
  }

  async function renderImportTab() {
    let rawText = '';
    let targetPool = 'quant';
    let formatHint = 'auto';
    let dryRunResult = null;
    const previewArea = el('div', { className: 'stack-md' });
    const textarea = el('textarea', {
      style: { minHeight: '140px', fontFamily: 'monospace', fontSize: '0.85rem' },
      placeholder: 'Paste V2 question_bank_v2.json, legacy_imports/*.json array, practice_test_blueprints.json, or CSV...',
      onInput: (ev) => {
        rawText = ev.target.value;
      },
    });

    async function runPreview() {
      const existing = await ctx.repo.getAllQuestions({ includeArchived: true });
      dryRunResult = previewImportBatch(rawText, existing, {
        targetPool,
        formatHint,
        poolResolver: (p) => ctx.catalog.resolveSubjectPool(p),
      });

      if (!dryRunResult.ok) {
        previewArea.replaceChildren(el('div', { className: 'notice-banner danger', text: dryRunResult.fatalError }));
        return;
      }

      previewArea.replaceChildren(
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: `Dry-Run Preview (${dryRunResult.formatDetected})` }),
          el('div', { className: 'flex-row' }, [
            el('span', { className: 'badge badge-green', text: `Valid New Questions: ${dryRunResult.validQuestions.length}` }),
            el('span', { className: 'badge badge-warn', text: `Duplicates Skipped: ${dryRunResult.duplicates.length}` }),
            el('span', { className: 'badge badge-danger', text: `Validation Errors: ${dryRunResult.errors.length}` }),
            dryRunResult.blueprints.length ? el('span', { className: 'badge badge-blue', text: `Blueprints: ${dryRunResult.blueprints.length}` }) : null,
          ]),
          dryRunResult.errors.length > 0
            ? el('ul', { className: 'small', style: { color: 'var(--danger)' } }, dryRunResult.errors.slice(0, 20).map((err) =>
                el('li', { text: `Row ${err.row}${err.id ? ` (${err.id})` : ''}: ${err.reasons.join('; ')}` })
              ))
            : null,
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            disabled: dryRunResult.validQuestions.length === 0 && dryRunResult.blueprints.length === 0,
            text: `Confirm & Import (${dryRunResult.validQuestions.length} questions)`,
            onClick: async () => {
              if (dryRunResult.validQuestions.length > 0) {
                await ctx.repo.upsertQuestions(dryRunResult.validQuestions, {
                  batchLabel: dryRunResult.formatDetected,
                  recordUndo: true,
                });
              }
              if (dryRunResult.blueprints.length > 0) {
                await ctx.repo.upsertBlueprints(dryRunResult.blueprints);
              }
              previewArea.replaceChildren(
                el('div', { className: 'notice-banner success', text: `Imported ${dryRunResult.validQuestions.length} question(s) successfully.` })
              );
            },
          }),
        ])
      );
    }

    const meta = ctx.repo.getMeta();
    tabContent.replaceChildren(
      el('div', { className: 'card stack-md' }, [
        el('h2', { text: 'Bulk Import (V2 Bundle / Legacy Array / CSV) & Rollback' }),
        el('div', { className: 'form-grid' }, [
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Upload File (.json or .csv)' }),
            el('input', {
              type: 'file',
              accept: '.json,.csv,application/json,text/csv',
              onChange: async (ev) => {
                const file = ev.target.files?.[0];
                if (!file) return;
                rawText = await file.text();
                textarea.value = rawText;
              },
            }),
          ]),
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Target Subject Pool (for legacy arrays)' }),
            el('select', { onChange: (e) => { targetPool = e.target.value; } }, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === targetPool }))),
          ]),
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Format Mode' }),
            el('select', { onChange: (e) => { formatHint = e.target.value; } }, [
              el('option', { value: 'auto', text: 'Auto-detect (V2 / Legacy / Blueprints / CSV)' }),
              el('option', { value: 'v2_bundle', text: 'V2 Bundle JSON' }),
              el('option', { value: 'legacy_array', text: 'Legacy Subject Array JSON' }),
              el('option', { value: 'csv', text: 'CSV' }),
            ]),
          ]),
        ]),
        textarea,
        el('div', { className: 'flex-row' }, [
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Validate & Preview Import', onClick: runPreview }),
          el('button', {
            type: 'button',
            className: 'btn btn-danger-outline btn-sm',
            disabled: !meta.lastImportBatch,
            text: meta.lastImportBatch ? `Rollback Last Import (${meta.lastImportBatch.count})` : 'No Import to Rollback',
            onClick: async () => {
              const r = await ctx.repo.rollbackLastImport();
              previewArea.replaceChildren(el('div', { className: 'notice-banner', text: `Rolled back ${r.rolledBack} imported item(s).` }));
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Export Full Backup JSON',
            onClick: async () => {
              const backup = await ctx.repo.exportFullBackup();
              const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'mock-setu-full-backup-v2.json';
              a.click();
            },
          }),
        ]),
        previewArea,
      ])
    );
  }

  async function renderCatalogTab() {
    const exams = ctx.catalog.getExams();
    const wrap = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: 'Exam Configurations & Verification Metadata' }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Reset Catalog to Defaults',
          onClick: async () => {
            if (ctx.defaultCatalogConfig) {
              await ctx.repo.saveCatalogOverride(ctx.defaultCatalogConfig);
              ctx.reloadCatalog(ctx.defaultCatalogConfig);
              await renderCatalogTab();
            }
          },
        }),
      ]),
      el('div', { className: 'table-wrap' }, [
        el('table', {}, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: 'Exam ID' }),
            el('th', { text: 'Title' }),
            el('th', { text: 'Status' }),
            el('th', { text: 'Duration / Marking' }),
            el('th', { text: 'Action' }),
          ])),
          el('tbody', {}, exams.map((ex) =>
            el('tr', {}, [
              el('td', { text: ex.id }),
              el('td', { text: lang === 'hi' ? ex.title_hi : ex.title_en }),
              el('td', { text: ex.verificationStatus }),
              el('td', { text: `${ex.durationMin}m • +${ex.positiveMarks} / -${ex.negativeMarks.numerator}/${ex.negativeMarks.denominator}` }),
              el('td', {}, el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Edit Verification / Rules',
                onClick: () => {
                  let statusVal = ex.verificationStatus;
                  let sourceTitle = ex.sourceTitle || '';
                  let sourceUrl = ex.sourceUrl || '';
                  let noticeDate = ex.noticeDate || '';
                  let durVal = ex.durationMin;
                  let secLock = Boolean(ex.sectionalLock);

                  showModal({
                    title: `Edit ${ex.id}`,
                    bodyNodes: [
                      el('label', { className: 'field-label', text: 'Verification Status' }),
                      el('select', { onChange: (e) => { statusVal = e.target.value; } }, [
                        el('option', { value: 'practice_template', text: 'practice_template', selected: statusVal === 'practice_template' }),
                        el('option', { value: 'draft', text: 'draft', selected: statusVal === 'draft' }),
                        el('option', { value: 'verified', text: 'verified', selected: statusVal === 'verified' }),
                      ]),
                      el('label', { className: 'field-label', text: 'Official Source Title' }),
                      el('input', { type: 'text', value: sourceTitle, onInput: (e) => { sourceTitle = e.target.value; } }),
                      el('label', { className: 'field-label', text: 'Official Source URL' }),
                      el('input', { type: 'url', value: sourceUrl, onInput: (e) => { sourceUrl = e.target.value; } }),
                      el('label', { className: 'field-label', text: 'Notice Date (YYYY-MM-DD)' }),
                      el('input', { type: 'date', value: noticeDate, onInput: (e) => { noticeDate = e.target.value; } }),
                      el('label', { className: 'field-label', text: 'Duration (minutes)' }),
                      el('input', { type: 'number', min: 5, max: 300, value: durVal, onInput: (e) => { durVal = Number(e.target.value) || ex.durationMin; } }),
                      el('label', { className: 'checkbox-row small' }, [
                        el('input', { type: 'checkbox', checked: secLock, onChange: (e) => { secLock = e.target.checked; } }),
                        el('span', { text: 'Enforce sectional lock' }),
                      ]),
                    ],
                    actions: [
                      { label: 'Cancel' },
                      {
                        label: 'Save Config',
                        variant: 'btn-primary',
                        onClick: async () => {
                          const updatedExams = ctx.catalog.exams.map((item) =>
                            item.id === ex.id
                              ? {
                                  ...item,
                                  verificationStatus: statusVal,
                                  sourceTitle: sourceTitle || null,
                                  sourceUrl: sourceUrl || null,
                                  noticeDate: noticeDate || null,
                                  verifiedDate: statusVal === 'verified' ? new Date().toISOString().slice(0, 10) : item.verifiedDate,
                                  durationMin: durVal,
                                  sectionalLock: secLock,
                                }
                              : item
                          );
                          const nextData = {
                            categories: ctx.catalog.categories,
                            subjectPools: ctx.catalog.subjectPools,
                            exams: updatedExams,
                          };
                          await ctx.repo.saveCatalogOverride(nextData);
                          ctx.reloadCatalog(nextData);
                          await renderCatalogTab();
                        },
                      },
                    ],
                  });
                },
              })),
            ])
          )),
        ]),
      ]),
    ]);
    tabContent.replaceChildren(wrap);
  }

  async function renderMigrationTab() {
    const v1 = inspectV1Bank();
    const reports = await ctx.repo.getIssueReports();
    const audits = await ctx.repo.getAuditLogs();
    const statusBox = el('div', { className: 'small muted' });

    tabContent.replaceChildren(
      el('div', { className: 'stack-md' }, [
        el('section', { className: 'card stack-sm' }, [
          el('h2', { text: 'V1 Question Bank Migration (mock_setu_question_bank_v1)' }),
          el('p', {
            className: 'small muted',
            text: v1.exists
              ? `V1 data detected (${v1.raw.length} bytes). Backup key: ${v1.meta?.v1BackupKey || 'Not yet backed up'}.`
              : 'No legacy mock_setu_question_bank_v1 data found in localStorage.',
          }),
          el('div', { className: 'flex-row' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              text: 'Run V1 Migration Check Now',
              onClick: async () => {
                const r = await runV1MigrationIfNeeded({ repo: ctx.repo, catalog: ctx.catalog });
                statusBox.textContent = `Migration result: ${r.reason} (imported ${r.importedCount}, skipped ${r.skippedCount}, errors ${r.errorCount})`;
              },
            }),
            v1.exists
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: 'Download Raw V1 Backup',
                  onClick: () => {
                    const blob = new Blob([v1.raw], { type: 'application/json' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'mock_setu_question_bank_v1_backup.json';
                    a.click();
                  },
                })
              : null,
          ]),
          statusBox,
        ]),
        el('section', { className: 'card stack-sm' }, [
          el('h2', { text: `Issue Reports (${reports.length})` }),
          reports.length === 0
            ? el('p', { className: 'small muted', text: 'No error reports submitted yet.' })
            : el('div', { className: 'table-wrap' }, [
                el('table', {}, [
                  el('thead', {}, el('tr', {}, [el('th', { text: 'Target' }), el('th', { text: 'Reason' }), el('th', { text: 'Details' }), el('th', { text: 'Status' })])),
                  el('tbody', {}, reports.map((r) =>
                    el('tr', {}, [
                      el('td', { text: r.questionId }),
                      el('td', { text: r.reason }),
                      el('td', { text: r.detail }),
                      el('td', {}, el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        text: r.status === 'resolved' ? 'Resolved ✓' : 'Mark Resolved',
                        onClick: async () => {
                          await ctx.repo.saveIssueReport({ ...r, status: 'resolved' });
                          await renderMigrationTab();
                        },
                      })),
                    ])
                  )),
                ]),
              ]),
        ]),
        el('section', { className: 'card stack-sm' }, [
          el('h2', { text: `Recent Audit Log (${audits.length})` }),
          el('ul', { className: 'small muted', style: { margin: 0, paddingLeft: '18px' } }, audits.slice(0, 15).map((a) =>
            el('li', { text: `${formatDateTime(a.at, lang)} — ${a.action}: ${a.targetId} (${a.detail || ''})` })
          )),
        ]),
      ])
    );
  }

  async function renderActiveTab() {
    if (activeTab === 'questions') await renderQuestionsTab();
    else if (activeTab === 'import') await renderImportTab();
    else if (activeTab === 'catalog') await renderCatalogTab();
    else await renderMigrationTab();
  }

  renderTabs();
  await renderActiveTab();
  root.appendChild(tabsBar);
  root.appendChild(tabContent);
  return root;
}
