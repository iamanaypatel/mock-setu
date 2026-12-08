/**
 * Enterprise Taxonomy & Hierarchical Exam CMS Section:
 * Category -> Exam -> Exam Pattern/Version (Total Qs, Marks, Section Timing, Official Verification URL)
 * -> Subject -> Topic -> Subtopic, including Featured flags and Archive/Restore controls.
 */
import { el } from '../../lib/dom.js';
import { closeModal, openModal, showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { statusBadge } from './adminUtils.js';
import {
  computeTaxonomyQuestionStats,
  fetchAllAdminQuestionSummaries,
  openUpdateCategoryQuestionsModal,
} from './adminExamMapping.js';

export async function renderAdminTaxonomySection(host, adminCtx) {
  const { client, canEdit, canApprove } = adminCtx;

  async function loadAndRender() {
    host.replaceChildren(el('div', { className: 'card muted', text: 'Loading hierarchy (Categories, Exams, Stages/Versions, Subjects, Topics, Subtopics)...' }));

    const [catRes, exRes, verRes, subRes, topRes, subtopRes, questionsSummary] = await Promise.all([
      client.from('categories').select('*').order('sort_order'),
      client.from('exams').select('*').order('title_en'),
      client.from('exam_versions').select('*').order('exam_id'),
      client.from('subjects').select('*').order('name_en'),
      client.from('topics').select('*').order('subject_id').order('name_en'),
      client.from('subtopics').select('*').order('name_en'),
      fetchAllAdminQuestionSummaries(client),
    ]);

    const firstErr = catRes.error || exRes.error || verRes.error || subRes.error || topRes.error || subtopRes.error;
    if (firstErr) {
      host.replaceChildren(el('div', { className: 'notice-banner danger', text: firstErr.message || 'Unable to load taxonomy tables.' }));
      return;
    }

    const categories = catRes.data || [];
    const exams = exRes.data || [];
    const examVersions = new Map();
    (verRes.data || []).forEach((v) => {
      if (v.is_active || !examVersions.has(v.exam_id)) {
        examVersions.set(v.exam_id, v);
      }
    });
    const subjects = subRes.data || [];
    const topics = topRes.data || [];
    const subtopics = subtopRes.data || [];
    const taxStats = computeTaxonomyQuestionStats(categories, exams, questionsSummary);

    function openCategoryEditModal(c) {
      const mId = el('input', { value: c.id, readOnly: true, disabled: true });
      const mEn = el('input', { value: c.name_en || '', placeholder: 'Category Name (EN)' });
      const mHi = el('input', { value: c.name_hi || '', placeholder: 'श्रेणी नाम (HI)' });
      const mDescEn = el('input', { value: c.description_en || '', placeholder: 'Description (EN)' });
      const mDescHi = el('input', { value: c.description_hi || '', placeholder: 'विवरण (HI)' });
      const mOrder = el('input', { type: 'number', value: String(c.sort_order ?? 10), min: '0' });
      const mPublic = el('input', { type: 'checkbox', checked: c.is_public !== false });
      const mArchived = el('input', { type: 'checkbox', checked: Boolean(c.is_archived) });
      const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });

      openModal({
        title: `Edit Category — ${c.name_en || c.id}`,
        bodyNodes: [
          el('div', { className: 'grid-auto' }, [
            el('div', { className: 'field' }, [el('label', { text: 'Category ID' }), mId]),
            el('div', { className: 'field' }, [el('label', { text: 'Sort Order' }), mOrder]),
            el('div', { className: 'field' }, [el('label', { text: 'Name (EN) *' }), mEn]),
            el('div', { className: 'field' }, [el('label', { text: 'Name (HI)' }), mHi]),
            el('div', { className: 'field' }, [el('label', { text: 'Description (EN)' }), mDescEn]),
            el('div', { className: 'field' }, [el('label', { text: 'Description (HI)' }), mDescHi]),
          ]),
          el('div', { className: 'row' }, [
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mPublic, el('span', { text: 'Publicly Visible' })]),
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mArchived, el('span', { text: 'Archived' })]),
          ]),
          errBox,
        ],
        actions: [
          { label: 'Cancel' },
          {
            label: 'Save Category',
            variant: 'btn-primary',
            onClick: async () => {
              errBox.style.display = 'none';
              if (!mEn.value.trim()) {
                errBox.style.display = 'block';
                errBox.textContent = 'Category Name (EN) is required.';
                return false;
              }
              const { error } = await client.rpc('upsert_category_cms', {
                p_payload: {
                  id: c.id,
                  slug: c.slug || c.id,
                  name_en: mEn.value.trim(),
                  name_hi: mHi.value.trim() || mEn.value.trim(),
                  description_en: mDescEn.value.trim(),
                  description_hi: mDescHi.value.trim(),
                  sort_order: mOrder.value === '' ? 10 : Number(mOrder.value),
                  is_public: mPublic.checked,
                  is_archived: mArchived.checked,
                },
              });
              if (error) {
                errBox.style.display = 'block';
                errBox.textContent = error.message;
                return false;
              }
              showToast(`Updated category "${mEn.value.trim()}".`);
              closeModal();
              await loadAndRender();
              return false;
            },
          },
        ],
      });
      setTimeout(() => mEn.focus(), 20);
    }

    function openExamEditModal(e, ev) {
      const mExId = el('input', { value: e.id, readOnly: true, disabled: true });
      const mExCat = el('select', {}, categories.map((c) =>
        el('option', {
          value: c.id,
          text: c.is_archived ? `${c.name_en} (Archived)` : c.name_en,
          selected: c.id === e.category_id,
        })
      ));
      const mExEn = el('input', { value: e.title_en || '', placeholder: 'Exam Title (EN)' });
      const mExHi = el('input', { value: e.title_hi || '', placeholder: 'परीक्षा नाम (HI)' });
      const mExStage = el('input', { value: ev.stage || e.stage || 'Preliminary', placeholder: 'e.g. Tier-I, CBT-1' });
      const mExDescEn = el('input', { value: e.description_en || '', placeholder: 'Short description (EN)' });
      const mExDescHi = el('input', { value: e.description_hi || '', placeholder: 'संक्षिप्त विवरण (HI)' });
      const mDur = el('input', { type: 'number', value: String(ev.duration_min ?? 60), min: '1' });
      const mTotQ = el('input', { type: 'number', value: String(ev.total_questions ?? 100), min: '1' });
      const mTotM = el('input', { type: 'number', value: String(ev.total_marks ?? 200), min: '1', step: '0.5' });
      const mVerStatus = el('select', {}, [
        el('option', { value: 'practice_draft', text: 'Practice Draft', selected: (ev.verification_status || 'practice_draft') === 'practice_draft' }),
        el('option', { value: 'verified', text: 'Verified Official Blueprint', selected: ev.verification_status === 'verified' }),
        el('option', { value: 'needs_reverification', text: 'Needs Reverification', selected: ev.verification_status === 'needs_reverification' }),
      ]);
      const mSrcTitle = el('input', { value: ev.source_title || '', placeholder: 'Official Notification Source Title' });
      const mSrcUrl = el('input', { type: 'url', value: ev.source_url || '', placeholder: 'https://...' });
      const mInstEn = el('textarea', { rows: '2', value: ev.instructions_en || '', placeholder: 'Official CBT instructions (EN)...' });
      const mInstHi = el('textarea', { rows: '2', value: ev.instructions_hi || '', placeholder: 'निर्देश (HI)...' });
      const mPublic = el('input', { type: 'checkbox', checked: Boolean(e.is_public) });
      const mFeatured = el('input', { type: 'checkbox', checked: Boolean(e.is_featured) });
      const mSecTiming = el('input', { type: 'checkbox', checked: Boolean(ev.sectional_timing) });
      const mSecLock = el('input', { type: 'checkbox', checked: Boolean(ev.sectional_lock) });
      const mArchived = el('input', { type: 'checkbox', checked: Boolean(e.is_archived) });
      const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });

      openModal({
        title: `Edit Exam & Pattern — ${e.title_en || e.id}`,
        bodyNodes: [
          el('div', { className: 'grid-auto' }, [
            el('div', { className: 'field' }, [el('label', { text: 'Exam ID' }), mExId]),
            el('div', { className: 'field' }, [el('label', { text: 'Category *' }), mExCat]),
            el('div', { className: 'field' }, [el('label', { text: 'Exam Title (EN) *' }), mExEn]),
            el('div', { className: 'field' }, [el('label', { text: 'Exam Title (HI)' }), mExHi]),
            el('div', { className: 'field' }, [el('label', { text: 'Stage' }), mExStage]),
            el('div', { className: 'field' }, [el('label', { text: 'Duration (min)' }), mDur]),
            el('div', { className: 'field' }, [el('label', { text: 'Total Questions' }), mTotQ]),
            el('div', { className: 'field' }, [el('label', { text: 'Total Marks' }), mTotM]),
            el('div', { className: 'field' }, [el('label', { text: 'Verification Status' }), mVerStatus]),
            el('div', { className: 'field' }, [el('label', { text: 'Official Source Title' }), mSrcTitle]),
            el('div', { className: 'field' }, [el('label', { text: 'Official Source URL' }), mSrcUrl]),
            el('div', { className: 'field' }, [el('label', { text: 'Description (EN)' }), mExDescEn]),
            el('div', { className: 'field' }, [el('label', { text: 'Description (HI)' }), mExDescHi]),
          ]),
          el('div', { className: 'grid-2' }, [
            el('div', { className: 'field' }, [el('label', { text: 'Blueprint Instructions (EN)' }), mInstEn]),
            el('div', { className: 'field' }, [el('label', { text: 'Blueprint Instructions (HI)' }), mInstHi]),
          ]),
          el('div', { className: 'row' }, [
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mPublic, el('span', { text: 'Publicly Visible' })]),
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mFeatured, el('span', { text: 'Featured on Homepage' })]),
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mSecTiming, el('span', { text: 'Sectional Timing' })]),
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mSecLock, el('span', { text: 'Sectional Lock' })]),
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [mArchived, el('span', { text: 'Archived' })]),
          ]),
          errBox,
        ],
        actions: [
          { label: 'Cancel' },
          {
            label: 'Save Exam & Pattern',
            variant: 'btn-primary',
            onClick: async () => {
              errBox.style.display = 'none';
              if (!mExEn.value.trim() || !mExCat.value) {
                errBox.style.display = 'block';
                errBox.textContent = 'Category and Exam Title (EN) are required.';
                return false;
              }
              if (mVerStatus.value === 'verified' && !canApprove) {
                errBox.style.display = 'block';
                errBox.textContent = 'Only Reviewers, Admins, or Owners can mark official verification.';
                return false;
              }
              const { error } = await client.rpc('upsert_exam_full_cms', {
                p_payload: {
                  id: e.id,
                  slug: e.slug || e.id.replace(/_/g, '-'),
                  category_id: mExCat.value,
                  title_en: mExEn.value.trim(),
                  title_hi: mExHi.value.trim() || mExEn.value.trim(),
                  description_en: mExDescEn.value.trim(),
                  description_hi: mExDescHi.value.trim(),
                  stage: mExStage.value.trim() || 'Preliminary',
                  version: ev.version || 1,
                  duration_min: Number(mDur.value || 60),
                  is_public: mArchived.checked ? false : mPublic.checked,
                  is_featured: mFeatured.checked,
                  is_archived: mArchived.checked,
                  verification_status: mVerStatus.value,
                  total_questions: Number(mTotQ.value || 100),
                  total_marks: Number(mTotM.value || 200),
                  positive_num: ev.positive_num || 1,
                  positive_den: ev.positive_den || 1,
                  negative_num: ev.negative_num ?? 0,
                  negative_den: ev.negative_den || 1,
                  sectional_timing: mSecTiming.checked,
                  sectional_lock: mSecLock.checked,
                  source_title: mSrcTitle.value.trim(),
                  source_url: mSrcUrl.value.trim(),
                  instructions_en: mInstEn.value.trim(),
                  instructions_hi: mInstHi.value.trim(),
                },
              });
              if (error) {
                errBox.style.display = 'block';
                errBox.textContent = error.message;
                return false;
              }
              showToast(`Updated exam "${mExEn.value.trim()}".`);
              closeModal();
              await loadAndRender();
              return false;
            },
          },
        ],
      });
      setTimeout(() => mExEn.focus(), 20);
    }

    // 1. Category Manager
    const catId = el('input', { placeholder: 'slug e.g. teaching-exams' });
    const catEn = el('input', { placeholder: 'Category Name (EN)' });
    const catHi = el('input', { placeholder: 'श्रेणी नाम (HI)' });
    const catOrder = el('input', { type: 'number', value: '10', min: '0' });

    const catCard = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('h3', { text: '1. Exam Categories (Archive / Restore & Display Order)', style: { margin: 0 } }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          disabled: !canEdit,
          text: `Update All Category Questions (${questionsSummary.length})`,
          onClick: () => openUpdateCategoryQuestionsModal({
            client,
            canEdit,
            categories,
            exams,
            examVersions,
            questionsSummary,
            onDone: loadAndRender,
          }),
        }),
      ]),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Category ID' }), catId]),
        el('div', { className: 'field' }, [el('label', { text: 'Name (EN)' }), catEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Name (HI)' }), catHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Sort Order' }), catOrder]),
      ]),
      el('div', { className: 'row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          disabled: !canEdit,
          onClick: async () => {
            const { error } = await client.rpc('upsert_category_cms', {
              p_payload: { id: catId.value, name_en: catEn.value, name_hi: catHi.value, sort_order: catOrder.value === '' ? 10 : Number(catOrder.value), is_archived: false },
            });
            if (error) return showToast(error.message, 'danger');
            showToast('Category saved.');
            await loadAndRender();
          },
        }, [iconBtnLabel('plus', 'Save Category')]),
      ]),
      el('div', { className: 'admin-table-wrap' }, [
        el('table', { className: 'admin-table' }, [
          el('thead', {}, el('tr', {}, [el('th', { text: 'ID' }), el('th', { text: 'Title (EN / HI)' }), el('th', { text: 'Order' }), el('th', { text: 'Questions & Exams' }), el('th', { text: 'State' }), el('th', { text: 'Actions' })])),
          el('tbody', {}, categories.map((c) => {
            const cStat = taxStats.byCategory.get(c.id) || { examCount: 0, patternTrackCount: 0, mappedTotal: 0, mappedPublished: 0, subjectPublished: 0 };
            return el('tr', {}, [
              el('td', { className: 'small', text: c.id }),
              el('td', { text: `${c.name_en} · ${c.name_hi || ''}` }),
              el('td', { className: 'small', text: String(c.sort_order ?? 0) }),
              el('td', { className: 'small' }, [
                el('div', { text: `${cStat.mappedPublished} pub / ${cStat.mappedTotal} linked` }),
                el('div', { className: 'muted', text: `${cStat.examCount}/${cStat.patternTrackCount} public tracks · ${cStat.subjectPublished} pool pub` }),
              ]),
              el('td', {}, statusBadge(c.is_archived ? 'archived' : 'active')),
              el('td', {}, el('div', { className: 'row' }, [
                el('button', {
                  type: 'button', className: 'btn btn-primary btn-sm', disabled: !canEdit, text: 'Update Questions',
                  onClick: () => openUpdateCategoryQuestionsModal({
                    client,
                    canEdit,
                    targetCategory: c,
                    categories,
                    exams,
                    examVersions,
                    questionsSummary,
                    onDone: loadAndRender,
                  }),
                }),
                el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: !canEdit, text: 'Edit',
                  onClick: () => openCategoryEditModal(c),
                }),
                el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: !canEdit,
                  text: c.is_archived ? 'Restore' : 'Archive',
                  onClick: async () => {
                    const { error } = await client.rpc('upsert_category_cms', {
                      p_payload: {
                        id: c.id,
                        slug: c.slug || c.id,
                        name_en: c.name_en,
                        name_hi: c.name_hi,
                        description_en: c.description_en || '',
                        description_hi: c.description_hi || '',
                        sort_order: c.sort_order ?? 10,
                        is_public: c.is_public !== false,
                        is_archived: !c.is_archived,
                      },
                    });
                    if (error) return showToast(error.message, 'danger');
                    await loadAndRender();
                  },
                }),
              ])),
            ]);
          })),
        ]),
      ]),
    ]);

    // 2. Exam + Stage + Pattern Version + Verification Manager
    const exId = el('input', { placeholder: 'exam slug e.g. ssc-chsl' });
    const exCat = el('select', {}, categories.filter((c) => !c.is_archived).map((c) => el('option', { value: c.id, text: c.name_en })));
    const exEn = el('input', { placeholder: 'Exam Title (EN)' });
    const exHi = el('input', { placeholder: 'परीक्षा नाम (HI)' });
    const exDescEn = el('input', { placeholder: 'Short syllabus summary / stage description (EN)' });
    const exDescHi = el('input', { placeholder: 'संक्षिप्त विवरण (HI)' });
    const exVerStatus = el('select', {}, [
      el('option', { value: 'practice_draft', text: 'Practice Draft' }),
      el('option', { value: 'verified', text: 'Verified Official Blueprint' }),
      el('option', { value: 'needs_reverification', text: 'Needs Reverification' }),
    ]);
    const exTotalQ = el('input', { type: 'number', value: '100', min: '1' });
    const exTotalM = el('input', { type: 'number', value: '200', min: '1', step: '0.5' });
    const exSrcTitle = el('input', { placeholder: 'Official Notification Source Title' });
    const exSrcUrl = el('input', { type: 'url', placeholder: 'https://ssc.gov.in/...' });
    const exInstEn = el('textarea', { rows: '2', placeholder: 'Official CBT instructions (EN)...' });
    const exPublic = el('input', { type: 'checkbox' });
    const exFeatured = el('input', { type: 'checkbox' });
    const exSecTiming = el('input', { type: 'checkbox' });
    const exSecLock = el('input', { type: 'checkbox' });

    const examCard = el('div', { className: 'card stack-md' }, [
      el('h3', { text: '2. Exams, Stages & Official Pattern Blueprints', style: { margin: 0 } }),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Exam ID' }), exId]),
        el('div', { className: 'field' }, [el('label', { text: 'Category' }), exCat]),
        el('div', { className: 'field' }, [el('label', { text: 'Exam Title (EN)' }), exEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Exam Title (HI)' }), exHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Description / Stage Summary (EN)' }), exDescEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Description (HI)' }), exDescHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Total Questions' }), exTotalQ]),
        el('div', { className: 'field' }, [el('label', { text: 'Total Marks' }), exTotalM]),
        el('div', { className: 'field' }, [el('label', { text: 'Verification Status' }), exVerStatus]),
        el('div', { className: 'field' }, [el('label', { text: 'Official Source Title' }), exSrcTitle]),
        el('div', { className: 'field' }, [el('label', { text: 'Official Source URL' }), exSrcUrl]),
      ]),
      el('div', { className: 'field' }, [el('label', { text: 'Exam Blueprint Instructions (EN)' }), exInstEn]),
      el('div', { className: 'row' }, [
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [exPublic, el('span', { text: 'Publicly Visible' })]),
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [exFeatured, el('span', { text: 'Featured on Homepage' })]),
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [exSecTiming, el('span', { text: 'Sectional Timing' })]),
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [exSecLock, el('span', { text: 'Sectional Lock' })]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          disabled: !canEdit && !canApprove,
          onClick: async () => {
            if (exVerStatus.value === 'verified' && !canApprove) {
              return showToast('Only Reviewers, Admins, or Owners can mark official verification.', 'warning');
            }
            const { error } = await client.rpc('upsert_exam_full_cms', {
              p_payload: {
                id: exId.value,
                category_id: exCat.value,
                title_en: exEn.value,
                title_hi: exHi.value,
                description_en: exDescEn.value,
                description_hi: exDescHi.value,
                is_public: exPublic.checked,
                is_featured: exFeatured.checked,
                verification_status: exVerStatus.value,
                total_questions: Number(exTotalQ.value || 100),
                total_marks: Number(exTotalM.value || 200),
                sectional_timing: exSecTiming.checked,
                sectional_lock: exSecLock.checked,
                source_title: exSrcTitle.value,
                source_url: exSrcUrl.value,
                instructions_en: exInstEn.value,
              },
            });
            if (error) return showToast(error.message, 'danger');
            showToast('Exam & pattern saved.');
            await loadAndRender();
          },
        }, [iconBtnLabel('plus', 'Save Exam & Pattern')]),
      ]),
      el('div', { className: 'admin-table-wrap' }, [
        el('table', { className: 'admin-table' }, [
          el('thead', {}, el('tr', {}, [el('th', { text: 'Exam' }), el('th', { text: 'Category' }), el('th', { text: 'Pattern' }), el('th', { text: 'Questions' }), el('th', { text: 'Visibility & Flags' }), el('th', { text: 'Actions' })])),
          el('tbody', {}, exams.map((e) => {
            const ev = examVersions.get(e.id) || {};
            const exStat = taxStats.byExam.get(e.id) || { mappedTotal: 0, mappedPublished: 0, subjectPublished: 0 };
            return el('tr', {}, [
              el('td', {}, [el('strong', { text: e.title_en }), el('div', { className: 'small muted', text: e.id })]),
              el('td', { className: 'small', text: e.category_id }),
              el('td', { className: 'small', text: `${ev.total_questions || 100} Q / ${ev.total_marks || 200} M · ${ev.verification_status || 'practice_draft'}` }),
              el('td', { className: 'small' }, [
                el('div', { text: `${exStat.mappedPublished} pub / ${exStat.mappedTotal} linked` }),
                el('div', { className: 'muted', text: `${exStat.subjectPublished} subject pub` }),
              ]),
              el('td', {}, el('div', { className: 'row' }, [
                statusBadge(e.is_archived ? 'archived' : e.is_public ? 'published' : 'draft'),
                e.is_featured ? el('span', { className: 'pill', text: 'Featured' }) : null,
              ])),
              el('td', {}, el('div', { className: 'row' }, [
                el('button', {
                  type: 'button', className: 'btn btn-primary btn-sm', disabled: !canEdit, text: 'Update Questions',
                  onClick: () => openUpdateCategoryQuestionsModal({
                    client,
                    canEdit,
                    targetExam: e,
                    categories,
                    exams,
                    examVersions,
                    questionsSummary,
                    onDone: loadAndRender,
                  }),
                }),
                el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: !canEdit && !canApprove, text: 'Edit',
                  onClick: () => openExamEditModal(e, ev),
                }),
                el('button', {
                  type: 'button', className: 'btn btn-sm', disabled: !canEdit,
                  text: e.is_archived ? 'Restore' : 'Archive',
                  onClick: async () => {
                    if (ev.verification_status === 'verified' && !canApprove) {
                      return showToast('Only Reviewers, Admins, or Owners can archive/restore a verified exam pattern.', 'warning');
                    }
                    const { error } = await client.rpc('upsert_exam_full_cms', {
                      p_payload: {
                        id: e.id,
                        category_id: e.category_id,
                        title_en: e.title_en,
                        title_hi: e.title_hi,
                        description_en: e.description_en || '',
                        description_hi: e.description_hi || '',
                        is_public: !e.is_archived ? false : e.is_public,
                        is_featured: e.is_featured,
                        is_archived: !e.is_archived,
                        version: ev.version || 1,
                        verification_status: ev.verification_status || 'practice_draft',
                        source_title: ev.source_title || '',
                        source_url: ev.source_url || '',
                        total_questions: ev.total_questions || 100,
                        total_marks: ev.total_marks || 200,
                        duration_min: ev.duration_min || 60,
                        sectional_timing: Boolean(ev.sectional_timing),
                        sectional_lock: Boolean(ev.sectional_lock),
                        instructions_en: ev.instructions_en || '',
                      },
                    });
                    if (error) return showToast(error.message, 'danger');
                    await loadAndRender();
                  },
                }),
              ])),
            ]);
          })),
        ]),
      ]),
    ]);

    // 3. Subjects -> Topics -> Subtopics Manager
    const subIdIn = el('input', { placeholder: 'subject key e.g. polity' });
    const subEnIn = el('input', { placeholder: 'Subject Name (EN)' });
    const subHiIn = el('input', { placeholder: 'विषय (HI)' });

    const topSubSel = el('select', {}, subjects.map((s) => el('option', { value: s.id, text: `${s.name_en} (${s.id})` })));
    const topSlugIn = el('input', { placeholder: 'topic slug e.g. profit_loss' });
    const topEnIn = el('input', { placeholder: 'Topic Name (EN)' });
    const topHiIn = el('input', { placeholder: 'विषय-बिंदु (HI)' });

    const subtopTopicSel = el('select', {}, topics.filter((t) => !t.is_archived).map((t) => el('option', { value: t.id, text: `${t.subject_id} › ${t.name_en}` })));
    const subtopSlugIn = el('input', { placeholder: 'subtopic slug e.g. successive_discount' });
    const subtopEnIn = el('input', { placeholder: 'Subtopic Name (EN)' });
    const subtopHiIn = el('input', { placeholder: 'उप-विषय (HI)' });

    const syllabusCard = el('div', { className: 'card stack-md' }, [
      el('h3', { text: '3. Subjects, Topics & Subtopics Syllabus Hierarchy', style: { margin: 0 } }),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: 'Subjects' }),
          subIdIn, subEnIn, subHiIn,
          el('button', {
            type: 'button', className: 'btn btn-primary btn-sm', disabled: !canEdit, text: 'Save Subject',
            onClick: async () => {
              const { error } = await client.rpc('upsert_subject_cms', { p_payload: { id: subIdIn.value, name_en: subEnIn.value, name_hi: subHiIn.value } });
              if (error) return showToast(error.message, 'danger');
              showToast('Subject saved.');
              await loadAndRender();
            },
          }),
        ]),
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: 'Topics' }),
          topSubSel, topSlugIn, topEnIn, topHiIn,
          el('button', {
            type: 'button', className: 'btn btn-primary btn-sm', disabled: !canEdit, text: 'Save Topic',
            onClick: async () => {
              const { error } = await client.rpc('upsert_topic_cms', {
                p_payload: { subject_id: topSubSel.value, slug: topSlugIn.value, name_en: topEnIn.value, name_hi: topHiIn.value },
              });
              if (error) return showToast(error.message, 'danger');
              showToast('Topic saved.');
              await loadAndRender();
            },
          }),
        ]),
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: 'Subtopics' }),
          topics.length ? subtopTopicSel : el('p', { className: 'small muted', text: 'Create a Topic first to attach subtopics.' }),
          subtopSlugIn, subtopEnIn, subtopHiIn,
          el('button', {
            type: 'button', className: 'btn btn-primary btn-sm', disabled: !canEdit || !topics.length, text: 'Save Subtopic',
            onClick: async () => {
              const { error } = await client.rpc('upsert_subtopic_cms', {
                p_payload: { topic_id: subtopTopicSel.value, slug: subtopSlugIn.value, name_en: subtopEnIn.value, name_hi: subtopHiIn.value },
              });
              if (error) return showToast(error.message, 'danger');
              showToast('Subtopic saved.');
              await loadAndRender();
            },
          }),
        ]),
      ]),
      el('div', { className: 'admin-table-wrap' }, [
        el('table', { className: 'admin-table' }, [
          el('thead', {}, el('tr', {}, [el('th', { text: 'Subject' }), el('th', { text: 'Topic' }), el('th', { text: 'Subtopics' }), el('th', { text: 'Status' })])),
          el('tbody', {}, topics.map((t) => {
            const kids = subtopics.filter((st) => st.topic_id === t.id && !st.is_archived);
            return el('tr', {}, [
              el('td', { className: 'small', text: t.subject_id }),
              el('td', {}, [el('strong', { text: t.name_en }), el('div', { className: 'small muted', text: t.slug })]),
              el('td', { className: 'small', text: kids.length ? kids.map((k) => `${k.name_en} (${k.slug})`).join(', ') : 'None yet' }),
              el('td', {}, statusBadge(t.is_archived ? 'archived' : 'active')),
            ]);
          })),
        ]),
      ]),
    ]);

    host.replaceChildren(el('div', { className: 'stack-lg' }, [catCard, examCard, syllabusCard]));
  }

  await loadAndRender();
  return () => {};
}
