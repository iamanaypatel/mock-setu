/**
 * Explore Exams, Mock Tests & Custom Builder, Daily Practice, PYQ Library, and Study Material views.
 */
import { el } from '../utils/dom.js';
import { t } from '../utils/i18n.js';
import { formatMarkingScheme } from '../utils/fraction.js';
import { buildHash, navigate } from '../utils/router.js';
import { buildFlexibleAttempt, filterEligibleQuestions } from '../engine/testBuilder.js';
import { createCopyLinkButton } from './shell.js';

function verificationBadge(status, lang) {
  if (status === 'verified') return el('span', { className: 'badge badge-green', text: lang === 'hi' ? 'सत्यापित पैटर्न' : 'Verified Pattern' });
  if (status === 'practice_template') return el('span', { className: 'badge badge-blue', text: lang === 'hi' ? 'अभ्यास विन्यास' : 'Practice Config' });
  return el('span', { className: 'badge badge-warn', text: lang === 'hi' ? 'प्रस्तावित ड्राफ्ट' : 'Proposed Draft' });
}

export async function renderExamsView(ctx, routeInfo) {
  const { lang, includePendingReviewStarter } = ctx.state;
  const allQuestions = await ctx.repo.getAllQuestions();
  const eligible = filterEligibleQuestions(allQuestions, { includePendingReview: includePendingReviewStarter });
  const categories = ctx.catalog.getCategories();
  const pools = ctx.catalog.getAllSubjectPools();

  let search = routeInfo.query.q || '';
  let categoryId = routeInfo.query.category || '';
  let statusFilter = routeInfo.query.status || '';
  let poolFilter = routeInfo.query.pool || '';
  let difficultyFilter = routeInfo.query.difficulty || '';

  const root = el('div', { className: 'stack-lg' });
  const listWrap = el('div', { className: 'stack-md' });

  function renderResults() {
    const filteredPoolsQuestions = difficultyFilter
      ? eligible.filter((q) => q.difficulty === difficultyFilter)
      : eligible;

    const exams = ctx.catalog.getExams({
      categoryId: categoryId || undefined,
      verificationStatus: statusFilter || undefined,
      search,
    }).filter((ex) => !poolFilter || ex.sections.some((s) => s.subjectPool === poolFilter));

    if (exams.length === 0) {
      listWrap.replaceChildren(el('div', { className: 'card-pale', text: t('emptyNoTest', lang) }));
      return;
    }

    listWrap.replaceChildren(
      el('div', { className: 'grid-2' }, exams.map((exam) => {
        const quota = ctx.catalog.getExamQuotaReport(exam, filteredPoolsQuestions);
        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            verificationBadge(exam.verificationStatus, lang),
            el('span', { className: 'small muted', text: `${exam.durationMin} min • ${formatMarkingScheme(exam.positiveMarks, exam.negativeMarks)}` }),
          ]),
          el('h3', { text: lang === 'hi' ? exam.title_hi : exam.title_en }),
          el('p', { className: 'muted small', text: lang === 'hi' ? exam.notes_hi : exam.notes_en }),
          el('div', { className: 'stack-sm' }, quota.sections.map((sec) => {
            const pct = sec.requiredCount > 0 ? Math.min(100, Math.round((sec.availableCount / sec.requiredCount) * 100)) : 0;
            return el('div', {}, [
              el('div', { className: 'space-between small' }, [
                el('span', { text: `${lang === 'hi' ? sec.title_hi : sec.title_en} (${sec.languagePolicy === 'english_only' ? 'EN only' : 'Bilingual'})` }),
                el('span', { className: sec.met ? 'badge badge-green' : 'badge badge-warn', text: `${sec.availableCount} / ${sec.requiredCount}` }),
              ]),
              el('div', { className: 'bar-track', style: { marginTop: '4px' } }, el('div', { className: 'bar-fill', style: { width: `${pct}%` } })),
            ]);
          })),
          el('div', { className: 'flex-row', style: { marginTop: '6px' } }, [
            quota.canStartFullMock
              ? el('a', {
                  className: 'btn btn-primary btn-sm',
                  href: buildHash(`/test/exam:${exam.id}`),
                  text: lang === 'hi' ? 'पूर्ण मॉक (निर्देश)' : `Full Mock (${quota.totalRequired} Qs)`,
                })
              : el('a', {
                  className: 'btn btn-primary btn-sm',
                  href: buildHash(`/test/exam:${exam.id}`),
                  text: lang === 'hi' ? 'उपलब्ध कोटा जांचें / छोटा टेस्ट' : `Check Quota (${quota.totalAvailableForSections}/${quota.totalRequired})`,
                }),
            el('a', {
              className: 'btn btn-sm',
              href: buildHash('/mocks', { exam: exam.id }),
              text: lang === 'hi' ? 'अनुभाग / कस्टम अभ्यास' : 'Sectional / Custom',
            }),
          ]),
        ]);
      }))
    );
  }

  const filterCard = el('section', { className: 'card-pale stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('div', {}, [
        el('h1', { text: lang === 'hi' ? 'परीक्षाएँ और अभ्यास विन्यास' : 'Explore Exams & Practice Configs' }),
        el('p', { className: 'muted small', text: lang === 'hi' ? 'नोट: प्रस्तावित और अभ्यास प्रविष्टियाँ भर्ती विज्ञापन का दावा नहीं हैं।' : 'Note: Practice and proposed entries do not imply active recruitment notifications.' }),
      ]),
      el('label', { className: 'checkbox-row small' }, [
        el('input', {
          type: 'checkbox',
          checked: includePendingReviewStarter,
          onChange: (ev) => ctx.setIncludePendingReview(ev.target.checked),
        }),
        el('span', { text: lang === 'hi' ? 'स्टार्टर (समीक्षा-लंबित) प्रश्न शामिल करें' : 'Include starter pending-review questions' }),
      ]),
    ]),
    el('div', { className: 'form-grid' }, [
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'exam-search', text: lang === 'hi' ? 'खोजें' : 'Search Exam' }),
        el('input', {
          id: 'exam-search',
          type: 'search',
          value: search,
          placeholder: 'SSC CGL, RRB NTPC, Home Science...',
          onInput: (ev) => {
            search = ev.target.value;
            renderResults();
          },
        }),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'exam-cat', text: lang === 'hi' ? 'श्रेणी' : 'Category' }),
        el('select', {
          id: 'exam-cat',
          onChange: (ev) => {
            categoryId = ev.target.value;
            renderResults();
          },
        }, [
          el('option', { value: '', text: lang === 'hi' ? 'सभी श्रेणियाँ' : 'All Categories', selected: categoryId === '' }),
          ...categories.map((c) => el('option', { value: c.id, text: lang === 'hi' ? c.name_hi : c.name_en, selected: categoryId === c.id })),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'exam-pool', text: lang === 'hi' ? 'विषय पूल' : 'Subject Pool' }),
        el('select', {
          id: 'exam-pool',
          onChange: (ev) => {
            poolFilter = ev.target.value;
            renderResults();
          },
        }, [
          el('option', { value: '', text: lang === 'hi' ? 'सभी विषय' : 'All Subjects', selected: poolFilter === '' }),
          ...pools.map((p) => el('option', { value: p.id, text: lang === 'hi' ? p.name_hi : p.name_en, selected: poolFilter === p.id })),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'exam-status', text: lang === 'hi' ? 'स्थिति' : 'Config Status' }),
        el('select', {
          id: 'exam-status',
          onChange: (ev) => {
            statusFilter = ev.target.value;
            renderResults();
          },
        }, [
          el('option', { value: '', text: lang === 'hi' ? 'सभी' : 'All Statuses', selected: statusFilter === '' }),
          el('option', { value: 'practice_template', text: 'Practice Config (Core 8)', selected: statusFilter === 'practice_template' }),
          el('option', { value: 'draft', text: 'Proposed Draft', selected: statusFilter === 'draft' }),
          el('option', { value: 'verified', text: 'Verified Pattern', selected: statusFilter === 'verified' }),
        ]),
      ]),
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'exam-diff', text: lang === 'hi' ? 'कठिनाई फ़िल्टर' : 'Difficulty Filter' }),
        el('select', {
          id: 'exam-diff',
          onChange: (ev) => {
            difficultyFilter = ev.target.value;
            renderResults();
          },
        }, [
          el('option', { value: '', text: 'All Difficulties' }),
          el('option', { value: 'easy', text: 'Easy' }),
          el('option', { value: 'medium', text: 'Medium' }),
          el('option', { value: 'hard', text: 'Hard' }),
        ]),
      ]),
    ]),
  ]);

  root.appendChild(filterCard);
  root.appendChild(listWrap);
  renderResults();
  return root;
}

