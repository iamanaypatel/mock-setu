/**
 * Mock Setu 3.0 Production Application Entrypoint.
 */
import './styles/main.css';
import { getPublicConfig } from './lib/config.js';
import { el } from './lib/dom.js';
import { getUiPreferences, saveUiPreferences } from './lib/pendingCache.js';
import { parseLocation, updateRouteSeo } from './lib/router.js';
import { ensureAuthInitialized, getSupabaseClient } from './lib/supabase.js';
import { closeModal, renderShell } from './components/shell.js';
import { loadAuthSession } from './features/auth/authService.js';
import { renderAuthCallbackView, renderAuthView } from './features/auth/authView.js';
import { renderHomeView } from './features/catalog/homeView.js';
import { fetchPublicSiteSettingsSafe } from './features/catalog/catalogApi.js';
import {
  renderCustomPracticeView,
  renderDailyPracticeView,
  renderExamsLandingView,
  renderMockDetailView,
  renderResourceLibraryView,
  renderTestSeriesView,
} from './features/catalog/catalogViews.js';
import { renderCbtView } from './features/cbt/cbtView.js';
import { renderResultsView } from './features/results/resultsView.js';
import { renderLeaderboardView } from './features/results/leaderboardView.js';
import { renderDashboardView } from './features/practice/dashboardView.js';
import { renderBackendUnavailableView, renderStaticPageView } from './routes/staticPages.js';

