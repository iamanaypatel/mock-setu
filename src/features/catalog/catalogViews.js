/**
 * Public Discovery, Exam Landing Pages, Test Series, Published Mock Detail (with Share/QR),
 * Custom Test Builder, Daily Practice, PYQ Library, Study Material, and Current Affairs.
 */
import QRCode from 'qrcode';
import { el, renderMathSafeText } from '../../lib/dom.js';
import { formatMarkingScheme } from '../../lib/fraction.js';
import { navigate, updateRouteSeo } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { getPublicConfig } from '../../lib/config.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';
import { t } from '../../i18n/strings.js';
import { ensureGuestToken } from '../auth/authService.js';
import { showToast } from '../../components/shell.js';
import {
  fetchPublicDiscovery,
  fetchPublishedResources,
  fetchPublishedTestDetail,
  fetchSubjects,
} from './catalogApi.js';

export async function renderExamsLandingView(ctx, routeInfo) {
  const { lang } = ctx.state;
  const { categories, exams, publishedTests } = await fetchPublicDiscovery();
  const slugParam = routeInfo.param;

  if (slugParam) {
    const exam = exams.find((e) => e.slug === slugParam || e.id === slugParam);
    if (!exam) {
      return el('div', { className: 'card stack-md' }, [
        el('h1', { text: 'Exam Not Published Yet' }),
        el('p', { className: 'muted', text: t('emptyTests', lang) }),
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'All Exams', onClick: () => navigate('/exams') }),
      ]);
    }
    const ver = (exam.exam_versions || []).find((v) => v.is_active) || exam.exam_versions?.[0];
    const examTests = publishedTests.filter((tst) => tst.exam_id === exam.id);
    updateRouteSeo({
      title: `${exam.title_en} Practice Tests | Mock Setu`,
      description: `Practice ${exam.title_en} (${exam.stage}) bilingual CBT mock tests and sectional drills on Mock Setu.`,
      pathname: `/exams/${exam.slug}`,
    });

    return el('div', { className: 'stack-lg' }, [
      el('section', { className: 'card stack-md' }, [
        el('div', { className: 'flex-row' }, [
          el('span', { className: 'badge badge-blue', text: exam.stage }),
          ver
            ? el('span', {
                className: ver.verification_status === 'verified' ? 'badge badge-green' : 'badge badge-warn',
                text: ver.verification_status === 'verified' ? 'Verified Official Pattern' : 'Original Practice Pattern',
              })
            : null,
        ]),
        el('h1', { text: lang === 'hi' ? exam.title_hi : exam.title_en }),
        ver?.notes_en ? el('p', { className: 'muted', text: lang === 'hi' ? ver.notes_hi || ver.notes_en : ver.notes_en }) : null,
        ver?.source_url
          ? el('p', { className: 'small' }, [
              el('strong', { text: 'Official Notice Reference: ' }),
              el('a', { href: ver.source_url, target: '_blank', rel: 'noopener noreferrer', text: `${ver.source_title || ver.source_url} (${ver.last_verified_date || 'unverified'})` }),
            ])
          : el('p', { className: 'small muted', text: 'Independent practice configuration — verify official recruitment notices directly on the authority website.' }),
      ]),
      el('section', { className: 'stack-md' }, [
        el('h2', { text: 'Published Tests for This Exam' }),
        examTests.length === 0
          ? el('div', { className: 'card-pale muted', text: t('emptyTests', lang) })
          : el('div', { className: 'grid-2' }, examTests.map((tst) =>
              el('article', { className: 'card stack-sm' }, [
                el('h3', { text: lang === 'hi' ? tst.title_hi : tst.title_en }),
                el('p', { className: 'small muted', text: `${tst.total_questions} Qs • ${tst.duration_min} min • ${formatMarkingScheme(tst.positive_num, tst.positive_den, tst.negative_num, tst.negative_den)}` }),
                el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Test', onClick: () => navigate(`/test/${tst.slug}`) }),
              ])
            )),
      ]),
    ]);
  }

  let catFilter = routeInfo.query.category || '';
  let searchFilter = routeInfo.query.q || '';
  const listEl = el('div', { className: 'grid-2' });

  function renderList() {
    const q = searchFilter.trim().toLowerCase();
    const filtered = exams.filter((e) =>
      (!catFilter || e.category_id === catFilter) &&
      (!q || `${e.title_en} ${e.title_hi} ${e.stage} ${e.id}`.toLowerCase().includes(q))
    );
    if (filtered.length === 0) {
      listEl.replaceChildren(el('div', { className: 'card-pale muted', text: t('emptyTests', lang) }));
      return;
    }
    listEl.replaceChildren(
      ...filtered.map((ex) => {
        const count = publishedTests.filter((tItem) => tItem.exam_id === ex.id).length;
        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('span', { className: 'badge', text: ex.stage }),
            el('span', { className: 'badge badge-blue', text: `${count} Published Tests` }),
          ]),
          el('h3', { text: lang === 'hi' ? ex.title_hi : ex.title_en }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Exam Track', onClick: () => navigate(`/exams/${ex.slug}`) }),
        ]);
      })
    );
  }
  renderList();

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card-pale stack-md' }, [
      el('h1', { text: t('navExams', lang) }),
      el('p', { className: 'muted small', text: 'Only exams with approved, published content appear here. Draft taxonomy entries stay private until reviewed.' }),
      el('div', { className: 'form-grid' }, [
        el('input', {
          type: 'search',
          value: searchFilter,
          placeholder: 'Search exam name or stage...',
          'aria-label': 'Search exam catalog',
          onInput: (ev) => {
            searchFilter = ev.target.value;
            renderList();
          },
        }),
        el('select', {
          'aria-label': 'Filter by exam category',
          onChange: (ev) => {
            catFilter = ev.target.value;
            renderList();
          },
        }, [
          el('option', { value: '', text: 'All Categories', selected: catFilter === '' }),
          ...categories.map((c) => el('option', { value: c.id, text: lang === 'hi' ? c.name_hi : c.name_en, selected: catFilter === c.id })),
        ]),
      ]),
    ]),
    listEl,
  ]);
}

