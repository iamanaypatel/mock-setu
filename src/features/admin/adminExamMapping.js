/**
 * Shared Admin Helpers & Modals for Syncing and Assigning Questions to Exam Categories & Exams.
 * Works directly against live RPCs (upsert_exam_full_cms, map_questions_to_exam_cms, list_questions_paginated_cms).
 */
import { el } from '../../lib/dom.js';
import {
  EXAM_CATEGORIES,
  EXAM_PATTERNS,
  getExamsForCategory,
  getSubjectPoolsForExam,
} from '../../lib/examPatterns.js';
import { ALLOWED_POOLS } from '../../lib/validation.js';
import { closeModal, openModal, showToast } from '../../components/shell.js';
import { statusBadge } from './adminUtils.js';

const MAP_CHUNK_SIZE = 100;

export async function fetchAllAdminQuestionSummaries(client, { statusFilter = '' } = {}) {
  const collected = [];
  const seen = new Set();

  let offset = 0;
  let tableReadOk = true;
  while (offset < 20000) {
    let query = client
      .from('questions')
      .select('id, subject_pool, topic, difficulty, review_status, exam_compatibility')
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + 999);
    if (statusFilter) query = query.eq('review_status', statusFilter);

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      tableReadOk = false;
      break;
    }
    for (const row of data) {
      if (row?.id && !seen.has(row.id)) {
        seen.add(row.id);
        collected.push(row);
      }
    }
    if (data.length < 1000) break;
    offset += 1000;
  }

  if (tableReadOk) return collected;

  // Fallback via paginated CMS RPC when mocked or table RLS restricts direct select
  let cTs = null;
  let cId = null;
  let more = true;
  let guard = 0;
  while (more && guard < 50) {
    const { data: pg, error } = await client.rpc('list_questions_paginated_cms', {
      p_search: '',
      p_pool: '',
      p_status: statusFilter,
      p_difficulty: '',
      p_topic: '',
      p_approved_only: false,
      p_cursor_updated_at: cTs,
      p_cursor_id: cId,
      p_limit: 100,
      p_origin: '',
      p_subtopic: '',
    });
    if (error) break;
    const items = pg?.items || [];
    for (const it of items) {
      if (it?.id && !seen.has(it.id)) {
        seen.add(it.id);
        collected.push({
          ...it,
          exam_compatibility: Array.isArray(it.exam_compatibility) ? it.exam_compatibility : [],
        });
      }
    }
    more = Boolean(pg?.has_more && pg?.next_cursor_updated_at && pg?.next_cursor_id && items.length > 0);
    cTs = pg?.next_cursor_updated_at || null;
    cId = pg?.next_cursor_id || null;
    guard += 1;
  }
  return collected;
}

export function computeTaxonomyQuestionStats(categories, exams, questions) {
  const byExam = new Map();
  const byCategory = new Map();
  const allExams = getExamsForCategory('', exams);

  for (const ex of allExams) {
    const compatSubjects = new Set(getSubjectPoolsForExam(ex.id));
    let mappedTotal = 0;
    let mappedPublished = 0;
    let subjectTotal = 0;
    let subjectPublished = 0;

    for (const q of questions || []) {
      const compatList = Array.isArray(q.exam_compatibility) ? q.exam_compatibility : [];
      const isMapped = compatList.includes(ex.id);
      const isPub = q.review_status === 'published';
      if (isMapped) {
        mappedTotal += 1;
        if (isPub) mappedPublished += 1;
      }
      if (compatSubjects.has(q.subject_pool)) {
        subjectTotal += 1;
        if (isPub) subjectPublished += 1;
      }
    }

    byExam.set(ex.id, {
      mappedTotal,
      mappedPublished,
      subjectTotal,
      subjectPublished,
      compatSubjects: Array.from(compatSubjects),
    });
  }

  for (const cat of categories || []) {
    const catExams = getExamsForCategory(cat.id, exams);
    const catExamIds = new Set(catExams.map((e) => e.id));
    const catSubjects = new Set();
    catExams.forEach((e) => getSubjectPoolsForExam(e.id).forEach((s) => catSubjects.add(s)));

    let mappedTotal = 0;
    let mappedPublished = 0;
    let subjectTotal = 0;
    let subjectPublished = 0;
    for (const q of questions || []) {
      const compatList = Array.isArray(q.exam_compatibility) ? q.exam_compatibility : [];
      const isPub = q.review_status === 'published';
      if (compatList.some((eid) => catExamIds.has(eid))) {
        mappedTotal += 1;
        if (isPub) mappedPublished += 1;
      }
      if (catSubjects.has(q.subject_pool)) {
        subjectTotal += 1;
        if (isPub) subjectPublished += 1;
      }
    }

    byCategory.set(cat.id, {
      examCount: exams.filter((e) => e.category_id === cat.id && !e.is_archived).length,
      patternTrackCount: catExams.length,
      mappedTotal,
      mappedPublished,
      subjectTotal,
      subjectPublished,
    });
  }

  return { byExam, byCategory };
}