export async function renderMocksView(ctx, routeInfo) {
  const { lang, includePendingReviewStarter, candidateName } = ctx.state;
  const allQuestions = await ctx.repo.getAllQuestions();
  const eligible = filterEligibleQuestions(allQuestions, { includePendingReview: includePendingReviewStarter });
  const blueprints = await ctx.repo.getAllBlueprints();
  const pools = ctx.catalog.getAllSubjectPools();
  const attempts = await ctx.repo.getAllAttempts();
  const bookmarks = await ctx.repo.getBookmarks();

  // Compute unique wrong question IDs across submitted attempts
  const wrongIdSet = new Set();
  for (const att of attempts) {
    if (att.status === 'submitted' && att.result?.wrongQuestionIds) {
      att.result.wrongQuestionIds.forEach((id) => wrongIdSet.add(id));
    }
  }

  // Extract topics per pool
  const topicsByPool = new Map();
  for (const q of eligible) {
    if (!topicsByPool.has(q.subjectPool)) topicsByPool.set(q.subjectPool, new Set());
    topicsByPool.get(q.subjectPool).add(q.topic);
  }

  const root = el('div', { className: 'stack-lg' });
  root.appendChild(
    el('section', { className: 'stack-sm' }, [
      el('h1', { text: lang === 'hi' ? 'मॉक टेस्ट और अभ्यास मोड' : 'Mock Tests & Practice Modes' }),
      el('p', { className: 'muted', text: lang === 'hi' ? 'निश्चित अभ्यास पेपर, विषयवार टेस्ट, टॉपिक अभ्यास, समयबद्ध मिनी मॉक, बिना टाइमर सीखने का मोड या कस्टम टेस्ट चुनें।' : 'Choose fixed practice sets, sectional tests, topic-wise practice, timed mini mocks, untimed learning, wrong-answer revision, bookmarks, or custom builds.' }),
    ])
  );

  // 1. Fixed Blueprints
  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { text: lang === 'hi' ? '1. निश्चित अभ्यास टेस्ट (Fixed Blueprints)' : '1. Fixed Practice Blueprints (Shareable)' }),
      blueprints.length === 0
        ? el('p', { className: 'muted', text: t('emptyNoTest', lang) })
        : el('div', { className: 'grid-2' }, blueprints.map((bp) => {
            const shareHash = buildHash(`/test/${bp.slug}`);
            return el('div', { className: 'card-pale stack-sm' }, [
              el('div', { className: 'space-between' }, [
                el('strong', { text: bp.title }),
                el('span', { className: 'badge badge-warn', text: `${bp.totalQuestions} Qs` }),
              ]),
              el('p', { className: 'small muted', text: `${bp.durationMin} min • ${formatMarkingScheme(bp.positiveMarks, bp.negativeMarks)}` }),
              el('div', { className: 'flex-row' }, [
                el('a', { className: 'btn btn-primary btn-sm', href: shareHash, text: lang === 'hi' ? 'शुरू करें' : 'Open Instructions' }),
                createCopyLinkButton(shareHash, lang),
              ]),
            ]);
          })),
    ])
  );

  // 2. Quick Practice Modes (Sectional, Topic, Mini Mock, Untimed Learning, Wrong Revision, Bookmarks)
  let selectedPool = routeInfo.query.pool || pools[0]?.id || 'quant';
  let selectedTopic = '';
  const topicSelect = el('select', { id: 'topic-select' });
  const topicCountBadge = el('span', { className: 'badge badge-blue' });

  function syncTopics() {
    const set = topicsByPool.get(selectedPool) || new Set();
    const list = Array.from(set).sort();
    selectedTopic = '';
    topicSelect.replaceChildren(
      el('option', { value: '', text: lang === 'hi' ? 'सभी टॉपिक (विषयवार)' : 'All Topics (Sectional)' }),
      ...list.map((tp) => el('option', { value: tp, text: tp.replaceAll('_', ' ') }))
    );
    updateTopicCount();
  }

  function updateTopicCount() {
    const count = eligible.filter((q) => q.subjectPool === selectedPool && (!selectedTopic || q.topic === selectedTopic)).length;
    topicCountBadge.textContent = `${count} Qs available`;
  }

  const poolSelect = el(
    'select',
    {
      id: 'quick-pool-select',
      onChange: (ev) => {
        selectedPool = ev.target.value;
        syncTopics();
      },
    },
    pools.map((p) => el('option', { value: p.id, text: lang === 'hi' ? p.name_hi : p.name_en, selected: p.id === selectedPool }))
  );
  topicSelect.addEventListener('change', (ev) => {
    selectedTopic = ev.target.value;
    updateTopicCount();
  });
  syncTopics();

  async function launchFlexible(opts) {
    const res = buildFlexibleAttempt({
      ...opts,
      allQuestions,
      catalog: ctx.catalog,
      includePendingReview: includePendingReviewStarter,
      candidateName,
    });
    if (!res.ok) {
      alert(t('emptyNoTest', lang));
      return;
    }
    await ctx.repo.saveAttempt(res.attempt);
    navigate(`/attempt/${res.attempt.id}`);
  }

  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { text: lang === 'hi' ? '2. विषयवार, टॉपिक, मिनी मॉक, लर्निंग और रिवीजन मोड' : '2. Sectional, Topic, Mini Mock, Untimed Learning & Revision' }),
      el('div', { className: 'form-grid' }, [
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'quick-pool-select', text: lang === 'hi' ? 'विषय पूल' : 'Subject Pool' }),
          poolSelect,
        ]),
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'topic-select', text: lang === 'hi' ? 'टॉपिक (वैकल्पिक)' : 'Topic (Optional)' }),
          topicSelect,
        ]),
        el('div', { style: { display: 'flex', alignItems: 'flex-end' } }, [topicCountBadge]),
      ]),
      el('div', { className: 'flex-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: lang === 'hi' ? 'विषयवार / टॉपिक टेस्ट (15m)' : 'Start Sectional / Topic Test (15m)',
          onClick: () =>
            launchFlexible({
              mode: selectedTopic ? 'topic_practice' : 'sectional_test',
              title_en: `${ctx.catalog.getSubjectPoolMeta(selectedPool).name_en}${selectedTopic ? ` — ${selectedTopic}` : ''}`,
              title_hi: `${ctx.catalog.getSubjectPoolMeta(selectedPool).name_hi}${selectedTopic ? ` — ${selectedTopic}` : ''}`,
              subjectPools: [selectedPool],
              topic: selectedTopic || null,
              count: 25,
              isTimed: true,
              durationMin: 15,
              positiveMarks: 1,
              negativeMarks: { numerator: 1, denominator: 4 },
            }),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: lang === 'hi' ? 'बिना टाइमर सीखने का मोड (व्याख्या सहित)' : 'Untimed Learning Practice (Instant Explanations)',
          onClick: () =>
            launchFlexible({
              mode: 'untimed_learning',
              title_en: `Untimed Learning — ${ctx.catalog.getSubjectPoolMeta(selectedPool).name_en}`,
              title_hi: `बिना टाइमर अभ्यास — ${ctx.catalog.getSubjectPoolMeta(selectedPool).name_hi}`,
              subjectPools: [selectedPool],
              topic: selectedTopic || null,
              count: 15,
              isTimed: false,
              showInstantExplanation: true,
              positiveMarks: 1,
              negativeMarks: { numerator: 0, denominator: 1 },
            }),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: lang === 'hi' ? 'मिनी मॉक (15 प्रश्न / 12 मिनट)' : 'Timed Mini Mock (15 Qs / 12 min)',
          onClick: () =>
            launchFlexible({
              mode: 'timed_mini_mock',
              title_en: 'Timed Mini Mock (Mixed Pools)',
              title_hi: 'समयबद्ध मिनी मॉक',
              subjectPools: ['quant', 'reasoning', 'ga', 'english'],
              count: 15,
              isTimed: true,
              durationMin: 12,
              positiveMarks: 2,
              negativeMarks: { numerator: 1, denominator: 2 },
            }),
        }),
      ]),
      el('div', { className: 'flex-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          disabled: wrongIdSet.size === 0,
          text: `Wrong-Answer Revision (${wrongIdSet.size})`,
          onClick: () =>
            launchFlexible({
              mode: 'wrong_revision',
              title_en: 'Wrong-Answer Revision Set',
              title_hi: 'गलत उत्तर पुनरावलोकन अभ्यास',
              questionIds: Array.from(wrongIdSet),
              count: wrongIdSet.size,
              isTimed: false,
              showInstantExplanation: true,
            }),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          disabled: bookmarks.length === 0,
          text: `Bookmarked Questions (${bookmarks.length})`,
          onClick: () =>
            launchFlexible({
              mode: 'bookmarked',
              title_en: 'Bookmarked Questions Practice',
              title_hi: 'बुकमार्क किए गए प्रश्न',
              questionIds: bookmarks.map((b) => b.questionId),
              count: bookmarks.length,
              isTimed: false,
              showInstantExplanation: true,
            }),
        }),
      ]),
    ])
  );

  // 3. Custom Test Builder
  const customPools = new Set(['quant', 'reasoning']);
  let customDiff = 'all';
  let customCount = 20;
  let customDuration = 20;
  let customTimed = true;
  let customNeg = '1/3';
  let customPos = 1;
  let customShuffleOpts = false;

  const customErr = el('p', { className: 'small', style: { color: 'var(--danger)' } });
  const customAvail = el('span', { className: 'badge badge-blue' });

  function getCustomPoolCount() {
    return filterEligibleQuestions(allQuestions, {
      includePendingReview: includePendingReviewStarter,
      difficulty: customDiff,
    }).filter((q) => customPools.has(q.subjectPool)).length;
  }

  function updateCustomAvail() {
    customAvail.textContent = `${getCustomPoolCount()} eligible questions match`;
  }
  updateCustomAvail();

  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: lang === 'hi' ? '3. कस्टम टेस्ट बिल्डर' : '3. Custom Test Builder' }),
        customAvail,
      ]),
      el('div', { className: 'flex-row' }, pools.map((p) =>
        el('label', { className: 'checkbox-row small card-pale', style: { padding: '6px 12px' } }, [
          el('input', {
            type: 'checkbox',
            checked: customPools.has(p.id),
            onChange: (ev) => {
              if (ev.target.checked) customPools.add(p.id);
              else customPools.delete(p.id);
              updateCustomAvail();
            },
          }),
          el('span', { text: lang === 'hi' ? p.name_hi : p.name_en }),
        ])
      )),
      el('div', { className: 'form-grid' }, [
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'custom-count', text: 'Question Count (1–100)' }),
          el('input', {
            id: 'custom-count',
            type: 'number',
            min: 1,
            max: 100,
            value: customCount,
            onInput: (ev) => {
              customCount = Number(ev.target.value) || 10;
            },
          }),
        ]),
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'custom-diff', text: 'Difficulty' }),
          el('select', {
            id: 'custom-diff',
            onChange: (ev) => {
              customDiff = ev.target.value;
              updateCustomAvail();
            },
          }, [
            el('option', { value: 'all', text: 'All' }),
            el('option', { value: 'easy', text: 'Easy' }),
            el('option', { value: 'medium', text: 'Medium' }),
            el('option', { value: 'hard', text: 'Hard' }),
          ]),
        ]),
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'custom-dur', text: 'Timer (minutes, 0 = untimed)' }),
          el('input', {
            id: 'custom-dur',
            type: 'number',
            min: 0,
            max: 180,
            value: customDuration,
            onInput: (ev) => {
              const v = Number(ev.target.value);
              customDuration = v;
              customTimed = v > 0;
            },
          }),
        ]),
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'custom-neg', text: 'Marking (+ / -)' }),
          el('select', {
            id: 'custom-neg',
            onChange: (ev) => {
              customNeg = ev.target.value;
            },
          }, [
            el('option', { value: '1/3', text: '+1 / -1/3 (RRB style)', selected: true }),
            el('option', { value: '1/4', text: '+1 / -1/4 (Banking style)' }),
            el('option', { value: '1/2', text: '+2 / -1/2 (SSC style)' }),
            el('option', { value: '0', text: '+1 / No negative marking' }),
          ]),
        ]),
      ]),
      el('label', { className: 'checkbox-row small' }, [
        el('input', {
          type: 'checkbox',
          checked: customShuffleOpts,
          onChange: (ev) => {
            customShuffleOpts = ev.target.checked;
          },
        }),
        el('span', { text: 'Randomize option order (preserving EN/HI alignment & answer mapping)' }),
      ]),
      customErr,
      el('div', { className: 'flex-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: lang === 'hi' ? 'कस्टम टेस्ट शुरू करें' : 'Build & Start Custom Test',
          onClick: () => {
            customErr.textContent = '';
            const avail = getCustomPoolCount();
            if (customPools.size === 0 || avail === 0) {
              customErr.textContent = 'Select at least one subject pool with available questions.';
              return;
            }
            if (customCount < 1 || customCount > avail) {
              customErr.textContent = `Requested ${customCount} questions, but only ${avail} eligible questions exist for your filters.`;
              return;
            }
            const negMap = {
              '1/3': { pos: 1, neg: { numerator: 1, denominator: 3 } },
              '1/4': { pos: 1, neg: { numerator: 1, denominator: 4 } },
              '1/2': { pos: 2, neg: { numerator: 1, denominator: 2 } },
              '0': { pos: customPos, neg: { numerator: 0, denominator: 1 } },
            };
            const scheme = negMap[customNeg] || negMap['1/3'];
            launchFlexible({
              mode: 'custom_test',
              title_en: `Custom Practice (${customCount} Qs)`,
              title_hi: `कस्टम अभ्यास (${customCount} प्रश्न)`,
              subjectPools: Array.from(customPools),
              difficulty: customDiff,
              count: customCount,
              isTimed: customTimed,
              durationMin: customDuration,
              positiveMarks: scheme.pos,
              negativeMarks: scheme.neg,
              randomizeOptions: customShuffleOpts,
              showInstantExplanation: !customTimed,
            });
          },
        }),
      ]),
    ])
  );

  return root;
}

