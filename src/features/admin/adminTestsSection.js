/**
 * Enterprise 6-Step Mock Test Builder Wizard & Mock Test Directory:
 * Step 1: Basic Info | Step 2: Pattern & Marking | Step 3: Section Configuration
 * Step 4: Question Selection (Manual Search + Auto-Pick with live available counts)
 * Step 5: Pre-Flight Validation & Student CBT Preview | Step 6: Publish Gate & Share Link
 */
import { el, formatDateTime, renderMathSafeText } from '../../lib/dom.js';
import { ALLOWED_DIFFICULTIES } from '../../lib/validation.js';
import { openModal, showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { emptyStateCard, getPublicTestShareUrl, statusBadge } from './adminUtils.js';

const TEST_MODES = ['full_mock', 'sectional', 'topic', 'speed_mini', 'daily_practice', 'untimed_learning', 'pyq'];

export async function renderAdminTestsSection(host, adminCtx) {
  const { client, canEdit, canApprove, prefill } = adminCtx;

  let tests = [];
  let examVersions = [];
  let subjects = [];
  let directoryError = '';
  let wizardOpen = Boolean(prefill?.openNewTest);
  let step = 1;
  let draft = null;

  if (prefill?.openNewTest) adminCtx.prefill = null;

  function makeEmptyDraft() {
    return {
      testId: null,
      slug: `mock-test-${Date.now().toString(36)}`,
      examVersionId: examVersions[0]?.id || '',
      mode: 'full_mock',
      title_en: '',
      title_hi: '',
      description_en: '',
      description_hi: '',
      isPublic: true,
      isFeatured: false,
      durationMin: 60,
      positiveNum: 2,
      positiveDen: 1,
      negativeNum: 1,
      negativeDen: 2,
      sectionalTiming: false,
      sectionalLock: false,
      answeredMarkedCountsAsAttempted: true,
      isRankedEligible: true,
      allowLearningMode: false,
      shuffleOptions: false,
      instructions_en: 'Read each question carefully. Negative marking applies as per section rules.',
      instructions_hi: 'प्रत्येक प्रश्न को ध्यानपूर्वक पढ़ें।',
      status: 'draft',
      version: 1,
      sections: [
        { tempKey: 'sec-1', id: null, subject_id: subjects[0]?.id || 'quant', title_en: 'Quantitative Aptitude', title_hi: 'संख्यात्मक अभियोग्यता', required_count: 5, duration_min: null, language_policy: 'bilingual', questions: [] },
      ],
    };
  }

  async function loadDirectory() {
    directoryError = '';
    const [tRes, evRes, sRes] = await Promise.all([
      client.from('tests').select('id, slug, title_en, title_hi, description_en, mode, status, current_version, is_public, is_featured, updated_at').order('updated_at', { ascending: false }).limit(80),
      client.from('exam_versions').select('id, exam_id, version').order('exam_id'),
      client.from('subjects').select('id, name_en, name_hi').order('name_en'),
    ]);
    const err = tRes.error || evRes.error || sRes.error;
    if (err) {
      directoryError = err.message || 'Unable to load mock test directory.';
    }
    tests = tRes.data || [];
    examVersions = evRes.data || [];
    subjects = sRes.data || [];
  }

  async function loadExistingIntoWizard(testId) {
    const { data, error } = await client.rpc('get_test_builder_state_cms', { p_test_id: testId });
    if (error || !data) return showToast(error?.message || 'Unable to load test.', 'danger');
    const t = data.test || {};
    const v = data.version || {};
    const mappings = data.mappings || [];

    draft = {
      testId: t.id,
      slug: t.slug || '',
      examVersionId: t.exam_version_id || '',
      mode: t.mode || 'full_mock',
      title_en: t.title_en || '',
      title_hi: t.title_hi || '',
      description_en: t.description_en || '',
      description_hi: t.description_hi || '',
      isPublic: Boolean(t.is_public),
      isFeatured: Boolean(t.is_featured),
      durationMin: v.duration_min ?? 60,
      positiveNum: v.positive_num ?? 2,
      positiveDen: v.positive_den ?? 1,
      negativeNum: v.negative_num ?? 0,
      negativeDen: v.negative_den ?? 1,
      sectionalTiming: Boolean(v.sectional_timing),
      sectionalLock: Boolean(v.sectional_lock),
      answeredMarkedCountsAsAttempted: v.answered_marked_counts_as_attempted ?? true,
      isRankedEligible: t.is_ranked_eligible ?? true,
      allowLearningMode: Boolean(v.allow_learning_mode),
      shuffleOptions: Boolean(v.shuffle_options),
      instructions_en: v.instructions_en || '',
      instructions_hi: v.instructions_hi || '',
      status: t.status || 'draft',
      version: t.current_version || 1,
      sections: (data.sections || []).map((s, idx) => ({
        tempKey: s.id || `sec-${idx + 1}`,
        id: s.id,
        subject_id: s.subject_id,
        title_en: s.title_en,
        title_hi: s.title_hi || s.title_en,
        required_count: s.required_count,
        duration_min: s.duration_min,
        language_policy: s.language_policy || 'bilingual',
        questions: mappings.filter((m) => m.section_id === s.id).map((m) => ({
          question_id: m.question_id,
          question_en: m.question_en,
          difficulty: m.difficulty,
          review_status: m.review_status,
        })),
      })),
    };
    if (!draft.sections.length) {
      draft.sections = makeEmptyDraft().sections;
    }
    wizardOpen = true;
    step = 1;
    render();
  }

  async function saveDraftToServer() {
    const upRes = await client.rpc('upsert_test_cms', {
      p_payload: {
        id: draft.testId,
        slug: draft.slug.trim(),
        examVersionId: draft.examVersionId || null,
        mode: draft.mode,
        title_en: draft.title_en.trim(),
        title_hi: draft.title_hi.trim() || draft.title_en.trim(),
        description_en: draft.description_en.trim(),
        description_hi: draft.description_hi.trim(),
        isPublic: draft.isPublic,
        isFeatured: draft.isFeatured,
        durationMin: Number(draft.durationMin),
        positiveNum: Number(draft.positiveNum),
        positiveDen: Number(draft.positiveDen),
        negativeNum: Number(draft.negativeNum),
        negativeDen: Number(draft.negativeDen),
        sectionalTiming: draft.sectionalTiming,
        sectionalLock: draft.sectionalLock,
        answeredMarkedCountsAsAttempted: draft.answeredMarkedCountsAsAttempted,
        isRankedEligible: draft.isRankedEligible,
        allowLearningMode: draft.allowLearningMode,
        shuffleOptions: draft.shuffleOptions,
        instructions_en: draft.instructions_en,
        instructions_hi: draft.instructions_hi,
      },
    });
    if (upRes.error || !upRes.data?.test_id) {
      showToast(upRes.error?.message || 'Unable to save mock test metadata.', 'danger');
      return false;
    }
    draft.testId = upRes.data.test_id;
    draft.version = upRes.data.version;
    draft.status = upRes.data.status;

    const secRes = await client.rpc('save_test_sections_cms', {
      p_test_id: draft.testId,
      p_sections: draft.sections.map((s) => ({
        subject_id: s.subject_id,
        title_en: s.title_en,
        title_hi: s.title_hi || s.title_en,
        required_count: Number(s.required_count),
        duration_min: s.duration_min ? Number(s.duration_min) : null,
        language_policy: s.language_policy || 'bilingual',
      })),
    });
    if (secRes.error || !secRes.data?.sections) {
      showToast(secRes.error?.message || 'Unable to save sections.', 'danger');
      return false;
    }

    const savedSections = secRes.data.sections;
    const mappings = [];
    savedSections.forEach((svSec, idx) => {
      const localSec = draft.sections[idx];
      if (!localSec) return;
      localSec.id = svSec.id;
      localSec.questions.forEach((q) => {
        mappings.push({ section_id: svSec.id, question_id: q.question_id });
      });
    });

    if (mappings.length) {
      const mapRes = await client.rpc('set_test_question_mapping_cms', {
        p_test_id: draft.testId,
        p_mappings: mappings,
      });
      if (mapRes.error) {
        showToast(mapRes.error.message, 'danger');
        return false;
      }
    }

    showToast(`Saved draft v${draft.version} (${mappings.length} mapped questions).`);
    await loadDirectory();
    return true;
  }

  function renderWizard() {
    if (!draft) draft = makeEmptyDraft();

    const stepDefs = [
      { id: 1, label: '1. Basic Info' },
      { id: 2, label: '2. Pattern & Marks' },
      { id: 3, label: '3. Sections' },
      { id: 4, label: '4. Pick Questions' },
      { id: 5, label: '5. CBT Preview' },
      { id: 6, label: '6. Publish & Share' },
    ];

    const stepper = el('div', { className: 'wizard-stepper' }, stepDefs.map((s) =>
      el('button', {
        type: 'button',
        className: `wizard-step-pill ${step === s.id ? 'active' : step > s.id ? 'done' : ''}`,
        text: s.label,
        onClick: () => { step = s.id; render(); },
      })
    ));

    const body = el('div', { className: 'stack-md' });

    if (step === 1) {
      const slugIn = el('input', { value: draft.slug, onInput: (e) => { draft.slug = e.target.value; } });
      const titleEnIn = el('input', { value: draft.title_en, placeholder: 'e.g. SSC CGL Tier-1 Full Mock 01', onInput: (e) => { draft.title_en = e.target.value; } });
      const titleHiIn = el('input', { value: draft.title_hi, placeholder: 'हिंदी शीर्षक', onInput: (e) => { draft.title_hi = e.target.value; } });
      const descEnIn = el('textarea', { rows: '2', value: draft.description_en, onInput: (e) => { draft.description_en = e.target.value; } });
      const descHiIn = el('textarea', { rows: '2', value: draft.description_hi, onInput: (e) => { draft.description_hi = e.target.value; } });
      const modeSel = el('select', {}, TEST_MODES.map((m) => el('option', { value: m, text: m, selected: m === draft.mode })));
      modeSel.addEventListener('change', () => { draft.mode = modeSel.value; });
      const evSel = el('select', {}, [
        el('option', { value: '', text: '-- Standalone / Cross-Exam --' }),
        ...examVersions.map((ev) => el('option', { value: ev.id, text: `${ev.exam_id} (v${ev.version})`, selected: ev.id === draft.examVersionId })),
      ]);
      evSel.addEventListener('change', () => { draft.examVersionId = evSel.value; });
      const pubChk = el('input', { type: 'checkbox', checked: draft.isPublic, onChange: (e) => { draft.isPublic = e.target.checked; } });
      const featChk = el('input', { type: 'checkbox', checked: draft.isFeatured, onChange: (e) => { draft.isFeatured = e.target.checked; } });

      body.replaceChildren(
        el('h3', { text: 'Step 1 — Mock Test Identity & Exam Alignment', style: { margin: 0 } }),
        el('div', { className: 'grid-auto' }, [
          el('div', { className: 'field' }, [el('label', { text: 'URL Slug *' }), slugIn]),
          el('div', { className: 'field' }, [el('label', { text: 'Test Mode' }), modeSel]),
          el('div', { className: 'field' }, [el('label', { text: 'Target Exam Blueprint' }), evSel]),
          el('div', { className: 'field' }, [el('label', { text: 'Title (EN) *' }), titleEnIn]),
          el('div', { className: 'field' }, [el('label', { text: 'Title (HI)' }), titleHiIn]),
        ]),
        el('div', { className: 'grid-2' }, [
          el('div', { className: 'field' }, [el('label', { text: 'Description (EN)' }), descEnIn]),
          el('div', { className: 'field' }, [el('label', { text: 'Description (HI)' }), descHiIn]),
        ]),
        el('div', { className: 'row' }, [
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [pubChk, el('span', { text: 'Public Listing Visible' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [featChk, el('span', { text: 'Featured Test on Homepage' })]),
        ])
      );
    } else if (step === 2) {
      const durIn = el('input', { type: 'number', min: '0', value: String(draft.durationMin), onInput: (e) => { draft.durationMin = Number(e.target.value || 0); } });
      const posN = el('input', { type: 'number', min: '1', value: String(draft.positiveNum), onInput: (e) => { draft.positiveNum = Number(e.target.value || 1); } });
      const posD = el('input', { type: 'number', min: '1', value: String(draft.positiveDen), onInput: (e) => { draft.positiveDen = Number(e.target.value || 1); } });
      const negN = el('input', { type: 'number', min: '0', value: String(draft.negativeNum), onInput: (e) => { draft.negativeNum = Number(e.target.value || 0); } });
      const negD = el('input', { type: 'number', min: '1', value: String(draft.negativeDen), onInput: (e) => { draft.negativeDen = Number(e.target.value || 1); } });
      const iEn = el('textarea', { rows: '3', value: draft.instructions_en, onInput: (e) => { draft.instructions_en = e.target.value; } });
      const iHi = el('textarea', { rows: '3', value: draft.instructions_hi, onInput: (e) => { draft.instructions_hi = e.target.value; } });

      body.replaceChildren(
        el('h3', { text: 'Step 2 — Timing, Fractional Negative Marking & CBT Rules', style: { margin: 0 } }),
        el('div', { className: 'grid-auto' }, [
          el('div', { className: 'field' }, [el('label', { text: 'Duration (min, 0 = untimed)' }), durIn]),
          el('div', { className: 'field' }, [el('label', { text: '+Marks Numerator' }), posN]),
          el('div', { className: 'field' }, [el('label', { text: '+Marks Denominator' }), posD]),
          el('div', { className: 'field' }, [el('label', { text: '-Negative Numerator (0 = none)' }), negN]),
          el('div', { className: 'field' }, [el('label', { text: '-Negative Denominator' }), negD]),
        ]),
        el('div', { className: 'row' }, [
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [el('input', { type: 'checkbox', checked: draft.sectionalLock, onChange: (e) => { draft.sectionalLock = e.target.checked; } }), el('span', { text: 'Sectional Lock' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [el('input', { type: 'checkbox', checked: draft.sectionalTiming, onChange: (e) => { draft.sectionalTiming = e.target.checked; } }), el('span', { text: 'Sectional Timing' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [el('input', { type: 'checkbox', checked: draft.isRankedEligible, onChange: (e) => { draft.isRankedEligible = e.target.checked; } }), el('span', { text: 'Ranked Percentile Eligible' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [el('input', { type: 'checkbox', checked: draft.allowLearningMode, onChange: (e) => { draft.allowLearningMode = e.target.checked; } }), el('span', { text: 'Allow Untimed Learning' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [el('input', { type: 'checkbox', checked: draft.shuffleOptions, onChange: (e) => { draft.shuffleOptions = e.target.checked; } }), el('span', { text: 'Shuffle Options Deterministically' })]),
        ]),
        el('div', { className: 'grid-2' }, [
          el('div', { className: 'field' }, [el('label', { text: 'CBT Instructions (EN)' }), iEn]),
          el('div', { className: 'field' }, [el('label', { text: 'CBT Instructions (HI)' }), iHi]),
        ])
      );
    } else if (step === 3) {
      const secRows = draft.sections.map((sec, idx) => {
        const subSel = el('select', {}, subjects.map((s) => el('option', { value: s.id, text: `${s.name_en} (${s.id})`, selected: s.id === sec.subject_id })));
        subSel.addEventListener('change', () => { sec.subject_id = subSel.value; });
        const tEn = el('input', { value: sec.title_en, onInput: (e) => { sec.title_en = e.target.value; } });
        const qCount = el('input', { type: 'number', min: '1', value: String(sec.required_count), onInput: (e) => { sec.required_count = Number(e.target.value || 1); } });
        const polSel = el('select', {}, ['bilingual', 'english_only', 'hindi_only'].map((p) => el('option', { value: p, text: p, selected: p === sec.language_policy })));
        polSel.addEventListener('change', () => { sec.language_policy = polSel.value; });

        return el('div', { className: 'card-pale grid-auto' }, [
          el('div', { className: 'field' }, [el('label', { text: `Section ${idx + 1} Subject Pool` }), subSel]),
          el('div', { className: 'field' }, [el('label', { text: 'Section Title (EN)' }), tEn]),
          el('div', { className: 'field' }, [el('label', { text: 'Required Question Quota' }), qCount]),
          el('div', { className: 'field' }, [el('label', { text: 'Language Policy' }), polSel]),
          el('div', { style: { display: 'flex', alignItems: 'flex-end' } }, [
            el('button', {
              type: 'button', className: 'btn btn-sm', text: 'Remove', disabled: draft.sections.length <= 1,
              onClick: () => { draft.sections.splice(idx, 1); render(); },
            }),
          ]),
        ]);
      });

      body.replaceChildren(
        el('div', { className: 'row-between' }, [
          el('h3', { text: 'Step 3 — Section Blueprints & Language Policies', style: { margin: 0 } }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            onClick: () => {
              draft.sections.push({
                tempKey: `sec-${Date.now()}`,
                id: null,
                subject_id: subjects[0]?.id || 'quant',
                title_en: `Section ${draft.sections.length + 1}`,
                title_hi: '',
                required_count: 5,
                duration_min: null,
                language_policy: 'bilingual',
                questions: [],
              });
              render();
            },
          }, [iconBtnLabel('plus', 'Add Section')]),
        ]),
        ...secRows
      );
    } else if (step === 4) {
      let activeSecIdx = 0;
      const pickedSet = () => new Set(draft.sections.flatMap((s) => s.questions.map((q) => q.question_id)));

      const secTabs = el('div', { className: 'tabs-bar' });
      const pickWorkspace = el('div', { className: 'stack-md' });

      async function drawPicker() {
        const sec = draft.sections[activeSecIdx] || draft.sections[0];
        if (!sec) return;

        secTabs.replaceChildren(...draft.sections.map((s, idx) =>
          el('button', {
            type: 'button',
            className: `btn btn-sm ${idx === activeSecIdx ? 'btn-primary' : ''}`,
            text: `${s.title_en} (${s.questions.length}/${s.required_count})`,
            onClick: () => { activeSecIdx = idx; void drawPicker(); },
          })
        ));

        const filterSearch = el('input', { placeholder: 'Manual search ID or stem...' });
        const filterDiff = el('select', {}, [el('option', { value: '', text: 'Any Difficulty' }), ...ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d }))]);
        const filterTopic = el('input', { placeholder: 'Optional topic filter' });
        const availCountEl = el('span', { className: 'pill', text: 'Checking live approved bank count...' });
        const poolResultsEl = el('div', { className: 'stack-sm' });
        const selectedEl = el('div', { className: 'stack-sm' });

        const refreshAvailability = async () => {
          const allExcl = [...pickedSet()];
          const { data } = await client.rpc('auto_select_questions_for_section_cms', {
            p_subject: sec.subject_id,
            p_topic: filterTopic.value.trim(),
            p_difficulty: filterDiff.value,
            p_count: Math.max(1, Number(sec.required_count) - sec.questions.length),
            p_exclude_ids: allExcl,
          });
          availCountEl.textContent = `${data?.available_count ?? 0} approved/published question(s) available in pool "${sec.subject_id}"`;
        };

        const runManualSearch = async () => {
          const { data } = await client.rpc('list_questions_paginated_cms', {
            p_search: filterSearch.value.trim(),
            p_pool: sec.subject_id,
            p_difficulty: filterDiff.value,
            p_topic: filterTopic.value.trim(),
            p_approved_only: true,
            p_limit: 15,
          });
          const used = pickedSet();
          const candidates = (data?.items || []).filter((q) => !used.has(q.id));
          poolResultsEl.replaceChildren(
            candidates.length
              ? el('div', { className: 'stack-sm' }, candidates.map((q) =>
                  el('div', { className: 'card-pale row-between' }, [
                    el('div', { className: 'small' }, [el('strong', { text: `${q.id} (${q.difficulty})` }), el('span', { text: ` — ${String(q.question_en || '').slice(0, 90)}` })]),
                    el('button', {
                      type: 'button',
                      className: 'btn btn-primary btn-sm',
                      text: '+ Add',
                      onClick: () => {
                        sec.questions.push({ question_id: q.id, question_en: q.question_en, difficulty: q.difficulty, review_status: q.review_status });
                        void drawPicker();
                      },
                    }),
                  ])
                ))
              : el('p', { className: 'small muted', text: 'No matching unpicked approved/published questions.' })
          );
        };

        selectedEl.replaceChildren(
          ...(sec.questions.length
            ? sec.questions.map((q, qIdx) =>
                el('div', { className: 'card-pale row-between' }, [
                  el('div', { className: 'small' }, [el('strong', { text: `#${qIdx + 1} ${q.question_id}` }), el('span', { text: ` — ${String(q.question_en || '').slice(0, 85)}` })]),
                  el('button', {
                    type: 'button', className: 'btn btn-sm', text: 'Remove',
                    onClick: () => { sec.questions.splice(qIdx, 1); void drawPicker(); },
                  }),
                ])
              )
            : [el('p', { className: 'small muted', text: `No questions picked yet for "${sec.title_en}". Use Auto-Fill Missing or search manually.` })])
        );

        pickWorkspace.replaceChildren(
          el('div', { className: 'row-between' }, [availCountEl]),
          el('div', { className: 'grid-auto' }, [filterSearch, filterTopic, filterDiff]),
          el('div', { className: 'row' }, [
            el('button', { type: 'button', className: 'btn btn-sm', text: 'Search Bank', onClick: () => { void runManualSearch(); void refreshAvailability(); } }),
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              onClick: async () => {
                const needed = Number(sec.required_count) - sec.questions.length;
                if (needed <= 0) return showToast('Section quota already fulfilled.');
                const { data, error } = await client.rpc('auto_select_questions_for_section_cms', {
                  p_subject: sec.subject_id,
                  p_topic: filterTopic.value.trim(),
                  p_difficulty: filterDiff.value,
                  p_count: needed,
                  p_exclude_ids: [...pickedSet()],
                });
                if (error) return showToast(error.message, 'danger');
                const items = data?.items || [];
                items.forEach((item) => sec.questions.push(item));
                showToast(`Auto-selected ${items.length} question(s).`);
                void drawPicker();
              },
            }, [iconBtnLabel('sparkles', 'Auto-Pick Missing Quota')]),
          ]),
          el('strong', { className: 'small', text: `Selected for ${sec.title_en} (${sec.questions.length}/${sec.required_count})` }),
          selectedEl,
          el('strong', { className: 'small', text: 'Available Approved / Published Candidates' }),
          poolResultsEl
        );

        await Promise.all([refreshAvailability(), runManualSearch()]);
      }

      body.replaceChildren(
        el('h3', { text: 'Step 4 — Manual & Auto Question Selection', style: { margin: 0 } }),
        secTabs,
        pickWorkspace
      );
      void drawPicker();
    } else if (step === 5) {
      const checks = [];
      if (!draft.title_en.trim() || !draft.slug.trim()) checks.push('Slug and English title are required.');
      draft.sections.forEach((s) => {
        if (s.questions.length !== Number(s.required_count)) {
          checks.push(`Section "${s.title_en}" has ${s.questions.length} mapped questions, needs ${s.required_count}.`);
        }
      });

      const instrEl = el('p', { className: 'small' });
      renderMathSafeText(instrEl, draft.instructions_en);

      body.replaceChildren(
        el('h3', { text: 'Step 5 — Pre-Flight Validation & Student CBT Preview', style: { margin: 0 } }),
        checks.length
          ? el('div', { className: 'notice-banner danger stack-sm' }, [el('strong', { text: 'Fix before publishing:' }), ...checks.map((c) => el('div', { className: 'small', text: `• ${c}` }))])
          : el('div', { className: 'notice-banner success', text: 'All section quotas and metadata checks passed! Ready to save & publish.' }),
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: `${draft.title_en || '(Untitled)'} (${draft.durationMin} min · +${draft.positiveNum}/${draft.positiveDen}, -${draft.negativeNum}/${draft.negativeDen})` }),
          instrEl,
          ...draft.sections.map((s) => el('div', { className: 'small', text: `• Section: ${s.title_en} (${s.subject_id}) — ${s.questions.length}/${s.required_count} questions (${s.language_policy})` })),
        ])
      );
    } else if (step === 6) {
      const shareUrl = getPublicTestShareUrl(draft.slug);
      body.replaceChildren(
        el('h3', { text: 'Step 6 — Persist Draft Version, Publish & Share Public URL', style: { margin: 0 } }),
        el('p', { className: 'small muted', text: 'Saving a published or attempted test creates a safe new draft version without altering past student attempt snapshots.', style: { margin: 0 } }),
        el('div', { className: 'row' }, [
          canEdit
            ? el('button', {
                type: 'button',
                className: 'btn btn-sm',
                onClick: async () => { await saveDraftToServer(); render(); },
              }, [iconBtnLabel('check', 'Save Draft Version & Mappings')])
            : null,
          canApprove
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                onClick: async () => {
                  const ok = await saveDraftToServer();
                  if (!ok || !draft.testId) return;
                  const { data, error } = await client.rpc('publish_test', { p_test_id: draft.testId });
                  if (error) return showToast(error.message, 'danger');
                  draft.status = data?.status || 'published';
                  showToast(`Published ${draft.slug} live to students!`);
                  await loadDirectory();
                  render();
                },
              }, [iconBtnLabel('external', 'Save & Publish Live')])
            : el('span', { className: 'small muted', text: 'Ask a Reviewer, Admin, or Owner to publish after saving draft.' }),
        ]),
        draft.status === 'published'
          ? el('div', { className: 'card-pale stack-sm' }, [
              el('strong', { className: 'small', text: 'Public Student CBT URL:' }),
              el('div', { className: 'row' }, [
                el('input', { value: shareUrl, readOnly: true, style: { flex: '1' } }),
                el('button', {
                  type: 'button', className: 'btn btn-sm',
                  onClick: () => {
                    navigator.clipboard?.writeText(shareUrl).catch(() => {});
                    showToast('Public mock test link copied.');
                  },
                }, [iconBtnLabel('copy', 'Copy URL')]),
              ]),
            ])
          : null
      );
    }

    return el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', { className: 'row' }, [
          el('h2', { text: draft.testId ? `Test Builder — ${draft.slug} (v${draft.version})` : 'New Mock Test Wizard', style: { margin: 0, fontSize: '1.15rem' } }),
          statusBadge(draft.status),
        ]),
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Back to Tests List', onClick: () => { wizardOpen = false; render(); } }),
      ]),
      stepper,
      body,
      el('div', { className: 'row-between' }, [
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Previous Step', disabled: step <= 1, onClick: () => { step -= 1; render(); } }),
        step < 6
          ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Next Step', onClick: () => { step += 1; render(); } })
          : null,
      ]),
    ]);
  }

  function render() {
    if (wizardOpen) {
      host.replaceChildren(renderWizard());
      return;
    }

    const head = el('div', { className: 'card row-between' }, [
      el('div', {}, [
        el('h1', { text: 'Mock Test Builder & Publications', style: { margin: 0, fontSize: '1.3rem' } }),
        el('p', { className: 'small muted', text: '6-step bilingual mock test wizard with manual & auto-pick selection, live validation, and immutable version snapshots.', style: { margin: '2px 0 0' } }),
      ]),
      canEdit
        ? el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            onClick: () => { draft = makeEmptyDraft(); wizardOpen = true; step = 1; render(); },
          }, [iconBtnLabel('plus', 'Launch 6-Step Test Wizard')])
        : null,
    ]);

    const table = directoryError
      ? el('div', { className: 'notice-banner danger', text: directoryError })
      : tests.length
      ? el('div', { className: 'admin-table-wrap' }, [
          el('table', { className: 'admin-table' }, [
            el('thead', {}, el('tr', {}, [
              el('th', { text: 'Mock Test & Slug' }),
              el('th', { text: 'Mode / Version' }),
              el('th', { text: 'Status & Visibility' }),
              el('th', { text: 'Updated' }),
              el('th', { text: 'Actions' }),
            ])),
            el('tbody', {}, tests.map((t) =>
              el('tr', {}, [
                el('td', {}, [el('strong', { text: t.title_en }), el('div', { className: 'small muted', text: t.slug })]),
                el('td', { className: 'small', text: `${t.mode} · v${t.current_version}` }),
                el('td', {}, el('div', { className: 'row' }, [statusBadge(t.status), t.is_featured ? el('span', { className: 'pill', text: 'Featured' }) : null])),
                el('td', { className: 'small muted', text: formatDateTime(t.updated_at) }),
                el('td', {}, el('div', { className: 'row' }, [
                  el('button', { type: 'button', className: 'btn btn-sm', onClick: () => loadExistingIntoWizard(t.id) }, [iconBtnLabel('edit', 'Open Wizard')]),
                  t.status === 'published'
                    ? el('button', {
                        type: 'button', className: 'btn btn-sm',
                        onClick: () => {
                          const url = getPublicTestShareUrl(t.slug);
                          navigator.clipboard?.writeText(url).catch(() => {});
                          showToast('Public URL copied to clipboard.');
                        },
                      }, [iconBtnLabel('copy', 'Copy URL')])
                    : null,
                  t.status !== 'published' && canApprove
                    ? el('button', {
                        type: 'button', className: 'btn btn-primary btn-sm',
                        onClick: async () => {
                          const { error } = await client.rpc('publish_test', { p_test_id: t.id });
                          if (error) return showToast(error.message, 'danger');
                          showToast(`Published ${t.slug}!`);
                          await loadDirectory();
                          render();
                        },
                      }, [iconBtnLabel('check', 'Publish')])
                    : null,
                ])),
              ])
            )),
          ]),
        ])
      : emptyStateCard('tests', 'No Mock Tests Built Yet', 'Use the 6-Step Test Wizard to configure a full-length, sectional, or PYQ mock test.');

    host.replaceChildren(el('div', { className: 'stack-md' }, [head, table]));
  }

  host.replaceChildren(el('div', { className: 'card muted', text: 'Loading test directory...' }));
  await loadDirectory();
  if (wizardOpen) draft = makeEmptyDraft();
  render();
  return () => {};
}