export async function ensureExamVersionId(client, examId, { categoriesById, examsById, examVersionsByExamId, makePublic = false }) {
  const existingExam = examsById.get(examId);
  const existingVer = examVersionsByExamId.get(examId);
  const pat = EXAM_PATTERNS.find((p) => p.id === examId);

  if (existingVer?.id && (!makePublic || existingExam?.is_public || existingExam?.is_archived)) {
    return { examVersionId: existingVer.id, examId };
  }

  const categoryId = existingExam?.category_id || pat?.categoryId || '';
  if (!categoryId || (categoriesById.size > 0 && !categoriesById.has(categoryId))) {
    return { error: new Error(`Unknown category "${categoryId || 'missing'}" for exam "${examId}".`) };
  }

  const existingVerStatus = existingVer?.verification_status || '';
  const safeVerStatus = existingVerStatus === 'verified' && existingVer?.source_title && existingVer?.source_url
    ? 'verified'
    : (['practice_draft', 'verified'].includes(existingVerStatus) ? existingVerStatus : 'practice_draft');

  const sectionCounts = Array.isArray(existingVer?.section_counts) && existingVer.section_counts.length
    ? existingVer.section_counts
    : (pat?.subjectDistribution || []).map((d) => ({
        subject_id: d.subject_id,
        label: d.label,
        required_count: d.questions,
        marks: d.marks,
      }));

  const payload = {
    id: examId,
    slug: existingExam?.slug || pat?.slug || examId.replace(/_/g, '-'),
    category_id: categoryId,
    title_en: existingExam?.title_en || pat?.title_en || examId,
    title_hi: existingExam?.title_hi || pat?.title_hi || existingExam?.title_en || pat?.title_en || examId,
    description_en: existingExam?.description_en || (pat?.conductingOrg ? `${pat.conductingOrg} practice track` : ''),
    description_hi: existingExam?.description_hi || '',
    stage: existingVer?.stage || existingExam?.stage || pat?.stage || 'Preliminary',
    version: existingVer?.version || 1,
    duration_min: existingVer?.duration_min || pat?.durationMin || 60,
    total_questions: existingVer?.total_questions || pat?.totalQuestions || 100,
    total_marks: existingVer?.total_marks || pat?.totalMarks || 100,
    is_public: existingExam?.is_archived ? false : (makePublic ? true : Boolean(existingExam?.is_public)),
    is_featured: Boolean(existingExam?.is_featured),
    is_archived: Boolean(existingExam?.is_archived),
    verification_status: safeVerStatus,
    conducting_org: existingVer?.conducting_org || pat?.conductingOrg || '',
    sectional_timing: existingVer ? Boolean(existingVer.sectional_timing) : Boolean(pat?.sectionalTiming),
    sectional_lock: existingVer ? Boolean(existingVer.sectional_lock) : Boolean(pat?.sectionalLock),
    language_policy: existingVer?.language_policy || 'bilingual',
    section_counts: sectionCounts,
    source_title: existingVer?.source_title || pat?.conductingOrg || '',
    source_url: existingVer?.source_url || '',
    instructions_en: existingVer?.instructions_en || '',
    instructions_hi: existingVer?.instructions_hi || '',
  };

  const { data, error } = await client.rpc('upsert_exam_full_cms', { p_payload: payload });
  if (error) return { error };

  const evId = data?.exam_version_id || existingVer?.id;
  if (evId) {
    examVersionsByExamId.set(examId, { ...(existingVer || {}), ...payload, id: evId, exam_id: examId, is_active: true });
    examsById.set(examId, { ...(existingExam || {}), id: examId, category_id: categoryId, title_en: payload.title_en, is_public: payload.is_public });
  }
  return { examVersionId: evId, examId };
}

