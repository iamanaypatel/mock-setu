/**
 * Result & Detailed Review View (#/result/:attemptId)
 * Uses frozen attempt snapshots (immutable after future question edits),
 * exact rational scoring display, breakdowns, weak-topic recommendations,
 * filters, bookmarks, error reporting, mistake reattempt, exact retake, and print report.
 */

import { escapeHtml } from '../core/sanitize.js';
import { formatFraction } from '../core/scoring.js';
import { formatElapsedSec } from '../core/timer.js';
import { t } from '../data/i18n.js';
import { buildCustomOrRevisionPlan } from '../core/test-builder.js';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export async function renderResultView(container, ctx, attempt) {
  const { repo, state, showToast, openPretestModal, openFormModal, navigateTo } = ctx;
  if (!attempt) {
    container.innerHTML = `
      <div class="container page-section">
        <div class="empty-state">
          <h2>Result Not Found</h2>
          <p>Select an attempt from your dashboard or start a new mock test.</p>
          <a href="#/dashboard" class="btn btn-primary">Go to My Dashboard</a>
        </div>
      </div>
    `;
    return;
  }

  let reviewLang = attempt.reviewLang || state.siteLang || 'en';
  let statusFilter = 'all';
  let subjectFilter = 'all';
  const bookmarks = await repo.getBookmarks();
  const bookmarkedIds = new Set(bookmarks.map((b) => b.questionId));

  function render() {
    const s = attempt.scoring;
    const totalSpentMs = s.totalTimeMs || Math.max(0, (attempt.submittedAtMs || 0) - (attempt.startedAtMs || 0));
    const exactFractionNote =
      s.scoreFraction?.denominator > 1 ? ` (exact ${s.scoreExact})` : '';

    const subjectRowsHtml = (s.subjectBreakdown || [])
      .map(
        (sub) => `
        <tr>
          <td><strong>${escapeHtml(sub.subjectName)}</strong></td>
          <td>${sub.total}</td>
          <td>${sub.attempted}</td>
          <td class="text-green">${sub.correct}</td>
          <td class="text-red">${sub.incorrect}</td>
          <td>${sub.skipped}</td>
          <td><strong>${sub.score} / ${sub.maxScore}</strong></td>
          <td>${sub.accuracy}%</td>
          <td>${formatElapsedSec(sub.timeMs)}</td>
        </tr>
      `
      )
      .join('');

    const weakTopicsHtml =
      s.weakTopics && s.weakTopics.length > 0
        ? `<ul class="small-text" style="margin:8px 0 0; padding-left:18px;">
            ${s.weakTopics
              .map(
                (tp) =>
                  `<li><strong>${escapeHtml(tp.topic)}</strong> (${escapeHtml(tp.subjectPool)}): ${tp.incorrect} wrong, ${tp.correct}/${tp.attempted} accuracy (${tp.accuracy}%)</li>`
              )
              .join('')}
          </ul>`
        : `<p class="small-text text-secondary" style="margin:6px 0 0;">No weak topics flagged from incorrect answers in this attempt.</p>`;

    const filteredItems = attempt.questions
      .map((q, idx) => ({ q, idx, res: s.itemResults[idx] }))
      .filter(({ q, idx, res }) => {
        if (subjectFilter !== 'all' && q.subjectId !== subjectFilter) return false;
        if (statusFilter === 'correct' && res.outcome !== 'correct') return false;
        if (statusFilter === 'incorrect' && res.outcome !== 'incorrect') return false;
        if (statusFilter === 'unattempted' && res.outcome !== 'unattempted') return false;
        if (statusFilter === 'marked' && !attempt.marked[idx]) return false;
        if (statusFilter === 'bookmarked' && !bookmarkedIds.has(q.id)) return false;
        return true;
      });

    const cardsHtml =
      filteredItems.length > 0
        ? filteredItems
            .map(({ q, idx, res }) => {
              const effLang =
                Array.isArray(q.allowedLanguages) && q.allowedLanguages.length === 1
                  ? q.allowedLanguages[0]
                  : reviewLang;
              const qText = effLang === 'hi' ? q.question_hi : q.question_en;
              const opts = effLang === 'hi' ? q.options_hi : q.options_en;
              const expText = effLang === 'hi' ? q.explanation_hi : q.explanation_en;
              const isBookmarked = bookmarkedIds.has(q.id);

              const badgeCls =
                res.outcome === 'correct'
                  ? 'badge-green'
                  : res.outcome === 'incorrect'
                    ? 'badge-red'
                    : '';
              const statusText =
                res.outcome === 'correct'
                  ? `Correct (${res.deltaScore >= 0 ? '+' : ''}${res.deltaScore})`
                  : res.outcome === 'incorrect'
                    ? `Incorrect (${res.deltaExact})`
                    : 'Skipped (0)';

              const optsHtml = opts
                .map((opt, optIdx) => {
                  let cls = 'review-opt';
                  if (optIdx === q.correctIndex) cls += ' is-correct';
                  else if (optIdx === res.chosenIndex) cls += ' is-wrong-selected';
                  const chosenTag = optIdx === res.chosenIndex ? ' (Your choice)' : '';
                  const correctTag = optIdx === q.correctIndex ? ' (Correct)' : '';
                  return `<div class="${cls}"><strong>${OPTION_LABELS[optIdx]}.</strong> ${escapeHtml(opt)}${escapeHtml(correctTag || chosenTag)}</div>`;
                })
                .join('');

              return `
                <article class="review-card">
                  <div class="review-card-head">
                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                      <strong>Q${idx + 1}.</strong>
                      <span class="badge">${escapeHtml(q.subjectName || q.subjectPool)}</span>
                      ${q.topic ? `<span class="badge">${escapeHtml(q.topic)}</span>` : ''}
                      <span class="badge">${formatElapsedSec(res.timeMs)}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span class="badge ${badgeCls}">${escapeHtml(statusText)}</span>
                      <button type="button" class="btn btn-outline btn-sm btn-bookmark-q no-print" data-qid="${escapeHtml(q.id)}" data-pool="${escapeHtml(q.subjectPool || '')}" data-topic="${escapeHtml(q.topic || '')}">
                        ${isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                      </button>
                      <button type="button" class="btn btn-outline btn-sm btn-report-q no-print" data-qid="${escapeHtml(q.id)}">
                        Report Error
                      </button>
                    </div>
                  </div>
                  <p style="margin:0 0 12px; font-weight:500; white-space:pre-wrap;">${escapeHtml(qText)}</p>
                  <div class="review-options">${optsHtml}</div>
                  <div class="review-explanation">
                    <strong>${effLang === 'hi' ? 'व्याख्या:' : 'Explanation:'}</strong>
                    <span>${
                      expText
                        ? escapeHtml(expText)
                        : `<em class="text-secondary">${escapeHtml(t(effLang, 'emptyStates.noExplanation'))}</em>`
                    }</span>
                  </div>
                </article>
              `;
            })
            .join('')
        : `<div class="empty-state"><p>No questions match the selected filter.</p></div>`;

    const wrongQuestions = attempt.questions.filter((_, i) => s.itemResults[i]?.outcome === 'incorrect');

    container.innerHTML = `
      <div class="container page-section">
        <div class="notice-box no-print" style="margin-bottom:18px;">
          <strong>Mock Setu Practice Score Report</strong> — Original practice summary, not an official examination scorecard.
          ${attempt.autoSubmitted ? '<span class="badge badge-amber" style="margin-left:8px;">Auto-Submitted at Deadline</span>' : ''}
        </div>

        <div class="page-header">
          <div>
            <h1>${escapeHtml(attempt.title)} — Result</h1>
            <p class="text-secondary">
              Submitted ${new Date(attempt.submittedAtMs).toLocaleString()} &middot;
              Time Spent: ${formatElapsedSec(totalSpentMs)}
              ${attempt.untimed ? ' (Untimed)' : ` / ${attempt.durationMin}m`}
            </p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:10px;" class="no-print">
            <div class="lang-toggle" role="group" aria-label="Review Language">
              <button type="button" class="lang-btn${reviewLang === 'en' ? ' active' : ''}" data-rev-lang="en">English</button>
              <button type="button" class="lang-btn${reviewLang === 'hi' ? ' active' : ''}" data-rev-lang="hi">हिंदी</button>
            </div>
            <button type="button" id="btn-print-report" class="btn btn-outline btn-sm">Print Report</button>
            ${
              wrongQuestions.length > 0
                ? `<button type="button" id="btn-reattempt-mistakes" class="btn btn-secondary btn-sm">Reattempt Mistakes (${wrongQuestions.length})</button>`
                : ''
            }
            <button type="button" id="btn-retake-same" class="btn btn-outline btn-sm">Retake Same Paper</button>
            <button type="button" id="btn-new-random" class="btn btn-primary btn-sm">New Random Mock</button>
          </div>
        </div>

        <!-- Scorecard Metrics -->
        <div class="scorecard-bar">
          <div class="score-metric">
            <span class="score-label">Earned / Max</span>
            <strong>${s.score} / ${s.maxScore}</strong>
            ${exactFractionNote ? `<div class="small-text text-secondary">${escapeHtml(exactFractionNote)}</div>` : ''}
          </div>
          <div class="score-metric">
            <span class="score-label">Positive / Negative</span>
            <strong>+${s.positiveEarned} / -${s.negativeDeduction}</strong>
          </div>
          <div class="score-metric">
            <span class="score-label">Attempted</span>
            <strong>${s.attempted} / ${s.totalQuestions}</strong>
          </div>
          <div class="score-metric">
            <span class="score-label">Correct</span>
            <strong class="text-green">${s.correct}</strong>
          </div>
          <div class="score-metric">
            <span class="score-label">Wrong</span>
            <strong class="text-red">${s.incorrect}</strong>
          </div>
          <div class="score-metric">
            <span class="score-label">Skipped</span>
            <strong>${s.skipped}</strong>
          </div>
          <div class="score-metric">
            <span class="score-label">Accuracy</span>
            <strong>${escapeHtml(s.accuracyLabel)}</strong>
          </div>
          <div class="score-metric">
            <span class="score-label">Avg Time / Q</span>
            <strong>${formatElapsedSec(s.avgTimePerQuestionMs)}</strong>
          </div>
        </div>

        <!-- Subject Breakdown -->
        <div class="card" style="margin-bottom:20px;">
          <h2 style="margin-top:0; font-size:1.15rem;">Subject Breakdown &amp; Time Distribution</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Total</th>
                  <th>Attempted</th>
                  <th>Correct</th>
                  <th>Wrong</th>
                  <th>Skipped</th>
                  <th>Score</th>
                  <th>Accuracy</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>${subjectRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <!-- Weak Topic Recommendations -->
        <div class="card" style="margin-bottom:28px;">
          <h2 style="margin-top:0; font-size:1.15rem;">Topic Revision Recommendations</h2>
          ${weakTopicsHtml}
        </div>

        <!-- Review Filters -->
        <div class="filter-bar no-print">
          <div class="form-group">
            <label for="rev-filter-status">Filter by Status</label>
            <select id="rev-filter-status" class="form-control">
              <option value="all"${statusFilter === 'all' ? ' selected' : ''}>All (${attempt.questions.length})</option>
              <option value="correct"${statusFilter === 'correct' ? ' selected' : ''}>Correct (${s.correct})</option>
              <option value="incorrect"${statusFilter === 'incorrect' ? ' selected' : ''}>Incorrect (${s.incorrect})</option>
              <option value="unattempted"${statusFilter === 'unattempted' ? ' selected' : ''}>Skipped (${s.skipped})</option>
              <option value="marked"${statusFilter === 'marked' ? ' selected' : ''}>Marked for Review</option>
              <option value="bookmarked"${statusFilter === 'bookmarked' ? ' selected' : ''}>Bookmarked</option>
            </select>
          </div>
          <div class="form-group">
            <label for="rev-filter-subject">Filter by Subject</label>
            <select id="rev-filter-subject" class="form-control">
              <option value="all"${subjectFilter === 'all' ? ' selected' : ''}>All Subjects</option>
              ${(attempt.sections || [])
                .map((sec) => `<option value="${escapeHtml(sec.id)}"${subjectFilter === sec.id ? ' selected' : ''}>${escapeHtml(sec.name)}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <h2>Question-by-Question Review (${filteredItems.length})</h2>
        <div>${cardsHtml}</div>
      </div>
    `;

    container.querySelectorAll('[data-rev-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        reviewLang = btn.dataset.revLang;
        render();
      });
    });

    container.querySelector('#rev-filter-status')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      render();
    });

    container.querySelector('#rev-filter-subject')?.addEventListener('change', (e) => {
      subjectFilter = e.target.value;
      render();
    });

    container.querySelector('#btn-print-report')?.addEventListener('click', () => window.print());

    container.querySelector('#btn-retake-same')?.addEventListener('click', () => {
      openPretestModal({
        testSlug: attempt.testSlug,
        title: `${attempt.title} (Retake)`,
        examId: attempt.examId,
        examName: attempt.examName,
        mode: attempt.mode,
        isOfficialPaper: false,
        seed: attempt.seed,
        untimed: attempt.untimed,
        durationMin: attempt.durationMin, // Exact preserved configured duration!
        positiveMarks: attempt.positiveMarks,
        negativeMarks: attempt.negativeMarks,
        sectionalLock: attempt.sectionalLock,
        answeredMarkedCountsAsAttempted: attempt.answeredMarkedCountsAsAttempted,
        sections: attempt.sections,
        questions: attempt.questions
      });
    });

    container.querySelector('#btn-new-random')?.addEventListener('click', () => {
      navigateTo('mocks');
    });

    container.querySelector('#btn-reattempt-mistakes')?.addEventListener('click', async () => {
      const built = buildCustomOrRevisionPlan({
        allQuestions: wrongQuestions,
        title: `${attempt.title} — Mistakes Revision`,
        mode: 'wrong_revision',
        questionIds: wrongQuestions.map((q) => q.id),
        maxQuestions: wrongQuestions.length,
        untimed: true,
        positiveMarks: attempt.positiveMarks,
        negativeMarks: attempt.negativeMarks,
        seed: Date.now()
      });
      if (built.ok) openPretestModal(built.plan);
    });

    container.querySelectorAll('.btn-bookmark-q').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const qid = btn.dataset.qid;
        const added = await repo.toggleBookmark(qid, {
          subjectPool: btn.dataset.pool,
          topic: btn.dataset.topic
        });
        if (added) bookmarkedIds.add(qid);
        else bookmarkedIds.delete(qid);
        showToast(added ? 'Question bookmarked.' : 'Bookmark removed.', 'success');
        render();
      });
    });

    container.querySelectorAll('.btn-report-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.dataset.qid;
        openFormModal({
          title: `Report Question Issue (${qid})`,
          fieldsHtml: `
            <div class="form-group">
              <label for="rep-reason">Issue Type</label>
              <select id="rep-reason" class="form-control">
                <option value="wrong_answer">Wrong Answer Key</option>
                <option value="translation_mismatch">Hindi / English Translation Mismatch</option>
                <option value="typo">Typo / Formatting Error</option>
                <option value="outdated">Outdated Information</option>
              </select>
            </div>
            <div class="form-group">
              <label for="rep-notes">Details</label>
              <textarea id="rep-notes" class="form-control" rows="3" placeholder="Describe the issue..."></textarea>
            </div>
          `,
          submitLabel: 'Submit Report',
          onSubmit: async (modalRoot) => {
            const reason = modalRoot.querySelector('#rep-reason').value;
            const notes = modalRoot.querySelector('#rep-notes').value.trim();
            await repo.saveIssueReport({
              questionId: qid,
              attemptId: attempt.attemptId,
              reason,
              notes
            });
            showToast('Issue report saved locally for Admin review.', 'success');
          }
        });
      });
    });
  }

  render();
}
