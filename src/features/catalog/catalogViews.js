/**
 * Public Discovery, Exam Landing Pages, Test Series, Published Mock Detail (with Share/QR),
 * Custom Test Builder, Daily Practice, PYQ Library, Study Material, and Current Affairs.
 */
import QRCode from 'qrcode';
import { el } from '../../lib/dom.js';
import { formatMarkingScheme } from '../../lib/fraction.js';
import { navigate, updateRouteSeo } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { getPublicConfig } from '../../lib/config.js';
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

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'stack-sm' }, [
      el('h1', { text: t('navSeries', lang) }),
      el('p', { className: 'muted', text: 'Published, human-reviewed practice papers with server-validated timers and scoring.' }),
    ]),
    testSeries.length > 0
      ? el('div', { className: 'grid-2' }, testSeries.map((s) =>
          el('article', { className: 'card-pale stack-sm' }, [
            el('h3', { text: lang === 'hi' ? s.title_hi : s.title_en }),
            el('p', { className: 'small muted', text: lang === 'hi' ? s.description_hi : s.description_en }),
          ])
        ))
      : null,
    publishedTests.length === 0
      ? el('div', { className: 'card stack-md' }, [
          el('p', { className: 'muted', text: t('emptyTests', lang) }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Custom Timed Practice', onClick: () => navigate('/custom-test') }),
        ])
      : el('div', { className: 'grid-2' }, publishedTests.map((tst) =>
          el('article', { className: 'card stack-sm' }, [
            el('div', { className: 'space-between' }, [
              el('span', { className: 'badge badge-blue', text: tst.mode.replace('_', ' ') }),
              el('span', { className: 'small muted', text: `${tst.duration_min} min` }),
            ]),
            el('h3', { text: lang === 'hi' ? tst.title_hi : tst.title_en }),
            el('p', { className: 'small muted', text: `${tst.total_questions} Questions • ${formatMarkingScheme(tst.positive_num, tst.positive_den, tst.negative_num, tst.negative_den)}` }),
            el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Instructions & Start', onClick: () => navigate(`/test/${tst.slug}`) }),
          ])
        )),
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
              title: `Custom Practice (${count} Qs)`,
              subjectPools: Array.from(chosenPools),
              count,
              durationMin,
              difficulty,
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
  const items = await fetchPublishedResources(kind);
  const titles = {
    pyq: 'Verified Previous-Year Papers (PYQ Library)',
    notes: 'Study Material & Revision Notes',
    current_affairs: 'Current Affairs (Verified Sources)',
  };

  const emptyMsgs = {
    pyq: t('emptyPyqs', lang),
    notes: t('emptyStudy', lang),
    current_affairs: t('emptyCa', lang),
  };

  return el('div', { className: 'card stack-md' }, [
    el('h1', { text: titles[kind] || 'Resources' }),
    items.length === 0
      ? el('p', { className: 'notice-banner', text: emptyMsgs[kind] || t('emptyStudy', lang) })
      : el('div', { className: 'grid-2' }, items.map((r) =>
          el('article', { className: 'card-pale stack-sm' }, [
            el('div', { className: 'space-between' }, [
              el('span', { className: 'badge badge-blue', text: r.kind }),
              r.fact_checked_at ? el('span', { className: 'small muted', text: `Fact-checked: ${r.fact_checked_at}` }) : null,
            ]),
            el('h3', { text: lang === 'hi' && r.title_hi ? r.title_hi : r.title_en }),
            el('p', { className: 'small muted', text: lang === 'hi' && r.summary_hi ? r.summary_hi : r.summary_en }),
            r.source_url
              ? el('a', { href: r.source_url, target: '_blank', rel: 'noopener noreferrer', text: `${r.source_title || 'Official Reference'} ↗` })
              : null,
          ])
        )),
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