export async function renderTestSeriesView(ctx) {
  const { lang } = ctx.state;
  const { publishedTests, testSeries } = await fetchPublicDiscovery();
  let modeFilter = 'all';
  let searchTerm = '';
  const listWrap = el('div', { className: 'stack-md' });
  const tabsWrap = el('div', { className: 'tabs-bar' });

  const modeTabs = [
    { id: 'all', label: 'All Published' },
    { id: 'full_mock', label: 'Full-Length Mocks' },
    { id: 'sectional', label: 'Sectional' },
    { id: 'topic', label: 'Topic-Wise' },
    { id: 'speed_mini', label: 'Mini / Speed' },
    { id: 'pyq', label: 'Verified PYQs' },
  ];

  function renderTests() {
    tabsWrap.replaceChildren(
      ...modeTabs.map((m) =>
        el('button', {
          type: 'button',
          className: `btn btn-sm ${modeFilter === m.id ? 'btn-primary' : ''}`,
          text: m.label,
          onClick: () => {
            modeFilter = m.id;
            renderTests();
          },
        })
      )
    );

    const q = searchTerm.trim().toLowerCase();
    const filtered = publishedTests.filter((tst) => {
      if (modeFilter !== 'all' && tst.mode !== modeFilter) return false;
      if (q && !`${tst.title_en} ${tst.title_hi} ${tst.slug} ${tst.mode}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (publishedTests.length === 0) {
      listWrap.replaceChildren(
        el('div', { className: 'card stack-md' }, [
          el('p', { className: 'muted', text: t('emptyTests', lang) }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Custom Timed Practice', onClick: () => navigate('/custom-test') }),
        ])
      );
      return;
    }

    if (filtered.length === 0) {
      listWrap.replaceChildren(el('p', { className: 'card-pale muted', text: 'No published tests match the selected mode or search filter.' }));
      return;
    }

    listWrap.replaceChildren(
      el('div', { className: 'grid-2' }, filtered.map((tst) =>
        el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('span', { className: 'badge badge-blue', text: tst.mode.replace('_', ' ') }),
            el('span', { className: 'small muted', text: `${tst.duration_min} min` }),
          ]),
          el('h3', { text: lang === 'hi' ? tst.title_hi : tst.title_en }),
          el('p', { className: 'small muted', text: `${tst.total_questions} Questions • ${formatMarkingScheme(tst.positive_num, tst.positive_den, tst.negative_num, tst.negative_den)}` }),
          el('div', { className: 'flex-row' }, [
            el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Instructions & Start', onClick: () => navigate(`/test/${tst.slug}`) }),
            tst.is_ranked_eligible
              ? el('button', { type: 'button', className: 'btn btn-sm', text: 'Rankings', onClick: () => navigate(`/leaderboard/${tst.test_version_id}`) })
              : null,
          ]),
        ])
      ))
    );
  }

  renderTests();

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'space-between' }, [
      el('div', { className: 'stack-sm' }, [
        el('h1', { text: t('navSeries', lang) }),
        el('p', { className: 'muted', text: 'Published, human-reviewed practice papers with server-validated timers and rational scoring.' }),
      ]),
      el('input', {
        type: 'search',
        style: { maxWidth: '280px' },
        placeholder: 'Search mock tests...',
        'aria-label': 'Search mock tests',
        onInput: (e) => {
          searchTerm = e.target.value;
          renderTests();
        },
      }),
    ]),
    tabsWrap,
    testSeries.length > 0
      ? el('div', { className: 'grid-2' }, testSeries.map((s) =>
          el('article', { className: 'card-pale stack-sm' }, [
            el('h3', { text: lang === 'hi' ? s.title_hi : s.title_en }),
            el('p', { className: 'small muted', text: lang === 'hi' ? s.description_hi : s.description_en }),
          ])
        ))
      : null,
    listWrap,
  ]);
}

export async function renderMockDetailView(ctx, routeInfo) {
  const { lang, user } = ctx.state;
  const slug = routeInfo.param;
  const test = await fetchPublishedTestDetail(slug);

  if (!test) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Published Test Not Found' }),
      el('p', { className: 'muted', text: t('emptyTests', lang) }),
      el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Browse Test Series', onClick: () => navigate('/test-series') }),
    ]);
  }

  updateRouteSeo({
    title: `${test.title_en} | Mock Setu`,
    description: `${test.total_questions} questions, ${test.duration_min} min, ${formatMarkingScheme(test.positive_num, test.positive_den, test.negative_num, test.negative_den)}.`,
    pathname: `/test/${test.slug}`,
  });

  const cfg = getPublicConfig();
  const shareUrl = `${cfg.siteUrl || globalThis.location?.origin || ''}/test/${test.slug}`;
  const qrCanvas = el('canvas', { style: { display: 'none', border: '1px solid var(--border)', borderRadius: '8px' } });

  let consent = false;
  let learningMode = false;
  const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });
  const startBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary',
    disabled: true,
    text: user ? 'Start Official-Style Attempt' : 'Start as Guest (Rate-Limited)',
    onClick: async () => {
      startBtn.disabled = true;
      errBox.style.display = 'none';
      try {
        const client = getSupabaseClient();
        const guestToken = user ? null : await ensureGuestToken();
        const { data, error } = await client.rpc('start_attempt', {
          p_test_slug: test.slug,
          p_mode: learningMode ? 'untimed_learning' : test.mode,
          p_custom_config: null,
          p_guest_token: guestToken,
        });
        if (error) throw error;
        navigate(`/attempt/${data.attempt.id}`);
      } catch (err) {
        errBox.style.display = 'block';
        errBox.textContent = err.message || 'Could not start attempt';
        startBtn.disabled = !consent;
      }
    },
  });

  return el('div', { className: 'card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('div', { className: 'flex-row' }, [
        el('span', { className: 'badge badge-blue', text: test.mode.replace('_', ' ') }),
        el('span', { className: 'badge', text: `v${test.current_version}` }),
      ]),
      el('div', { className: 'flex-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Copy Link',
          onClick: async () => {
            await navigator.clipboard?.writeText(shareUrl).catch(() => {});
            showToast('Test link copied');
          },
        }),
        el('a', {
          className: 'btn btn-sm',
          href: `https://wa.me/?text=${encodeURIComponent(`Practice ${test.title_en} on Mock Setu: ${shareUrl}`)}`,
          target: '_blank',
          rel: 'noopener noreferrer',
          text: 'WhatsApp Share',
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Show QR',
          onClick: async () => {
            await QRCode.toCanvas(qrCanvas, shareUrl, { width: 150, margin: 1 });
            qrCanvas.style.display = qrCanvas.style.display === 'none' ? 'block' : 'none';
          },
        }),
      ]),
    ]),
    qrCanvas,
    el('h1', { text: lang === 'hi' ? test.title_hi : test.title_en }),
    el('div', { className: 'grid-4' }, [
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Questions' }), el('strong', { text: String(test.total_questions) })]),
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Duration' }), el('strong', { text: `${test.duration_min} min` })]),
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Marking' }), el('strong', { text: formatMarkingScheme(test.positive_num, test.positive_den, test.negative_num, test.negative_den) })]),
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Answered + Marked' }), el('strong', { text: test.answered_marked_counts_as_attempted ? 'Counts as attempted' : 'Excluded' })]),
    ]),
    el('div', { className: 'table-wrap' }, [
      el('table', {}, [
        el('thead', {}, el('tr', {}, [el('th', { text: 'Section' }), el('th', { text: 'Questions' }), el('th', { text: 'Language Policy' })])),
        el('tbody', {}, test.sections.map((s) =>
          el('tr', {}, [
            el('td', { text: lang === 'hi' ? s.title_hi : s.title_en }),
            el('td', { text: String(s.required_count) }),
            el('td', { text: s.language_policy }),
          ])
        )),
      ]),
    ]),
    el('div', { className: 'card-pale stack-sm' }, [
      el('h2', { text: 'Instructions' }),
      el('p', { text: (lang === 'hi' ? test.instructions_hi : test.instructions_en) || t('disclaimerText', lang) }),
      el('p', { className: 'small muted', text: 'Server timer enforces deadlines. Responses sync automatically; unsaved draft selections remain staged until you click Save & Next or Mark for Review & Next.' }),
      !user
        ? el('p', { className: 'small muted', text: 'Guest Mode: You can start without logging in. Guest scores are verified on the server, but excluded from ranked leaderboards.' })
        : null,
    ]),
    el('label', { className: 'checkbox-row small' }, [
      el('input', { type: 'checkbox', onChange: (e) => { learningMode = e.target.checked; } }),
      el('span', { text: 'Untimed Learning Mode (practice without countdown; excluded from ranked cohort)' }),
    ]),
    el('label', { className: 'checkbox-row' }, [
      el('input', {
        type: 'checkbox',
        id: 'mock-consent-checkbox',
        onChange: (e) => {
          consent = e.target.checked;
          startBtn.disabled = !consent;
        },
      }),
      el('strong', { text: 'I have read the instructions and independent practice disclaimer.' }),
    ]),
    errBox,
    el('div', { className: 'flex-row' }, [
      startBtn,
      test.is_ranked_eligible
        ? el('button', { type: 'button', className: 'btn', text: 'View Leaderboard', onClick: () => navigate(`/leaderboard/${test.test_version_id}`) })
        : null,
    ]),
  ]);
}

