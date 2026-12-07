/**
 * Production Results, Exact Rational Score Analysis, Chart.js Visuals,
 * Cohort Rank/Percentile, Bilingual Solutions, Issue Reporting & Print Scorecard.
 */
import Chart from 'chart.js/auto';
import { el, formatDateTime, formatShortDuration, renderMathSafeText } from '../../lib/dom.js';
import { formatMarkingScheme, formatRationalDisplay, formatRationalExact } from '../../lib/fraction.js';
import { navigate } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { pickOptions, pickText } from '../../i18n/strings.js';
import { getStoredGuestToken } from '../auth/authService.js';
import { openModal, showToast } from '../../components/shell.js';

export async function renderResultsView(ctx, routeInfo) {
  const { lang, user } = ctx.state;
  const attemptId = routeInfo.param;
  const client = getSupabaseClient();
  const guestToken = user ? null : getStoredGuestToken();

  const [resCall, revCall] = await Promise.all([
    client.rpc('get_result', { p_attempt_id: attemptId, p_guest_token: guestToken }),
    client.rpc('get_review', { p_attempt_id: attemptId, p_guest_token: guestToken }),
  ]);

  if (resCall.error || !resCall.data) {
    return el('div', { className: 'card notice-banner danger stack-md' }, [
      el('h1', { text: 'Result Not Accessible' }),
      el('p', { text: resCall.error?.message || 'Unable to load result.' }),
      el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Go Home', onClick: () => navigate('/') }),
    ]);
  }

  const attempt = resCall.data.attempt;
  const result = resCall.data.result;
  const items = revCall.data?.items || [];

  // Optional cohort rank lookup for ranked fixed tests
  let rankInfo = null;
  if (attempt.test_version_id && attempt.is_ranked_eligible) {
    const { data: rk } = await client.rpc('get_rank', {
      p_test_version_id: attempt.test_version_id,
      p_attempt_id: attempt.id,
    });
    rankInfo = rk;
  }

  // Own past attempts comparison on same test
  let pastComparison = null;
  if (user && attempt.test_id) {
    const { data: past } = await client
      .from('attempts')
      .select('id, created_at, attempt_results(score_num, score_den, accuracy_pct)')
      .eq('user_id', user.id)
      .eq('test_id', attempt.test_id)
      .eq('status', 'submitted')
      .order('created_at', { ascending: false })
      .limit(5);
    pastComparison = past || [];
  }

  // Bookmarks for signed-in user
  const bookmarkIds = new Set();
  if (user) {
    const { data: bm } = await client.from('bookmarks').select('question_id').eq('user_id', user.id);
    (bm || []).forEach((b) => bookmarkIds.add(b.question_id));
  }

  const chartCanvas = el('canvas', { style: { maxHeight: '260px' } });
  const secBreakdown = result.section_breakdown || [];
  if (secBreakdown.length > 0) {
    setTimeout(() => {
      new Chart(chartCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: secBreakdown.map((s) => (lang === 'hi' ? s.title_hi : s.title_en)),
          datasets: [
            { label: 'Correct', data: secBreakdown.map((s) => s.correct), backgroundColor: '#15803D' },
            { label: 'Wrong', data: secBreakdown.map((s) => s.wrong), backgroundColor: '#B91C1C' },
            { label: 'Skipped', data: secBreakdown.map((s) => s.skipped), backgroundColor: '#CBD5E1' },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } },
        },
      });
    }, 20);
  }

  let outcomeFilter = 'all';
  const reviewWrap = el('div', { className: 'stack-md' });

  function renderReviewItems() {
    const filtered = items.filter((it) => {
      const outcome = it.chosen_index === null || it.chosen_index === undefined ? 'skipped' : it.chosen_index === it.correct_index ? 'correct' : 'wrong';
      if (outcomeFilter === 'correct' && outcome !== 'correct') return false;
      if (outcomeFilter === 'wrong' && outcome !== 'wrong') return false;
      if (outcomeFilter === 'skipped' && outcome !== 'skipped') return false;
      if (outcomeFilter === 'marked' && !it.is_marked) return false;
      return true;
    });

    if (filtered.length === 0) {
      reviewWrap.replaceChildren(el('p', { className: 'card-pale muted', text: 'No questions match the selected filter.' }));
      return;
    }

    reviewWrap.replaceChildren(
      ...filtered.map((it) => {
        const outcome = it.chosen_index === null || it.chosen_index === undefined ? 'skipped' : it.chosen_index === it.correct_index ? 'correct' : 'wrong';
        const stem = pickText(it, 'question', lang, it.language_policy);
        const opts = pickOptions(it, lang, it.language_policy);
        const expl = pickText(it, 'explanation', lang, it.language_policy);

        const stemNode = el('p', { className: 'q-stem', style: { marginBottom: '6px' } });
        stemNode.appendChild(renderMathSafeText(stem));

        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('div', { className: 'flex-row' }, [
              el('strong', { text: `Q${it.sort_order + 1} (${it.question_id})` }),
              el('span', {
                className: outcome === 'correct' ? 'badge badge-green' : outcome === 'wrong' ? 'badge badge-danger' : 'badge',
                text: outcome === 'correct' ? 'Correct' : outcome === 'wrong' ? 'Wrong' : 'Skipped',
              }),
              el('span', { className: 'badge', text: it.topic }),
              el('span', { className: 'small muted', text: `Active time (est.): ${formatShortDuration((it.time_spent_ms || 0) / 1000)}` }),
            ]),
            el('div', { className: 'flex-row no-print' }, [
              user
                ? el('button', {
                    type: 'button',
                    className: 'btn btn-sm',
                    text: bookmarkIds.has(it.question_id) ? '★ Bookmarked' : '☆ Bookmark',
                    onClick: async () => {
                      if (bookmarkIds.has(it.question_id)) {
                        await client.from('bookmarks').delete().eq('user_id', user.id).eq('question_id', it.question_id);
                        bookmarkIds.delete(it.question_id);
                      } else {
                        await client.from('bookmarks').insert({ user_id: user.id, question_id: it.question_id });
                        bookmarkIds.add(it.question_id);
                      }
                      renderReviewItems();
                    },
                  })
                : null,
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Report Issue',
                onClick: () => {
                  let reason = 'answer_key';
                  let notes = '';
                  openModal({
                    title: `Report Issue — ${it.question_id}`,
                    bodyNodes: [
                      el('label', { className: 'field-label', text: 'Reason' }),
                      el('select', { onChange: (e) => { reason = e.target.value; } }, [
                        el('option', { value: 'answer_key', text: 'Incorrect Answer Key' }),
                        el('option', { value: 'translation', text: 'Translation / Bilingual Mismatch' }),
                        el('option', { value: 'explanation', text: 'Explanation Unclear / Wrong' }),
                        el('option', { value: 'typo', text: 'Typo / Formatting' }),
                      ]),
                      el('label', { className: 'field-label', text: 'Notes' }),
                      el('textarea', { onInput: (e) => { notes = e.target.value; } }),
                    ],
                    actions: [
                      { label: 'Cancel' },
                      {
                        label: 'Submit Report',
                        variant: 'btn-primary',
                        onClick: async () => {
                          const { error: repErr } = await client.rpc('submit_issue_report', {
                            p_question_id: it.question_id,
                            p_attempt_id: attempt.id,
                            p_reason: reason,
                            p_notes: notes,
                            p_guest_token: guestToken,
                          });
                          if (repErr) showToast(repErr.message);
                          else showToast('Issue report submitted for editorial review');
                        },
                      },
                    ],
                  });
                },
              }),
            ]),
          ]),
          stemNode,
          el('div', {}, opts.map((o, idx) => {
            const isCorrect = idx === it.correct_index;
            const isChosen = idx === it.chosen_index;
            const span = el('span', {});
            span.appendChild(renderMathSafeText(o));
            return el('div', { className: isCorrect ? 'review-opt is-correct' : isChosen ? 'review-opt is-wrong' : 'review-opt' }, [
              el('strong', { text: `${String.fromCharCode(65 + idx)}. ` }),
              span,
              isCorrect ? el('span', { className: 'badge badge-green', style: { marginLeft: '8px' }, text: 'Correct ✓' }) : null,
              isChosen && !isCorrect ? el('span', { className: 'badge badge-danger', style: { marginLeft: '8px' }, text: 'Chosen ✕' }) : null,
            ]);
          })),
          el('div', { className: 'card-pale small' }, [
            el('strong', { text: 'Explanation: ' }),
            expl ? renderMathSafeText(expl) : el('span', { text: 'Explanation not yet added.' }),
          ]),
        ]);
      })
    );
  }
  renderReviewItems();

  const scoreDisp = formatRationalDisplay(result.score_num, result.score_den);
  const maxDisp = formatRationalDisplay(result.max_score_num, result.max_score_den);
  const posDisp = formatRationalDisplay(result.positive_num, result.positive_den);
  const negDisp = formatRationalDisplay(result.negative_deducted_num, result.negative_deducted_den);
  const accDisp = result.accuracy_pct === null || result.accuracy_pct === undefined ? 'N/A (0 attempted)' : `${result.accuracy_pct}%`;
  const avgSec = Math.round(((result.total_time_ms || 0) / Math.max(1, items.length)) / 1000);
  const diffRows = result.difficulty_breakdown || [];
  const topicRows = result.topic_breakdown || [];
  const strongTopics = topicRows
    .filter((tRow) => Number(tRow.correct || 0) + Number(tRow.wrong || 0) > 0 && Number(tRow.correct || 0) / (Number(tRow.correct || 0) + Number(tRow.wrong || 0)) >= 0.75)
    .slice(0, 6);
  const weakPools = Array.from(new Set(items.filter((it) => it.chosen_index !== null && it.chosen_index !== it.correct_index).map((it) => it.section_id).filter(Boolean))).slice(0, 4);

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('span', { className: 'badge badge-blue', text: 'Mock Setu Score Report (Independent Practice — Not Official)' }),
          el('h1', { style: { marginTop: '6px' }, text: attempt.title_snapshot }),
          el('p', { className: 'small muted', text: `Submitted: ${formatDateTime(attempt.submitted_at, lang)} • Marking: ${formatMarkingScheme(attempt.positive_num, attempt.positive_den, attempt.negative_num, attempt.negative_den)}` }),
        ]),
        el('div', { className: 'flex-row no-print' }, [
          attempt.test_id
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: 'Reattempt Paper',
                onClick: async () => {
                  const { data: tst } = await client.from('tests').select('slug').eq('id', attempt.test_id).single();
                  if (tst?.slug) navigate(`/test/${tst.slug}`);
                },
              })
            : null,
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Print Score Report', onClick: () => window.print() }),
        ]),
      ]),
      el('div', { className: 'grid-4' }, [
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Net Score / Max' }),
          el('strong', { style: { fontSize: '1.45rem' }, text: `${scoreDisp} / ${maxDisp}` }),
          el('div', { className: 'small muted', text: `Exact: ${formatRationalExact(result.score_num, result.score_den)} (+${posDisp} / -${negDisp})` }),
        ]),
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Positive / Negative' }),
          el('strong', { style: { fontSize: '1.45rem' }, text: `+${posDisp} / -${negDisp}` }),
          el('div', { className: 'small muted', text: `Exact neg: -${formatRationalExact(result.negative_deducted_num, result.negative_deducted_den)}` }),
        ]),
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Accuracy' }),
          el('strong', { style: { fontSize: '1.45rem' }, text: accDisp }),
          el('div', { className: 'small muted', text: `${result.correct_count}✓  ${result.wrong_count}✕  ${result.skipped_count} skipped` }),
        ]),
        el('div', { className: 'card-pale' }, [
          el('div', { className: 'small muted', text: 'Time Spent & Avg / Q' }),
          el('strong', { style: { fontSize: '1.45rem' }, text: formatShortDuration((result.total_time_ms || 0) / 1000) }),
          el('div', { className: 'small muted', text: `Avg ${formatShortDuration(avgSec)}/Q • ${result.attempted_count} attempted` }),
        ]),
      ]),
      rankInfo
        ? el('div', { className: 'notice-banner' }, [
            el('strong', { text: 'Eligible Cohort Standing: ' }),
            el('span', {
              text: rankInfo.suppressed
                ? `${rankInfo.reason} (Current eligible cohort: ${rankInfo.eligible_cohort_size})`
                : `Rank #${rankInfo.rank} of ${rankInfo.eligible_cohort_size} (${rankInfo.percentile}th percentile) • ${rankInfo.tie_policy}`,
            }),
          ])
        : el('p', { className: 'small muted', text: 'Rankings apply only to signed-in first attempts on fixed ranked tests.' }),
    ]),

    secBreakdown.length > 0
      ? el('section', { className: 'card stack-md' }, [
          el('h2', { text: 'Section Performance' }),
          el('div', { style: { height: '240px' } }, [chartCanvas]),
        ])
      : null,

    diffRows.length > 0
      ? el('section', { className: 'card stack-md' }, [
          el('h2', { text: 'Difficulty-Wise Performance' }),
          el('div', { className: 'grid-3' }, diffRows.map((df) =>
            el('div', { className: 'card-pale stack-sm' }, [
              el('strong', { style: { textTransform: 'capitalize' }, text: df.difficulty }),
              el('div', { className: 'small muted', text: `${df.correct}✓ Correct • ${df.wrong}✕ Wrong • ${df.skipped} Skipped` }),
            ])
          )),
        ])
      : null,

    topicRows.length > 0
      ? el('section', { className: 'card stack-md' }, [
          el('h2', { text: 'Topic-Wise Breakdown' }),
          strongTopics.length > 0
            ? el('div', { className: 'flex-row' }, [
                el('span', { className: 'small muted', text: 'Strong Topics (>=75%):' }),
                ...strongTopics.map((st) => el('span', { className: 'badge badge-green', text: st.topic })),
              ])
            : null,
          el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [el('th', { text: 'Topic' }), el('th', { text: 'Correct' }), el('th', { text: 'Wrong' }), el('th', { text: 'Skipped' }), el('th', { text: 'Time' })])),
              el('tbody', {}, topicRows.map((tp) =>
                el('tr', {}, [
                  el('td', { text: tp.topic }),
                  el('td', { text: String(tp.correct) }),
                  el('td', { text: String(tp.wrong) }),
                  el('td', { text: String(tp.skipped) }),
                  el('td', { text: formatShortDuration((tp.time_ms || 0) / 1000) }),
                ])
              )),
            ]),
          ]),
        ])
      : null,

    (result.weak_topics || []).length > 0
      ? el('section', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('h2', { text: 'Weak Topics Identified & Recommended Revision' }),
            weakPools.length > 0
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-sm no-print',
                  text: 'Practice Weak Topics Revision',
                  onClick: async () => {
                    const { data, error } = await client.rpc('start_attempt', {
                      p_test_slug: null,
                      p_mode: 'topic',
                      p_custom_config: {
                        title: `Revision: ${weakPools.join(', ')}`,
                        subjectPools: weakPools,
                        count: 15,
                        durationMin: 15,
                        positiveNum: 1,
                        negativeNum: 0,
                        negativeDen: 1,
                      },
                      p_guest_token: guestToken,
                    });
                    if (error) showToast(error.message);
                    else navigate(`/attempt/${data.attempt.id}`);
                  },
                })
              : null,
          ]),
          el('div', { className: 'flex-row' }, (result.weak_topics || []).map((w) =>
            el('span', { className: 'badge badge-warn', text: `${w.topic}: ${w.wrong} wrong / ${w.attempted} attempted` })
          )),
        ])
      : null,

    pastComparison && pastComparison.length > 1
      ? el('section', { className: 'card stack-sm' }, [
          el('h2', { text: 'Your Previous Attempts on This Test' }),
          el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [el('th', { text: 'Date' }), el('th', { text: 'Score' }), el('th', { text: 'Accuracy' })])),
              el('tbody', {}, pastComparison.map((p) => {
                const ar = Array.isArray(p.attempt_results) ? p.attempt_results[0] : p.attempt_results;
                return el('tr', {}, [
                  el('td', { text: formatDateTime(p.created_at, lang) }),
                  el('td', { text: ar ? formatRationalDisplay(ar.score_num, ar.score_den) : '—' }),
                  el('td', { text: ar?.accuracy_pct != null ? `${ar.accuracy_pct}%` : 'N/A' }),
                ]);
              })),
            ]),
          ]),
        ])
      : null,

    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: 'Bilingual Solutions & Review' }),
        el('select', {
          className: 'no-print',
          style: { maxWidth: '220px' },
          onChange: (e) => {
            outcomeFilter = e.target.value;
            renderReviewItems();
          },
        }, [
          el('option', { value: 'all', text: `All (${items.length})` }),
          el('option', { value: 'wrong', text: `Wrong (${result.wrong_count})` }),
          el('option', { value: 'correct', text: `Correct (${result.correct_count})` }),
          el('option', { value: 'skipped', text: `Skipped (${result.skipped_count})` }),
          el('option', { value: 'marked', text: 'Marked for Review' }),
        ]),
      ]),
      reviewWrap,
    ]),
  ]);
}
