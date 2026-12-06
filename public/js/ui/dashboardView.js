/**
 * My Dashboard View: Attempt History, Unfinished Attempts, Study Goals,
 * Bookmarks, Mistake Notebook, Personal Export & Data Clear.
 */
import { el, formatDateTime } from '../utils/dom.js';
import { t } from '../utils/i18n.js';
import { buildHash, navigate } from '../utils/router.js';
import { buildFlexibleAttempt } from '../engine/testBuilder.js';
import { showModal } from './shell.js';

export async function renderDashboardView(ctx) {
  const { lang, dailyGoalQuestions, weeklyGoalTests, candidateName } = ctx.state;
  const attempts = await ctx.repo.getAllAttempts();
  const bookmarks = await ctx.repo.getBookmarks();
  const allQuestions = await ctx.repo.getAllQuestions();

  const submitted = attempts.filter((a) => a.status === 'submitted' && a.result);
  const unfinished = attempts.filter((a) => a.status === 'in_progress');

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todaySolved = submitted
    .filter((a) => new Date(a.submittedAtMs || 0).toISOString().slice(0, 10) === todayPrefix)
    .reduce((acc, a) => acc + (a.result.attempted || 0), 0);

  const weekAgoMs = Date.now() - 7 * 24 * 3600 * 1000;
  const weekTests = submitted.filter((a) => (a.submittedAtMs || 0) >= weekAgoMs).length;

  // Mistake notebook deduplicated across all submitted attempts
  const mistakeMap = new Map();
  for (const att of submitted) {
    for (const item of att.result.itemResults || []) {
      if (item.outcome === 'wrong' && !mistakeMap.has(item.id)) {
        const snap = att.questionSnapshots?.[item.id];
        if (snap) mistakeMap.set(item.id, snap);
      }
    }
  }
  const mistakes = Array.from(mistakeMap.values());

  let goalQInput = dailyGoalQuestions;
  let goalWInput = weeklyGoalTests;

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('h1', { text: t('navDashboard', lang) }),
          el('p', { className: 'small muted', text: 'Local device progress, immutable attempt records, bookmarks, and mistake notebook.' }),
        ]),
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Export Personal Records',
            onClick: async () => {
              const data = {
                exportedAt: new Date().toISOString(),
                preferences: ctx.repo.getPreferences(),
                attempts,
                bookmarks,
              };
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'mock-setu-personal-records.json';
              a.click();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-danger-outline btn-sm',
            text: 'Clear History',
            onClick: () => {
              showModal({
                title: 'Clear Personal Attempt History & Bookmarks?',
                bodyNodes: [el('p', { text: 'This deletes your local attempts and bookmarks on this browser. Your question bank remains intact.' })],
                actions: [
                  { label: 'Cancel' },
                  {
                    label: 'Delete History',
                    variant: 'btn-danger',
                    onClick: async () => {
                      await ctx.repo.clearPersonalHistory();
                      ctx.refresh();
                    },
                  },
                ],
              });
            },
          }),
        ]),
      ]),
      el('div', { className: 'grid-4' }, [
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Completed Tests' }), el('strong', { style: { fontSize: '1.4rem' }, text: String(submitted.length) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Today Questions Attempted' }), el('strong', { style: { fontSize: '1.4rem' }, text: `${todaySolved} / ${dailyGoalQuestions}` })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: '7-Day Completed Mocks' }), el('strong', { style: { fontSize: '1.4rem' }, text: `${weekTests} / ${weeklyGoalTests}` })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Bookmarks / Mistakes' }), el('strong', { style: { fontSize: '1.4rem' }, text: `${bookmarks.length} / ${mistakes.length}` })]),
      ]),
    ]),

    // Study Goals
    el('section', { className: 'card stack-sm' }, [
      el('h2', { text: 'Study Goals' }),
      el('div', { className: 'form-grid' }, [
        el('div', {}, [
          el('label', { className: 'field-label', text: 'Daily Target Questions' }),
          el('input', { type: 'number', min: 5, max: 500, value: goalQInput, onInput: (ev) => { goalQInput = Number(ev.target.value) || 25; } }),
        ]),
        el('div', {}, [
          el('label', { className: 'field-label', text: 'Weekly Target Mocks' }),
          el('input', { type: 'number', min: 1, max: 50, value: goalWInput, onInput: (ev) => { goalWInput = Number(ev.target.value) || 4; } }),
        ]),
        el('div', { style: { display: 'flex', alignItems: 'flex-end' } }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            text: 'Save Study Goals',
            onClick: () => {
              ctx.saveStudyGoals(goalQInput, goalWInput);
              ctx.refresh();
            },
          }),
        ]),
      ]),
    ]),

    // Unfinished Attempts
    unfinished.length > 0
      ? el('section', { className: 'card stack-sm' }, [
          el('h2', { text: 'Unfinished Attempts' }),
          ...unfinished.map((att) =>
            el('div', { className: 'space-between card-pale' }, [
              el('div', {}, [
                el('strong', { text: lang === 'hi' ? att.title_hi : att.title_en }),
                el('div', { className: 'small muted', text: `Started ${formatDateTime(att.startedAtMs, lang)} • Q${(att.currentIndex || 0) + 1}/${att.questionOrder.length}` }),
              ]),
              el('div', { className: 'flex-row' }, [
                el('a', { className: 'btn btn-primary btn-sm', href: buildHash(`/attempt/${att.id}`), text: 'Resume' }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: 'Discard',
                  onClick: async () => {
                    await ctx.repo.deleteAttempt(att.id);
                    ctx.refresh();
                  },
                }),
              ]),
            ])
          ),
        ])
      : null,

    // Completed Attempts History
    el('section', { className: 'card stack-md' }, [
      el('h2', { text: 'Attempt History (Immutable Snapshots)' }),
      submitted.length === 0
        ? el('p', { className: 'muted', text: t('emptyNoAttempts', lang) })
        : el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [
                el('th', { text: 'Test' }),
                el('th', { text: 'Date' }),
                el('th', { text: 'Score' }),
                el('th', { text: 'Accuracy' }),
                el('th', { text: 'Action' }),
              ])),
              el('tbody', {}, submitted.map((att) =>
                el('tr', {}, [
                  el('td', { text: lang === 'hi' ? att.title_hi : att.title_en }),
                  el('td', { text: formatDateTime(att.submittedAtMs, lang) }),
                  el('td', { text: `${att.result.netScoreDisplay} / ${att.result.maxScoreDisplay}` }),
                  el('td', { text: att.result.accuracyDisplay }),
                  el('td', {}, el('a', { className: 'btn btn-sm', href: buildHash(`/results/${att.id}`), text: 'View Report' })),
                ])
              )),
            ]),
          ]),
    ]),

    // Mistake Notebook & Bookmarks
    el('div', { className: 'grid-2' }, [
      el('section', { className: 'card stack-sm' }, [
        el('div', { className: 'space-between' }, [
          el('h2', { text: `Mistake Notebook (${mistakes.length})` }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            disabled: mistakes.length === 0,
            text: 'Practice All Mistakes',
            onClick: async () => {
              const res = buildFlexibleAttempt({
                mode: 'wrong_revision',
                title_en: 'Mistake Notebook Revision',
                title_hi: 'गलती नोटबुक पुनरावलोकन',
                allQuestions: allQuestions.length ? allQuestions : mistakes,
                catalog: ctx.catalog,
                questionIds: mistakes.map((m) => m.id),
                count: mistakes.length,
                isTimed: false,
                showInstantExplanation: true,
                includePendingReview: true,
                candidateName,
              });
              if (res.ok) {
                await ctx.repo.saveAttempt(res.attempt);
                navigate(`/attempt/${res.attempt.id}`);
              }
            },
          }),
        ]),
        mistakes.length === 0
          ? el('p', { className: 'muted small', text: 'Wrong-answered questions from completed tests appear here automatically.' })
          : el('ul', { className: 'stack-sm', style: { paddingLeft: '18px', margin: 0 } }, mistakes.slice(0, 8).map((m) =>
              el('li', { className: 'small', text: `${m.id}: ${(lang === 'hi' && m.question_hi) ? m.question_hi : m.question_en}` })
            )),
      ]),
      el('section', { className: 'card stack-sm' }, [
        el('div', { className: 'space-between' }, [
          el('h2', { text: `Bookmarked Questions (${bookmarks.length})` }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            disabled: bookmarks.length === 0,
            text: 'Practice Bookmarks',
            onClick: async () => {
              const res = buildFlexibleAttempt({
                mode: 'bookmarked',
                title_en: 'Bookmarked Questions Set',
                title_hi: 'बुकमार्क प्रश्न अभ्यास',
                allQuestions,
                catalog: ctx.catalog,
                questionIds: bookmarks.map((b) => b.questionId),
                count: bookmarks.length,
                isTimed: false,
                showInstantExplanation: true,
                includePendingReview: true,
                candidateName,
              });
              if (res.ok) {
                await ctx.repo.saveAttempt(res.attempt);
                navigate(`/attempt/${res.attempt.id}`);
              }
            },
          }),
        ]),
        bookmarks.length === 0
          ? el('p', { className: 'muted small', text: 'Bookmark questions inside a test or results review to revise them later.' })
          : el('ul', { className: 'stack-sm', style: { paddingLeft: '18px', margin: 0 } }, bookmarks.slice(0, 8).map((b) =>
              el('li', { className: 'small', text: `${b.questionId}: ${(lang === 'hi' && b.snapshot?.question_hi) ? b.snapshot.question_hi : b.snapshot?.question_en || ''}` })
            )),
      ]),
    ]),
  ]);
}
