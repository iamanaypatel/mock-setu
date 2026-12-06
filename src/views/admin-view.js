/**
 * Admin Workspace View (#/admin)
 * Stage A Local Browser Admin:
 * - Search, filter, pagination, safe text preview, edit history, soft delete/restore
 * - Full canonical fields form (preserves explanations & provenance on edit)
 * - Bulk workflow transitions (draft -> pending_review -> published)
 * - Unified V2 JSON / Legacy Array JSON / CSV Import Preview with row errors & rollback
 * - Full JSON Backup Export, CSV Export, V1 Migration inspection
 * - Exam catalog metadata & practice blueprints + Issue Reports & Local Study Resources
 */

import { escapeHtml, cleanText } from '../core/sanitize.js';
import { SUBJECT_POOLS } from '../core/catalog.js';
import { previewQuestionImport, validateQuestionRecord } from '../core/importer.js';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const PAGE_SIZE = 15;

export async function renderAdminView(container, ctx) {
  const { repo, config, showToast, openConfirmModal } = ctx;

  if (!config.showLocalAdmin) {
    container.innerHTML = `
      <div class="container page-section">
        <div class="empty-state">
          <h2>Admin Workspace Hidden in Production Mode</h2>
          <p>Browser-side admin controls are disabled in public production mode. Authorized editors must sign in through the Stage B backend.</p>
        </div>
      </div>
    `;
    return;
  }

  let activeTab = 'questions'; // 'questions' | 'import' | 'catalog' | 'reports'
  let searchQ = '';
  let filterPool = 'all';
  let filterStatus = 'all';
  let includeDeleted = false;
  let page = 1;
  let editingId = null;
  let selectedIds = new Set();
  let pendingImportPreview = null;
  let importDefaultPool = 'quant';

  async function render() {
    const [allQuestions, catalog, blueprints, reports, resources, lastSnap] = await Promise.all([
      repo.getAllQuestions({ includeDeleted: true }),
      repo.getCatalog(),
      repo.getBlueprints(),
      repo.getIssueReports(),
      repo.getResources(),
      repo.getLastImportSnapshot()
    ]);

    const migrationMeta = repo.getMigrationMeta();

    const filtered = allQuestions.filter((q) => {
      if (!includeDeleted && q.deletedAt) return false;
      if (filterPool !== 'all' && q.subjectPool !== filterPool) return false;
      if (filterStatus !== 'all' && q.reviewStatus !== filterStatus) return false;
      if (searchQ.trim()) {
        const s = searchQ.trim().toLowerCase();
        const hit =
          q.id.toLowerCase().includes(s) ||
          q.question_en.toLowerCase().includes(s) ||
          q.question_hi.toLowerCase().includes(s) ||
          (q.topic || '').toLowerCase().includes(s);
        if (!hit) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page > totalPages) page = totalPages;
    const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const editingQ = editingId ? allQuestions.find((q) => q.id === editingId) : null;

    let tabBodyHtml = '';

    if (activeTab === 'questions') {
      const formDefaults = editingQ || {
        id: '',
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
        sourceTitle: '',
        sourceUrl: '',
        reviewStatus: 'pending_review',
        tags: []
      };

      const listHtml =
        paged.length > 0
          ? paged
              .map(
                (q) => `
              <article class="admin-q-item">
                <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; margin-bottom:8px;">
                  <label class="checkbox-row" style="min-height:28px;">
                    <input type="checkbox" class="adm-row-chk" value="${escapeHtml(q.id)}" ${selectedIds.has(q.id) ? 'checked' : ''} />
                    <strong>${escapeHtml(q.id)}</strong>
                  </label>
                  <div style="display:flex; flex-wrap:wrap; gap:6px;">
                    <span class="badge">${escapeHtml(q.subjectPool)}</span>
                    <span class="badge">${escapeHtml(q.topic || 'general')}</span>
                    <span class="badge">${escapeHtml(q.difficulty || 'medium')}</span>
                    <span class="badge ${q.reviewStatus === 'published' ? 'badge-green' : 'badge-amber'}">${escapeHtml(q.reviewStatus)}</span>
                    <span class="badge">v${q.version || 1}</span>
                    ${q.deletedAt ? '<span class="badge badge-red">Deleted</span>' : ''}
                  </div>
                </div>
                <p style="margin:0 0 4px;"><strong>EN:</strong> ${escapeHtml(q.question_en)}</p>
                <p style="margin:0 0 6px;"><strong>HI:</strong> ${escapeHtml(q.question_hi)}</p>
                <p class="small-text text-secondary" style="margin:0 0 8px;">
                  Correct: Option ${OPTION_LABELS[q.correctIndex]} &middot;
                  Explanation: ${q.explanation_en ? 'Present' : 'Missing'} &middot;
                  Origin: ${escapeHtml(q.origin || 'original_practice')}
                </p>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm adm-edit-btn" data-qid="${escapeHtml(q.id)}">Edit</button>
                  ${
                    q.deletedAt
                      ? `<button type="button" class="btn btn-secondary btn-sm adm-restore-btn" data-qid="${escapeHtml(q.id)}">Restore</button>`
                      : `<button type="button" class="btn btn-danger-outline btn-sm adm-del-btn" data-qid="${escapeHtml(q.id)}">Soft Delete</button>`
                  }
                </div>
              </article>
            `
              )
              .join('')
          : '<div class="empty-state"><p>No questions match the current filters.</p></div>';

      tabBodyHtml = `
        <div class="admin-grid">
          <form id="adm-q-form" class="card">
            <h2 style="margin-top:0;">${editingQ ? `Edit Question (${escapeHtml(editingQ.id)})` : 'Add New Canonical Question'}</h2>
            <div class="options-form-grid">
              <div class="form-group">
                <label for="adm-pool">Subject Pool</label>
                <select id="adm-pool" class="form-control">
                  ${Object.values(SUBJECT_POOLS)
                    .map((p) => `<option value="${escapeHtml(p.id)}"${formDefaults.subjectPool === p.id ? ' selected' : ''}>${escapeHtml(p.name_en)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="adm-topic">Topic</label>
                <input type="text" id="adm-topic" class="form-control" value="${escapeHtml(formDefaults.topic || '')}" required />
              </div>
              <div class="form-group">
                <label for="adm-diff">Difficulty</label>
                <select id="adm-diff" class="form-control">
                  <option value="easy"${formDefaults.difficulty === 'easy' ? ' selected' : ''}>Easy</option>
                  <option value="medium"${formDefaults.difficulty === 'medium' ? ' selected' : ''}>Medium</option>
                  <option value="hard"${formDefaults.difficulty === 'hard' ? ' selected' : ''}>Hard</option>
                </select>
              </div>
              <div class="form-group">
                <label for="adm-status">Review Status</label>
                <select id="adm-status" class="form-control">
                  <option value="draft"${formDefaults.reviewStatus === 'draft' ? ' selected' : ''}>Draft</option>
                  <option value="pending_review"${formDefaults.reviewStatus === 'pending_review' ? ' selected' : ''}>Pending Review</option>
                  <option value="published"${formDefaults.reviewStatus === 'published' ? ' selected' : ''}>Published</option>
                  <option value="archived"${formDefaults.reviewStatus === 'archived' ? ' selected' : ''}>Archived</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label for="adm-q-en">Question (English)</label>
              <textarea id="adm-q-en" class="form-control" required>${escapeHtml(formDefaults.question_en)}</textarea>
            </div>
            <div class="form-group">
              <label for="adm-q-hi">Question (हिंदी)</label>
              <textarea id="adm-q-hi" class="form-control" required>${escapeHtml(formDefaults.question_hi)}</textarea>
            </div>

            <div class="options-form-grid">
              ${[0, 1, 2, 3]
                .map(
                  (i) => `
                <div class="form-group">
                  <label for="adm-opt-en-${i}">Option ${OPTION_LABELS[i]} (EN)</label>
                  <input type="text" id="adm-opt-en-${i}" class="form-control" value="${escapeHtml(formDefaults.options_en[i] || '')}" required />
                </div>
                <div class="form-group">
                  <label for="adm-opt-hi-${i}">Option ${OPTION_LABELS[i]} (HI)</label>
                  <input type="text" id="adm-opt-hi-${i}" class="form-control" value="${escapeHtml(formDefaults.options_hi[i] || '')}" required />
                </div>
              `
                )
                .join('')}
            </div>

            <div class="options-form-grid">
              <div class="form-group">
                <label for="adm-correct">Correct Option</label>
                <select id="adm-correct" class="form-control">
                  ${[0, 1, 2, 3]
                    .map((i) => `<option value="${i}"${formDefaults.correctIndex === i ? ' selected' : ''}>Option ${OPTION_LABELS[i]}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="adm-origin">Origin</label>
                <select id="adm-origin" class="form-control">
                  <option value="original_practice"${formDefaults.origin === 'original_practice' ? ' selected' : ''}>Original Practice</option>
                  <option value="user_authored"${formDefaults.origin === 'user_authored' ? ' selected' : ''}>User Authored</option>
                  <option value="starter_demo"${formDefaults.origin === 'starter_demo' ? ' selected' : ''}>Starter Demo</option>
                  <option value="verified_pyq"${formDefaults.origin === 'verified_pyq' ? ' selected' : ''}>Verified PYQ (Requires Attribution)</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label for="adm-exp-en">Explanation (English)</label>
              <textarea id="adm-exp-en" class="form-control">${escapeHtml(formDefaults.explanation_en || '')}</textarea>
            </div>
            <div class="form-group">
              <label for="adm-exp-hi">Explanation (हिंदी)</label>
              <textarea id="adm-exp-hi" class="form-control">${escapeHtml(formDefaults.explanation_hi || '')}</textarea>
            </div>

            <div class="options-form-grid">
              <div class="form-group">
                <label for="adm-src-title">Source Title (Optional)</label>
                <input type="text" id="adm-src-title" class="form-control" value="${escapeHtml(formDefaults.sourceTitle || '')}" />
              </div>
              <div class="form-group">
                <label for="adm-src-url">Source URL (http/https)</label>
                <input type="url" id="adm-src-url" class="form-control" value="${escapeHtml(formDefaults.sourceUrl || '')}" />
              </div>
              <div class="form-group">
                <label for="adm-tags">Tags (comma-separated)</label>
                <input type="text" id="adm-tags" class="form-control" value="${escapeHtml((formDefaults.tags || []).join(', '))}" />
              </div>
              <div class="form-group">
                <label for="adm-ca-exp">Current-Affairs Expiry (Optional Date)</label>
                <input type="date" id="adm-ca-exp" class="form-control" value="${escapeHtml(formDefaults.currentAffairsExpiresAt || '')}" />
              </div>
            </div>

            ${
              editingQ && editingQ.history?.length
                ? `<details style="margin-bottom:14px;">
                    <summary class="small-text">Edit History (${editingQ.history.length} entries)</summary>
                    <ul class="small-text text-secondary">
                      ${editingQ.history.map((h) => `<li>v${h.version} — ${escapeHtml(h.editedAt)}: ${escapeHtml(h.summary)}</li>`).join('')}
                    </ul>
                  </details>`
                : ''
            }

            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary">${editingQ ? 'Update Question' : 'Save Question'}</button>
              ${editingQ ? '<button type="button" id="adm-cancel-edit" class="btn btn-outline">Cancel Edit</button>' : ''}
            </div>
          </form>

          <div>
            <div class="filter-bar">
              <div class="form-group">
                <label for="adm-search">Search Bank</label>
                <input type="search" id="adm-search" class="form-control" value="${escapeHtml(searchQ)}" placeholder="ID, text, topic..." />
              </div>
              <div class="form-group">
                <label for="adm-f-pool">Pool</label>
                <select id="adm-f-pool" class="form-control">
                  <option value="all"${filterPool === 'all' ? ' selected' : ''}>All Pools</option>
                  ${Object.values(SUBJECT_POOLS)
                    .map((p) => `<option value="${escapeHtml(p.id)}"${filterPool === p.id ? ' selected' : ''}>${escapeHtml(p.id)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="adm-f-status">Status</label>
                <select id="adm-f-status" class="form-control">
                  <option value="all"${filterStatus === 'all' ? ' selected' : ''}>All</option>
                  <option value="published"${filterStatus === 'published' ? ' selected' : ''}>Published</option>
                  <option value="pending_review"${filterStatus === 'pending_review' ? ' selected' : ''}>Pending Review</option>
                  <option value="draft"${filterStatus === 'draft' ? ' selected' : ''}>Draft</option>
                </select>
              </div>
              <label class="checkbox-row">
                <input type="checkbox" id="adm-f-del" ${includeDeleted ? 'checked' : ''} />
                <span class="small-text">Show Deleted</span>
              </label>
            </div>

            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; margin-bottom:12px;">
              <strong>Questions (${filtered.length})</strong>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" id="adm-bulk-pub" class="btn btn-outline btn-sm" ${selectedIds.size === 0 ? 'disabled' : ''}>Publish Selected (${selectedIds.size})</button>
                <button type="button" id="adm-bulk-pend" class="btn btn-outline btn-sm" ${selectedIds.size === 0 ? 'disabled' : ''}>Mark Pending</button>
              </div>
            </div>

            ${listHtml}

            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:12px;">
              <button type="button" id="adm-prev-pg" class="btn btn-outline btn-sm" ${page <= 1 ? 'disabled' : ''}>Previous</button>
              <span class="small-text">Page ${page} of ${totalPages}</span>
              <button type="button" id="adm-next-pg" class="btn btn-outline btn-sm" ${page >= totalPages ? 'disabled' : ''}>Next</button>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'import') {
      const previewHtml = pendingImportPreview
        ? `
          <div class="notice-box" style="margin-top:18px;">
            <h3 style="margin:0 0 8px;">Import Preview (${escapeHtml(pendingImportPreview.sourceKind)})</h3>
            <p class="small-text" style="margin:0 0 10px;">
              Total Rows: <strong>${pendingImportPreview.totalRows}</strong> &middot;
              Valid New: <strong class="text-green">${pendingImportPreview.validRecords.length}</strong> &middot;
              Duplicates Skipped: <strong>${pendingImportPreview.skippedDuplicates.length}</strong> &middot;
              Errors: <strong class="text-red">${pendingImportPreview.rowErrors.length}</strong>
            </p>
            ${
              pendingImportPreview.warnings.length > 0
                ? `<ul class="small-text" style="color:#92400e;">${pendingImportPreview.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
                : ''
            }
            ${
              pendingImportPreview.rowErrors.length > 0
                ? `<div style="max-height:200px; overflow:auto; margin-bottom:12px;">
                    <ul class="small-text text-red">
                      ${pendingImportPreview.rowErrors
                        .map((err) => `<li>Row ${err.row}: ${escapeHtml(err.errors.join('; '))}</li>`)
                        .join('')}
                    </ul>
                  </div>`
                : ''
            }
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button type="button" id="adm-confirm-import" class="btn btn-primary btn-sm" ${pendingImportPreview.validRecords.length === 0 ? 'disabled' : ''}>
                Confirm Import (${pendingImportPreview.validRecords.length} Questions)
              </button>
              <button type="button" id="adm-clear-preview" class="btn btn-outline btn-sm">Discard Preview</button>
            </div>
          </div>
        `
        : '';

      tabBodyHtml = `
        <div class="card-grid-2">
          <div class="card">
            <h2 style="margin-top:0;">Import JSON or CSV</h2>
            <p class="small-text text-secondary">
              Supports V2 bundle format (<code>question_bank_v2.json</code> mapped automatically by <code>subjectPool</code>), legacy subject arrays (mapped to selected pool), and RFC-4180 CSV.
            </p>
            <div class="form-group">
              <label for="adm-imp-pool">Target Pool (for Legacy Flat Array / Missing Pool)</label>
              <select id="adm-imp-pool" class="form-control">
                ${Object.values(SUBJECT_POOLS)
                  .map((p) => `<option value="${escapeHtml(p.id)}"${importDefaultPool === p.id ? ' selected' : ''}>${escapeHtml(p.name_en)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="adm-imp-file">Upload .json or .csv File</label>
              <input type="file" id="adm-imp-file" accept=".json,.csv" class="form-control" />
            </div>
            <div class="form-group">
              <label for="adm-imp-paste">Or Paste JSON / CSV Text for Preview</label>
              <textarea id="adm-imp-paste" class="form-control" rows="5" placeholder='[{"question_en":"...","question_hi":"...","options_en":["A","B","C","D"],"options_hi":["A","B","C","D"],"correctIndex":0}]'></textarea>
            </div>
            <button type="button" id="adm-run-preview" class="btn btn-primary btn-sm">Validate &amp; Preview Import</button>
            ${previewHtml}
          </div>

          <div class="card">
            <h2 style="margin-top:0;">Backup, Export &amp; Rollback</h2>
            <p class="small-text text-secondary">
              Schema Version: <strong>v${migrationMeta?.schemaVersion || 2}</strong> &middot;
              V1 Bank Detected: <strong>${migrationMeta?.v1Detected ? 'Yes (Backed up & Migrated)' : 'No'}</strong>
            </p>
            <div style="display:flex; flex-direction:column; gap:10px; align-items:flex-start;">
              <button type="button" id="adm-export-json" class="btn btn-outline btn-sm">Export Full Backup (JSON)</button>
              <button type="button" id="adm-export-v2-questions" class="btn btn-outline btn-sm">Export Questions Only (V2 JSON)</button>
              <button type="button" id="adm-sample-v2" class="btn btn-outline btn-sm">Download Sample V2 JSON</button>
              ${
                lastSnap
                  ? `<button type="button" id="adm-rollback-import" class="btn btn-danger-outline btn-sm">
                      Rollback Last Import (${lastSnap.addedIds.length} Qs added ${new Date(lastSnap.createdAt).toLocaleTimeString()})
                    </button>`
                  : '<span class="small-text text-secondary">No recent import snapshot to roll back.</span>'
              }
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'catalog') {
      const examsFlat = catalog.flatMap((c) => c.exams.map((ex) => ({ cat: c, exam: ex })));
      tabBodyHtml = `
        <div class="card" style="margin-bottom:20px;">
          <h2 style="margin-top:0;">Practice Blueprints (${blueprints.length})</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Slug</th><th>Title</th><th>Questions</th><th>Duration</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${blueprints
                  .map(
                    (bp) => `
                  <tr>
                    <td><code>${escapeHtml(bp.slug)}</code></td>
                    <td>${escapeHtml(bp.title)}</td>
                    <td>${bp.totalQuestions}</td>
                    <td>${bp.durationMin}m</td>
                    <td><span class="badge ${bp.reviewStatus === 'published' ? 'badge-green' : 'badge-amber'}">${escapeHtml(bp.reviewStatus)}</span></td>
                    <td>
                      <button type="button" class="btn btn-outline btn-sm adm-toggle-bp" data-slug="${escapeHtml(bp.slug)}">
                        ${bp.reviewStatus === 'published' ? 'Set Pending' : 'Publish'}
                      </button>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h2 style="margin-top:0;">Exam Patterns &amp; Verification Status (${examsFlat.length})</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Category</th><th>Name</th><th>Status</th><th>Verified Date</th></tr></thead>
              <tbody>
                ${examsFlat
                  .map(
                    ({ cat, exam }) => `
                  <tr>
                    <td><code>${escapeHtml(exam.id)}</code></td>
                    <td>${escapeHtml(cat.name)}</td>
                    <td>${escapeHtml(exam.name)}</td>
                    <td><span class="badge">${escapeHtml(exam.verificationStatus)}</span></td>
                    <td>${exam.verifiedDate ? escapeHtml(exam.verifiedDate) : 'Unverified (Practice Config)'}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeTab === 'reports') {
      tabBodyHtml = `
        <div class="card-grid-2">
          <div class="card">
            <h2 style="margin-top:0;">Question Issue Reports (${reports.length})</h2>
            ${
              reports.length > 0
                ? reports
                    .map(
                      (r) => `
                    <div class="admin-q-item">
                      <div style="display:flex; justify-content:space-between; gap:8px;">
                        <strong>${escapeHtml(r.questionId)} — ${escapeHtml(r.reason)}</strong>
                        <span class="badge">${escapeHtml(r.status)}</span>
                      </div>
                      <p class="small-text text-secondary" style="margin:6px 0;">${escapeHtml(r.notes || 'No extra notes')}</p>
                      <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn-outline btn-sm adm-rep-edit" data-qid="${escapeHtml(r.questionId)}">Edit Question</button>
                        <button type="button" class="btn btn-secondary btn-sm adm-rep-resolve" data-rid="${escapeHtml(r.id)}">Mark Resolved</button>
                      </div>
                    </div>
                  `
                    )
                    .join('')
                : '<p class="small-text text-secondary">No issue reports yet.</p>'
            }
          </div>

          <form id="adm-res-form" class="card">
            <h2 style="margin-top:0;">Add Study Material / Resource</h2>
            <div class="form-group">
              <label for="res-title">Resource Title</label>
              <input type="text" id="res-title" class="form-control" required />
            </div>
            <div class="form-group">
              <label for="res-kind">Kind</label>
              <select id="res-kind" class="form-control">
                <option value="notes">Study Notes</option>
                <option value="pyq">Verified PYQ Reference</option>
              </select>
            </div>
            <div class="form-group">
              <label for="res-pool">Subject Pool</label>
              <select id="res-pool" class="form-control">
                ${Object.values(SUBJECT_POOLS)
                  .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name_en)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="res-summary">Summary / Notes</label>
              <textarea id="res-summary" class="form-control" rows="3" required></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Publish Resource Locally</button>
            <p class="small-text text-secondary" style="margin-top:10px;">Currently saved resources: ${resources.length}</p>
          </form>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="container page-section">
        <div class="notice-box is-warning" style="margin-bottom:20px;">
          <strong>Local Demo Admin Workspace:</strong> Browser-side admin edits are stored locally in IndexedDB/localStorage and are NOT secure against client inspection. Stage B uses Supabase Auth + Row-Level Security for protected editorial workflows.
        </div>

        <div class="page-header">
          <div>
            <h1>Admin Workspace</h1>
            <p class="text-secondary">Manage canonical questions, bilingual reviews, imports, blueprints, and issue reports.</p>
          </div>
        </div>

        <div class="tab-bar" role="tablist">
          <button type="button" class="tab-btn${activeTab === 'questions' ? ' active' : ''}" data-adm-tab="questions">Questions (${allQuestions.filter((q) => !q.deletedAt).length})</button>
          <button type="button" class="tab-btn${activeTab === 'import' ? ' active' : ''}" data-adm-tab="import">Import / Export / Backup</button>
          <button type="button" class="tab-btn${activeTab === 'catalog' ? ' active' : ''}" data-adm-tab="catalog">Catalog &amp; Blueprints</button>
          <button type="button" class="tab-btn${activeTab === 'reports' ? ' active' : ''}" data-adm-tab="reports">Reports &amp; Resources (${reports.filter((r) => r.status === 'open').length})</button>
        </div>

        ${tabBodyHtml}
      </div>
    `;

    // Tab switching
    container.querySelectorAll('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.admTab;
        render();
      });
    });

    // Questions Tab Listeners
    if (activeTab === 'questions') {
      container.querySelector('#adm-search')?.addEventListener('input', (e) => {
        searchQ = e.target.value;
        page = 1;
        render();
        const el = container.querySelector('#adm-search');
        el?.focus();
        el?.setSelectionRange(searchQ.length, searchQ.length);
      });
      container.querySelector('#adm-f-pool')?.addEventListener('change', (e) => {
        filterPool = e.target.value;
        page = 1;
        render();
      });
      container.querySelector('#adm-f-status')?.addEventListener('change', (e) => {
        filterStatus = e.target.value;
        page = 1;
        render();
      });
      container.querySelector('#adm-f-del')?.addEventListener('change', (e) => {
        includeDeleted = e.target.checked;
        page = 1;
        render();
      });
      container.querySelector('#adm-prev-pg')?.addEventListener('click', () => {
        page = Math.max(1, page - 1);
        render();
      });
      container.querySelector('#adm-next-pg')?.addEventListener('click', () => {
        page = Math.min(totalPages, page + 1);
        render();
      });

      container.querySelectorAll('.adm-row-chk').forEach((chk) => {
        chk.addEventListener('change', () => {
          if (chk.checked) selectedIds.add(chk.value);
          else selectedIds.delete(chk.value);
          render();
        });
      });

      container.querySelector('#adm-bulk-pub')?.addEventListener('click', async () => {
        for (const id of selectedIds) {
          const q = await repo.getQuestionById(id);
          if (q) await repo.saveQuestion({ ...q, reviewStatus: 'published' });
        }
        selectedIds.clear();
        showToast('Selected questions published.', 'success');
        render();
      });

      container.querySelector('#adm-bulk-pend')?.addEventListener('click', async () => {
        for (const id of selectedIds) {
          const q = await repo.getQuestionById(id);
          if (q) await repo.saveQuestion({ ...q, reviewStatus: 'pending_review' });
        }
        selectedIds.clear();
        showToast('Selected questions marked pending review.', 'success');
        render();
      });

      container.querySelectorAll('.adm-edit-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingId = btn.dataset.qid;
          render();
          window.scrollTo(0, 0);
        });
      });

      container.querySelectorAll('.adm-del-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await repo.softDeleteQuestion(btn.dataset.qid);
          showToast('Question soft-deleted (past attempt snapshots stay intact).', 'success');
          render();
        });
      });

      container.querySelectorAll('.adm-restore-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await repo.restoreQuestion(btn.dataset.qid);
          showToast('Question restored.', 'success');
          render();
        });
      });

      container.querySelector('#adm-cancel-edit')?.addEventListener('click', () => {
        editingId = null;
        render();
      });

      container.querySelector('#adm-q-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawPayload = {
          ...(editingQ || {}),
          id: editingQ ? editingQ.id : `MS-ADM-${Date.now()}`,
          subjectPool: container.querySelector('#adm-pool').value,
          topic: cleanText(container.querySelector('#adm-topic').value) || 'general',
          difficulty: container.querySelector('#adm-diff').value,
          reviewStatus: container.querySelector('#adm-status').value,
          question_en: container.querySelector('#adm-q-en').value,
          question_hi: container.querySelector('#adm-q-hi').value,
          options_en: [0, 1, 2, 3].map((i) => container.querySelector(`#adm-opt-en-${i}`).value),
          options_hi: [0, 1, 2, 3].map((i) => container.querySelector(`#adm-opt-hi-${i}`).value),
          correctIndex: parseInt(container.querySelector('#adm-correct').value, 10),
          origin: container.querySelector('#adm-origin').value,
          explanation_en: cleanText(container.querySelector('#adm-exp-en').value) || null,
          explanation_hi: cleanText(container.querySelector('#adm-exp-hi').value) || null,
          sourceTitle: cleanText(container.querySelector('#adm-src-title').value) || null,
          sourceUrl: cleanText(container.querySelector('#adm-src-url').value) || null,
          tags: container
            .querySelector('#adm-tags')
            .value.split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          currentAffairsExpiresAt: container.querySelector('#adm-ca-exp').value || null
        };

        const check = validateQuestionRecord(rawPayload);
        if (!check.valid) {
          showToast(check.errors.join(' '), 'error');
          return;
        }
        await repo.saveQuestion({
          ...(editingQ || {}),
          ...check.record
        });
        editingId = null;
        showToast('Question saved with version history.', 'success');
        render();
      });
    }

    // Import Tab Listeners
    if (activeTab === 'import') {
      container.querySelector('#adm-imp-pool')?.addEventListener('change', (e) => {
        importDefaultPool = e.target.value;
      });

      const handleRawImportText = (text, format = 'auto') => {
        try {
          pendingImportPreview = previewQuestionImport({
            rawText: text,
            format,
            defaultSubjectPool: importDefaultPool,
            existingQuestions: allQuestions.filter((q) => !q.deletedAt)
          });
          render();
        } catch (err) {
          showToast(err.message || 'Import validation failed.', 'error');
        }
      };

      container.querySelector('#adm-imp-file')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const fmt = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'json';
        const reader = new FileReader();
        reader.onload = (ev) => handleRawImportText(String(ev.target?.result || ''), fmt);
        reader.readAsText(file);
      });

      container.querySelector('#adm-run-preview')?.addEventListener('click', () => {
        const txt = container.querySelector('#adm-imp-paste').value;
        handleRawImportText(txt, 'auto');
      });

      container.querySelector('#adm-confirm-import')?.addEventListener('click', async () => {
        if (!pendingImportPreview || pendingImportPreview.validRecords.length === 0) return;
        const count = pendingImportPreview.validRecords.length;
        await repo.importQuestionsWithSnapshot(pendingImportPreview.validRecords);
        pendingImportPreview = null;
        showToast(`Imported ${count} questions successfully.`, 'success');
        render();
      });

      container.querySelector('#adm-clear-preview')?.addEventListener('click', () => {
        pendingImportPreview = null;
        render();
      });

      container.querySelector('#adm-rollback-import')?.addEventListener('click', () => {
        openConfirmModal({
          title: 'Rollback Last Import?',
          message: 'This removes only the questions added in the most recent bulk import.',
          confirmLabel: 'Rollback Import',
          onConfirm: async () => {
            const res = await repo.rollbackLastImport();
            showToast(`Rolled back ${res.removedCount} imported questions.`, 'success');
            render();
          }
        });
      });

      container.querySelector('#adm-export-json')?.addEventListener('click', async () => {
        const dump = await repo.exportFullBackup();
        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mock_setu_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });

      container.querySelector('#adm-export-v2-questions')?.addEventListener('click', () => {
        const bundle = {
          schemaVersion: 2,
          exportedAt: new Date().toISOString(),
          questions: allQuestions.filter((q) => !q.deletedAt)
        };
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mock_setu_questions_v2.json';
        a.click();
        URL.revokeObjectURL(url);
      });

      container.querySelector('#adm-sample-v2')?.addEventListener('click', () => {
        const sample = {
          schemaVersion: 2,
          questions: [
            {
              id: 'MS-SAMPLE-01',
              subjectPool: 'ga',
              topic: 'polity',
              difficulty: 'easy',
              question_en: 'What is the capital of India?',
              question_hi: 'भारत की राजधानी क्या है?',
              options_en: ['Mumbai', 'New Delhi', 'Kolkata', 'Chennai'],
              options_hi: ['मुंबई', 'नई दिल्ली', 'कोलकाता', 'चेन्नई'],
              correctIndex: 1,
              explanation_en: 'New Delhi is the capital of India.',
              explanation_hi: 'नई दिल्ली भारत की राजधानी है।',
              origin: 'original_practice',
              reviewStatus: 'pending_review',
              tags: ['geography', 'sample'],
              version: 1
            }
          ]
        };
        const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mock_setu_sample_v2.json';
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // Catalog Tab
    if (activeTab === 'catalog') {
      container.querySelectorAll('.adm-toggle-bp').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const bp = await repo.getBlueprintBySlug(btn.dataset.slug);
          if (!bp) return;
          bp.reviewStatus = bp.reviewStatus === 'published' ? 'pending_review' : 'published';
          await repo.saveBlueprint(bp);
          showToast(`Blueprint "${bp.slug}" updated to ${bp.reviewStatus}.`, 'success');
          render();
        });
      });
    }

    // Reports Tab
    if (activeTab === 'reports') {
      container.querySelectorAll('.adm-rep-edit').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingId = btn.dataset.qid;
          activeTab = 'questions';
          render();
        });
      });
      container.querySelectorAll('.adm-rep-resolve').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await repo.updateIssueReportStatus(btn.dataset.rid, 'resolved');
          showToast('Report marked resolved.', 'success');
          render();
        });
      });
      container.querySelector('#adm-res-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await repo.saveResource({
          title: cleanText(container.querySelector('#res-title').value),
          kind: container.querySelector('#res-kind').value,
          subjectPool: container.querySelector('#res-pool').value,
          summary: cleanText(container.querySelector('#res-summary').value),
          status: 'published'
        });
        showToast('Study resource saved.', 'success');
        render();
      });
    }
  }

  render();
}