export async function runChunkedExamQuestionMappings(client, {
  examIds,
  questions,
  categories,
  exams,
  examVersions,
  matchBySubject = false,
  makePublic = false,
  onProgress = null,
}) {
  const categoriesById = new Map((categories || []).map((c) => [c.id, c]));
  const examsById = new Map((exams || []).map((e) => [e.id, e]));
  const examVersionsByExamId = new Map(examVersions instanceof Map ? examVersions.entries() : []);

  const tasks = [];
  for (const examId of examIds) {
    const allowedPools = matchBySubject ? new Set(getSubjectPoolsForExam(examId)) : null;
    const byPool = new Map();
    for (const q of questions) {
      if (allowedPools && !allowedPools.has(q.subject_pool)) continue;
      if (!byPool.has(q.subject_pool)) byPool.set(q.subject_pool, []);
      byPool.get(q.subject_pool).push(q.id);
    }
    if (byPool.size > 0) {
      tasks.push({ examId, byPool });
    }
  }

  let totalLinks = 0;
  let newMappings = 0;
  let completed = 0;

  for (const task of tasks) {
    const hasPublished = questions.some((q) => task.byPool.get(q.subject_pool)?.includes(q.id) && q.review_status === 'published');
    const verRes = await ensureExamVersionId(client, task.examId, {
      categoriesById,
      examsById,
      examVersionsByExamId,
      makePublic: makePublic && (hasPublished || !matchBySubject),
    });
    if (verRes.error || !verRes.examVersionId) {
      return { ok: false, error: verRes.error || new Error(`Failed preparing exam version for ${task.examId}`), totalLinks, newMappings };
    }

    for (const [subjectId, qIds] of task.byPool.entries()) {
      for (let i = 0; i < qIds.length; i += MAP_CHUNK_SIZE) {
        const chunk = qIds.slice(i, i + MAP_CHUNK_SIZE);
        const { data, error } = await client.rpc('map_questions_to_exam_cms', {
          p_exam_version_id: verRes.examVersionId,
          p_subject_id: subjectId,
          p_question_ids: chunk,
        });
        if (error) return { ok: false, error, totalLinks, newMappings };
        totalLinks += chunk.length;
        newMappings += Number(data?.mapped || 0);
      }
    }
    completed += 1;
    onProgress?.(`Synced ${completed} / ${tasks.length} exam tracks (${totalLinks} links)...`);
  }

  return { ok: true, examsUpdated: tasks.length, totalLinks, newMappings };
}