export async function renderDailyPracticeView(ctx) {
  const { lang, includePendingReviewStarter, candidateName } = ctx.state;
  const todayStr = new Date().toISOString().slice(0, 10);
  const allQuestions = await ctx.repo.getAllQuestions();
  const eligible = filterEligibleQuestions(allQuestions, { includePendingReview: includePendingReviewStarter });

  return el('div', { className: 'card stack-md' }, [
    el('span', { className: 'badge badge-blue', text: `Daily Seed: ${todayStr}` }),
    el('h1', { text: lang === 'hi' ? 'दैनिक अभ्यास (10 प्रश्न)' : 'Daily Practice Set (10 Questions)' }),
    el('p', { className: 'muted', text: lang === 'hi' ? 'आज की तारीख के आधार पर 10 मिश्रित अभ्यास प्रश्नों का त्वरित सेट। (लोकल डेमो मोड)' : 'Deterministic 10-question mixed practice set seeded for today in Local Demo mode.' }),
    eligible.length === 0
      ? el('p', { className: 'notice-banner', text: t('emptyNoTest', lang) })
      : el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: lang === 'hi' ? 'आज का दैनिक अभ्यास शुरू करें' : 'Start Today’s Daily Practice (10 Qs / 10 min)',
          onClick: async () => {
            const res = buildFlexibleAttempt({
              mode: 'daily_practice',
              title_en: `Daily Practice (${todayStr})`,
              title_hi: `दैनिक अभ्यास (${todayStr})`,
              allQuestions,
              catalog: ctx.catalog,
              count: Math.min(10, eligible.length),
              isTimed: true,
              durationMin: 10,
              positiveMarks: 1,
              negativeMarks: { numerator: 1, denominator: 3 },
              includePendingReview: includePendingReviewStarter,
              seed: `daily:${todayStr}`,
              candidateName,
            });
            if (res.ok) {
              await ctx.repo.saveAttempt(res.attempt);
              navigate(`/attempt/${res.attempt.id}`);
            }
          },
        }),
  ]);
}