export async function renderCustomPracticeView(ctx, routeInfo = { query: {} }) {
  const { lang, user } = ctx.state;
  const subjects = await fetchSubjects();
  const q = routeInfo?.query || {};
  const initPools = q.pools ? String(q.pools).split(',').filter(Boolean) : subjects.slice(0, 2).map((s) => s.id);
  const chosenPools = new Set(initPools);
  let count = Math.min(100, Math.max(1, Number(q.count) || 15));
  let durationMin = q.dur !== undefined ? Math.max(0, Number(q.dur) || 0) : 15;
  let difficulty = ['all', 'easy', 'medium', 'hard'].includes(q.diff) ? q.diff : 'all';
  let topicFilter = q.topic ? String(q.topic).trim().toLowerCase() : '';
  let negOption = ['1/3', '1/4', '1/2', '0'].includes(q.neg) ? q.neg : '1/3';
  const cfg = getPublicConfig();
  const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });

  function buildCustomShareUrl() {
    const base = `${cfg.siteUrl || globalThis.location?.origin || ''}/custom-test`;
    const params = new URLSearchParams({
      pools: Array.from(chosenPools).join(','),
      count: String(count),
      dur: String(durationMin),
      diff: difficulty,
      neg: negOption,
      ...(topicFilter ? { topic: topicFilter } : {}),
    });
    return `${base}?${params.toString()}`;
  }

  return el('div', { className: 'card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('h1', { text: 'Custom & Shareable Practice Builder' }),
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        text: 'Copy Shareable Config Link',
        onClick: async () => {
          const link = buildCustomShareUrl();
          await navigator.clipboard?.writeText(link).catch(() => {});
          showToast('Shareable custom test link copied');
        },
      }),
    ]),
    el('p', { className: 'muted', text: 'Generates a fresh, deduplicated set from published questions only. Custom sets are excluded from fixed-paper leaderboards.' }),
    el('div', { className: 'flex-row' }, subjects.map((s) =>
      el('label', { className: 'checkbox-row small card-pale', style: { padding: '6px 12px' } }, [
        el('input', {
          type: 'checkbox',
          checked: chosenPools.has(s.id),
          onChange: (e) => {
            if (e.target.checked) chosenPools.add(s.id);
            else chosenPools.delete(s.id);
          },
        }),
        el('span', { text: lang === 'hi' ? s.name_hi : s.name_en }),
      ])
    )),
    el('div', { className: 'form-grid' }, [
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Questions (1–100)' }),
        el('input', { type: 'number', min: 1, max: 100, value: count, onInput: (e) => { count = Number(e.target.value) || 15; } }),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Duration (min, 0 = untimed)' }),
        el('input', { type: 'number', min: 0, max: 180, value: durationMin, onInput: (e) => { durationMin = Number(e.target.value); } }),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Difficulty' }),
        el('select', { onChange: (e) => { difficulty = e.target.value; } }, [
          el('option', { value: 'all', text: 'All', selected: difficulty === 'all' }),
          el('option', { value: 'easy', text: 'Easy', selected: difficulty === 'easy' }),
          el('option', { value: 'medium', text: 'Medium', selected: difficulty === 'medium' }),
          el('option', { value: 'hard', text: 'Hard', selected: difficulty === 'hard' }),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Topic Focus (Optional)' }),
        el('input', { type: 'text', value: topicFilter, placeholder: 'e.g. percentage, number_series', onInput: (e) => { topicFilter = e.target.value.trim().toLowerCase(); } }),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Marking' }),
        el('select', { onChange: (e) => { negOption = e.target.value; } }, [
          el('option', { value: '1/3', text: '+1 / -1/3', selected: negOption === '1/3' }),
          el('option', { value: '1/4', text: '+1 / -1/4', selected: negOption === '1/4' }),
          el('option', { value: '1/2', text: '+2 / -1/2', selected: negOption === '1/2' }),
          el('option', { value: '0', text: '+1 / No negative', selected: negOption === '0' }),
        ]),
      ]),
    ]),
    errBox,
    el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Generate & Start Practice',
      onClick: async () => {
        errBox.style.display = 'none';
        if (chosenPools.size === 0) {
          errBox.style.display = 'block';
          errBox.textContent = 'Select at least one subject.';
          return;
        }
        const schemes = {
          '1/3': { pos: 1, negNum: 1, negDen: 3 },
          '1/4': { pos: 1, negNum: 1, negDen: 4 },
          '1/2': { pos: 2, negNum: 1, negDen: 2 },
          '0': { pos: 1, negNum: 0, negDen: 1 },
        };
        const sc = schemes[negOption];
        try {
          const client = getSupabaseClient();
          const guestToken = user ? null : await ensureGuestToken();
          const { data, error } = await client.rpc('start_attempt', {
            p_test_slug: null,
            p_mode: durationMin === 0 ? 'untimed_learning' : 'custom_shared',
            p_custom_config: {
              title: topicFilter ? `Topic Practice: ${topicFilter} (${count} Qs)` : `Custom Practice (${count} Qs)`,
              subjectPools: Array.from(chosenPools),
              count,
              durationMin,
              difficulty,
              topic: topicFilter || null,
              positiveNum: sc.pos,
              negativeNum: sc.negNum,
              negativeDen: sc.negDen,
            },
            p_guest_token: guestToken,
          });
          if (error) throw error;
          navigate(`/attempt/${data.attempt.id}`);
        } catch (err) {
          errBox.style.display = 'block';
          errBox.textContent = err.message;
        }
      },
    }),
  ]);
}