async function bootstrap() {
  const rootEl = document.getElementById('app');
  const prefs = getUiPreferences();
  const cfg = getPublicConfig();

  let activeController = null;
  let renderSeq = 0;
  let authEpoch = 0;
  let inflightAuthRefresh = null;

  const ctx = {
    state: {
      lang: prefs.lang || 'en',
      textSize: prefs.textSize || 'md',
      user: null,
      staffRole: 'anon',
      profile: null,
      passwordRecovery: false,
      siteSettings: null,
    },
    toggleLang() {
      ctx.state.lang = ctx.state.lang === 'en' ? 'hi' : 'en';
      saveUiPreferences({ lang: ctx.state.lang });
      document.documentElement.lang = ctx.state.lang;
      if (!activeController) void renderRoute();
    },
    setTextSize(sz) {
      ctx.state.textSize = sz;
      saveUiPreferences({ textSize: sz });
    },
    async refreshAuth(providedSession = undefined) {
      if (inflightAuthRefresh && providedSession === undefined) {
        return inflightAuthRefresh;
      }
      const myEpoch = ++authEpoch;
      const run = (async () => {
        try {
          const auth = await loadAuthSession(providedSession);
          if (myEpoch === authEpoch) {
            ctx.state.user = auth.user;
            ctx.state.staffRole = auth.role;
            ctx.state.profile = auth.profile;
          }
          return auth;
        } finally {
          if (inflightAuthRefresh === run) {
            inflightAuthRefresh = null;
          }
        }
      })();
      if (providedSession === undefined) {
        inflightAuthRefresh = run;
      }
      return run;
    },
  };

  document.documentElement.lang = ctx.state.lang;

  if (cfg.isConfigured) {
    try {
      const client = getSupabaseClient();
      const subFlag = Symbol.for('mockSetuAuthSubscribed');
      if (client && !client[subFlag]) {
        client[subFlag] = true;
        client.auth.onAuthStateChange((event, session) => {
          if (event === 'PASSWORD_RECOVERY') {
            ctx.state.passwordRecovery = true;
          } else if (event === 'SIGNED_OUT') {
            ctx.state.passwordRecovery = false;
          }
          if (event === 'INITIAL_SESSION') return;

          // Defer strictly outside Supabase Auth callback to avoid deadlocks with getSession/RPCs
          setTimeout(() => {
            void (async () => {
              try {
                const current = parseLocation();
                // While on /auth/callback, renderAuthCallbackView owns hydration and single navigation
                if (current.route === 'auth') return;

                const nextSession = event === 'SIGNED_OUT' ? null : (session ?? undefined);
                await ctx.refreshAuth(nextSession);
                if (event === 'PASSWORD_RECOVERY') {
                  if (current.route === 'login') return;
                  window.history.replaceState({}, '', '/login?recovery=1');
                }
                if (!activeController) {
                  void renderRoute();
                }
              } catch (err) {
                console.warn('[MockSetu Auth] Deferred auth state update failed:', err?.message || err);
              }
            })();
          }, 0);
        });
      }

      // Wait for auth URL/storage initialization BEFORE loading profile, role, or rendering routes
      await ensureAuthInitialized(client);
      if (parseLocation().route !== 'auth') {
        await ctx.refreshAuth();
      }
    } catch {
      // Backend unreachable handled cleanly per route
    }
  }

  function renderRouteSkeleton(routeName) {
    if (routeName === 'attempt') return;
    renderShell(
      rootEl,
      ctx,
      routeName,
      el('div', { className: 'card stack-md', 'aria-busy': 'true', 'aria-label': 'Loading content' }, [
        el('div', { className: 'skeleton-block', style: { width: '36%', height: '24px' } }),
        el('div', { className: 'skeleton-block', style: { width: '72%', height: '16px' } }),
        el('div', { className: 'grid-3' }, [
          el('div', { className: 'skeleton-block', style: { height: '92px' } }),
          el('div', { className: 'skeleton-block', style: { height: '92px' } }),
          el('div', { className: 'skeleton-block', style: { height: '92px' } }),
        ]),
      ])
    );
  }

  async function renderRoute() {
    const mySeq = ++renderSeq;
    closeModal();
    if (activeController?.cleanup) {
      activeController.cleanup();
      activeController = null;
    }

    const info = parseLocation();
    let contentNode = null;
    let cbtFocusMode = false;

    const seoDefaults = {
      home: ['Mock Setu | Practice Smarter. Prepare With Confidence.', 'Bilingual competitive-exam CBT practice platform. Your bridge to exam readiness.'],
      exams: ['Explore Exams | Mock Setu', 'Browse published competitive exam practice categories and verified blueprints.'],
      'test-series': ['Mock Test Series | Mock Setu', 'Attempt published fixed-length bilingual CBT mock tests.'],
      'custom-test': ['Custom Practice Builder | Mock Setu', 'Build deduplicated custom timed practice sessions.'],
      about: ['About Mock Setu', 'Independent bilingual CBT practice platform for Indian competitive exams.'],
      contact: ['Contact & Support | Mock Setu', 'Submit support requests or content error corrections.'],
      privacy: ['Privacy Policy | Mock Setu', 'Privacy disclosures and user data export/deletion rights.'],
      terms: ['Terms & Disclaimer | Mock Setu', 'Terms of use and independent practice disclaimer.'],
    };
    const [seoTitle, seoDesc] = seoDefaults[info.route] || ['Mock Setu', 'Mock Setu Bilingual CBT Platform'];
    updateRouteSeo({ title: seoTitle, description: seoDesc, pathname: info.pathname });

    const staticAllowedWithoutBackend = new Set(['about', 'contact', 'privacy', 'terms', 'disclaimer', 'login']);

    try {
      if (!cfg.isConfigured && !staticAllowedWithoutBackend.has(info.route)) {
        contentNode = renderBackendUnavailableView(ctx);
      } else {
        if (!staticAllowedWithoutBackend.has(info.route)) {
          renderRouteSkeleton(info.route);
        }
        switch (info.route) {
          case 'home':
            contentNode = await renderHomeView(ctx);
            break;
          case 'exams':
            contentNode = await renderExamsLandingView(ctx, info);
            break;
          case 'test-series':
            contentNode = await renderTestSeriesView(ctx);
            break;
          case 'test':
            contentNode = await renderMockDetailView(ctx, info);
            break;
          case 'custom-test':
            contentNode = await renderCustomPracticeView(ctx, info);
            break;
          case 'daily':
            contentNode = await renderDailyPracticeView(ctx);
            break;
          case 'pyqs':
            contentNode = await renderResourceLibraryView(ctx, 'pyq');
            break;
          case 'study':
            contentNode = await renderResourceLibraryView(ctx, 'notes');
            break;
          case 'current-affairs':
            contentNode = await renderResourceLibraryView(ctx, 'current_affairs');
            break;
          case 'attempt': {
            const view = await renderCbtView(ctx, info);
            contentNode = view.node;
            cbtFocusMode = Boolean(view.cbtFocusMode);
            activeController = view;
            break;
          }
          case 'results':
            contentNode = await renderResultsView(ctx, info);
            break;
          case 'leaderboard':
            contentNode = await renderLeaderboardView(ctx, info);
            break;
          case 'dashboard':
          case 'my-tests':
          case 'bookmarks':
          case 'mistakes':
          case 'profile':
            contentNode = await renderDashboardView(ctx, info.route);
            break;
          case 'login':
            contentNode = renderAuthView(ctx, info);
            break;
          case 'auth':
            if (info.param === 'callback') contentNode = await renderAuthCallbackView(ctx);
            else contentNode = renderStaticPageView(ctx, '404');
            break;
          case 'admin': {
            const { renderAdminView } = await import('./features/admin/adminView.js');
            const view = await renderAdminView(ctx);
            if (view && typeof view === 'object' && view.node) {
              contentNode = view.node;
              cbtFocusMode = Boolean(view.adminFocusMode);
            } else {
              contentNode = view;
            }
            break;
          }
          case 'about':
          case 'contact':
          case 'privacy':
          case 'terms':
          case 'disclaimer':
            contentNode = renderStaticPageView(ctx, info.route);
            break;
          default:
            contentNode = renderStaticPageView(ctx, '404');
        }
      }
    } catch (err) {
      contentNode = renderBackendUnavailableView(ctx, err);
    }

    if (mySeq !== renderSeq) {
      if (activeController?.cleanup) {
        activeController.cleanup();
        activeController = null;
      }
      return;
    }
    renderShell(rootEl, ctx, info.route, contentNode, { cbtFocusMode });
    if (!cbtFocusMode) window.scrollTo(0, 0);
  }

  window.addEventListener('popstate', () => {
    void renderRoute();
  });

  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  if (cfg.isConfigured) {
    void fetchPublicSiteSettingsSafe().then((ss) => {
      if (ss && !ctx.state.siteSettings) ctx.state.siteSettings = ss;
    });
  }

  await renderRoute();
}

void bootstrap();
