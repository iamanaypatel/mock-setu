/**
 * Mock Setu 2.0 — Main Application Bootstrap & Controller
 */

import { getAppConfig } from './config.js';
import { createRepository } from './repositories/repository.js';
import { parseRoute, navigateTo } from './router.js';
import { escapeHtml } from './core/sanitize.js';
import { formatFraction } from './core/scoring.js';
import { computeDeadlineMs } from './core/timer.js';
import { buildBlueprintTestPlan } from './core/test-builder.js';
import { t } from './data/i18n.js';

import { renderHomeView } from './views/home-view.js';
import { renderExamsView } from './views/exams-view.js';
import { renderMocksView } from './views/mocks-view.js';
import { createCbtController } from './views/cbt-view.js';
import { renderResultView } from './views/result-view.js';
import { renderDashboardView } from './views/dashboard-view.js';
import {
  renderDailyPracticeView,
  renderPyqLibraryView,
  renderStudyMaterialView,
  renderStaticPageView
} from './views/library-views.js';
import { renderAdminView } from './views/admin-view.js';

(async () => {
  const config = getAppConfig();
  const repo = createRepository(config);
  await repo.init();

  const savedPrefs = repo.getPreferences();
  const state = {
    siteLang: savedPrefs.lang === 'hi' ? 'hi' : 'en',
    includePendingReviewDemo:
      typeof savedPrefs.includePendingReviewDemo === 'boolean'
        ? savedPrefs.includePendingReviewDemo
        : true
  };

  let toastTimer = null;
  function showToast(message, type = 'success') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.className = `toast is-${type}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3400);
  }

  // Generic Modal Helpers
  function openConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm }) {
    const backdrop = document.getElementById('app-modal');
    document.getElementById('app-modal-title').textContent = title;
    document.getElementById('app-modal-body').innerHTML = `<p class="text-secondary">${escapeHtml(message)}</p>`;
    const actionsEl = document.getElementById('app-modal-actions');
    actionsEl.innerHTML = '';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-outline';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      backdrop.hidden = true;
    });

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'btn btn-primary';
    okBtn.textContent = confirmLabel;
    okBtn.addEventListener('click', async () => {
      backdrop.hidden = true;
      await onConfirm();
    });

    actionsEl.appendChild(cancelBtn);
    actionsEl.appendChild(okBtn);
    backdrop.hidden = false;
  }

  function openFormModal({ title, fieldsHtml, submitLabel = 'Submit', onSubmit }) {
    const backdrop = document.getElementById('app-modal');
    document.getElementById('app-modal-title').textContent = title;
    const bodyEl = document.getElementById('app-modal-body');
    bodyEl.innerHTML = fieldsHtml;
    const actionsEl = document.getElementById('app-modal-actions');
    actionsEl.innerHTML = '';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-outline';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      backdrop.hidden = true;
    });

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'btn btn-primary';
    okBtn.textContent = submitLabel;
    okBtn.addEventListener('click', async () => {
      await onSubmit(bodyEl);
      backdrop.hidden = true;
    });

    actionsEl.appendChild(cancelBtn);
    actionsEl.appendChild(okBtn);
    backdrop.hidden = false;
  }

  document.getElementById('btn-app-modal-close')?.addEventListener('click', () => {
    document.getElementById('app-modal').hidden = true;
  });

  // Pre-test Instructions & Consent Modal
  let pendingPlan = null;
  function openPretestModal(plan) {
    pendingPlan = plan;
    const backdrop = document.getElementById('pretest-modal');
    const bodyEl = document.getElementById('pretest-modal-body');
    const beginBtn = document.getElementById('btn-pretest-begin');
    document.getElementById('pretest-modal-title').textContent = `${plan.title} — Instructions`;

    const posStr = formatFraction(plan.positiveMarks);
    const negStr = formatFraction(plan.negativeMarks);
    const durText = plan.untimed ? 'Untimed Learning Mode' : `${plan.durationMin} Minutes`;
    const langPolicyText = plan.sections.some((s) => s.languages?.length === 1)
      ? 'Section-specific: English sections stay in English; other sections support EN / हिंदी toggling.'
      : 'Bilingual EN / हिंदी available for all sections.';

    bodyEl.innerHTML = `
      <div class="notice-box is-warning" style="margin-bottom:14px;">
        <strong>Practice Set Disclaimer:</strong> ${escapeHtml(t(state.siteLang, 'disclaimer'))}
      </div>

      <table class="data-table" style="margin-bottom:14px;">
        <tbody>
          <tr><td>Total Questions</td><td><strong>${plan.questions.length}</strong></td></tr>
          <tr><td>Duration</td><td><strong>${escapeHtml(durText)}</strong></td></tr>
          <tr><td>Marking Scheme</td><td><strong>+${escapeHtml(posStr)}</strong> correct, <strong>-${escapeHtml(negStr)}</strong> wrong</td></tr>
          <tr><td>Language Policy</td><td>${escapeHtml(langPolicyText)}</td></tr>
          <tr><td>Sectional Navigation</td><td>${plan.sectionalLock ? 'Locked sequentially (moving forward locks previous section)' : 'Free switching across sections'}</td></tr>
          <tr><td>Answered &amp; Marked for Review</td><td>${plan.answeredMarkedCountsAsAttempted ? 'Counted as attempted for scoring' : 'Not counted unless saved'}</td></tr>
        </tbody>
      </table>

      <p class="small-text text-secondary">${escapeHtml(t(state.siteLang, 'instructionsTemplate'))}</p>

      <label class="checkbox-row" style="margin-top:12px;">
        <input type="checkbox" id="pretest-consent-chk" />
        <span>I have read the instructions, marking scheme, and independent practice disclaimer, and I am ready to begin.</span>
      </label>
    `;

    beginBtn.disabled = true;
    bodyEl.querySelector('#pretest-consent-chk').addEventListener('change', (e) => {
      beginBtn.disabled = !e.target.checked;
    });
    backdrop.hidden = false;
  }

  function closePretestModal() {
    document.getElementById('pretest-modal').hidden = true;
    pendingPlan = null;
  }

  document.getElementById('btn-pretest-close')?.addEventListener('click', closePretestModal);
  document.getElementById('btn-pretest-cancel')?.addEventListener('click', closePretestModal);
  document.getElementById('btn-pretest-begin')?.addEventListener('click', async () => {
    if (!pendingPlan) return;
    const plan = pendingPlan;
    closePretestModal();

    const startedAtMs = Date.now();
    const n = plan.questions.length;
    const session = {
      attemptId: `att_${startedAtMs}_${Math.random().toString(36).slice(2, 7)}`,
      testSlug: plan.testSlug || null,
      title: plan.title,
      examId: plan.examId,
      examName: plan.examName,
      mode: plan.mode,
      seed: plan.seed,
      untimed: Boolean(plan.untimed),
      durationMin: plan.durationMin,
      startedAtMs,
      deadlineMs: plan.untimed ? null : computeDeadlineMs(startedAtMs, plan.durationMin),
      positiveMarks: plan.positiveMarks,
      negativeMarks: plan.negativeMarks,
      sectionalLock: Boolean(plan.sectionalLock),
      answeredMarkedCountsAsAttempted: plan.answeredMarkedCountsAsAttempted !== false,
      activeSectionIndex: 0,
      sections: plan.sections,
      questions: plan.questions,
      answers: new Array(n).fill(null),
      draftAnswers: new Array(n).fill(null),
      visited: [true, ...new Array(Math.max(0, n - 1)).fill(false)],
      marked: new Array(n).fill(false),
      timeSpentMs: new Array(n).fill(0),
      activeQuestionStartedAtMs: startedAtMs,
      currentIndex: 0,
      lang: state.siteLang,
      status: 'in_progress',
      reachedEndPrompt: false,
      updatedAtMs: startedAtMs
    };

    await launchCbtSession(session);
  });

  // View Visibility Helper
  const VIEW_IDS = [
    'home',
    'exams',
    'mocks',
    'daily',
    'pyq',
    'material',
    'dashboard',
    'static',
    'admin',
    'cbt',
    'result'
  ];

  function activateView(viewId) {
    for (const id of VIEW_IDS) {
      const el = document.getElementById(`view-${id}`);
      if (el) el.hidden = id !== viewId;
    }
    document.body.classList.toggle('is-cbt-mode', viewId === 'cbt');
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.route === viewId);
    });
    const navMenu = document.getElementById('primary-nav');
    const menuBtn = document.getElementById('btn-mobile-menu');
    if (navMenu) navMenu.classList.remove('is-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
  }

  let cbtController = null;

  async function launchCbtSession(session) {
    activateView('cbt');
    window.location.hash = '#/cbt';
    await cbtController.startSession(document.getElementById('view-cbt'), session);
  }

  async function resumeActiveSession() {
    const active = await repo.getActiveSession();
    if (!active) {
      showToast('No unfinished test found.', 'error');
      return;
    }
    await launchCbtSession(active);
  }

  async function discardActiveSession() {
    const active = await repo.getActiveSession();
    if (active) {
      await repo.clearActiveSession(active.attemptId);
      showToast('Unfinished session discarded.', 'success');
      handleRoute();
    }
  }

  async function openPretestForSlug(slug) {
    const bp = await repo.getBlueprintBySlug(slug);
    if (!bp) {
      showToast('Published test not found.', 'error');
      return;
    }
    if (!state.includePendingReviewDemo && bp.reviewStatus !== 'published') {
      showToast('This test is pending review and not published yet.', 'error');
      return;
    }
    const allQuestions = await repo.getAllQuestions();
    const built = buildBlueprintTestPlan({
      blueprint: bp,
      allQuestions,
      includePendingReview: state.includePendingReviewDemo
    });
    if (!built.ok) {
      showToast('Some questions in this test are missing or unpublished.', 'error');
      return;
    }
    openPretestModal(built.plan);
  }

  function refreshGlobalHeader() {
    const lang = state.siteLang;
    const demoBanner = document.getElementById('demo-banner');
    if (demoBanner) {
      demoBanner.hidden = !config.isLocalDemo;
      document.getElementById('demo-banner-text').textContent = t(lang, 'demoBanner');
      const chk = document.getElementById('toggle-include-pending');
      if (chk) chk.checked = state.includePendingReviewDemo;
    }

    const adminNav = document.getElementById('nav-admin-link');
    const adminFooter = document.getElementById('footer-admin-link');
    if (adminNav) adminNav.hidden = !config.showLocalAdmin;
    if (adminFooter) adminFooter.hidden = !config.showLocalAdmin;

    const envLabel = document.getElementById('footer-env-label');
    if (envLabel) {
      envLabel.textContent = config.isLocalDemo ? 'Stage A Local Demo' : 'Stage B Public';
    }

    document.querySelectorAll('[data-site-lang]').forEach((b) => {
      b.classList.toggle('active', b.dataset.siteLang === lang);
    });

    const navLabels = t(lang, 'nav');
    document.querySelectorAll('.nav-link[data-route]').forEach((a) => {
      const key = a.dataset.route;
      if (navLabels[key]) a.textContent = navLabels[key];
    });
    const cta = document.getElementById('nav-start-cta');
    if (cta) cta.textContent = navLabels.startMock;

    document.getElementById('footer-disclaimer').textContent = t(lang, 'disclaimer');
    document.getElementById('footer-contact-note').textContent = config.supportContact
      ? `Support: ${config.supportContact}`
      : 'Support contact configurable via deployment settings.';
  }

  const ctx = {
    repo,
    config,
    state,
    showToast,
    navigateTo,
    openConfirmModal,
    openFormModal,
    openPretestModal,
    openPretestForSlug,
    launchCbtSession,
    resumeActiveSession,
    discardActiveSession,
    openAttemptResult: (attemptId) => {
      window.location.hash = `#/result/${encodeURIComponent(attemptId)}`;
    },
    refreshGlobalHeader
  };

  cbtController = createCbtController({
    ...ctx,
    onAttemptCompleted: (attemptRecord) => {
      window.location.hash = `#/result/${encodeURIComponent(attemptRecord.attemptId)}`;
    }
  });

  async function handleRoute() {
    const route = parseRoute(window.location.hash);

    if (route.name !== 'cbt' && cbtController.hasActiveSession()) {
      cbtController.pauseIfNavigatedAway();
    }

    refreshGlobalHeader();

    if (route.name === 'home') {
      activateView('home');
      await renderHomeView(document.getElementById('view-home'), ctx);
    } else if (route.name === 'exams') {
      activateView('exams');
      await renderExamsView(document.getElementById('view-exams'), ctx, route);
    } else if (route.name === 'mocks' || route.name === 'select' || route.name === 'exam') {
      activateView('mocks');
      await renderMocksView(document.getElementById('view-mocks'), ctx, route);
    } else if (route.name === 'test') {
      activateView('home');
      await renderHomeView(document.getElementById('view-home'), ctx);
      await openPretestForSlug(route.params.slug);
    } else if (route.name === 'cbt') {
      if (!cbtController.hasActiveSession()) {
        const active = await repo.getActiveSession();
        if (active) {
          await launchCbtSession(active);
        } else {
          navigateTo('mocks');
        }
      } else {
        activateView('cbt');
      }
    } else if (route.name === 'result') {
      activateView('result');
      let att = null;
      if (route.params.attemptId) {
        att = await repo.getAttemptById(route.params.attemptId);
      } else {
        const all = await repo.getAttempts();
        att = all[0] || null;
      }
      await renderResultView(document.getElementById('view-result'), ctx, att);
    } else if (route.name === 'daily') {
      activateView('daily');
      await renderDailyPracticeView(document.getElementById('view-daily'), ctx);
    } else if (route.name === 'pyq') {
      activateView('pyq');
      await renderPyqLibraryView(document.getElementById('view-pyq'), ctx);
    } else if (route.name === 'material') {
      activateView('material');
      await renderStudyMaterialView(document.getElementById('view-material'), ctx);
    } else if (route.name === 'dashboard') {
      activateView('dashboard');
      await renderDashboardView(document.getElementById('view-dashboard'), ctx);
    } else if (['about', 'contact', 'privacy', 'terms'].includes(route.name)) {
      activateView('static');
      await renderStaticPageView(document.getElementById('view-static'), ctx, route.name);
    } else if (route.name === 'admin') {
      activateView('admin');
      await renderAdminView(document.getElementById('view-admin'), ctx);
    } else {
      activateView('home');
      await renderHomeView(document.getElementById('view-home'), ctx);
    }
  }

  // Global Listeners
  window.addEventListener('hashchange', handleRoute);

  document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
    const nav = document.getElementById('primary-nav');
    const btn = document.getElementById('btn-mobile-menu');
    const isOpen = nav.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(isOpen));
  });

  document.querySelectorAll('[data-site-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.siteLang = btn.dataset.siteLang;
      repo.savePreferences({
        ...repo.getPreferences(),
        lang: state.siteLang,
        includePendingReviewDemo: state.includePendingReviewDemo
      });
      handleRoute();
    });
  });

  document.getElementById('toggle-include-pending')?.addEventListener('change', (e) => {
    state.includePendingReviewDemo = e.target.checked;
    repo.savePreferences({
      ...repo.getPreferences(),
      lang: state.siteLang,
      includePendingReviewDemo: state.includePendingReviewDemo
    });
    handleRoute();
  });

  // Auto-recover crashed/refreshed active session ONLY if URL hash isn't explicitly pointing elsewhere,
  // OR if hash is `#/cbt`
  if (!window.location.hash) {
    window.location.hash = '#/home';
  }
  await handleRoute();
})();