export function openUpdateCategoryQuestionsModal({
  client,
  canEdit,
  targetCategory = null,
  targetExam = null,
  categories = [],
  exams = [],
  examVersions = new Map(),
  questionsSummary = [],
  onDone,
}) {
  const scopeExams = targetExam
    ? [targetExam]
    : getExamsForCategory(targetCategory?.id || '', exams);
  const scopeTitle = targetExam
    ? `Update Questions — ${targetExam.title_en}`
    : targetCategory
      ? `Update Questions — ${targetCategory.name_en}`
      : 'Sync All Exam Categories & Questions';

  let activeTab = targetExam ? 'auto' : 'auto';
  let includePending = true;
  let makePublic = true;
  let isBusy = false;
  let manualExamId = scopeExams[0]?.id || EXAM_PATTERNS[0]?.id || '';
  let manualPool = '';
  let manualStatus = 'published';
  let manualSearch = '';
  const manualSelected = new Set();

  const statusNote = el('div', { className: 'small muted' });
  const body = el('div', { className: 'stack-md' });

  function getAutoTargetQuestions() {
    return questionsSummary.filter((q) => {
      if (q.review_status === 'archived') return false;
      if (q.review_status === 'published') return true;
      return includePending && ['pending_review', 'in_review', 'approved'].includes(q.review_status);
    });
  }

  function renderModalContent() {
    const tabBar = el('div', { className: 'row' }, [
      el('button', {
        type: 'button',
        className: `btn btn-sm ${activeTab === 'auto' ? 'btn-primary' : ''}`,
        text: 'Auto-Sync by Exam Syllabus',
        onClick: () => { activeTab = 'auto'; renderModalContent(); },
      }),
      el('button', {
        type: 'button',
        className: `btn btn-sm ${activeTab === 'manual' ? 'btn-primary' : ''}`,
        text: 'Select Specific Questions',
        onClick: () => { activeTab = 'manual'; renderModalContent(); },
      }),
    ]);

    const chkPending = el('input', {
      type: 'checkbox',
      checked: includePending,
      onChange: (e) => { includePending = e.target.checked; renderModalContent(); },
    });
    const chkPublic = el('input', {
      type: 'checkbox',
      checked: makePublic,
      onChange: (e) => { makePublic = e.target.checked; },
    });

    if (activeTab === 'auto') {
      const candidateQs = getAutoTargetQuestions();
      const rows = scopeExams.map((ex) => {
        const pools = new Set(getSubjectPoolsForExam(ex.id));
        const currentMapped = questionsSummary.filter((q) => (q.exam_compatibility || []).includes(ex.id)).length;
        const matchedCount = candidateQs.filter((q) => pools.has(q.subject_pool)).length;
        return { ex, pools: Array.from(pools), currentMapped, matchedCount };
      });

      const syncBtn = el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        disabled: !canEdit || isBusy || candidateQs.length === 0,
        text: isBusy ? 'Syncing...' : `Update ${rows.filter((r) => r.matchedCount > 0).length} Exam Track(s)`,
        onClick: async () => {
          isBusy = true;
          statusNote.textContent = 'Preparing exam versions and mapping questions...';
          renderModalContent();
          try {
            const res = await runChunkedExamQuestionMappings(client, {
              examIds: rows.filter((r) => r.matchedCount > 0).map((r) => r.ex.id),
              questions: candidateQs,
              categories,
              exams,
              examVersions,
              matchBySubject: true,
              makePublic,
              onProgress: (msg) => { statusNote.textContent = msg; },
            });
            if (!res.ok) {
              showToast(res.error?.message || 'Unable to sync category questions.', 'danger');
              return;
            }
            showToast(`Updated ${res.examsUpdated} exam track(s) (${res.totalLinks} question-exam links synced).`);
            closeModal();
            await onDone?.();
          } finally {
            isBusy = false;
          }
        },
      });

      body.replaceChildren(
        tabBar,
        el('div', { className: 'card-pale stack-sm' }, [
          el('p', {
            className: 'small',
            style: { margin: 0 },
            text: `Maps ${candidateQs.length} active Question Bank item(s) across matching Exam Categories using each exam's syllabus subjects (updates exam_compatibility & exam_question_mapping cleanly).`,
          }),
          el('div', { className: 'row' }, [
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [
              chkPending,
              el('span', { className: 'small', text: 'Include Pending / Approved questions (not just Published)' }),
            ]),
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [
              chkPublic,
              el('span', { className: 'small', text: 'Make exams publicly visible when published questions match' }),
            ]),
          ]),
        ]),
        el('div', { className: 'admin-table-wrap', style: { maxHeight: '300px', overflowY: 'auto' } }, [
          el('table', { className: 'admin-table' }, [
            el('thead', {}, el('tr', {}, [
              el('th', { text: 'Exam Track' }),
              el('th', { text: 'Subjects' }),
              el('th', { text: 'Current Linked' }),
              el('th', { text: 'Matching Qs' }),
            ])),
            el('tbody', {}, rows.map((r) =>
              el('tr', {}, [
                el('td', {}, [el('strong', { className: 'small', text: r.ex.title_en }), el('div', { className: 'small muted', text: r.ex.category_id || r.ex.categoryId || '' })]),
                el('td', { className: 'small', text: r.pools.join(', ') || '—' }),
                el('td', { className: 'small', text: String(r.currentMapped) }),
                el('td', {}, statusBadge(r.matchedCount > 0 ? 'published' : 'draft')),
              ])
            )),
          ]),
        ]),
        statusNote,
        el('div', { className: 'row-between' }, [
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Close', disabled: isBusy, onClick: () => closeModal() }),
          syncBtn,
        ])
      );
      return;
    }

    // Manual filtered assignment tab
    const examSel = el('select', {
      onChange: (e) => { manualExamId = e.target.value; renderModalContent(); },
    }, scopeExams.map((ex) => el('option', { value: ex.id, text: `${ex.title_en} (${ex.category_id || ex.categoryId})`, selected: ex.id === manualExamId })));

    const poolSel = el('select', {
      onChange: (e) => { manualPool = e.target.value; renderModalContent(); },
    }, [
      el('option', { value: '', text: 'All Subjects', selected: manualPool === '' }),
      ...ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === manualPool })),
    ]);

    const statusSel = el('select', {
      onChange: (e) => { manualStatus = e.target.value; renderModalContent(); },
    }, [
      el('option', { value: '', text: 'All Statuses', selected: manualStatus === '' }),
      ...['published', 'approved', 'pending_review', 'draft'].map((s) => el('option', { value: s, text: s, selected: s === manualStatus })),
    ]);

    const searchIn = el('input', {
      value: manualSearch,
      placeholder: 'Search ID or topic...',
      onInput: (e) => { manualSearch = e.target.value.trim().toLowerCase(); renderModalContent(); },
    });

    const filtered = questionsSummary.filter((q) => {
      if (q.review_status === 'archived') return false;
      if (manualPool && q.subject_pool !== manualPool) return false;
      if (manualStatus && q.review_status !== manualStatus) return false;
      if (manualSearch && !`${q.id} ${q.topic || ''} ${q.question_en || ''}`.toLowerCase().includes(manualSearch)) return false;
      return true;
    });

    const assignBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary btn-sm',
      disabled: !canEdit || isBusy || manualSelected.size === 0 || !manualExamId,
      text: isBusy ? 'Assigning...' : `Assign ${manualSelected.size} Selected to Exam`,
      onClick: async () => {
        isBusy = true;
        renderModalContent();
        try {
          const picked = questionsSummary.filter((q) => manualSelected.has(q.id));
          const res = await runChunkedExamQuestionMappings(client, {
            examIds: [manualExamId],
            questions: picked,
            categories,
            exams,
            examVersions,
            matchBySubject: false,
            makePublic,
            onProgress: (msg) => { statusNote.textContent = msg; },
          });
          if (!res.ok) {
            showToast(res.error?.message || 'Assignment failed.', 'danger');
            return;
          }
          showToast(`Linked ${picked.length} question(s) to ${manualExamId}.`);
          closeModal();
          await onDone?.();
        } finally {
          isBusy = false;
        }
      },
    });

    body.replaceChildren(
      tabBar,
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Target Exam' }), examSel]),
        el('div', { className: 'field' }, [el('label', { text: 'Subject' }), poolSel]),
        el('div', { className: 'field' }, [el('label', { text: 'Status' }), statusSel]),
        el('div', { className: 'field' }, [el('label', { text: 'Search' }), searchIn]),
      ]),
      el('div', { className: 'row' }, [
        el('button', {
          type: 'button', className: 'btn btn-sm',
          text: `Select All Filtered (${filtered.length})`,
          onClick: () => { filtered.forEach((q) => manualSelected.add(q.id)); renderModalContent(); },
        }),
        el('button', {
          type: 'button', className: 'btn btn-sm',
          text: 'Clear Selection',
          onClick: () => { manualSelected.clear(); renderModalContent(); },
        }),
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [
          chkPublic,
          el('span', { className: 'small', text: 'Make target exam publicly visible' }),
        ]),
      ]),
      el('div', { className: 'admin-table-wrap', style: { maxHeight: '260px', overflowY: 'auto' } }, [
        el('table', { className: 'admin-table' }, [
          el('thead', {}, el('tr', {}, [el('th', { text: 'Pick' }), el('th', { text: 'ID & Subject' }), el('th', { text: 'Topic / Status' }), el('th', { text: 'Current Exams' })])),
          el('tbody', {}, filtered.slice(0, 200).map((q) => {
            const c = el('input', {
              type: 'checkbox',
              checked: manualSelected.has(q.id),
              onChange: (ev) => {
                if (ev.target.checked) manualSelected.add(q.id);
                else manualSelected.delete(q.id);
                renderModalContent();
              },
            });
            return el('tr', {}, [
              el('td', {}, c),
              el('td', { className: 'small', text: `${q.id} (${q.subject_pool})` }),
              el('td', { className: 'small', text: `${q.topic} · ${q.review_status}` }),
              el('td', { className: 'small muted', text: (q.exam_compatibility || []).slice(0, 3).join(', ') || 'None' }),
            ]);
          })),
        ]),
      ]),
      filtered.length > 200 ? el('p', { className: 'small muted', text: `Showing first 200 of ${filtered.length} filtered rows ("Select All Filtered" still picks all ${filtered.length}).`, style: { margin: 0 } }) : null,
      statusNote,
      el('div', { className: 'row-between' }, [
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Close', disabled: isBusy, onClick: () => closeModal() }),
        assignBtn,
      ])
    );
  }

  renderModalContent();
  openModal({ title: scopeTitle, bodyNodes: [body] });
}

