/**
 * Mock Setu 2.0 (Stage A) Application Entrypoint & Router Controller.
 */
import { LocalRepository } from './data/repository.js';
import { initializeAppData } from './data/seedLoader.js';
import { ExamCatalog } from './data/catalog.js';
import { parseHash } from './utils/router.js';
import { renderShell, closeActiveModal } from './ui/shell.js';
import { renderHomeView } from './ui/homeView.js';
import {
  renderDailyPracticeView,
  renderExamsView,
  renderMocksView,
  renderPyqView,
  renderStudyView,
} from './ui/catalogViews.js';
import { renderPreTestView } from './ui/preTestView.js';
import { renderCbtView } from './ui/cbtView.js';
import { renderResultsView } from './ui/resultsView.js';
import { renderDashboardView } from './ui/dashboardView.js';
import { renderStaticPage } from './ui/staticPages.js';
import { renderAdminView } from './ui/adminView.js';
import { el } from './utils/dom.js';

async function boot() {
  const rootEl = document.getElementById('app');
  const repo = await LocalRepository.create();
  const { catalog, defaultCatalogConfig } = await initializeAppData(repo);
  const prefs = repo.getPreferences();

  let activeViewController = null;

  const ctx = {
    repo,
    catalog,
    defaultCatalogConfig,
    state: {
      lang: prefs.lang || 'en',
      textSize: prefs.textSize || 'md',
      candidateName: prefs.candidateName || 'Guest Learner',
      includePendingReviewStarter: prefs.includePendingReviewStarter !== false,
      dailyGoalQuestions: prefs.dailyGoalQuestions || 25,
      weeklyGoalTests: prefs.weeklyGoalTests || 4,
    },
    toggleLanguage() {
      ctx.state.lang = ctx.state.lang === 'en' ? 'hi' : 'en';
      repo.savePreferences({ lang: ctx.state.lang });
      document.documentElement.lang = ctx.state.lang;
      if (activeViewController?.refreshOnLangChange) {
        // Keep active CBT session mounted without destroying timers
        const shellLangBtn = document.getElementById('global-lang-toggle');
        if (shellLangBtn) {
          shellLangBtn.textContent = ctx.state.lang === 'en' ? 'EN / हिं' : 'हिं / EN';
        }
        activeViewController.refreshOnLangChange();
      } else {
        void renderCurrentRoute();
      }
    },
    setTextSize(size) {
      ctx.state.textSize = size;
      repo.savePreferences({ textSize: size });
    },
    setCandidateName(name) {
      ctx.state.candidateName = name;
      repo.savePreferences({ candidateName: name });
    },
    setIncludePendingReview(val) {
      ctx.state.includePendingReviewStarter = Boolean(val);
      repo.savePreferences({ includePendingReviewStarter: ctx.state.includePendingReviewStarter });
      void renderCurrentRoute();
    },
    saveStudyGoals(daily, weekly) {
      ctx.state.dailyGoalQuestions = daily;
      ctx.state.weeklyGoalTests = weekly;
      repo.savePreferences({ dailyGoalQuestions: daily, weeklyGoalTests: weekly });
    },
    reloadCatalog(catalogData) {
      ctx.catalog = new ExamCatalog(catalogData);
    },
    refresh() {
      void renderCurrentRoute();
    },
  };

  document.documentElement.lang = ctx.state.lang;

  async function renderCurrentRoute() {
    closeActiveModal();
    if (activeViewController?.cleanup) {
      activeViewController.cleanup();
      activeViewController = null;
    }

    const info = parseHash();
    let contentNode;
    let cbtFocusMode = false;

    try {
      switch (info.route) {
        case 'home':
          contentNode = await renderHomeView(ctx);
          break;
        case 'exams':
          contentNode = await renderExamsView(ctx, info);
          break;
        case 'mocks':
          contentNode = await renderMocksView(ctx, info);
          break;
        case 'daily':
          contentNode = await renderDailyPracticeView(ctx);
          break;
        case 'pyqs':
          contentNode = await renderPyqView(ctx);
          break;
        case 'study':
          contentNode = await renderStudyView(ctx);
          break;
        case 'test':
          contentNode = await renderPreTestView(ctx, info);
          break;
        case 'attempt': {
          const viewRes = await renderCbtView(ctx, info);
          contentNode = viewRes.node;
          cbtFocusMode = Boolean(viewRes.cbtFocusMode);
          activeViewController = viewRes;
          break;
        }
        case 'results':
          contentNode = await renderResultsView(ctx, info);
          break;
        case 'dashboard':
          contentNode = await renderDashboardView(ctx);
          break;
        case 'about':
        case 'contact':
        case 'privacy':
        case 'terms':
          contentNode = renderStaticPage(ctx, info.route);
          break;
        case 'admin':
          contentNode = await renderAdminView(ctx);
          break;
        default:
          contentNode = el('div', { className: 'card stack-md' }, [
            el('h1', { text: 'Page Not Found' }),
            el('p', { className: 'muted', text: `No route matched "${info.path}".` }),
            el('a', { className: 'btn btn-primary btn-sm', href: '#/', text: 'Return Home' }),
          ]);
      }
    } catch (err) {
      contentNode = el('div', { className: 'card notice-banner danger stack-sm' }, [
        el('strong', { text: 'Unexpected Error Loading View' }),
        el('p', { text: err?.message || String(err) }),
        el('a', { className: 'btn btn-sm', href: '#/', text: 'Return Home' }),
      ]);
    }

    renderShell(rootEl, ctx, info.route, contentNode, { cbtFocusMode });
    if (!cbtFocusMode) window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', () => {
    void renderCurrentRoute();
  });

  await renderCurrentRoute();
}

void boot();
