/**
 * Enterprise Question Bank CMS & Reviewer Approval Queue:
 * Server-side keyset pagination, full bilingual + KaTeX editor, Subtopic, Passage, Media, Source provenance,
 * Clone-as-Draft, Archive/Restore, Student CBT Preview, Bulk Topic/Subtopic/Tags & Workflow Transitions,
 * and Review Inspection Modal with review_events comment history.
 */
import { el, formatDateTime, renderMathSafeText } from '../../lib/dom.js';
import {
  ALLOWED_DIFFICULTIES,
  ALLOWED_ORIGINS,
  ALLOWED_POOLS,
  computeQuestionFingerprint,
  sanitizeHttpUrl,
  validateQuestionInput,
} from '../../lib/validation.js';
import { closeModal, openModal, showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { arrayToCsv, downloadTextFile, emptyStateCard, openConfirmDialog, statusBadge } from './adminUtils.js';
import { openBulkAssignExamCompatModal } from './adminExamMapping.js';

const MAX_BULK_SELECT = 2500;

export async function renderAdminQuestionsSection(host, adminCtx, { mode = 'bank' } = {}) {
  const { client, canEdit, canApprove, canManageRoles, prefill } = adminCtx;
  const isReviewMode = mode === 'review';

  let search = prefill?.search || '';
  let poolFilter = '';
  let diffFilter = '';
  let originFilter = '';
  let statusFilter = isReviewMode ? 'pending_review' : '';
  let topicFilter = '';
  let subtopicFilter = '';
  let pageLimit = 25;
  let cursorStack = [null];
  let currentRows = [];
  let lastPage = null;
  let selectedIds = new Set();
  const selectedMeta = new Map();
  let isBulkBusy = false;

  if (prefill?.search) {
    adminCtx.prefill = null;
  }

  function renderMathPreview(box, text) {
    box.replaceChildren();
    renderMathSafeText(box, text || '');
  }

  function openStudentPreviewModal(q) {
    let previewLang = 'en';
    const body = el('div', { className: 'stack-md' });

    function draw() {
      const passage = previewLang === 'hi' ? (q.passage_hi || q.passage_en) : (q.passage_en || q.passage_hi);
      const stem = previewLang === 'hi' ? (q.question_hi || q.question_en) : (q.question_en || q.question_hi);
      const opts = previewLang === 'hi'
        ? (q.options_hi?.length === 4 ? q.options_hi : q.options_en || [])
        : (q.options_en || []);
      const expl = previewLang === 'hi' ? (q.explanation_hi || q.explanation_en) : (q.explanation_en || q.explanation_hi);

      const passageNode = el('div', { className: 'card-pale' });
      const stemNode = el('div', { style: { fontWeight: '600', fontSize: '1.02rem' } });
      const explNode = el('div', { className: 'small muted' });
      renderMathPreview(passageNode, passage);
      renderMathPreview(stemNode, stem);
      renderMathPreview(explNode, expl);

      body.replaceChildren(
        el('div', { className: 'row-between' }, [
          el('div', { className: 'row' }, [
            el('span', { className: 'pill', text: q.id }),
            el('span', { className: 'pill', text: q.subjectPool || q.subject_pool }),
            statusBadge(q.reviewStatus || q.review_status),
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: previewLang === 'en' ? 'Switch to Hindi' : 'Switch to English',
            onClick: () => { previewLang = previewLang === 'en' ? 'hi' : 'en'; draw(); },
          }),
        ]),
        passage ? el('div', { className: 'stack-sm' }, [el('strong', { className: 'small', text: 'Passage' }), passageNode]) : null,
        q.mediaUrl && sanitizeHttpUrl(q.mediaUrl)
          ? el('img', { src: sanitizeHttpUrl(q.mediaUrl), alt: 'Question diagram', style: { maxHeight: '220px', maxWidth: '100%', borderRadius: '8px' } })
          : null,
        stemNode,
        el('div', { className: 'stack-sm' }, opts.map((opt, idx) => {
          const isKey = idx === Number(q.correctIndex);
          const optSpan = el('span');
          renderMathPreview(optSpan, opt);
          return el('div', {
            className: 'option-card',
            style: isKey ? { borderColor: '#16A34A', background: '#F0FDF4' } : {},
          }, [
            el('strong', { text: `${String.fromCharCode(65 + idx)}. ` }),
            optSpan,
            isKey ? el('span', { className: 'status-badge status-published', text: 'Answer Key', style: { marginLeft: 'auto' } }) : null,
          ]);
        })),
        expl ? el('div', { className: 'card-pale stack-sm' }, [el('strong', { className: 'small', text: 'Explanation' }), explNode]) : null
      );
    }

    draw();
    openModal({
      title: `Student CBT Preview — ${q.id}`,
      bodyNodes: [body],
      actions: [{ label: 'Close' }],
    });
  }

  async function openQuestionModal(existingId = null, { startInReview = false } = {}) {
    let qData = {
      id: `Q-${Date.now().toString(36).toUpperCase()}`,
      subjectPool: 'quant',
      topic: 'percentage',
      subtopic: '',
      difficulty: 'medium',
      origin: 'original_practice',
      sourceTitle: 'Mock Setu Original',
      sourceUrl: '',
      mediaUrl: '',
      passage_en: '',
      passage_hi: '',
      question_en: '',
      question_hi: '',
      options_en: ['', '', '', ''],
      options_hi: ['', '', '', ''],
      correctIndex: 0,
      explanation_en: '',
      explanation_hi: '',
      reviewStatus: 'pending_review',
      tags: [],
      examCompatibility: [],
      pyqExamId: '',
      pyqYear: '',
      pyqStage: '',
      pyqShift: '',
      estimatedTimeSec: 60,
      formula_en: '',
      shortcut_en: '',
      common_mistakes_en: '',
      reviewEvents: [],
    };

    if (existingId) {
      const { data, error } = await client.rpc('get_question_for_cms', { p_question_id: existingId });
      if (error || !data) return showToast(error?.message || 'Unable to load question details.', 'danger');
      qData = { ...qData, ...data };
    }

    const inId = el('input', { value: qData.id, disabled: Boolean(existingId) });
    const inPool = el('select', {}, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === qData.subjectPool })));
    const inTopic = el('input', { value: qData.topic || '', placeholder: 'e.g. percentage' });
    const inSubtopic = el('input', { value: qData.subtopic || '', placeholder: 'e.g. successive_change' });
    const inDiff = el('select', {}, ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d, selected: d === qData.difficulty })));
    const inOrig = el('select', {}, ALLOWED_ORIGINS.map((o) => el('option', { value: o, text: o, selected: o === qData.origin })));
    const inSrcTitle = el('input', { value: qData.sourceTitle || '', placeholder: 'Source citation / exam shift' });
    const inSrcUrl = el('input', { value: qData.sourceUrl || '', placeholder: 'https://...' });
    const inMediaUrl = el('input', { value: qData.mediaUrl || '', placeholder: 'https://... image diagram' });
    const inTags = el('input', { value: Array.isArray(qData.tags) ? qData.tags.join(', ') : '', placeholder: 'ssc, tier1, pyq' });
    const inCompat = el('input', { value: Array.isArray(qData.examCompatibility) ? qData.examCompatibility.join(', ') : '', placeholder: 'ssc_cgl, rrb_ntpc, up_tgt_home_science' });
    const inPyqExam = el('input', { value: qData.pyqExamId || '', placeholder: 'Optional PYQ exam slug e.g. ssc_cgl' });
    const inPyqYear = el('input', { type: 'number', value: qData.pyqYear ? String(qData.pyqYear) : '', placeholder: 'e.g. 2024' });
    const inPyqStage = el('input', { value: qData.pyqStage || '', placeholder: 'e.g. Tier-I / Shift 2' });
    const inEstSec = el('input', { type: 'number', value: String(qData.estimatedTimeSec || 60), min: '10', max: '600' });
    const inFormulaEn = el('input', { value: qData.formula_en || '', placeholder: 'Core formula or theorem (optional)' });
    const inShortcutEn = el('input', { value: qData.shortcut_en || '', placeholder: 'Shortcut / mental trick (optional)' });
    const inMistakeEn = el('input', { value: qData.common_mistakes_en || '', placeholder: 'Common student pitfall (optional)' });

    const inPassEn = el('textarea', { rows: '2', value: qData.passage_en || '', placeholder: 'Optional reading passage (EN)...' });
    const inPassHi = el('textarea', { rows: '2', value: qData.passage_hi || '', placeholder: 'वैकल्पिक गद्यांश (HI)...' });
    const inQEn = el('textarea', { rows: '3', value: qData.question_en || '', placeholder: 'Question stem in English (supports $LaTeX$)...' });
    const inQHi = el('textarea', { rows: '3', value: qData.question_hi || '', placeholder: 'प्रश्न हिंदी में...' });

    const previewBox = el('div', { className: 'card-pale small' });
    renderMathPreview(previewBox, qData.question_en);
    inQEn.addEventListener('input', () => renderMathPreview(previewBox, inQEn.value));

    const optEnInputs = [0, 1, 2, 3].map((i) => el('input', { value: (qData.options_en || [])[i] || '', placeholder: `Option ${String.fromCharCode(65 + i)} (EN)` }));
    const optHiInputs = [0, 1, 2, 3].map((i) => el('input', { value: (qData.options_hi || [])[i] || '', placeholder: `विकल्प ${String.fromCharCode(65 + i)} (HI)` }));
    const inCorrect = el('select', {}, [0, 1, 2, 3].map((i) => el('option', { value: String(i), text: `Option ${String.fromCharCode(65 + i)} (${i})`, selected: i === Number(qData.correctIndex) })));
    const inExpEn = el('textarea', { rows: '2', value: qData.explanation_en || '' });
    const inExpHi = el('textarea', { rows: '2', value: qData.explanation_hi || '' });
    const inReviewNote = el('textarea', { rows: '2', placeholder: 'Reviewer note / correction instruction (required when requesting revisions)...' });
    const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });

    const readPayloadFromForm = () => ({
      id: inId.value.trim(),
      subjectPool: inPool.value,
      topic: inTopic.value.trim(),
      subtopic: inSubtopic.value.trim(),
      difficulty: inDiff.value,
      origin: inOrig.value,
      sourceTitle: inSrcTitle.value.trim(),
      sourceUrl: inSrcUrl.value.trim(),
      mediaUrl: inMediaUrl.value.trim(),
      passage_en: inPassEn.value,
      passage_hi: inPassHi.value,
      question_en: inQEn.value,
      question_hi: inQHi.value,
      options_en: optEnInputs.map((x) => x.value),
      options_hi: optHiInputs.map((x) => x.value),
      correctIndex: Number(inCorrect.value),
      explanation_en: inExpEn.value,
      explanation_hi: inExpHi.value,
      reviewStatus: canEdit && !canApprove ? 'pending_review' : (qData.reviewStatus || 'pending_review'),
      tags: inTags.value.split(',').map((t) => t.trim()).filter(Boolean),
      examCompatibility: inCompat.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
      pyqExamId: inPyqExam.value.trim() || null,
      pyqYear: inPyqYear.value ? Number(inPyqYear.value) : null,
      pyqStage: inPyqStage.value.trim() || null,
      estimatedTimeSec: Number(inEstSec.value || 60),
      formula_en: inFormulaEn.value.trim(),
      shortcut_en: inShortcutEn.value.trim(),
      common_mistakes_en: inMistakeEn.value.trim(),
    });

    const dupMsgBox = el('div', { className: 'small muted' });
    const checkDupBtn = el('button', {
      type: 'button',
      className: 'btn btn-sm',
      text: 'Check Duplicates',
      onClick: () => {
        const p = readPayloadFromForm();
        const fp = computeQuestionFingerprint(p);
        const dup = currentRows.find((r) => r.id !== p.id && computeQuestionFingerprint({
          subjectPool: r.subject_pool, question_en: r.question_en, options_en: [],
        }).split('::')[1] === fp.split('::')[1]);
        dupMsgBox.textContent = dup ? `Potential stem duplicate detected: ${dup.id}` : 'No duplicate stem found in current view.';
      },
    });

    const historyNodes = (qData.reviewEvents || []).length
      ? el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { className: 'small', text: 'Review Audit Trail' }),
          ...qData.reviewEvents.slice(0, 6).map((ev) =>
            el('div', { className: 'small' }, [
              el('span', { text: `${formatDateTime(ev.created_at)} · ${ev.from_status || 'new'} → ${ev.to_status}` }),
              ev.notes ? el('span', { className: 'muted', text: ` — "${ev.notes}"` }) : null,
            ])
          ),
        ])
      : null;

    const modalBody = el('div', { className: 'stack-md' }, [
      existingId ? el('div', { className: 'row-between' }, [statusBadge(qData.reviewStatus), el('div', { className: 'row' }, [checkDupBtn, el('button', { type: 'button', className: 'btn btn-sm', text: 'Student CBT Preview', onClick: () => openStudentPreviewModal(readPayloadFromForm()) })])]) : null,
      dupMsgBox,
      historyNodes,
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Question ID' }), inId]),
        el('div', { className: 'field' }, [el('label', { text: 'Subject Pool' }), inPool]),
        el('div', { className: 'field' }, [el('label', { text: 'Topic Slug' }), inTopic]),
        el('div', { className: 'field' }, [el('label', { text: 'Subtopic Slug' }), inSubtopic]),
        el('div', { className: 'field' }, [el('label', { text: 'Difficulty' }), inDiff]),
        el('div', { className: 'field' }, [el('label', { text: 'Origin' }), inOrig]),
        el('div', { className: 'field' }, [el('label', { text: 'Source Citation' }), inSrcTitle]),
        el('div', { className: 'field' }, [el('label', { text: 'Source URL' }), inSrcUrl]),
        el('div', { className: 'field' }, [el('label', { text: 'Diagram / Image URL' }), inMediaUrl]),
        el('div', { className: 'field' }, [el('label', { text: 'Tags (comma-separated)' }), inTags]),
        el('div', { className: 'field' }, [el('label', { text: 'Exam Compatibility (comma slugs)' }), inCompat]),
        el('div', { className: 'field' }, [el('label', { text: 'PYQ Exam ID (if verified PYQ)' }), inPyqExam]),
        el('div', { className: 'field' }, [el('label', { text: 'PYQ Year' }), inPyqYear]),
        el('div', { className: 'field' }, [el('label', { text: 'PYQ Stage / Shift' }), inPyqStage]),
        el('div', { className: 'field' }, [el('label', { text: 'Est. Solve Time (sec)' }), inEstSec]),
      ]),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Formula (Optional)' }), inFormulaEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Shortcut Method (Optional)' }), inShortcutEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Common Mistakes (Optional)' }), inMistakeEn]),
      ]),
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Passage (EN)' }), inPassEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Passage (HI)' }), inPassHi]),
      ]),
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Question Stem (EN)' }), inQEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Question Stem (HI)' }), inQHi]),
      ]),
      el('div', { className: 'stack-sm' }, [el('strong', { className: 'small', text: 'Live KaTeX Preview' }), previewBox]),
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'stack-sm' }, [el('strong', { className: 'small', text: 'Options (EN)' }), ...optEnInputs]),
        el('div', { className: 'stack-sm' }, [el('strong', { className: 'small', text: 'Options (HI)' }), ...optHiInputs]),
      ]),
      el('div', { className: 'field' }, [el('label', { text: 'Protected Answer Key (Stored securely in private_assessment)' }), inCorrect]),
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Explanation (EN)' }), inExpEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Explanation (HI)' }), inExpHi]),
      ]),
      canApprove && existingId
        ? el('div', { className: 'card-pale stack-sm' }, [
            el('strong', { text: 'Reviewer Workflow & Decision' }),
            inReviewNote,
            el('div', { className: 'row' }, [
              el('button', {
                type: 'button', className: 'btn btn-sm', text: 'Mark In Review',
                onClick: async () => {
                  const { error } = await client.rpc('transition_question_status', { p_question_id: existingId, p_to_status: 'in_review', p_notes: inReviewNote.value.trim() || null });
                  if (error) return showToast(error.message, 'danger');
                  showToast('Marked In Review.');
                  closeModal();
                  await loadPage(true);
                },
              }),
              el('button', {
                type: 'button', className: 'btn btn-danger btn-sm', text: 'Request Corrections (Draft)',
                onClick: async () => {
                  if (!inReviewNote.value.trim()) return showToast('Add a correction note before sending back.', 'warning');
                  const { error } = await client.rpc('transition_question_status', { p_question_id: existingId, p_to_status: 'draft', p_notes: inReviewNote.value.trim() });
                  if (error) return showToast(error.message, 'danger');
                  showToast('Returned to Draft with reviewer note.');
                  closeModal();
                  await loadPage(true);
                },
              }),
              el('button', {
                type: 'button', className: 'btn btn-sm', text: 'Approve',
                onClick: async () => {
                  const { error } = await client.rpc('transition_question_status', { p_question_id: existingId, p_to_status: 'approved', p_notes: inReviewNote.value.trim() || null });
                  if (error) return showToast(error.message, 'danger');
                  showToast('Question approved.');
                  closeModal();
                  await loadPage(true);
                },
              }),
              el('button', {
                type: 'button', className: 'btn btn-primary btn-sm', text: 'Publish Live',
                onClick: async () => {
                  const { error } = await client.rpc('transition_question_status', { p_question_id: existingId, p_to_status: 'published', p_notes: inReviewNote.value.trim() || null });
                  if (error) return showToast(error.message, 'danger');
                  showToast('Question published.');
                  closeModal();
                  await loadPage(true);
                },
              }),
            ]),
          ])
        : null,
      errBox,
      el('div', { className: 'row-between' }, [
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Close', onClick: () => closeModal() }),
        canEdit
          ? el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              text: existingId ? 'Save New Version' : 'Create Question',
              onClick: async () => {
                errBox.style.display = 'none';
                const payload = readPayloadFromForm();
                const check = validateQuestionInput(payload);
                if (!check.ok) {
                  errBox.style.display = 'block';
                  errBox.textContent = check.errors.join('; ');
                  return;
                }
                const { error } = await client.rpc('upsert_question_cms', { p_payload: check.question });
                if (error) {
                  errBox.style.display = 'block';
                  errBox.textContent = error.message;
                  return;
                }
                showToast(`Saved ${check.question.id} cleanly.`);
                closeModal();
                await loadPage(true);
              },
            })
          : null,
      ]),
    ]);

    openModal({
      title: startInReview ? `Review Question — ${qData.id}` : existingId ? `Edit Question — ${qData.id}` : 'Create Bilingual Question',
      bodyNodes: [modalBody],
    });
  }

  function openBulkMetadataModal() {
    if (!selectedIds.size) return;
    const topicIn = el('input', { placeholder: 'Leave empty to keep existing topic' });
    const subtopicIn = el('input', { placeholder: 'Leave empty to keep existing subtopic' });
    const tagsIn = el('input', { placeholder: 'Optional comma-separated tags' });
    const replaceChk = el('input', { type: 'checkbox' });

    const body = el('div', { className: 'stack-md' }, [
      el('p', { className: 'small muted', text: `Apply topic, subtopic, or tags to ${selectedIds.size} selected question(s).`, style: { margin: 0 } }),
      el('div', { className: 'field' }, [el('label', { text: 'Assign Topic' }), topicIn]),
      el('div', { className: 'field' }, [el('label', { text: 'Assign Subtopic' }), subtopicIn]),
      el('div', { className: 'field' }, [el('label', { text: 'Add / Set Tags' }), tagsIn]),
      el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [replaceChk, el('span', { className: 'small', text: 'Replace existing tags instead of appending' })]),
      el('div', { className: 'row-between' }, [
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Cancel', onClick: () => closeModal() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Apply Metadata',
          onClick: async () => {
            const tags = tagsIn.value.split(',').map((x) => x.trim()).filter(Boolean);
            const allIds = [...selectedIds];
            let updatedTotal = 0;
            for (let i = 0; i < allIds.length; i += 100) {
              const { data, error } = await client.rpc('bulk_assign_question_metadata_cms', {
                p_question_ids: allIds.slice(i, i + 100),
                p_topic: topicIn.value.trim() || null,
                p_subtopic: subtopicIn.value.trim() || null,
                p_tags: tags.length ? tags : null,
                p_replace_tags: replaceChk.checked,
              });
              if (error) return showToast(error.message, 'danger');
              updatedTotal += Number(data?.updated || 0);
            }
            showToast(`Updated ${updatedTotal} question(s).`);
            closeModal();
            await loadPage(false);
          },
        }),
      ]),
    ]);
    openModal({
      title: 'Bulk Assign Topic / Subtopic / Tags',
      bodyNodes: [body],
    });
  }

  async function runChunkedTransition(ids, toStatus, notes = null) {
    let updated = 0;
    let skipped = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const { data, error } = await client.rpc('bulk_transition_questions_cms', {
        p_question_ids: chunk,
        p_to_status: toStatus,
        p_notes: notes,
      });
      if (error) return { ok: false, error, updated, skipped };
      updated += Number(data?.updated || 0);
      skipped += Number(data?.skipped || 0);
    }
    return { ok: true, updated, skipped };
  }

  async function selectAllMatchingQuestions() {
    if (isBulkBusy) return;
    isBulkBusy = true;
    renderPage();
    try {
      let cTs = null;
      let cId = null;
      let more = true;
      let pagesFetched = 0;
      const collected = new Set();

      while (more && pagesFetched < 25 && collected.size < MAX_BULK_SELECT) {
        const { data: pg, error } = await client.rpc('list_questions_paginated_cms', {
          p_search: search,
          p_pool: poolFilter,
          p_status: statusFilter,
          p_difficulty: diffFilter,
          p_topic: topicFilter,
          p_approved_only: false,
          p_cursor_updated_at: cTs,
          p_cursor_id: cId,
          p_limit: 100,
          p_origin: originFilter,
          p_subtopic: subtopicFilter,
        });
        if (error) {
          showToast(error.message, 'danger');
          return;
        }
        const items = pg?.items || [];
        for (const it of items) {
          if (collected.size < MAX_BULK_SELECT) {
            collected.add(it.id);
            selectedMeta.set(it.id, it);
          }
        }
        more = Boolean(pg?.has_more && pg?.next_cursor_updated_at && pg?.next_cursor_id && items.length > 0);
        cTs = pg?.next_cursor_updated_at || null;
        cId = pg?.next_cursor_id || null;
        pagesFetched += 1;
      }

      selectedIds = collected;
      const total = Number(lastPage?.total_matching ?? collected.size);
      if (total > collected.size) {
        showToast(`Selected ${collected.size} of ${total} matching questions (max ${MAX_BULK_SELECT} per batch). Narrow filters to select specific subsets.`, 'warning');
      } else {
        showToast(`Selected all ${collected.size} matching question(s) across all pages.`);
      }
    } finally {
      isBulkBusy = false;
      renderPage();
    }
  }

  async function executeBulkStatusAction(toStatus, label, { approveFirst = false, confirmTitle = '', confirmMsg = '' } = {}) {
    const ids = [...selectedIds];
    if (!ids.length || isBulkBusy) return;

    const runAction = async () => {
      isBulkBusy = true;
      renderPage();
      try {
        if (approveFirst) {
          const appRes = await runChunkedTransition(ids, 'approved', 'Bulk approved before publishing');
          if (!appRes.ok) {
            showToast(appRes.error.message, 'danger');
            return;
          }
          const pubRes = await runChunkedTransition(ids, 'published', 'Bulk published after approval');
          if (!pubRes.ok) {
            showToast(pubRes.error.message, 'danger');
            return;
          }
          selectedIds.clear();
          const skipNote = pubRes.skipped > 0 ? ` (${pubRes.skipped} skipped — drafts/archived need submission first)` : '';
          showToast(`Approved & published ${pubRes.updated} question(s)${skipNote}.`);
          await loadPage(false);
          return;
        }

        const res = await runChunkedTransition(ids, toStatus, null);
        if (!res.ok) {
          showToast(res.error.message, 'danger');
          return;
        }
        selectedIds.clear();
        if (toStatus === 'published' && res.updated === 0 && res.skipped > 0) {
          showToast(`0 published (${res.skipped} skipped — Pending Review items must be approved first, or click "Approve & Publish All").`, 'warning');
        } else {
          const skipNote = res.skipped > 0 ? ` (${res.skipped} skipped)` : '';
          showToast(`${label} ${res.updated} question(s)${skipNote}.`);
        }
        await loadPage(false);
      } finally {
        isBulkBusy = false;
        renderPage();
      }
    };

    if (confirmTitle && ids.length > 0) {
      openConfirmDialog({
        title: confirmTitle,
        message: confirmMsg,
        confirmLabel: label,
        danger: toStatus === 'archived',
        onConfirm: runAction,
      });
      return;
    }
    await runAction();
  }

  async function loadPage(reset = false) {
    if (reset) {
      cursorStack = [null];
      selectedIds.clear();
      selectedMeta.clear();
    }
    const cursor = cursorStack[cursorStack.length - 1];
    host.replaceChildren(el('div', { className: 'card muted', text: 'Loading paginated question bank...' }));

    const { data: page, error } = await client.rpc('list_questions_paginated_cms', {
      p_search: search,
      p_pool: poolFilter,
      p_status: statusFilter,
      p_difficulty: diffFilter,
      p_topic: topicFilter,
      p_approved_only: false,
      p_cursor_updated_at: cursor?.updated_at || null,
      p_cursor_id: cursor?.id || null,
      p_limit: pageLimit,
      p_origin: originFilter,
      p_subtopic: subtopicFilter,
    });

    if (error) {
      host.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
      return;
    }

    lastPage = page || {};
    currentRows = page?.items || [];
    currentRows.forEach((r) => selectedMeta.set(r.id, r));
    renderPage();
  }

  function renderPage() {
    const page = lastPage || {};
    const totalMatching = Number(page?.total_matching ?? currentRows.length);

    const sIn = el('input', { value: search, placeholder: 'Search ID, keyword (EN/HI), or topic...' });
    const pSel = el('select', {}, [el('option', { value: '', text: 'All Subjects' }), ...ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === poolFilter }))]);
    const stSel = el('select', {}, [
      el('option', { value: '', text: 'All Statuses' }),
      ...['draft', 'pending_review', 'in_review', 'approved', 'published', 'archived'].map((s) => el('option', { value: s, text: s.replace(/_/g, ' '), selected: s === statusFilter })),
    ]);
    const dSel = el('select', {}, [el('option', { value: '', text: 'All Difficulty' }), ...ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d, selected: d === diffFilter }))]);
    const oSel = el('select', {}, [el('option', { value: '', text: 'All Origins' }), ...ALLOWED_ORIGINS.map((o) => el('option', { value: o, text: o, selected: o === originFilter }))]);
    const tIn = el('input', { value: topicFilter, placeholder: 'Topic filter' });
    const subIn = el('input', { value: subtopicFilter, placeholder: 'Subtopic filter' });
    const limSel = el('select', { 'aria-label': 'Questions per page' }, [25, 50, 100].map((n) =>
      el('option', { value: String(n), text: `${n} / page`, selected: pageLimit === n })
    ));
    limSel.addEventListener('change', () => {
      pageLimit = Number(limSel.value || 25);
      void loadPage(true);
    });

    const headerCard = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', {}, [
          el('h1', { text: isReviewMode ? 'Question Review & Approval Queue' : 'Question Bank CMS', style: { margin: 0, fontSize: '1.3rem' } }),
          el('p', {
            className: 'small muted',
            text: isReviewMode
              ? `Inspect bilingual clarity, approve or publish · ${totalMatching} matching item(s)`
              : `Indexed server-side keyset pagination · ${totalMatching} matching item(s)`,
            style: { margin: '2px 0 0' },
          }),
        ]),
        el('div', { className: 'row' }, [
          canEdit
            ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: () => openQuestionModal(null) }, [iconBtnLabel('plus', 'New Question')])
            : null,
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            onClick: async () => {
              const includeKeys = canManageRoles;
              const { data: exp, error: expErr } = await client.rpc('admin_export_bundle_cms', { p_scope: 'questions', p_include_keys: includeKeys });
              if (expErr) return showToast(expErr.message, 'danger');
              const rows = exp?.data || [];
              const csv = arrayToCsv(
                ['id', 'subjectPool', 'topic', 'subtopic', 'difficulty', 'origin', 'reviewStatus', 'question_en', 'question_hi', ...(includeKeys ? ['correctIndex'] : [])],
                rows.map((r) => [r.id, r.subjectPool, r.topic, r.subtopic, r.difficulty, r.origin, r.reviewStatus, r.question_en, r.question_hi, ...(includeKeys ? [r.correctIndex] : [])])
              );
              downloadTextFile(`mock-setu-questions-${includeKeys ? 'with-keys' : 'safe'}.csv`, csv, 'text/csv;charset=utf-8');
              showToast(`Exported ${rows.length} question(s) (${includeKeys ? 'protected key included for admin/owner' : 'metadata & stems only'}).`);
            },
          }, [iconBtnLabel('download', canManageRoles ? 'Export CSV (With Keys)' : 'Export Safe CSV')]),
        ]),
      ]),
      el('div', { className: 'grid-auto' }, [sIn, pSel, stSel, dSel, oSel, tIn, subIn, limSel]),
      el('div', { className: 'row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: () => {
            search = sIn.value.trim();
            poolFilter = pSel.value;
            statusFilter = stSel.value;
            diffFilter = dSel.value;
            originFilter = oSel.value;
            topicFilter = tIn.value.trim();
            subtopicFilter = subIn.value.trim();
            void loadPage(true);
          },
        }, [iconBtnLabel('filter', 'Apply Filters')]),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Reset',
          onClick: () => {
            search = ''; poolFilter = ''; diffFilter = ''; originFilter = ''; topicFilter = ''; subtopicFilter = '';
            statusFilter = isReviewMode ? 'pending_review' : '';
            void loadPage(true);
          },
        }),
        totalMatching > 0
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm',
              disabled: isBulkBusy,
              text: isBulkBusy ? 'Selecting...' : `Select All Matching (${totalMatching})`,
              onClick: () => void selectAllMatchingQuestions(),
            })
          : null,
        statusFilter !== 'pending_review'
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm',
              disabled: isBulkBusy,
              text: 'Select All Pending Review',
              onClick: async () => {
                statusFilter = 'pending_review';
                await loadPage(true);
                if (Number(lastPage?.total_matching || 0) > 0) {
                  await selectAllMatchingQuestions();
                } else {
                  showToast('No pending_review questions match current filters.');
                }
              },
            })
          : null,
      ]),
    ]);

    const allVisibleSelected = currentRows.length > 0 && currentRows.every((r) => selectedIds.has(r.id));
    const bulkBar = selectedIds.size
      ? el('div', { className: 'admin-bulk-bar' }, [
          el('div', { className: 'row' }, [
            el('strong', {
              className: 'small',
              text: selectedIds.size > currentRows.length
                ? `${selectedIds.size} selected across all matching pages`
                : `${selectedIds.size} selected (page)`,
            }),
            totalMatching > selectedIds.size && allVisibleSelected
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  disabled: isBulkBusy,
                  text: `Select All ${totalMatching} Matching`,
                  onClick: () => void selectAllMatchingQuestions(),
                })
              : null,
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              disabled: isBulkBusy,
              text: 'Clear',
              onClick: () => {
                selectedIds.clear();
                selectedMeta.clear();
                renderPage();
              },
            }),
          ]),
          el('div', { className: 'row' }, [
            canEdit ? el('button', { type: 'button', className: 'btn btn-sm', disabled: isBulkBusy, text: 'Assign Topic / Tags', onClick: openBulkMetadataModal }) : null,
            canEdit
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  disabled: isBulkBusy,
                  text: 'Assign Exam Categories',
                  onClick: () => void openBulkAssignExamCompatModal({
                    client,
                    selectedQuestions: [...selectedIds].map((id) => selectedMeta.get(id)).filter(Boolean),
                    onDone: async () => { await loadPage(false); },
                  }),
                })
              : null,
            canEdit
              ? el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: isBulkBusy, text: 'Submit for Review',
                  onClick: () => void executeBulkStatusAction('pending_review', 'Submitted'),
                })
              : null,
            canApprove
              ? el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: isBulkBusy, text: 'Bulk Approve',
                  onClick: () => void executeBulkStatusAction('approved', 'Approved'),
                })
              : null,
            canApprove
              ? el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: isBulkBusy, text: 'Bulk Publish',
                  onClick: () => void executeBulkStatusAction('published', 'Published'),
                })
              : null,
            canApprove
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-sm',
                  disabled: isBulkBusy,
                  text: isBulkBusy ? 'Processing...' : 'Approve & Publish All',
                  onClick: () => void executeBulkStatusAction('published', 'Approve & Publish All', {
                    approveFirst: true,
                    confirmTitle: 'Approve & Publish Selected Questions',
                    confirmMsg: `Approve and publish ${selectedIds.size} selected question(s)? Pending review / in-review items will be marked approved (logged in audit trail) and published live immediately.`,
                  }),
                })
              : null,
            canApprove
              ? el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: isBulkBusy, text: 'Bulk Archive',
                  onClick: () => void executeBulkStatusAction('archived', 'Archived', {
                    confirmTitle: 'Archive Selected Questions',
                    confirmMsg: `Archive ${selectedIds.size} selected question(s)?`,
                  }),
                })
              : null,
          ]),
        ])
      : null;

    const masterCheck = el('input', {
      type: 'checkbox',
      checked: allVisibleSelected,
      'aria-label': 'Select all visible questions on page',
      onChange: (ev) => {
        if (ev.target.checked) currentRows.forEach((r) => selectedIds.add(r.id));
        else currentRows.forEach((r) => selectedIds.delete(r.id));
        renderPage();
      },
    });

    const tableArea = currentRows.length
      ? el('div', { className: 'admin-table-wrap' }, [
          el('table', { className: 'admin-table' }, [
            el('thead', {}, el('tr', {}, [
              el('th', {}, masterCheck),
              el('th', { text: 'ID & Metadata' }),
              el('th', { text: 'Stem Preview (EN)' }),
              el('th', { text: 'Workflow Status' }),
              el('th', { text: 'Actions' }),
            ])),
            el('tbody', {}, currentRows.map((q) => {
              const chk = el('input', {
                type: 'checkbox',
                checked: selectedIds.has(q.id),
                onChange: (ev) => {
                  if (ev.target.checked) selectedIds.add(q.id);
                  else selectedIds.delete(q.id);
                  renderPage();
                },
              });
              return el('tr', {}, [
                el('td', {}, chk),
                el('td', {}, [
                  el('strong', { className: 'small', text: q.id }),
                  el('div', { className: 'small muted', text: `${q.subject_pool} › ${q.topic}${q.subtopic ? ` › ${q.subtopic}` : ''}` }),
                  el('div', { className: 'small muted', text: `${q.difficulty} · v${q.current_version} · ${q.origin}` }),
                ]),
                el('td', { className: 'small', text: String(q.question_en || '').slice(0, 140) }),
                el('td', {}, statusBadge(q.review_status)),
                el('td', {}, el('div', { className: 'row' }, [
                  el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    onClick: () => openQuestionModal(q.id, { startInReview: isReviewMode }),
                  }, [iconBtnLabel(isReviewMode ? 'review' : 'edit', isReviewMode ? 'Inspect & Decide' : 'Edit')]),
                  canEdit
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        title: 'Clone as Draft',
                        onClick: async () => {
                          const newId = `${q.id}-COPY-${Date.now().toString(36).toUpperCase().slice(-4)}`;
                          const { error } = await client.rpc('clone_question_cms', { p_source_id: q.id, p_new_id: newId });
                          if (error) return showToast(error.message, 'danger');
                          showToast(`Cloned as ${newId} (draft).`);
                          await loadPage(true);
                        },
                      }, [iconBtnLabel('copy', 'Clone')])
                    : null,
                  q.review_status === 'archived' && canApprove
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        onClick: async () => {
                          const { error } = await client.rpc('transition_question_status', { p_question_id: q.id, p_to_status: 'draft', p_notes: 'Restored from archive' });
                          if (error) return showToast(error.message, 'danger');
                          showToast(`Restored ${q.id} to draft.`);
                          await loadPage(false);
                        },
                      }, [iconBtnLabel('restore', 'Restore')])
                    : null,
                ])),
              ]);
            })),
          ]),
        ])
      : emptyStateCard('questions', 'No Questions Match Current Filters', 'Try clearing search filters or create / bulk import new bilingual questions.');

    const pager = el('div', { className: 'row-between card-pale' }, [
      el('span', { className: 'small muted', text: `Page ${cursorStack.length} · Showing ${currentRows.length} item(s)` }),
      el('div', { className: 'row' }, [
        el('button', {
          type: 'button', className: 'btn btn-sm', text: 'Previous', disabled: cursorStack.length <= 1,
          onClick: () => { cursorStack.pop(); void loadPage(false); },
        }),
        el('button', {
          type: 'button', className: 'btn btn-sm', text: 'Next Page', disabled: !page?.has_more,
          onClick: () => {
            cursorStack.push({ updated_at: page.next_cursor_updated_at, id: page.next_cursor_id });
            void loadPage(false);
          },
        }),
      ]),
    ]);

    host.replaceChildren(el('div', { className: 'stack-md' }, [headerCard, bulkBar, tableArea, pager]));
  }

  await loadPage(true);
  if (prefill?.openNewQuestion && canEdit) {
    adminCtx.prefill = null;
    await openQuestionModal(null);
  }
  return () => {};
}
