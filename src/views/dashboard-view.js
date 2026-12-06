/**
 * Learner Dashboard View (#/dashboard)
 * Shows attempt history (immutable frozen snapshots), SVG progress chart,
 * resumable unfinished test, study goals, bookmarks, mistake notebook, and data export/delete.
 */

import { escapeHtml } from '../core/sanitize.js';
import { formatElapsedSec } from '../core/timer.js';
import { buildCustomOrRevisionPlan } from '../core/test-builder.js';
import { t } from '../data/i18n.js';

export async function renderDashboardView(container, ctx) {
  const {
    repo,
    state,
    showToast,
    openAttemptResult,
    resumeActiveSession,
    discardActiveSession,
    openPretestModal,
    openConfirmModal
  } = ctx;
  const lang = state.siteLang;

  const [attempts, activeSession, bookmarks, goals, allQuestions] = await Promise.all([
    repo.getAttempts(),
    repo.getActiveSession(),
    repo.getBookmarks(),
    repo.getStudyGoals(),
    repo.getAllQuestions()
  ]);

  const byId = new Map(allQuestions.map((q) => [q.id, q]));

  // Aggregate unique wrong questions across attempts (preserving latest snapshot)
  const mistakeMap = new Map();
  for (const att of attempts) {
    (att.scoring?.itemResults || []).forEach((res, idx) => {
      if (res.outcome === 'incorrect') {
        const snap = att.questions[idx];
        if (snap && !mistakeMap.has(snap.id)) {
          mistakeMap.set(snap.id, { question: snap, count: 1 });
        } else if (snap && mistakeMap.has(snap.id)) {
          mistakeMap.get(snap.id).count += 1;
        }
      }
    });
  }
  const mistakes = Array.from(mistakeMap.values());

  const totalQsAnswered = attempts.reduce((s, a) => s + (a.scoring?.attempted || 0), 0);
  const avgAccuracy =
    attempts.length > 0
      ? Math.round(attempts.reduce((s, a) => s + (a.scoring?.accuracy || 0), 0) / attempts.length)
      : 0;

  // Flat SVG Accuracy Chart over last 10 attempts (chronological)
  let chartHtml = '<p class="small-text text-secondary">Complete at least 2 attempts to see your accuracy trend.</p>';
  if (attempts.length >= 2) {
    const recent = [...attempts].slice(0, 10).reverse();
    const w = 560;
    const h = 150;
    const pad = 24;
    const pts = recent
      .map((a, i) => {
        const x = pad + (i / Math.max(1, recent.length - 1)) * (w - pad * 2);
        const y = h - pad - ((a.scoring?.accuracy || 0) / 100) * (h - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const dots = recent
      .map((a, i) => {
        const x = pad + (i / Math.max(1, recent.length - 1)) * (w - pad * 2);
        const y = h - pad - ((a.scoring?.accuracy || 0) / 100) * (h - pad * 2);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#1D4ED8"><title>${escapeHtml(a.title)}: ${a.scoring?.accuracy}%</title></circle>`;
      })
      .join('');
    chartHtml = `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; max-width:560px; height:auto; border:1px solid var(--border); border-radius:4px; background:var(--bg-surface);" role="img" aria-label="Accuracy trend across recent attempts">
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#D1D5DB" stroke-width="1" />
        <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="#D1D5DB" stroke-width="1" />
        <polyline fill="none" stroke="#1D4ED8" stroke-width="2.5" points="${pts}" />
        ${dots}
      </svg>
    `;
  }

  const attemptsTableHtml =
    attempts.length > 0
      ? `<div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Test</th>
                <th>Date</th>
                <th>Score / Max</th>
                <th>Accuracy</th>
                <th>Time</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${attempts
                .map(
                  (a) => `
                <tr>
                  <td><strong>${escapeHtml(a.title)}</strong></td>
                  <td class="small-text text-secondary">${new Date(a.submittedAtMs).toLocaleDateString()}</td>
                  <td><strong>${a.scoring.score} / ${a.scoring.maxScore}</strong></td>
                  <td>${a.scoring.accuracyLabel}</td>
                  <td>${formatElapsedSec(a.scoring.totalTimeMs || 0)}</td>
                  <td>
                    <button type="button" class="btn btn-outline btn-sm btn-open-attempt" data-aid="${escapeHtml(a.attemptId)}">Review</button>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-state"><p>${escapeHtml(t(lang, 'emptyStates.noAttempts'))}</p><a href="#/mocks" class="btn btn-primary">Start a Mock Test</a></div>`;

  const bookmarksHtml =
    bookmarks.length > 0
      ? `<ul class="small-text" style="padding-left:18px;">
          ${bookmarks
            .slice(0, 10)
            .map((b) => {
              const q = byId.get(b.questionId);
              return `<li style="margin-bottom:6px;">
                <strong>${escapeHtml(b.questionId)}</strong>: ${escapeHtml(q ? q.question_en : 'Question record archived')}
              </li>`;
            })
            .join('')}
        </ul>`
      : '<p class="small-text text-secondary">No bookmarked questions yet.</p>';

  const mistakesHtml =
    mistakes.length > 0
      ? `<ul class="small-text" style="padding-left:18px;">
          ${mistakes
            .slice(0, 10)
            .map(
              (m) =>
                `<li style="margin-bottom:6px;"><strong>${escapeHtml(m.question.id)}</strong> (${m.count}x missed): ${escapeHtml(m.question.question_en)}</li>`
            )
            .join('')}
        </ul>`
      : '<p class="small-text text-secondary">No missed questions recorded yet.</p>';

  container.innerHTML = `
    <div class="container page-section">
      <div class="page-header">
        <div>
          <h1>${lang === 'hi' ? 'मेरा डैशबोर्ड' : 'My Learning Dashboard'}</h1>
          <p class="text-secondary">Track local practice attempts, unfinished tests, study goals, bookmarks, and mistakes.</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" id="btn-dash-export" class="btn btn-outline btn-sm">Export My Records</button>
          <button type="button" id="btn-dash-clear" class="btn btn-danger-outline btn-sm">Delete Personal Data</button>
        </div>
      </div>

      ${
        activeSession
          ? `<div class="notice-box" style="margin-bottom:24px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px;">
              <div>
                <strong>Unfinished Attempt Saved:</strong> ${escapeHtml(activeSession.title)}
              </div>
              <div style="display:flex; gap:8px;">
                <button type="button" id="btn-dash-resume" class="btn btn-primary btn-sm">Resume</button>
                <button type="button" id="btn-dash-discard" class="btn btn-outline btn-sm">Discard</button>
              </div>
            </div>`
          : ''
      }

      <div class="stats-strip">
        <div class="stat-card"><span class="stat-card-label">Attempts</span><strong>${attempts.length}</strong></div>
        <div class="stat-card"><span class="stat-card-label">Questions Answered</span><strong>${totalQsAnswered}</strong></div>
        <div class="stat-card"><span class="stat-card-label">Average Accuracy</span><strong>${attempts.length ? `${avgAccuracy}%` : 'N/A'}</strong></div>
        <div class="stat-card"><span class="stat-card-label">Bookmarks / Mistakes</span><strong>${bookmarks.length} / ${mistakes.length}</strong></div>
      </div>

      <div class="card-grid-2" style="margin-bottom:24px;">
        <div class="card">
          <h2 style="margin-top:0; font-size:1.15rem;">Accuracy Over Attempts</h2>
          ${chartHtml}
          <p class="small-text text-secondary" style="margin:8px 0 0;">
            Note: Percentile or All-India Rank is only shown in Stage B multi-user cohorts with comparable attempt sizes.
          </p>
        </div>

        <form id="dash-goals-form" class="card">
          <h2 style="margin-top:0; font-size:1.15rem;">Study Goals</h2>
          <div class="form-group">
            <label for="goal-daily-q">Daily Questions Target</label>
            <input type="number" id="goal-daily-q" class="form-control" min="5" max="300" value="${goals.dailyQuestionsTarget}" />
          </div>
          <div class="form-group">
            <label for="goal-acc">Target Accuracy (%)</label>
            <input type="number" id="goal-acc" class="form-control" min="10" max="100" value="${goals.targetAccuracyPct}" />
          </div>
          <div class="form-group">
            <label for="goal-notes">Personal Focus Notes</label>
            <input type="text" id="goal-notes" class="form-control" value="${escapeHtml(goals.notes || '')}" placeholder="e.g. Revise Percentage & Polity Articles" />
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Save Goals</button>
        </form>
      </div>

      <div class="card" style="margin-bottom:24px;">
        <h2 style="margin-top:0; font-size:1.15rem;">Attempt History (Immutable Snapshots)</h2>
        ${attemptsTableHtml}
      </div>

      <div class="card-grid-2">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
            <h2 style="margin:0; font-size:1.15rem;">Mistake Notebook (${mistakes.length})</h2>
            <button type="button" id="btn-dash-rev-mistakes" class="btn btn-secondary btn-sm" ${mistakes.length === 0 ? 'disabled' : ''}>Reattempt Mistakes</button>
          </div>
          ${mistakesHtml}
        </div>

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
            <h2 style="margin:0; font-size:1.15rem;">Bookmarked Questions (${bookmarks.length})</h2>
            <button type="button" id="btn-dash-prac-bookmarks" class="btn btn-secondary btn-sm" ${bookmarks.length === 0 ? 'disabled' : ''}>Practice Bookmarks</button>
          </div>
          ${bookmarksHtml}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-dash-resume')?.addEventListener('click', () => resumeActiveSession());
  container.querySelector('#btn-dash-discard')?.addEventListener('click', () => discardActiveSession());

  container.querySelectorAll('.btn-open-attempt').forEach((btn) => {
    btn.addEventListener('click', () => openAttemptResult(btn.dataset.aid));
  });

  container.querySelector('#dash-goals-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await repo.saveStudyGoals({
      dailyQuestionsTarget: parseInt(container.querySelector('#goal-daily-q').value, 10) || 25,
      targetAccuracyPct: parseInt(container.querySelector('#goal-acc').value, 10) || 75,
      notes: container.querySelector('#goal-notes').value.trim()
    });
    showToast('Study goals updated.', 'success');
  });

  container.querySelector('#btn-dash-rev-mistakes')?.addEventListener('click', () => {
    const built = buildCustomOrRevisionPlan({
      allQuestions: mistakes.map((m) => m.question),
      title: 'Mistake Notebook Revision',
      mode: 'wrong_revision',
      questionIds: mistakes.map((m) => m.question.id),
      maxQuestions: mistakes.length,
      untimed: true,
      seed: Date.now()
    });
    if (built.ok) openPretestModal(built.plan);
  });

  container.querySelector('#btn-dash-prac-bookmarks')?.addEventListener('click', () => {
    const built = buildCustomOrRevisionPlan({
      allQuestions,
      title: 'Bookmarked Questions Practice',
      mode: 'bookmarks',
      questionIds: bookmarks.map((b) => b.questionId),
      maxQuestions: bookmarks.length,
      untimed: true,
      seed: Date.now()
    });
    if (built.ok) openPretestModal(built.plan);
  });

  container.querySelector('#btn-dash-export')?.addEventListener('click', async () => {
    const data = await repo.exportFullBackup();
    const personal = {
      exportedAt: data.exportedAt,
      attempts: data.attempts,
      bookmarks: data.bookmarks,
      study_goals: data.study_goals
    };
    const blob = new Blob([JSON.stringify(personal, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mock_setu_my_records_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  container.querySelector('#btn-dash-clear')?.addEventListener('click', () => {
    openConfirmModal({
      title: 'Delete All Personal Practice Records?',
      message: 'This will permanently delete your saved attempts, active session, bookmarks, and study goals from this browser. The question bank will not be removed.',
      confirmLabel: 'Delete My Records',
      onConfirm: async () => {
        await repo.clearPersonalData();
        showToast('Personal practice records deleted.', 'success');
        renderDashboardView(container, ctx);
      }
    });
  });
}