export async function renderPyqView(ctx) {
  const { lang, candidateName } = ctx.state;
  const allQuestions = await ctx.repo.getAllQuestions();
  const verifiedPyqs = allQuestions.filter((q) => q.origin === 'verified_pyq' && q.reviewStatus === 'published');

  return el('div', { className: 'card stack-md' }, [
    el('h1', { text: t('navPyq', lang) }),
    verifiedPyqs.length === 0
      ? el('div', { className: 'stack-sm' }, [
          el('div', { className: 'notice-banner', text: lang === 'hi' ? 'अभी कोई सत्यापित आधिकारिक PYQ प्रकाशित नहीं है। हम बिना आधिकारिक अनुमति व सत्यापन के नकली PYQ प्रदर्शित नहीं करते।' : 'No verified official PYQs are published yet. Mock Setu does not fabricate previous-year papers or copy third-party banks without rights and verification.' }),
          el('p', { className: 'muted small', text: lang === 'hi' ? 'नवीनतम अभ्यास के लिए आप हमारे मौलिक प्रैक्टिस मॉक टेस्ट आज़मा सकते हैं या लोकल एडमिन से सत्यापित स्रोत सहित प्रश्न जोड़ सकते हैं।' : 'Try our original practice blueprints in Mock Tests, or import human-verified PYQs with attributable source metadata via Local Admin.' }),
          el('div', { className: 'flex-row' }, [
            el('a', { className: 'btn btn-primary btn-sm', href: buildHash('/mocks'), text: lang === 'hi' ? 'मॉक टेस्ट देखें' : 'Browse Practice Mocks' }),
            el('a', { className: 'btn btn-sm', href: buildHash('/admin'), text: lang === 'hi' ? 'लोकल एडमिन में आयात करें' : 'Import in Local Admin' }),
          ]),
        ])
      : el('div', { className: 'stack-sm' }, [
          el('p', { text: `${verifiedPyqs.length} verified PYQ item(s) available.` }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Practice Verified PYQs',
            onClick: async () => {
              const res = buildFlexibleAttempt({
                mode: 'topic_practice',
                title_en: 'Verified PYQ Practice',
                title_hi: 'सत्यापित PYQ अभ्यास',
                allQuestions: verifiedPyqs,
                catalog: ctx.catalog,
                count: verifiedPyqs.length,
                isTimed: false,
                showInstantExplanation: true,
                includePendingReview: false,
                candidateName,
              });
              if (res.ok) {
                await ctx.repo.saveAttempt(res.attempt);
                navigate(`/attempt/${res.attempt.id}`);
              }
            },
          }),
        ]),
  ]);
}

