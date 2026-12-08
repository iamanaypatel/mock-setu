/**
 * Public Discovery, Comprehensive Exam Landing Pages, Test Series, Topic Explorer,
 * Published Mock Detail (with Share/QR), Smart Custom Test Builder, Daily/Weekly Quizzes,
 * Verified PYQ Library, Bilingual Study Material, and Current Affairs Hub.
 */
import QRCode from 'qrcode';
import { el, renderMathSafeText } from '../../lib/dom.js';
import { formatMarkingScheme, formatRationalDisplay } from '../../lib/fraction.js';
import { EXAM_PATTERNS, getSubjectPoolsForExam } from '../../lib/examPatterns.js';
import { navigate, updateRouteSeo } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { getPublicConfig } from '../../lib/config.js';
import { ALLOWED_DIFFICULTIES, sanitizeHttpUrl } from '../../lib/validation.js';
import { t } from '../../i18n/strings.js';
import { ensureGuestToken } from '../auth/authService.js';
import { showToast } from '../../components/shell.js';
import {
  countCustomPracticePool,
  fetchPublicDiscovery,
  fetchPublishedResources,
  fetchPublishedTestDetail,
  fetchStudentExamActivitySafe,
  fetchSubjectPoolCountsSafe,
  fetchSubjects,
  fetchTopicsSafe,
} from './catalogApi.js';

