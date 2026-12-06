/**
 * Results, Analytics, Bilingual Solutions Review, Report-an-Error, Print Report, and Retake View.
 */
import { el, formatDateTime, formatShortDuration } from '../utils/dom.js';
import { formatMarkingScheme } from '../utils/fraction.js';
import { pickLocalized, pickLocalizedOptions } from '../utils/i18n.js';
import { buildHash, navigate } from '../utils/router.js';
import { buildExamMockAttempt, buildFlexibleAttempt, buildRetakeAttempt } from '../engine/testBuilder.js';
import { showModal } from './shell.js';

export async function renderResultsView(ctx, routeInfo) {
  const { lang, includePendingReviewStarter, candidateName } = ctx.state;
  const attemptId = routeInfo.param;
  const attempt = await ctx.repo.getAttempt(attemptId);

  if (!attempt || attempt.status !== 'submitted' || !attempt.result) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Submitted Result Not Found' }),
      el('a', { className: 'btn btn-primary btn-sm', href: '#/dashboard', text: 'Go to Dashboard' }),
    ]);
  }

  const res = attempt.result;
  const bookmarks = new Set((await ctx.repo.getBookmarks()).map((b) => b.questionId));
  const allAttempts = await ctx.repo.getAllAttempts();

  // Comparable local cohort (only when multiple submitted attempts exist for the same paper/exam)
  const comparableKey = attempt.blueprintSlug || attempt.examId || null;
  const comparable = comparableKey
    ? allAttempts.filter((a) => a.status === 'submitted' && (a.blueprintSlug === comparableKey || a.examId === comparableKey) && a.result)
    : [];
  let percentileText = 'Local single attempt (percentiles require comparable cohort attempts).';
  if (comparable.length >= 2) {
    const belowOrEq = comparable.filter((a) => a.result.netScoreNumber <= res.netScoreNumber).length;
    const pct = Math.round((belowOrEq / comparable.length) * 100);
    percentileText = `Local Attempt Standing: ${pct}th percentile across ${comparable.length} local attempts on this device.`;
  }

  let outcomeFilter = 'all';
  let sectionFilter = 'all';
  const reviewListEl = el('div', { className: 'stack-md' });

  function renderReviewCards() {
    const items = res.itemResults.filter((item) => {
      if (sectionFilter !== 'all' && item.sectionId !== sectionFilter) return false;
      if (outcomeFilter === 'correct' && item.outcome !== 'correct') return false;
      if (outcomeFilter === 'wrong' && item.outcome !== 'wrong') return false;
      if (outcomeFilter === 'skipped' && item.outcome !== 'skipped') return false;
      if (outcomeFilter === 'marked' && !item.marked) return false;
      if (outcomeFilter === 'bookmarked' && !bookmarks.has(item.id)) return false;
      return true;
    });

    if (items.length === 0) {
      reviewListEl.replaceChildren(el('p', { className: 'card-pale muted', text: 'No questions match the selected filter.' }));
      return;
    }

    reviewListEl.replaceChildren(
      ...items.map((item, idx) => {
        const snap = attempt.questionSnapshots?.[item.id];
        if (!snap) return null;
        const policy = snap.languagePolicy || 'bilingual';
        const stem = pickLocalized(snap, 'question', lang, policy);
        const opts = pickLocalizedOptions(snap, lang, policy);
        const expl = pickLocalized(snap, 'explanation', lang, policy);

        const outcomeBadge =
          item.outcome === 'correct'
            ? el('span', { className: 'badge badge-green', text: `Correct (+${item.itemScoreExact})` })
            : item.outcome === 'wrong'
              ? el('span', { className: 'badge badge-danger', text: `Wrong (${item.itemScoreExact})` })
              : el('span', { className: 'badge', text: 'Skipped (0)' });

        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('div', { className: 'flex-row' }, [
              el('strong', { text: `#${idx + 1} (${snap.id})` }),
              outcomeBadge,
              el('span', { className: 'badge', text: snap.topic?.replaceAll('_', ' ') || snap.subjectPool }),
              el('span', { className: 'small muted', text: `Time: ${formatShortDuration(item.timeMs / 1000)}` }),
            ]),
            el('div', { className: 'flex-row no-print' }, [
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: bookmarks.has(snap.id) ? '★ Bookmarked' : '☆ Bookmark',
                onClick: async () => {
                  const added = await ctx.repo.toggleBookmark(snap);
                  if (added) bookmarks.add(snap.id);
                  else bookmarks.delete(snap.id);
                  renderReviewCards();
                },
              }),
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Report Issue',
                onClick: () => {
                  let reason = 'answer_key';
                  let detail = '';
                  showModal({
                    title: `Report Issue on ${snap.id}`,
                    bodyNodes: [
                      el('label', { className: 'field-label', text: 'Issue Type' }),
                      el('select', { onChange: (ev) => { reason = ev.target.value; } }, [
                        el('option', { value: 'answer_key', text: 'Incorrect Answer Key' }),
                        el('option', { value: 'translation', text: 'Hindi / English Translation Issue' }),
                        el('option', { value: 'typo', text: 'Typo / Ambiguous Options' }),
                        el('option', { value: 'explanation', text: 'Explanation Issue' }),
                      ]),
                      el('label', { className: 'field-label', text: 'Details' }),
                      el('textarea', { placeholder: 'Describe the issue...', onInput: (ev) => { detail = ev.target.value; } }),
                    ],
                    actions: [
                      { label: 'Cancel' },
                      {
                        label: 'Submit Report',
                        variant: 'btn-primary',
                        onClick: async () => {
                          await ctx.repo.saveIssueReport({
                            questionId: snap.id,
                            attemptId: attempt.id,
                            reason,
                            detail: detail.trim() || 'No extra note',
                          });
                        },
                      },
                    ],
                  });
                },
              }),
            ]),
          ]),
          el('p', { className: 'q-stem', style: { marginBottom: '6px' }, text: stem.text }),
          el('div', {}, opts.options.map((optText, optIdx) => {
            const isCorrect = optIdx === item.correctIndex;
            const isChosen = optIdx === item.chosenIndex;
            const cls = isCorrect ? 'review-opt is-correct' : isChosen ? 'review-opt is-wrong' : 'review-opt';
            return el('div', { className: cls }, [
              el('strong', { text: `${String.fromCharCode(65 + optIdx)}. ` }),
              el('span', { text: optText }),
              isCorrect ? el('span', { className: 'badge badge-green', style: { marginLeft: '8px' }, text: 'Correct Answer ✓' }) : null,
              isChosen && !isCorrect ? el('span', { className: 'badge badge-danger', style: { marginLeft: '8px' }, text: 'Your Choice ✕' }) : null,
              isChosen && isCorrect ? el('span', { className: 'badge badge-green', style: { marginLeft: '8px' }, text: 'Your Choice' }) : null,
            ]);
          })),
          el('div', { className: 'card-pale small' }, [
            el('strong', { text: lang === 'hi' ? 'व्याख्या: ' : 'Explanation: ' }),
            el('span', {
              text: expl.text || (lang === 'hi' ? 'इस प्रश्न के लिए अभी व्याख्या जोड़ी जानी बाकी है।' : 'Explanation has not been added for this item yet.'),
            }),
          ]),
        ]);
      })
    );
  }

  let customRetakeMin = attempt.configuredDurationMin || 15;

  const root = el('div', { className: 'stack-lg' });

  // Header & Actions
  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('span', { className: 'badge badge-blue', text: 'Practice Score Report (Not an Official Scorecard)' }),
          el('h1', { style: { marginTop: '6px' }, text: lang === 'hi' ? attempt.title_hi : attempt.title_en }),
          el('p', { className: 'small muted', text: `Candidate: ${attempt.candidateName || 'Guest Learner'} • Submitted: ${formatDateTime(attempt.submittedAtMs, lang)} • Marking: ${formatMarkingScheme(attempt.positiveMarks, attempt.negativeMarks)}` }),
        ]),
        el('div', { className: 'flex-row no-print' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            text: `Retake Same Paper (${attempt.configuredDurationMin || 'Untimed'} min)`,
            onClick: async () => {
              const r = buildRetakeAttempt(attempt, { candidateName });
              if (r.ok) {
                await ctx.repo.saveAttempt(r.attempt);
                navigate(`/attempt/${r.attempt.id}`);
              }
            },
          }),
          attempt.isTimed
            ? el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Custom Duration Retake',
                onClick: () => {
                  showModal({
                    title: 'Retake With Custom Duration',
                    bodyNodes: [
                      el('label', { className: 'field-label', text: 'Duration (minutes)' }),
                      el('input', {
                        type: 'number',
                        min: 1,
                        max: 300,
                        value: customRetakeMin,
                        onInput: (ev) => {
                          customRetakeMin = Number(ev.target.value) || attempt.configuredDurationMin;
                        },
                      }),
                    ],
                    actions: [
                      { label: 'Cancel' },
                      {
                        label: 'Start Retake',
                        variant: 'btn-primary',
                        onClick: async () => {
                          const r = buildRetakeAttempt(attempt, { customDurationMin: customRetakeMin, candidateName });
                          if (r.ok) {
                            await ctx.repo.saveAttempt(r.attempt);
                            navigate(`/attempt/${r.attempt.id}`);
                          }
                        },
                      },
                    ],
                  });
                },
              })
            : null,
          attempt.examId
            ? el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'New Random Mock',
                onClick: async () => {
                  const exam = ctx.catalog.getExam(attempt.examId);
                  const allQ = await ctx.repo.getAllQuestions();
                  const r = buildExamMockAttempt({
                    exam,
                    allQuestions: allQ,
                    catalog: ctx.catalog,
                    includePendingReview: includePendingReviewStarter,
                    allowShorterPractice: attempt.mode === 'shorter_practice',
                    candidateName,
                  });
                  if (r.ok) {
                    await ctx.repo.saveAttempt(r.attempt);
                    navigate(`/attempt/${r.attempt.id}`);
                  }
                },
              })
            : null,
          res.wrongQuestionIds.length > 0
            ? el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: `Reattempt Mistakes (${res.wrongQuestionIds.length})`,
                onClick: async () => {
                  const allQ = await ctx.repo.getAllQuestions();
                  const r = buildFlexibleAttempt({
                    mode: 'wrong_revision',
                    title_en: `Mistakes Revision — ${attempt.title_en}`,
                    title_hi: `गलतियों का पुनरावलोकन — ${attempt.title_hi}`,
                    allQuestions: allQ,
                    catalog: ctx.catalog,
                    questionIds: res.wrongQuestionIds,
                    count: res.wrongQuestionIds.length,
                    isTimed: false,
                    showInstantExplanation: true,
                    includePendingReview: true,
                    candidateName,
                  });
                  if (r.ok) {
                    await ctx.repo.saveAttempt(r.attempt);
                    navigate(`/attempt/${r.attempt.id}`);
                  }
                },
              })
            : null,
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Print / PDF', onClick: () => window.print() }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Export JSON',
            onClick: () => {
              const blob = new Blob([JSON.stringify(attempt, null, 2)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `mock-setu-result-${attempt.id}.json`;
              a.click();
            },
          }),
        ]),
      ]),

      el('div', { className: 'grid-4' }, [
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Net Score / Max' }),
          el('strong', { style: { fontSize: '1.45rem' }, text: `${res.netScoreDisplay} / ${res.maxScoreDisplay}` }),
          el('div', { className: 'small muted', text: `Exact: ${res.netScoreExact}` }),
        ]),
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Positive / Negative' }),
          el('strong', { style: { fontSize: '1.35rem' }, text: `+${res.earnedPositiveDisplay} / -${res.deductedNegativeDisplay}` }),
          el('div', { className: 'small muted', text: `Exact deduction: -${res.deductedNegativeExact}` }),
        ]),
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Accuracy' }),
          el('strong', { style: { fontSize: '1.35rem' }, text: res.accuracyDisplay }),
          el('div', { className: 'small muted', text: `${res.correct}✓  ${res.wrong}✕  ${res.skipped} skipped` }),
        ]),
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Time Spent' }),
          el('strong', { style: { fontSize: '1.35rem' }, text: formatShortDuration(res.totalTimeSec) }),
          el('div', { className: 'small muted', text: `${res.attempted}/${res.totalQuestions} attempted` }),
        ]),
      ]),
      el('p', { className: 'small muted', text: percentileText }),
    ])
  );

  // Section Breakdown & Weak Topics
  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { text: lang === 'hi' ? 'अनुभाग और विषय विश्लेषण' : 'Section & Topic Breakdown' }),
      el('div', { className: 'table-wrap' }, [
        el('table', {}, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: 'Section' }),
            el('th', { text: 'Attempted' }),
            el('th', { text: 'Correct' }),
            el('th', { text: 'Wrong' }),
            el('th', { text: 'Score' }),
            el('th', { text: 'Time' }),
          ])),
          el('tbody', {}, res.sectionBreakdown.map((s) =>
            el('tr', {}, [
              el('td', { text: lang === 'hi' ? s.title_hi : s.title_en }),
              el('td', { text: `${s.attempted} / ${s.total}` }),
              el('td', { text: String(s.correct) }),
              el('td', { text: String(s.wrong) }),
              el('td', { text: `${s.scoreDisplay} / ${s.maxDisplay}` }),
              el('td', { text: formatShortDuration(s.timeMs / 1000) }),
            ])
          )),
        ]),
      ]),
      res.weakTopics.length > 0
        ? el('div', { className: 'card-pale stack-sm' }, [
            el('h3', { text: lang === 'hi' ? 'दोहराने योग्य कमजोर विषय' : 'Topics Recommended for Revision' }),
            el('div', { className: 'flex-row' }, res.weakTopics.map((wt) =>
              el('span', {
                className: 'badge badge-warn',
                text: `${wt.topic.replaceAll('_', ' ')}: ${wt.wrong} wrong (${wt.accuracyPct ?? 0}% acc)`,
              })
            )),
          ])
        : null,
    ])
  );

  // Solutions & Filters
  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: lang === 'hi' ? 'उत्तर कुंजी व द्विभाषी व्याख्या' : 'Question-by-Question Review & Solutions' }),
        el('div', { className: 'flex-row no-print' }, [
          el('select', {
            'aria-label': 'Filter questions by outcome',
            onChange: (ev) => {
              outcomeFilter = ev.target.value;
              renderReviewCards();
            },
          }, [
            el('option', { value: 'all', text: `All (${res.totalQuestions})` }),
            el('option', { value: 'wrong', text: `Wrong (${res.wrong})` }),
            el('option', { value: 'correct', text: `Correct (${res.correct})` }),
            el('option', { value: 'skipped', text: `Skipped (${res.skipped})` }),
            el('option', { value: 'marked', text: 'Marked for Review' }),
            el('option', { value: 'bookmarked', text: 'Bookmarked' }),
          ]),
          el('select', {
            'aria-label': 'Filter by section',
            onChange: (ev) => {
              sectionFilter = ev.target.value;
              renderReviewCards();
            },
          }, [
            el('option', { value: 'all', text: 'All Sections' }),
            ...attempt.sections.map((s) => el('option', { value: s.sectionId, text: lang === 'hi' ? s.title_hi : s.title_en })),
          ]),
        ]),
      ]),
      reviewListEl,
    ])
  );

  renderReviewCards();
  return root;
}