export async function openBulkAssignExamCompatModal({ client, selectedQuestions, onDone }) {
  const [catRes, exRes, verRes] = await Promise.all([
    client.from('categories').select('*').order('sort_order'),
    client.from('exams').select('*').order('title_en'),
    client.from('exam_versions').select('*').order('exam_id'),
  ]);
  if (catRes.error || exRes.error) {
    showToast(catRes.error?.message || exRes.error?.message || 'Failed to load Exam Categories.', 'danger');
    return;
  }

  const categories = catRes.data || EXAM_CATEGORIES;
  const exams = exRes.data || [];
  const examVersions = new Map();
  (verRes.data || []).forEach((v) => {
    if (v.is_active || !examVersions.has(v.exam_id)) examVersions.set(v.exam_id, v);
  });

  const chosenExams = new Set();
  let makePublic = true;
  let isBusy = false;
  const statusNote = el('div', { className: 'small muted' });
  const body = el('div', { className: 'stack-md' });

  function draw() {
    const chkPublic = el('input', {
      type: 'checkbox',
      checked: makePublic,
      onChange: (e) => { makePublic = e.target.checked; },
    });

    const quickCategoryRow = el('div', { className: 'row' }, [
      el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        disabled: isBusy,
        text: isBusy ? 'Mapping...' : 'Auto-Match by Question Subject (1-Click)',
        onClick: async () => {
          isBusy = true;
          draw();
          try {
            const allTargetExams = new Set();
            selectedQuestions.forEach((q) => {
              EXAM_PATTERNS.forEach((p) => {
                if (getSubjectPoolsForExam(p.id).includes(q.subject_pool)) allTargetExams.add(p.id);
              });
            });
            const res = await runChunkedExamQuestionMappings(client, {
              examIds: Array.from(allTargetExams),
              questions: selectedQuestions,
              categories,
              exams,
              examVersions,
              matchBySubject: true,
              makePublic,
              onProgress: (msg) => { statusNote.textContent = msg; },
            });
            if (!res.ok) return showToast(res.error?.message || 'Failed auto-matching exams.', 'danger');
            showToast(`Auto-matched ${selectedQuestions.length} question(s) across ${res.examsUpdated} compatible exam(s).`);
            closeModal();
            await onDone?.();
          } finally {
            isBusy = false;
          }
        },
      }),
      ...categories.filter((c) => !c.is_archived).map((c) =>
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: `+ All ${c.name_en}`,
          onClick: () => {
            getExamsForCategory(c.id, exams).forEach((ex) => chosenExams.add(ex.id));
            draw();
          },
        })
      ),
    ]);

    const groupsWrap = el('div', { className: 'stack-sm', style: { maxHeight: '280px', overflowY: 'auto' } },
      categories.filter((c) => !c.is_archived).map((c) => {
        const list = getExamsForCategory(c.id, exams);
        return el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { className: 'small', text: `${c.name_en} (${list.length})` }),
          el('div', { className: 'row' }, list.map((ex) =>
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem' } }, [
              el('input', {
                type: 'checkbox',
                checked: chosenExams.has(ex.id),
                onChange: (ev) => {
                  if (ev.target.checked) chosenExams.add(ex.id);
                  else chosenExams.delete(ex.id);
                  draw();
                },
              }),
              el('span', { text: ex.title_en }),
            ])
          )),
        ]);
      })
    );

    body.replaceChildren(
      el('p', { className: 'small muted', style: { margin: 0 }, text: `Assign Exam Categories & Exam Tracks for ${selectedQuestions.length} selected question(s).` }),
      quickCategoryRow,
      groupsWrap,
      el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [
        chkPublic,
        el('span', { className: 'small', text: 'Make selected exams publicly visible when published questions match' }),
      ]),
      statusNote,
      el('div', { className: 'row-between' }, [
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Cancel', disabled: isBusy, onClick: () => closeModal() }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          disabled: isBusy || chosenExams.size === 0,
          text: isBusy ? 'Saving...' : `Assign to ${chosenExams.size} Selected Exam(s)`,
          onClick: async () => {
            isBusy = true;
            draw();
            try {
              const res = await runChunkedExamQuestionMappings(client, {
                examIds: Array.from(chosenExams),
                questions: selectedQuestions,
                categories,
                exams,
                examVersions,
                matchBySubject: false,
                makePublic,
                onProgress: (msg) => { statusNote.textContent = msg; },
              });
              if (!res.ok) return showToast(res.error?.message || 'Failed assigning exams.', 'danger');
              showToast(`Assigned ${selectedQuestions.length} question(s) to ${chosenExams.size} exam(s).`);
              closeModal();
              await onDone?.();
            } finally {
              isBusy = false;
            }
          },
        }),
      ])
    );
  }

  draw();
  openModal({ title: 'Assign Exam Categories & Compatibility', bodyNodes: [body] });
}