export async function renderExamsLandingView(ctx, routeInfo) {
  const { lang, user } = ctx.state;
  const { categories, exams, publishedTests } = await fetchPublicDiscovery();
  const slugParam = routeInfo.param;
  const patternById = new Map(EXAM_PATTERNS.map((p) => [p.id, p]));

  if (slugParam) {
    const dbExam = exams.find((e) => e.slug === slugParam || e.id === slugParam);
    const patExam = EXAM_PATTERNS.find((p) => p.slug === slugParam || p.id === slugParam);
    if (!dbExam && !patExam) {
      return el('div', { className: 'card stack-md' }, [
        el('h1', { text: 'Exam Track Not Found' }),
        el('p', { className: 'muted', text: t('emptyTests', lang) }),
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'All Exams', onClick: () => navigate('/exams') }),
      ]);
    }

    const exId = dbExam?.id || patExam.id;
    const titleEn = dbExam?.title_en || patExam.title_en;
    const titleHi = dbExam?.title_hi || patExam?.title_hi || titleEn;
    const stage = dbExam?.stage || patExam?.stage || 'Stage I';
    const ver = (dbExam?.exam_versions || []).find((v) => v.is_active) || dbExam?.exam_versions?.[0];
    const pat = patExam || patternById.get(exId);

    updateRouteSeo({
      title: `${titleEn} Exam Pattern, Mock Tests & PYQs | Mock Setu`,
      description: `Verified pattern reference, full mocks, sectional drills, topic tests, and study notes for ${titleEn} (${stage}).`,
      pathname: `/exams/${dbExam?.slug || pat.slug}`,
    });

    const examTests = publishedTests.filter((tst) => tst.exam_id === exId);
    const examPools = getSubjectPoolsForExam(exId);
    const [allRes, myAttempts] = await Promise.all([
      fetchPublishedResources().catch(() => []),
      fetchStudentExamActivitySafe(user?.id),
    ]);
    const pyqs = allRes.filter((r) => r.kind === 'pyq' && (!r.exam_id || r.exam_id === exId));
    const studyKinds = new Set(['notes', 'chapter_notes', 'formula', 'syllabus']);
    const studyNotes = allRes.filter((r) => studyKinds.has(r.kind) && (!r.exam_id || r.exam_id === exId));
    let poolCounts = {};
    let mappedExamCount = 0;
    let subjectPoolTotal = 0;

    const verStatus = ver?.verification_status || pat?.verificationStatus || 'practice_draft';
    const verBadgeClass = verStatus === 'verified' ? 'badge-green' : 'badge-warn';
    const verBadgeText = verStatus === 'verified'
      ? 'Verified Official Pattern'
      : verStatus === 'needs_reverification'
        ? 'Cycle Notification Needs Reverification'
        : 'Original Practice Pattern (Draft Reference)';

    const distRows = (Array.isArray(ver?.section_counts) && ver.section_counts.length ? ver.section_counts : pat?.subjectDistribution || []);
    const officialUrl = sanitizeHttpUrl(ver?.official_notification_url || ver?.source_url || pat?.officialPortalUrl);

    let activeTab = 'overview';
    const tabTabsBar = el('div', { className: 'tabs-bar' });
    const tabPanel = el('div', { className: 'stack-md' });

    const tabDefs = [
      { id: 'overview', label: 'Pattern & Syllabus' },
      { id: 'full_mock', label: `Full Mocks (${examTests.filter((x) => x.mode === 'full_mock').length})` },
      { id: 'sectional', label: `Sectional (${examTests.filter((x) => x.mode === 'sectional').length})` },
      { id: 'topic', label: `Topic Tests (${examTests.filter((x) => x.mode === 'topic').length})` },
      { id: 'pyq', label: `PYQs (${pyqs.length})` },
      { id: 'study', label: `Study & Formulas (${studyNotes.length})` },
      ...(user ? [{ id: 'attempts', label: `My Attempts (${myAttempts.length})` }] : []),
    ];

    function renderTestList(items, emptyMsg) {
      if (!items.length) {
        return el('div', { className: 'card-pale stack-sm' }, [
          el('p', { className: 'muted small', text: emptyMsg, style: { margin: 0 } }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            text: 'Launch Custom Drill for This Exam →',
            onClick: () => navigate(`/custom-test?exam=${encodeURIComponent(exId)}`),
          }),
        ]);
      }
      return el('div', { className: 'grid-2' }, items.map((tst) =>
        el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('span', { className: 'badge badge-blue', text: tst.mode.replace('_', ' ') }),
            el('span', { className: 'small muted', text: `${tst.duration_min} min` }),
          ]),
          el('h3', { text: lang === 'hi' ? tst.title_hi : tst.title_en }),
          el('p', { className: 'small muted', text: `${tst.total_questions} Qs • ${formatMarkingScheme(tst.positive_num, tst.positive_den, tst.negative_num, tst.negative_den)}` }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Test & Start', onClick: () => navigate(`/test/${tst.slug}`) }),
        ])
      ));
    }

    function drawTab() {
      tabTabsBar.replaceChildren(
        ...tabDefs.map((tb) =>
          el('button', {
            type: 'button',
            className: `btn btn-sm ${activeTab === tb.id ? 'btn-primary' : ''}`,
            text: tb.label,
            onClick: () => { activeTab = tb.id; drawTab(); },
          })
        )
      );

      if (activeTab === 'overview') {
        tabPanel.replaceChildren(
          el('div', { className: 'grid-auto' }, [
            el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Conducting Body' }), el('strong', { text: ver?.conducting_org || pat?.conductingOrg || 'Independent Practice' })]),
            el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Questions / Marks' }), el('strong', { text: `${ver?.total_questions || pat?.totalQuestions || '—'} Qs / ${ver?.total_marks || pat?.totalMarks || '—'} Marks` })]),
            el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Duration & Timing' }), el('strong', { text: `${ver?.duration_min || pat?.durationMin || 60} min${(ver?.sectional_timing ?? pat?.sectionalTiming) ? ' (Sectional)' : ''}` })]),
            el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Marking Rule' }), el('strong', { text: `+${pat?.positiveMarks || ver?.positive_num || 1} / -${pat?.negativeMarks ?? (ver ? `${ver.negative_num}/${ver.negative_den}` : '0')}` })]),
            el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Published Practice Qs' }), el('strong', { text: `${mappedExamCount > 0 ? mappedExamCount : subjectPoolTotal} Qs${mappedExamCount > 0 ? ' (Linked)' : subjectPoolTotal > 0 ? ' (Subject Pool)' : ''}` })]),
          ]),
          distRows.length
            ? el('div', { className: 'table-wrap' }, [
                el('table', {}, [
                  el('thead', {}, el('tr', {}, [el('th', { text: 'Section / Subject' }), el('th', { text: 'Exam Pattern Qs' }), el('th', { text: 'Max Marks' }), el('th', { text: 'Published Bank Qs' })])),
                  el('tbody', {}, distRows.map((d) =>
                    el('tr', {}, [
                      el('td', { text: d.label || d.subject_id }),
                      el('td', { text: String(d.questions ?? d.required_count ?? '—') }),
                      el('td', { text: String(d.marks ?? '—') }),
                      el('td', { text: `${Number(poolCounts?.[d.subject_id] || 0)} Qs` }),
                    ])
                  )),
                ]),
              ])
            : el('p', { className: 'small muted', text: 'Subject blueprint distribution will appear once verified.' }),
          el('div', { className: 'card-pale small muted' }, [
            el('div', { text: `Language Policy: ${ver?.language_policy || pat?.languagePolicy || 'bilingual'} • Recruitment Cycle: ${ver?.effective_cycle || pat?.recruitmentCycle || 'Verify before exam'} • Last Verified: ${ver?.last_verified_date || pat?.lastVerifiedDate || 'Pending editorial verification'}` }),
          ])
        );
      } else if (activeTab === 'full_mock') {
        tabPanel.replaceChildren(renderTestList(examTests.filter((x) => x.mode === 'full_mock'), 'No full-length mocks published for this exam yet. Reviewers publish full mocks from /admin after verifying all sections.'));
      } else if (activeTab === 'sectional') {
        tabPanel.replaceChildren(renderTestList(examTests.filter((x) => x.mode === 'sectional'), 'No sectional speed tests published for this exam yet.'));
      } else if (activeTab === 'topic') {
        tabPanel.replaceChildren(renderTestList(examTests.filter((x) => x.mode === 'topic'), 'No topic-wise tests published for this exam yet. Use Custom Drill to target specific topics.'));
      } else if (activeTab === 'pyq') {
        tabPanel.replaceChildren(
          pyqs.length
            ? el('div', { className: 'grid-2' }, pyqs.map((r) =>
                el('article', { className: 'card-pale stack-sm' }, [
                  el('div', { className: 'space-between' }, [el('span', { className: 'badge badge-blue', text: r.subject_id || 'PYQ' }), r.fact_checked_at ? el('span', { className: 'small muted', text: `Verified ${r.fact_checked_at}` }) : null]),
                  el('h3', { text: lang === 'hi' && r.title_hi ? r.title_hi : r.title_en }),
                  el('p', { className: 'small muted', text: lang === 'hi' && r.summary_hi ? r.summary_hi : r.summary_en }),
                  sanitizeHttpUrl(r.source_url) ? el('a', { href: sanitizeHttpUrl(r.source_url), target: '_blank', rel: 'noopener noreferrer', text: `${r.source_title || 'Official Source'} ↗` }) : null,
                ])
              ))
            : el('div', { className: 'card-pale muted', text: 'No verified PYQ resources linked to this exam yet.' })
        );
      } else if (activeTab === 'study') {
        tabPanel.replaceChildren(
          studyNotes.length
            ? el('div', { className: 'grid-2' }, studyNotes.map((r) =>
                el('article', { className: 'card-pale stack-sm' }, [
                  el('span', { className: 'badge badge-blue', text: r.kind.replace('_', ' ') }),
                  el('h3', { text: lang === 'hi' && r.title_hi ? r.title_hi : r.title_en }),
                  el('p', { className: 'small muted', text: lang === 'hi' && r.summary_hi ? r.summary_hi : r.summary_en }),
                ])
              ))
            : el('div', { className: 'card-pale muted', text: 'No exam-specific study notes published yet.' })
        );
      } else if (activeTab === 'attempts') {
        const unfinished = myAttempts.filter((a) => a.status === 'in_progress');
        tabPanel.replaceChildren(
          myAttempts.length
            ? el('div', { className: 'stack-sm' }, [
                ...unfinished.map((a) =>
                  el('div', { className: 'notice-banner warn space-between' }, [
                    el('span', { text: `In Progress: ${a.title_snapshot}` }),
                    el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Resume', onClick: () => navigate(`/attempt/${a.id}`) }),
                  ])
                ),
                el('div', { className: 'table-wrap' }, [
                  el('table', {}, [
                    el('thead', {}, el('tr', {}, [el('th', { text: 'Test' }), el('th', { text: 'Mode' }), el('th', { text: 'Status' }), el('th', { text: 'Action' })])),
                    el('tbody', {}, myAttempts.map((a) =>
                      el('tr', {}, [
                        el('td', { text: a.title_snapshot }),
                        el('td', { className: 'small', text: a.mode }),
                        el('td', { className: 'small', text: a.status }),
                        el('td', {}, el('button', {
                          type: 'button', className: 'btn btn-sm',
                          text: a.status === 'in_progress' ? 'Resume' : 'Review',
                          onClick: () => navigate(a.status === 'in_progress' ? `/attempt/${a.id}` : `/results/${a.id}`),
                        })),
                      ])
                    )),
                  ]),
                ]),
              ])
            : el('p', { className: 'card-pale muted', text: 'No attempts started yet.' })
        );
      }
    }

    drawTab();
    const customPracticeBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary btn-sm',
      text: 'Custom Exam Practice',
      onClick: () => navigate(`/custom-test?${mappedExamCount > 0 ? `exam=${encodeURIComponent(exId)}&` : ''}pools=${encodeURIComponent(examPools.join(','))}`),
    });

    void Promise.all([
      countCustomPracticePool({ examId: exId }),
      fetchSubjectPoolCountsSafe(examPools).catch(() => ({})),
    ]).then(([mappedRes, pCounts]) => {
      mappedExamCount = Number(mappedRes?.available_count || 0);
      poolCounts = pCounts || {};
      subjectPoolTotal = examPools.reduce((sum, p) => sum + Number(poolCounts?.[p] || 0), 0);
      if (mappedExamCount > 0) {
        customPracticeBtn.textContent = `Custom Exam Practice (${mappedExamCount} Qs)`;
      }
      if (activeTab === 'overview') drawTab();
    }).catch(() => {});

    return el('div', { className: 'stack-lg' }, [
      el('section', { className: 'card stack-md' }, [
        el('div', { className: 'space-between' }, [
          el('div', { className: 'flex-row' }, [
            el('span', { className: 'badge badge-blue', text: stage }),
            el('span', { className: `badge ${verBadgeClass}`, text: verBadgeText }),
          ]),
          el('div', { className: 'flex-row' }, [
            customPracticeBtn,
            el('button', { type: 'button', className: 'btn btn-sm', text: 'All Exams', onClick: () => navigate('/exams') }),
          ]),
        ]),
        el('h1', { text: lang === 'hi' ? titleHi : titleEn }),
        (ver?.notes_en || pat?.conductingOrg)
          ? el('p', { className: 'muted', text: (lang === 'hi' ? ver?.notes_hi : ver?.notes_en) || `${pat?.conductingOrg} examination preparation hub.` })
          : null,
        officialUrl
          ? el('p', { className: 'small' }, [
              el('strong', { text: 'Conducting Authority Reference: ' }),
              el('a', { href: officialUrl, target: '_blank', rel: 'noopener noreferrer', text: `${ver?.source_title || pat?.conductingOrg || officialUrl} ↗` }),
            ])
          : el('p', { className: 'small muted', text: 'Verify latest official cycle notifications directly with the conducting authority.' }),
      ]),
      el('section', { className: 'card stack-md' }, [tabTabsBar, tabPanel]),
    ]);
  }

  let catFilter = routeInfo.query.category || '';
  let searchFilter = routeInfo.query.q || '';
  const listEl = el('div', { className: 'grid-2' });
  let subjectPoolCounts = {};

  // Merge DB published exams + candidate reference pattern catalog cleanly without fabricating published counts
  const dbExamById = new Map(exams.map((e) => [e.id, e]));
  const combinedCatalog = EXAM_PATTERNS.map((p) => {
    const live = dbExamById.get(p.id);
    return {
      ...p,
      isPublishedInDb: Boolean(live),
      slug: live?.slug || p.slug,
      title_en: live?.title_en || p.title_en,
      title_hi: live?.title_hi || p.title_hi,
      publishedCount: publishedTests.filter((tItem) => tItem.exam_id === p.id).length,
    };
  });
  exams.forEach((ex) => {
    if (!patternById.has(ex.id)) {
      combinedCatalog.push({
        id: ex.id,
        slug: ex.slug,
        categoryId: ex.category_id,
        title_en: ex.title_en,
        title_hi: ex.title_hi,
        stage: ex.stage,
        totalQuestions: '—',
        totalMarks: '—',
        durationMin: '—',
        verificationStatus: 'practice_draft',
        isPublishedInDb: true,
        publishedCount: publishedTests.filter((tItem) => tItem.exam_id === ex.id).length,
      });
    }
  });

  function renderList() {
    const q = searchFilter.trim().toLowerCase();
    const filtered = combinedCatalog.filter((e) =>
      (!catFilter || e.categoryId === catFilter) &&
      (!q || `${e.title_en} ${e.title_hi} ${e.stage} ${e.id} ${e.conductingOrg || ''}`.toLowerCase().includes(q))
    );
    if (filtered.length === 0) {
      listEl.replaceChildren(el('div', { className: 'card-pale muted', text: t('emptyTests', lang) }));
      return;
    }
    listEl.replaceChildren(
      ...filtered.map((ex) => {
        const pools = getSubjectPoolsForExam(ex.id);
        const poolTotal = pools.reduce((sum, p) => sum + Number(subjectPoolCounts?.[p] || 0), 0);
        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('div', { className: 'flex-row' }, [
              el('span', { className: 'badge', text: ex.stage }),
              ex.priority ? el('span', { className: 'badge badge-blue', text: 'Priority Track' }) : null,
            ]),
            el('span', {
              className: ex.publishedCount > 0 ? 'badge badge-green' : poolTotal > 0 ? 'badge badge-blue' : 'badge badge-warn',
              text: ex.publishedCount > 0
                ? `${ex.publishedCount} Published Tests`
                : poolTotal > 0
                  ? `${poolTotal} Practice Qs Ready`
                  : 'Pattern Reference',
            }),
          ]),
          el('h3', { text: lang === 'hi' ? ex.title_hi : ex.title_en }),
          el('p', {
            className: 'small muted',
            text: `${ex.totalQuestions} Qs • ${ex.totalMarks} Marks • ${ex.durationMin} min${ex.conductingOrg ? ` • ${ex.conductingOrg}` : ''}`,
          }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Exam & Pattern Hub →', onClick: () => navigate(`/exams/${ex.slug}`) }),
        ]);
      })
    );
  }
  renderList();
  void fetchSubjectPoolCountsSafe().then((counts) => {
    subjectPoolCounts = counts || {};
    renderList();
  }).catch(() => {});

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card-pale stack-md' }, [
      el('h1', { text: t('navExams', lang) }),
      el('p', { className: 'muted small', text: 'Explore verified pattern blueprints and published tests across SSC, Railways, Banking, Teaching, UP State, Defence, and Computer exams. Zero fake test counts.' }),
      el('div', { className: 'form-grid' }, [
        el('input', {
          type: 'search',
          value: searchFilter,
          placeholder: 'Search exam, conducting org, or stage...',
          'aria-label': 'Search exam catalog',
          onInput: (ev) => {
            searchFilter = ev.target.value;
            renderList();
  void fetchSubjectPoolCountsSafe().then((counts) => {
    subjectPoolCounts = counts || {};
    renderList();
  }).catch(() => {});
          },
        }),
        el('select', {
          'aria-label': 'Filter by exam category',
          onChange: (ev) => {
            catFilter = ev.target.value;
            renderList();
  void fetchSubjectPoolCountsSafe().then((counts) => {
    subjectPoolCounts = counts || {};
    renderList();
  }).catch(() => {});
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
  const { lang, user } = ctx.state;
  const [{ publishedTests, testSeries, exams }, subjects, topics, myAttempts] = await Promise.all([
    fetchPublicDiscovery(),
    fetchSubjects().catch(() => []),
    fetchTopicsSafe(),
    fetchStudentExamActivitySafe(user?.id),
  ]);

  let modeFilter = 'all';
  let examFilter = '';
  let difficultyFilter = 'all';
  let subjectTopicFilter = '';
  let sortMode = 'newest';
  let searchTerm = '';
  const listWrap = el('div', { className: 'stack-md' });
  const tabsWrap = el('div', { className: 'tabs-bar' });
  const examOptions = (() => {
    const byId = new Map(EXAM_PATTERNS.map((p) => [p.id, { id: p.id, title_en: p.title_en, title_hi: p.title_hi }]));
    exams.forEach((ex) => byId.set(ex.id, ex));
    return Array.from(byId.values());
  })();

  const modeTabs = [
    { id: 'all', label: `All Published (${publishedTests.length})` },
    { id: 'full_mock', label: `Full-Length Mocks (${publishedTests.filter((x) => x.mode === 'full_mock').length})` },
    { id: 'sectional', label: `Sectional (${publishedTests.filter((x) => x.mode === 'sectional').length})` },
    { id: 'topic', label: `Topic-Wise (${publishedTests.filter((x) => x.mode === 'topic').length})` },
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
    let filtered = publishedTests.filter((tst) => {
      if (modeFilter !== 'all' && tst.mode !== modeFilter) return false;
      if (examFilter && tst.exam_id !== examFilter) return false;
      const tstDiff = String(tst.difficulty_level || tst.difficulty || 'mixed').toLowerCase();
      if (difficultyFilter !== 'all' && tstDiff !== difficultyFilter) return false;
      if (q && !`${tst.title_en} ${tst.title_hi} ${tst.slug} ${tst.mode} ${tst.exam_title_en || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortMode === 'most_questions') {
      filtered = [...filtered].sort((a, b) => Number(b.total_questions || 0) - Number(a.total_questions || 0));
    } else if (sortMode === 'shortest') {
      filtered = [...filtered].sort((a, b) => Number(a.duration_min || 999) - Number(b.duration_min || 999));
    }

    if (publishedTests.length === 0) {
      listWrap.replaceChildren(
        el('div', { className: 'card stack-md' }, [
          el('p', { className: 'muted', text: t('emptyTests', lang) }),
          el('div', { className: 'flex-row' }, [
            el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Custom Timed Practice', onClick: () => navigate(examFilter ? `/custom-test?exam=${encodeURIComponent(examFilter)}` : '/custom-test') }),
            el('button', { type: 'button', className: 'btn btn-sm', text: 'Explore Exam Hubs', onClick: () => navigate('/exams') }),
          ]),
        ])
      );
      return;
    }

    if (filtered.length === 0) {
      listWrap.replaceChildren(
        el('div', { className: 'card-pale stack-sm' }, [
          el('p', { className: 'muted small', text: 'No published tests match the selected exam, mode, difficulty, or search filter.', style: { margin: 0 } }),
          examFilter
            ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Practice Published Pool for Selected Exam →', onClick: () => navigate(`/custom-test?exam=${encodeURIComponent(examFilter)}`) })
            : null,
        ])
      );
      return;
    }

    const origin = getPublicConfig().siteUrl || globalThis.location?.origin || '';
    listWrap.replaceChildren(
      el('div', { className: 'grid-2' }, filtered.map((tst) => {
        const totalQs = Number(tst.total_questions || 0);
        const maxMarks = formatRationalDisplay(totalQs * Number(tst.positive_num || 1), Number(tst.positive_den || 1));
        const diffLabel = String(tst.difficulty_level || tst.difficulty || 'Mixed').replace(/^./, (c) => c.toUpperCase());
        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('div', { className: 'flex-row' }, [
              el('span', { className: 'badge badge-blue', text: tst.mode.replace('_', ' ') }),
              el('span', { className: 'badge', text: diffLabel === 'Medium' ? 'Moderate' : diffLabel }),
              tst.exam_title_en ? el('span', { className: 'badge', text: lang === 'hi' && tst.exam_title_hi ? tst.exam_title_hi : tst.exam_title_en }) : null,
              tst.is_featured ? el('span', { className: 'badge badge-green', text: 'Featured' }) : null,
            ]),
            el('span', { className: 'small muted', text: `${tst.duration_min} min` }),
          ]),
          el('h3', { text: lang === 'hi' ? tst.title_hi : tst.title_en }),
          el('p', { className: 'small muted', text: `${totalQs} Qs • ${maxMarks} Marks • ${formatMarkingScheme(tst.positive_num, tst.positive_den, tst.negative_num, tst.negative_den)}` }),
          el('div', { className: 'flex-row' }, [
            el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Instructions & Start', onClick: () => navigate(`/test/${tst.slug}`) }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              text: 'Share',
              onClick: async () => {
                await navigator.clipboard?.writeText(`${origin}/test/${tst.slug}`).catch(() => {});
                showToast('Test link copied');
              },
            }),
            tst.is_ranked_eligible
              ? el('button', { type: 'button', className: 'btn btn-sm', text: 'Rankings', onClick: () => navigate(`/leaderboard/${tst.test_version_id}`) })
              : null,
          ]),
        ]);
      }))
    );
  }

  // Subject & Topic-Wise Practice Explorer from live public.topics catalog
  const topicGridEl = el('div', { className: 'grid-3' });
  function renderTopicDirectory() {
    const list = topics.filter((tp) => !subjectTopicFilter || tp.subject_id === subjectTopicFilter);
    if (!list.length) {
      topicGridEl.replaceChildren(el('p', { className: 'small muted', text: 'Topics will populate cleanly once taxonomy migrations are loaded.' }));
      return;
    }
    topicGridEl.replaceChildren(
      ...list.slice(0, 36).map((tp) =>
        el('article', { className: 'card-pale stack-sm' }, [
          el('span', { className: 'badge', text: tp.subject_id }),
          el('strong', { text: lang === 'hi' && tp.name_hi ? tp.name_hi : tp.name_en }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Practice Topic →',
            onClick: () => navigate(`/custom-test?pools=${encodeURIComponent(tp.subject_id)}&topic=${encodeURIComponent(tp.slug)}`),
          }),
        ])
      )
    );
  }
  renderTests();
  renderTopicDirectory();

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card-pale stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', { className: 'stack-sm' }, [
          el('h1', { text: t('navSeries', lang) }),
          el('p', { className: 'muted', text: 'Published, human-reviewed practice papers with server-validated timers and rational scoring.' }),
        ]),
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Custom Test Builder', onClick: () => navigate('/custom-test') }),
      ]),
      el('div', { className: 'form-grid' }, [
        el('input', {
          type: 'search',
          placeholder: 'Search mock tests...',
          'aria-label': 'Search mock tests',
          onInput: (e) => { searchTerm = e.target.value; renderTests(); },
        }),
        el('select', { 'aria-label': 'Filter by exam', onChange: (e) => { examFilter = e.target.value; renderTests(); } }, [
          el('option', { value: '', text: 'All Examinations' }),
          ...examOptions.map((ex) => el('option', { value: ex.id, text: lang === 'hi' ? ex.title_hi : ex.title_en })),
        ]),
        el('select', { 'aria-label': 'Filter by difficulty', onChange: (e) => { difficultyFilter = e.target.value; renderTests(); } }, [
          el('option', { value: 'all', text: 'Difficulty: All' }),
          el('option', { value: 'easy', text: 'Difficulty: Easy' }),
          el('option', { value: 'medium', text: 'Difficulty: Moderate' }),
          el('option', { value: 'hard', text: 'Difficulty: Hard' }),
          el('option', { value: 'mixed', text: 'Difficulty: Balanced Mix' }),
        ]),
        el('select', { 'aria-label': 'Sort tests', onChange: (e) => { sortMode = e.target.value; renderTests(); } }, [
          el('option', { value: 'newest', text: 'Sort: Latest Published' }),
          el('option', { value: 'most_questions', text: 'Sort: Most Questions' }),
          el('option', { value: 'shortest', text: 'Sort: Shortest Duration' }),
        ]),
      ]),
    ]),
    myAttempts.length > 0
      ? el('section', { className: 'card-pale stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('strong', { className: 'small', text: 'Recent Attempts (Resume / View Solutions)' }),
            el('button', { type: 'button', className: 'btn btn-sm', text: 'Full History →', onClick: () => navigate('/dashboard') }),
          ]),
          el('div', { className: 'flex-row', style: { flexWrap: 'wrap' } }, myAttempts.slice(0, 4).map((att) =>
            el('button', {
              type: 'button',
              className: `btn btn-sm ${att.status === 'in_progress' ? 'btn-primary' : ''}`,
              text: `${att.status === 'in_progress' ? 'Resume: ' : 'Result: '}${att.title_snapshot || att.mode}`,
              onClick: () => navigate(att.status === 'in_progress' ? `/attempt/${att.id}` : `/results/${att.id}`),
            })
          )),
        ])
      : null,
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
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('h2', { text: lang === 'hi' ? 'विषय-वार एवं टॉपिक अभ्यास' : 'Subject & Topic-Wise Practice Explorer' }),
          el('p', { className: 'small muted', text: 'Launch focused drills across all 9 subjects and syllabus topics using published verified questions.' }),
        ]),
        el('select', {
          style: { maxWidth: '240px' },
          onChange: (e) => { subjectTopicFilter = e.target.value; renderTopicDirectory(); },
        }, [
          el('option', { value: '', text: `All Subjects (${subjects.length})` }),
          ...subjects.map((s) => el('option', { value: s.id, text: lang === 'hi' ? s.name_hi : s.name_en })),
        ]),
      ]),
      topicGridEl,
    ]),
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
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Questions / Max Marks' }), el('strong', { text: `${test.total_questions} Qs • ${formatRationalDisplay(Number(test.total_questions || 0) * Number(test.positive_num || 1), Number(test.positive_den || 1))} Marks` })]),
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
  const [subjects, topics] = await Promise.all([fetchSubjects(), fetchTopicsSafe()]);
  const q = routeInfo?.query || {};
  const examQuery = q.exam ? String(q.exam).trim().toLowerCase() : '';
  const examDefaultPools = examQuery ? getSubjectPoolsForExam(examQuery).filter((id) => subjects.some((s) => s.id === id)) : [];
  const initPools = q.pools
    ? String(q.pools).split(',').filter(Boolean)
    : (examDefaultPools.length ? examDefaultPools : subjects.map((s) => s.id));
  const chosenPools = new Set(initPools);
  const poolCheckboxes = new Map();
  let count = Math.min(100, Math.max(1, Number(q.count) || 15));
  let durationMin = q.dur !== undefined ? Math.max(0, Number(q.dur) || 0) : 15;
  let difficulty = ['all', ...ALLOWED_DIFFICULTIES].includes(q.diff) ? q.diff : 'all';
  let topicFilter = q.topic ? String(q.topic).trim().toLowerCase() : '';
  let examFilter = q.exam ? String(q.exam).trim().toLowerCase() : '';
  let sourceFilter = ['all', 'incorrect', 'unattempted', 'bookmarked'].includes(q.source) ? q.source : 'all';
  let negOption = ['1/3', '1/4', '1/2', '0'].includes(q.neg) ? q.neg : '1/3';
  const cfg = getPublicConfig();
  const errBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });
  const poolBadge = el('span', { className: 'badge badge-blue', text: 'Checking live eligible pool...' });
  const startBtn = el('button', { type: 'button', className: 'btn btn-primary', text: 'Generate & Start Practice' });
  let latestAvailable = null;

  async function refreshPoolCount() {
    if (!chosenPools.size) {
      poolBadge.textContent = 'Select at least 1 subject to check pool size';
      latestAvailable = 0;
      return;
    }
    if (['incorrect', 'unattempted', 'bookmarked'].includes(sourceFilter) && !user) {
      poolBadge.textContent = `Sign in required to filter "${sourceFilter}" history`;
      latestAvailable = 0;
      return;
    }
    const res = await countCustomPracticePool({
      pools: Array.from(chosenPools),
      difficulty,
      topic: topicFilter,
      examId: examFilter,
      sourceFilter,
    });
    if (res.error) {
      poolBadge.textContent = 'Live pool check pending Migration 010';
      latestAvailable = null;
      return;
    }
    latestAvailable = Number(res.available_count ?? 0);
    poolBadge.className = `badge ${latestAvailable > 0 ? 'badge-green' : 'badge-warn'}`;
    poolBadge.textContent = `${latestAvailable} published question(s) match your filters`;
  }

  function buildCustomShareUrl() {
    const base = `${cfg.siteUrl || globalThis.location?.origin || ''}/custom-test`;
    const params = new URLSearchParams({
      pools: Array.from(chosenPools).join(','),
      count: String(count),
      dur: String(durationMin),
      diff: difficulty,
      neg: negOption,
      ...(topicFilter ? { topic: topicFilter } : {}),
      ...(examFilter ? { exam: examFilter } : {}),
    });
    return `${base}?${params.toString()}`;
  }

  startBtn.addEventListener('click', async () => {
    errBox.style.display = 'none';
    if (chosenPools.size === 0) {
      errBox.style.display = 'block';
      errBox.textContent = 'Select at least one subject.';
      return;
    }
    if (latestAvailable !== null && latestAvailable === 0) {
      errBox.style.display = 'block';
      errBox.textContent = '0 eligible published questions match your selected filters. Widen topic, exam, or difficulty filters.';
      return;
    }
    if (latestAvailable !== null && count > latestAvailable) {
      errBox.style.display = 'block';
      errBox.textContent = `Requested ${count} questions, but only ${latestAvailable} published questions match. Lower count or broaden filters.`;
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
          examId: examFilter || null,
          sourceFilter,
          strictCount: latestAvailable !== null,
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
  });

  void refreshPoolCount();

  return el('div', { className: 'card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('div', { className: 'stack-sm' }, [
        el('h1', { text: 'Custom & Shareable Practice Builder' }),
        poolBadge,
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        text: 'Copy Shareable Config Link',
        onClick: async () => {
          const link = buildCustomShareUrl();
          await navigator.clipboard?.writeText(link).catch(() => {});
          showToast('Shareable custom config copied (answer keys remain server-side)');
        },
      }),
    ]),
    el('p', { className: 'muted', text: 'Generates a fresh, deduplicated drill exclusively from reviewed published questions. Custom sets are excluded from official competitive leaderboards.' }),
    el('div', { className: 'flex-row' }, subjects.map((s) => {
      const chk = el('input', {
        type: 'checkbox',
        checked: chosenPools.has(s.id),
        onChange: (e) => {
          if (e.target.checked) chosenPools.add(s.id);
          else chosenPools.delete(s.id);
          void refreshPoolCount();
        },
      });
      poolCheckboxes.set(s.id, chk);
      return el('label', { className: 'checkbox-row small card-pale', style: { padding: '6px 12px' } }, [
        chk,
        el('span', { text: lang === 'hi' ? s.name_hi : s.name_en }),
      ]);
    })),
    el('div', { className: 'form-grid' }, [
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Target Exam Filter' }),
        el('select', {
          onChange: (e) => {
            examFilter = e.target.value;
            const nextPools = examFilter ? getSubjectPoolsForExam(examFilter) : subjects.map((s) => s.id);
            if (nextPools.length > 0) {
              chosenPools.clear();
              nextPools.forEach((p) => chosenPools.add(p));
              poolCheckboxes.forEach((chk, id) => {
                chk.checked = chosenPools.has(id);
              });
            }
            void refreshPoolCount();
          },
        }, [
          el('option', { value: '', text: 'All Compatible Exams' }),
          ...EXAM_PATTERNS.map((ex) => el('option', { value: ex.id, text: ex.title_en, selected: examFilter === ex.id })),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Question Source Pool' }),
        el('select', {
          onChange: (e) => { sourceFilter = e.target.value; void refreshPoolCount(); },
        }, [
          el('option', { value: 'all', text: 'All Published Questions', selected: sourceFilter === 'all' }),
          el('option', { value: 'incorrect', text: 'Previously Incorrect Only', selected: sourceFilter === 'incorrect' }),
          el('option', { value: 'unattempted', text: 'Unattempted Only', selected: sourceFilter === 'unattempted' }),
          el('option', { value: 'bookmarked', text: 'My Bookmarks Only', selected: sourceFilter === 'bookmarked' }),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Questions (1–100)' }),
        el('input', { type: 'number', min: 1, max: 100, value: count, onInput: (e) => { count = Number(e.target.value) || 15; } }),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Duration (min, 0 = untimed)' }),
        el('input', { type: 'number', min: 0, max: 180, value: durationMin, onInput: (e) => { durationMin = Number(e.target.value); } }),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Difficulty Tier' }),
        el('select', { onChange: (e) => { difficulty = e.target.value; void refreshPoolCount(); } }, [
          el('option', { value: 'all', text: 'All Difficulties', selected: difficulty === 'all' }),
          ...ALLOWED_DIFFICULTIES.map((d) => el('option', { value: d, text: d.charAt(0).toUpperCase() + d.slice(1), selected: difficulty === d })),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', text: 'Topic Focus (Optional)' }),
        el('select', {
          onChange: (e) => { topicFilter = e.target.value; void refreshPoolCount(); },
        }, [
          el('option', { value: '', text: 'All Topics' }),
          ...topics.map((tp) => el('option', { value: tp.slug, text: `${tp.subject_id} › ${tp.name_en}`, selected: topicFilter === tp.slug })),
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
    startBtn,
  ]);
}

export async function renderResourceLibraryView(ctx, kind) {
  const { lang } = ctx.state;
  const isStudyHub = ['notes', 'chapter_notes', 'formula', 'syllabus', 'practice_instructions', 'article'].includes(kind);
  let activeKind = kind;
  let search = '';
  let subjectFilter = '';
  let examFilter = '';
  let caCategoryFilter = '';

  const studyKindsSet = new Set(['notes', 'chapter_notes', 'formula', 'syllabus', 'practice_instructions', 'article']);
  const [items, subjects] = await Promise.all([
    isStudyHub
      ? fetchPublishedResources().then((all) => all.filter((r) => studyKindsSet.has(r.kind)))
      : fetchPublishedResources(kind),
    fetchSubjects(),
  ]);

  const titles = {
    pyq: 'Verified Previous-Year Papers & Reference Library (PYQs)',
    notes: 'Study Material, Formulas, Chapter PDFs & Exam Syllabus',
    formula: 'Formulas & Quick Revision Sheets',
    syllabus: 'Exam Syllabus & Subject Blueprints',
    current_affairs: 'Verified Current Affairs Briefs & Date Archive',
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
      if (examFilter && r.exam_id !== examFilter) return false;
      if (kind === 'current_affairs' && caCategoryFilter && r.ca_category !== caCategoryFilter) return false;
      if (q && !`${r.title_en} ${r.title_hi} ${r.summary_en} ${r.topic_slug || ''} ${r.source_title || ''}`.toLowerCase().includes(q)) return false;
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
              r.exam_id ? el('span', { className: 'badge', text: r.exam_id }) : null,
              r.kind === 'pyq'
                ? el('span', { className: `badge ${r.source_url ? 'badge-green' : 'badge-warn'}`, text: r.source_url ? 'Official Portal Referenced' : 'Needs Verification' })
                : null,
              r.ca_category ? el('span', { className: 'badge badge-green', text: r.ca_category.replace('_', ' ') }) : null,
            ]),
            el('div', { className: 'small muted' }, [
              r.event_date ? `Event: ${r.event_date} ` : '',
              r.fact_checked_at ? `• Checked: ${r.fact_checked_at}` : '',
            ].join('')),
          ]),
          el('h3', { text: title }),
          summary ? el('p', { className: 'small muted', text: summary }) : null,
          body
            ? el('details', {}, [
                el('summary', { className: 'small', style: { cursor: 'pointer', fontWeight: 600 }, text: 'Read full notes' }),
                el('div', { className: 'small', style: { marginTop: '8px', whiteSpace: 'pre-wrap' } }, renderMathSafeText(body)),
              ])
            : null,
          el('div', { className: 'flex-row' }, [
            cleanUrl
              ? el('a', { href: cleanUrl, target: '_blank', rel: 'noopener noreferrer', text: `${r.source_title || 'Official Citation'} ↗` })
              : null,
            r.subject_id
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: 'Practice Topic →',
                  onClick: () => navigate(`/custom-test?pools=${encodeURIComponent(r.subject_id)}${r.topic_slug ? `&topic=${encodeURIComponent(r.topic_slug)}` : ''}`),
                })
              : null,
          ]),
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
          placeholder: 'Search titles, sources, topics...',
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
        el('select', {
          onChange: (e) => {
            examFilter = e.target.value;
            renderResources();
          },
        }, [
          el('option', { value: '', text: 'All Exams' }),
          ...EXAM_PATTERNS.map((ex) => el('option', { value: ex.id, text: ex.title_en })),
        ]),
        kind === 'current_affairs'
          ? el('select', {
              onChange: (e) => { caCategoryFilter = e.target.value; renderResources(); },
            }, [
              el('option', { value: '', text: 'All CA Categories' }),
              ...['national', 'international', 'science_tech', 'economy', 'sports', 'awards_appointments'].map((c) =>
                el('option', { value: c, text: c.replace('_', ' ') })
              ),
            ])
          : null,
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
  const caItems = await fetchPublishedResources('current_affairs').catch(() => []);

  async function launchDrill(title, pools, count, dur) {
    errBox.style.display = 'none';
    try {
      const client = getSupabaseClient();
      const guestToken = user ? null : await ensureGuestToken();
      const { data, error } = await client.rpc('start_attempt', {
        p_test_slug: null,
        p_mode: 'daily_practice',
        p_custom_config: {
          title,
          subjectPools: pools,
          count,
          durationMin: dur,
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
  }

  return el('div', { className: 'stack-lg' }, [
    el('div', { className: 'card stack-md' }, [
      el('span', { className: 'badge badge-blue', text: `Daily & Revision Quizzes • ${today}` }),
      el('h1', { text: lang === 'hi' ? 'दैनिक एवं साप्ताहिक अभ्यास क्विज़' : 'Daily, Weekly & Current Affairs Quizzes' }),
      el('p', { className: 'muted', text: 'Date-tracked quick drills drawn strictly from editorially reviewed published questions across General Awareness, Reasoning, Quantitative Aptitude, and Science.' }),
      errBox,
      el('div', { className: 'grid-3' }, [
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: 'Daily Practice Sprint (10 Qs)' }),
          el('p', { className: 'small muted', text: 'Quant, Reasoning & GA mixed rapid test • 10 min • +1 / -1/3' }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Start Daily Quiz', onClick: () => launchDrill(`Daily Practice (${today})`, ['quant', 'reasoning', 'ga'], 10, 10) }),
        ]),
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: 'Weekly GA & Current Affairs (25 Qs)' }),
          el('p', { className: 'small muted', text: 'Polity, Geography, Economy & National Events • 20 min' }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Start Weekly Quiz', onClick: () => launchDrill(`Weekly GK & CA Revision (${today})`, ['ga', 'science'], 25, 20) }),
        ]),
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { text: 'Monthly Composite Digest (30 Qs)' }),
          el('p', { className: 'small muted', text: 'All-subject comprehensive practice • 25 min' }),
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Start Monthly Digest', onClick: () => launchDrill(`Monthly Composite Quiz (${today.slice(0, 7)})`, ['ga', 'science', 'quant', 'reasoning'], 30, 25) }),
        ]),
      ]),
    ]),
    el('div', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: 'Verified Current Affairs Archive' }),
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Full CA Library →', onClick: () => navigate('/current-affairs') }),
      ]),
      caItems.length
        ? el('div', { className: 'grid-2' }, caItems.slice(0, 6).map((ca) =>
            el('article', { className: 'card-pale stack-sm' }, [
              el('div', { className: 'space-between' }, [
                el('span', { className: 'badge badge-green', text: (ca.ca_category || 'general').replace('_', ' ') }),
                el('span', { className: 'small muted', text: `Event: ${ca.event_date || '—'} • Published: ${ca.publication_date || String(ca.created_at || '').slice(0, 10)}` }),
              ]),
              el('strong', { text: lang === 'hi' && ca.title_hi ? ca.title_hi : ca.title_en }),
              ca.summary_en ? el('p', { className: 'small muted', text: lang === 'hi' && ca.summary_hi ? ca.summary_hi : ca.summary_en }) : null,
              sanitizeHttpUrl(ca.source_url) ? el('a', { href: sanitizeHttpUrl(ca.source_url), target: '_blank', rel: 'noopener noreferrer', text: `${ca.source_title || 'Official Source'} ↗` }) : null,
            ])
          ))
        : el('p', { className: 'card-pale muted small', text: 'No editorial current affairs briefs have been published yet. Administrators review and publish verified source entries via /admin.' }),
    ]),
  ]);
}