export async function renderResourceLibraryView(ctx, kind) {
  const { lang } = ctx.state;
  const isStudyHub = ['notes', 'chapter_notes', 'formula', 'syllabus', 'practice_instructions', 'article'].includes(kind);
  let activeKind = kind;
  let search = '';
  let subjectFilter = '';

  const [items, subjects] = await Promise.all([
    isStudyHub
      ? Promise.all([
          fetchPublishedResources('notes'),
          fetchPublishedResources('chapter_notes'),
          fetchPublishedResources('formula'),
          fetchPublishedResources('syllabus'),
          fetchPublishedResources('practice_instructions'),
          fetchPublishedResources('article'),
        ]).then((groups) => groups.flat())
      : fetchPublishedResources(kind),
    fetchSubjects(),
  ]);

  const titles = {
    pyq: 'Verified Previous-Year Papers (PYQ Library)',
    notes: 'Study Material, Formulas & Exam Syllabus',
    formula: 'Formulas & Quick Revision Sheets',
    syllabus: 'Exam Syllabus & Subject Blueprints',
    current_affairs: 'Current Affairs (Verified Sources)',
  };

  const emptyMsgs = {
    pyq: t('emptyPyqs', lang),
    notes: t('emptyStudy', lang),
    formula: t('emptyStudy', lang),
    syllabus: t('emptyStudy', lang),
    current_affairs: t('emptyCa', lang),
  };

  const listWrap = el('div', { className: 'stack-md' });
  const tabsWrap = el('div', { className: 'tabs-bar' });

  function renderResources() {
    if (isStudyHub) {
      tabsWrap.replaceChildren(
        ...[
          { id: 'notes', label: 'Study Notes' },
          { id: 'chapter_notes', label: 'Chapter PDFs' },
          { id: 'formula', label: 'Formula Sheets' },
          { id: 'syllabus', label: 'Exam Syllabus' },
          { id: 'practice_instructions', label: 'Practice Guides' },
          { id: 'article', label: 'Strategy Articles' },
        ].map((tb) =>
          el('button', {
            type: 'button',
            className: `btn btn-sm ${activeKind === tb.id ? 'btn-primary' : ''}`,
            text: tb.label,
            onClick: () => {
              activeKind = tb.id;
              renderResources();
            },
          })
        )
      );
    }

    const q = search.trim().toLowerCase();
    const filtered = items.filter((r) => {
      if (isStudyHub && r.kind !== activeKind) return false;
      if (subjectFilter && r.subject_id !== subjectFilter) return false;
      if (q && !`${r.title_en} ${r.title_hi} ${r.summary_en} ${r.topic_slug || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      listWrap.replaceChildren(el('p', { className: 'notice-banner', text: emptyMsgs[activeKind] || t('emptyStudy', lang) }));
      return;
    }

    listWrap.replaceChildren(
      el('div', { className: 'grid-2' }, filtered.map((r) => {
        const title = lang === 'hi' && r.title_hi ? r.title_hi : r.title_en;
        const summary = lang === 'hi' && r.summary_hi ? r.summary_hi : r.summary_en;
        const body = lang === 'hi' && r.body_hi ? r.body_hi : r.body_en;
        const cleanUrl = sanitizeHttpUrl(r.source_url);
        return el('article', { className: 'card-pale stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('div', { className: 'flex-row' }, [
              el('span', { className: 'badge badge-blue', text: r.kind.replace('_', ' ') }),
              r.subject_id ? el('span', { className: 'badge', text: r.subject_id }) : null,
            ]),
            r.fact_checked_at ? el('span', { className: 'small muted', text: `Fact-checked: ${r.fact_checked_at}` }) : null,
          ]),
          el('h3', { text: title }),
          summary ? el('p', { className: 'small muted', text: summary }) : null,
          body
            ? el('details', {}, [
                el('summary', { className: 'small', style: { cursor: 'pointer', fontWeight: 600 }, text: 'Read full notes' }),
                el('div', { className: 'small', style: { marginTop: '8px', whiteSpace: 'pre-wrap' } }, renderMathSafeText(body)),
              ])
            : null,
          cleanUrl
            ? el('a', { href: cleanUrl, target: '_blank', rel: 'noopener noreferrer', text: `${r.source_title || 'Official Reference'} ↗` })
            : null,
          r.attachment_url && sanitizeHttpUrl(r.attachment_url)
            ? el('div', { className: 'stack-sm' }, [
                r.attachment_mime && r.attachment_mime.startsWith('image/')
                  ? el('img', { src: sanitizeHttpUrl(r.attachment_url), alt: r.attachment_name || title, style: { maxHeight: '200px', maxWidth: '100%', borderRadius: '8px' } })
                  : el('a', { className: 'btn btn-sm', href: sanitizeHttpUrl(r.attachment_url), target: '_blank', rel: 'noopener noreferrer', text: `Download ${r.attachment_name || 'Attachment (PDF)'} ↗` }),
              ])
            : null,
        ]);
      }))
    );
  }

  renderResources();

  return el('div', { className: 'card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('h1', { text: titles[kind] || 'Resources' }),
      el('div', { className: 'flex-row' }, [
        el('input', {
          type: 'search',
          style: { maxWidth: '220px' },
          placeholder: 'Search library...',
          onInput: (e) => {
            search = e.target.value;
            renderResources();
          },
        }),
        el('select', {
          onChange: (e) => {
            subjectFilter = e.target.value;
            renderResources();
          },
        }, [
          el('option', { value: '', text: 'All Subjects' }),
          ...subjects.map((s) => el('option', { value: s.id, text: lang === 'hi' ? s.name_hi : s.name_en })),
        ]),
      ]),
    ]),
    isStudyHub ? tabsWrap : null,
    listWrap,
  ]);
}

export async function renderDailyPracticeView(ctx) {
  const { lang, user } = ctx.state;
  const today = new Date().toISOString().slice(0, 10);
  const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });

  return el('div', { className: 'card stack-md' }, [
    el('span', { className: 'badge badge-blue', text: `Daily Quiz • ${today}` }),
    el('h1', { text: lang === 'hi' ? 'दैनिक अभ्यास क्विज़ (10 प्रश्न)' : 'Daily Practice Quiz (10 Questions)' }),
    el('p', { className: 'muted', text: 'Quick 10-question practice generated from published questions across Reasoning, Quant, and General Awareness.' }),
    errBox,
    el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Start Daily Practice (10 Qs / 10 min)',
      onClick: async () => {
        try {
          const client = getSupabaseClient();
          const guestToken = user ? null : await ensureGuestToken();
          const { data, error } = await client.rpc('start_attempt', {
            p_test_slug: null,
            p_mode: 'daily_practice',
            p_custom_config: {
              title: `Daily Practice (${today})`,
              subjectPools: ['quant', 'reasoning', 'ga'],
              count: 10,
              durationMin: 10,
              positiveNum: 1,
              negativeNum: 1,
              negativeDen: 3,
            },
            p_guest_token: guestToken,
          });
          if (error) throw error;
          navigate(`/attempt/${data.attempt.id}`);
        } catch (err) {
          errBox.style.display = 'block';
          errBox.textContent = err.message;
        }
      },
    }),
  ]);
}