export async function renderStudyView(ctx) {
  const { lang } = ctx.state;
  const resources = await ctx.repo.getStudyResources();

  return el('div', { className: 'card stack-md' }, [
    el('h1', { text: t('navStudy', lang) }),
    resources.length === 0
      ? el('div', { className: 'stack-sm' }, [
          el('div', { className: 'notice-banner', text: lang === 'hi' ? 'अभी कोई अनुमोदित अध्ययन सामग्री प्रकाशित नहीं है।' : 'No approved study resources have been added yet.' }),
          el('p', { className: 'muted small', text: lang === 'hi' ? 'लोकल एडमिन कार्यक्षेत्र से आप अध्ययन नोट्स या सत्यापित संदर्भ लिंक जोड़ सकते हैं।' : 'Use Local Admin to add study notes or verified reference links without broken placeholder PDFs.' }),
          el('a', { className: 'btn btn-sm', href: buildHash('/admin'), text: lang === 'hi' ? 'एडमिन खोलें' : 'Open Local Admin' }),
        ])
      : el('div', { className: 'grid-2' }, resources.map((r) =>
          el('article', { className: 'card-pale stack-sm' }, [
            el('h3', { text: r.title }),
            el('p', { className: 'small muted', text: r.summary }),
            r.url ? el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open Resource ↗' }) : null,
          ])
        )),
  ]);
}
