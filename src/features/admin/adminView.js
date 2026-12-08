/**
 * Enterprise Admin Console (/admin):
 * Server-enforced RBAC verification via get_user_role RPC + PostgreSQL RLS.
 * Provides collapsible SaaS sidebar, responsive mobile drawer, breadcrumbs, live Global Search,
 * Notification Center, Admin Profile menu, and lazy-loaded specialized workspace modules.
 */
import { el } from '../../lib/dom.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';
import { navigate } from '../../lib/router.js';
import { createBrandLoader } from '../../components/shell.js';
import { signOutUser } from '../auth/authService.js';
import { icon, iconBtnLabel } from './adminIcons.js';
import { statusBadge } from './adminUtils.js';

export async function renderAdminView(ctx) {
  const { user } = ctx.state;
  const client = getSupabaseClient();

  if (!user || ctx.state.passwordRecovery) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Authentication Required' }),
      el('p', {
        className: 'muted',
        text: ctx.state.passwordRecovery
          ? 'Complete password reset first and sign in normally to access CMS administration.'
          : 'Sign in with an authorized staff account to access the CMS.',
      }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        text: ctx.state.passwordRecovery ? 'Continue Password Reset' : 'Sign In',
        onClick: () => navigate(ctx.state.passwordRecovery ? '/login?recovery=1' : '/login'),
      }),
    ]);
  }

  // Strictly verify staff role from PostgreSQL RPC on mount
  const { data: verifiedRole, error: roleErr } = await client.rpc('get_user_role', { p_uid: user.id });
  if (roleErr || !['owner', 'admin', 'editor', 'reviewer'].includes(verifiedRole)) {
    return el('div', { className: 'card notice-banner danger stack-md' }, [
      el('h1', { text: '403 — Access Denied' }),
      el('p', { text: roleErr ? roleErr.message : `Your account role (${verifiedRole || 'learner'}) is not authorized for /admin CMS operations.` }),
      el('button', { type: 'button', className: 'btn btn-sm', text: 'Return to Dashboard', onClick: () => navigate('/dashboard') }),
    ]);
  }

  const canEdit = ['owner', 'admin', 'editor'].includes(verifiedRole);
  const canApprove = ['owner', 'admin', 'reviewer'].includes(verifiedRole);
  const canManageRoles = ['owner', 'admin'].includes(verifiedRole);

  const navItems = [
    { id: 'dashboard', group: 'Overview', label: 'Dashboard', icon: 'dashboard', visible: true },
    { id: 'taxonomy', group: 'Content & Tests', label: 'Exams & Taxonomy', icon: 'taxonomy', visible: true },
    { id: 'questions', group: 'Content & Tests', label: 'Question Bank', icon: 'questions', visible: true },
    { id: 'import', group: 'Content & Tests', label: 'Bulk Import', icon: 'upload', visible: canEdit },
    { id: 'review', group: 'Content & Tests', label: 'Review Queue', icon: 'review', visible: canApprove },
    { id: 'tests', group: 'Content & Tests', label: 'Mock Test Builder', icon: 'tests', visible: true },
    { id: 'resources', group: 'Content & Tests', label: 'Study Materials', icon: 'book', visible: true },
    { id: 'users', group: 'Students & Support', label: 'Students & Roles', icon: 'users', visible: canManageRoles },
    { id: 'support', group: 'Students & Support', label: 'Reported Issues', icon: 'issues', visible: true },
    { id: 'settings', group: 'Portal & Insights', label: 'Announcements & Site', icon: 'announcements', visible: canManageRoles },
    { id: 'analytics', group: 'Portal & Insights', label: 'Reporting Analytics', icon: 'analytics', visible: true },
    { id: 'governance', group: 'Governance', label: 'Audit Logs & Export', icon: 'security', visible: canApprove || canEdit },
  ].filter((n) => n.visible);

  let activeSection = 'dashboard';
  let sidebarCollapsed = false;
  let mobileMenuOpen = false;
  let activeCleanup = null;

  const adminApp = el('div', { className: 'admin-app' });
  const sidebarBackdrop = el('div', {
    className: 'admin-sidebar-backdrop',
    onClick: () => { mobileMenuOpen = false; syncSidebarClasses(); },
  });
  const sidebarEl = el('aside', { className: 'admin-sidebar', 'aria-label': 'Admin CMS navigation' });
  const navContainer = el('nav', { className: 'admin-nav-scroll' });
  const breadcrumbsEl = el('div', { className: 'admin-breadcrumbs' });
  const contentHost = el('div', { className: 'admin-content', id: 'main-content', tabIndex: -1 });

  // Notification Center & Global Search Popovers
  const notifWrap = el('div', { style: { position: 'relative' } });
  const searchResultsEl = el('div', { className: 'admin-popover', style: { display: 'none', left: 0, right: 'auto' } });
  const profileWrap = el('div', { style: { position: 'relative' } });

  const adminCtx = {
    client,
    ctx,
    verifiedRole,
    canEdit,
    canApprove,
    canManageRoles,
    prefill: null,
    navigateToSection(sectionId, prefill = null) {
      if (!navItems.some((n) => n.id === sectionId)) return;
      adminCtx.prefill = prefill;
      activeSection = sectionId;
      mobileMenuOpen = false;
      syncSidebarClasses();
      renderSidebarNav();
      void loadSection();
    },
  };

  function syncSidebarClasses() {
    sidebarEl.classList.toggle('collapsed', sidebarCollapsed);
    sidebarEl.classList.toggle('mobile-open', mobileMenuOpen);
    sidebarBackdrop.classList.toggle('mobile-open', mobileMenuOpen);
  }

  function renderSidebarNav() {
    const groups = [...new Set(navItems.map((n) => n.group))];
    const nodes = [];
    groups.forEach((grp) => {
      nodes.push(el('div', { className: 'admin-nav-group-title', text: grp }));
      navItems.filter((n) => n.group === grp).forEach((item) => {
        nodes.push(
          el('button', {
            type: 'button',
            className: `admin-nav-btn ${activeSection === item.id ? 'active' : ''}`,
            title: item.label,
            onClick: () => adminCtx.navigateToSection(item.id),
          }, [
            icon(item.icon, 17),
            el('span', { className: 'admin-nav-label', text: item.label }),
          ])
        );
      });
    });
    navContainer.replaceChildren(...nodes);
  }

  async function loadSection() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch {}
      activeCleanup = null;
    }
    const item = navItems.find((n) => n.id === activeSection) || navItems[0];
    breadcrumbsEl.replaceChildren(
      el('span', { text: 'Mock Setu Admin' }),
      icon('chevronRight', 14),
      el('span', { text: item.group }),
      icon('chevronRight', 14),
      el('strong', { text: item.label })
    );

    contentHost.replaceChildren(createBrandLoader(`Loading ${item.label}...`));
    try {
      switch (item.id) {
        case 'dashboard': {
          const { renderAdminDashboardSection } = await import('./adminDashboardSection.js');
          activeCleanup = await renderAdminDashboardSection(contentHost, adminCtx);
          break;
        }
        case 'taxonomy': {
          const { renderAdminTaxonomySection } = await import('./adminTaxonomySection.js');
          activeCleanup = await renderAdminTaxonomySection(contentHost, adminCtx);
          break;
        }
        case 'questions': {
          const { renderAdminQuestionsSection } = await import('./adminQuestionsSection.js');
          activeCleanup = await renderAdminQuestionsSection(contentHost, adminCtx, { mode: 'bank' });
          break;
        }
        case 'review': {
          const { renderAdminQuestionsSection } = await import('./adminQuestionsSection.js');
          activeCleanup = await renderAdminQuestionsSection(contentHost, adminCtx, { mode: 'review' });
          break;
        }
        case 'import': {
          const { renderAdminImportSection } = await import('./adminImportSection.js');
          activeCleanup = await renderAdminImportSection(contentHost, adminCtx);
          break;
        }
        case 'tests': {
          const { renderAdminTestsSection } = await import('./adminTestsSection.js');
          activeCleanup = await renderAdminTestsSection(contentHost, adminCtx);
          break;
        }
        case 'resources': {
          const { renderAdminResourcesSection } = await import('./adminResourcesSection.js');
          activeCleanup = await renderAdminResourcesSection(contentHost, adminCtx);
          break;
        }
        case 'users': {
          const { renderAdminUsersSection } = await import('./adminUsersSection.js');
          activeCleanup = await renderAdminUsersSection(contentHost, adminCtx);
          break;
        }
        case 'support': {
          const { renderAdminSupportSection } = await import('./adminSupportSection.js');
          activeCleanup = await renderAdminSupportSection(contentHost, adminCtx);
          break;
        }
        case 'settings': {
          const { renderAdminSettingsSection } = await import('./adminSettingsSection.js');
          activeCleanup = await renderAdminSettingsSection(contentHost, adminCtx);
          break;
        }
        case 'analytics': {
          const { renderAdminAnalyticsSection } = await import('./adminAnalyticsSection.js');
          activeCleanup = await renderAdminAnalyticsSection(contentHost, adminCtx);
          break;
        }
        case 'governance': {
          const { renderAdminGovernanceSection } = await import('./adminGovernanceSection.js');
          activeCleanup = await renderAdminGovernanceSection(contentHost, adminCtx);
          break;
        }
        default:
          contentHost.replaceChildren(el('div', { className: 'card', text: 'Select a section from the sidebar.' }));
      }
    } catch (err) {
      contentHost.replaceChildren(el('div', { className: 'notice-banner danger', text: err?.message || 'Failed to load admin module.' }));
    }
  }

  // Global Search Bar
  let searchTimer = null;
  const searchInput = el('input', {
    type: 'search',
    placeholder: 'Search questions, tests, exams, users...',
    'aria-label': 'Global Admin Search',
    onInput: (ev) => {
      const q = ev.target.value.trim();
      clearTimeout(searchTimer);
      if (q.length < 2) {
        searchResultsEl.style.display = 'none';
        return;
      }
      searchTimer = setTimeout(async () => {
        const { data } = await client.rpc('global_admin_search_cms', { p_query: q, p_limit: 5 });
        if (!data) return;
        const rows = [];
        const addGroup = (label, arr, onSelect, formatText) => {
          if (!arr?.length) return;
          rows.push(el('div', { className: 'admin-nav-group-title', text: label }));
          arr.forEach((item) => {
            rows.push(el('button', {
              type: 'button',
              className: 'admin-popover-item',
              onClick: () => {
                searchResultsEl.style.display = 'none';
                onSelect(item);
              },
            }, [el('span', { className: 'small', text: formatText(item) }), statusBadge(item.status || 'active')]));
          });
        };
        addGroup('Questions', data.questions, (it) => adminCtx.navigateToSection('questions', { search: it.id }), (it) => `${it.id}: ${it.stem || it.topic}`);
        addGroup('Mock Tests', data.tests, () => adminCtx.navigateToSection('tests'), (it) => `${it.title_en} (${it.slug})`);
        addGroup('Exams', data.exams, () => adminCtx.navigateToSection('taxonomy'), (it) => `${it.title_en} (${it.id})`);
        addGroup('Resources', data.resources, () => adminCtx.navigateToSection('resources'), (it) => `${it.title_en} (${it.kind})`);
        if (canManageRoles) {
          addGroup('Users', data.users, () => adminCtx.navigateToSection('users'), (it) => `${it.display_name} (${it.email})`);
        }
        searchResultsEl.replaceChildren(...(rows.length ? rows : [el('p', { className: 'small muted', text: 'No matching CMS records.' })]));
        searchResultsEl.style.display = 'block';
      }, 240);
    },
  });

  // Live Notification Bell (derived from real pending review + open issues + draft tests)
  let notifOpen = false;
  const notifPopover = el('div', { className: 'admin-popover', style: { display: 'none' } });
  const notifBtn = el('button', {
    type: 'button',
    className: 'admin-icon-btn',
    'aria-label': 'Admin notifications',
    onClick: () => { notifOpen = !notifOpen; notifPopover.style.display = notifOpen ? 'block' : 'none'; },
  }, [icon('bell', 18)]);
  notifWrap.append(notifBtn, notifPopover);

  void client.rpc('get_admin_dashboard_analytics_cms', {
    p_days: 7,
    p_start_date: null,
    p_end_date: null,
  }).then(({ data, error }) => {
    if (error) return;
    const k = data?.kpis;
    if (!k) return;
    const totalAlerts = Number(k.pending_questions || 0) + Number(k.open_issues || 0) + Number(k.draft_resources || 0);
    if (totalAlerts > 0) {
      notifBtn.appendChild(el('span', { className: 'admin-badge-dot', text: totalAlerts > 99 ? '99+' : String(totalAlerts) }));
    }
    notifPopover.replaceChildren(
      el('div', { className: 'admin-nav-group-title', text: 'Actionable Queues' }),
      canApprove
        ? el('button', {
            type: 'button', className: 'admin-popover-item',
            onClick: () => { notifPopover.style.display = 'none'; adminCtx.navigateToSection('review'); },
          }, [el('span', { className: 'small', text: 'Pending Questions Review' }), el('strong', { className: 'pill', text: String(k.pending_questions ?? 0) })])
        : null,
      el('button', {
        type: 'button', className: 'admin-popover-item',
        onClick: () => { notifPopover.style.display = 'none'; adminCtx.navigateToSection('support'); },
      }, [el('span', { className: 'small', text: 'Open Reported Issues' }), el('strong', { className: 'pill', text: String(k.open_issues ?? 0) })]),
      el('button', {
        type: 'button', className: 'admin-popover-item',
        onClick: () => { notifPopover.style.display = 'none'; adminCtx.navigateToSection('resources'); },
      }, [el('span', { className: 'small', text: 'Draft Study Materials' }), el('strong', { className: 'pill', text: String(k.draft_resources ?? 0) })])
    );
  });

  // Profile Dropdown
  let profOpen = false;
  const dispName = ctx.state.profile?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Staff';
  const safeAvatar = sanitizeHttpUrl(ctx.state.profile?.avatar_url || user.user_metadata?.avatar_url || '');
  const profPopover = el('div', { className: 'admin-popover', style: { display: 'none', width: '240px' } }, [
    el('div', { className: 'stack-sm', style: { padding: '8px 10px', borderBottom: '1px solid var(--border)' } }, [
      el('strong', { className: 'small', text: dispName }),
      el('div', { className: 'small muted', text: user.email || '' }),
      statusBadge(verifiedRole),
    ]),
    el('button', {
      type: 'button', className: 'admin-popover-item',
      onClick: () => { profPopover.style.display = 'none'; navigate('/'); },
    }, [iconBtnLabel('external', 'Public Portal')]),
    el('button', {
      type: 'button', className: 'admin-popover-item',
      onClick: () => { profPopover.style.display = 'none'; navigate('/dashboard'); },
    }, [iconBtnLabel('dashboard', 'Learner Dashboard')]),
    el('button', {
      type: 'button', className: 'admin-popover-item',
      onClick: async () => { await signOutUser(); await ctx.refreshAuth(null); navigate('/'); },
    }, [iconBtnLabel('logout', 'Sign Out')]),
  ]);
  const profBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    style: { gap: '8px' },
    onClick: () => { profOpen = !profOpen; profPopover.style.display = profOpen ? 'block' : 'none'; },
  }, [
    safeAvatar
      ? el('img', { src: safeAvatar, alt: '', width: 22, height: 22, style: { borderRadius: '999px', objectFit: 'cover' } })
      : icon('security', 15),
    el('span', { text: `${dispName} (${verifiedRole})` }),
  ]);
  profileWrap.append(profBtn, profPopover);

  // Assemble Sidebar & Topbar
  const collapseBtn = el('button', {
    type: 'button',
    className: 'admin-icon-btn',
    'aria-label': 'Collapse sidebar',
    onClick: () => {
      sidebarCollapsed = !sidebarCollapsed;
      collapseBtn.replaceChildren(icon(sidebarCollapsed ? 'sidebarOpen' : 'sidebarClose', 17));
      syncSidebarClasses();
    },
  }, [icon('sidebarClose', 17)]);

  sidebarEl.append(
    el('div', { className: 'admin-sidebar-header' }, [
      el('a', {
        className: 'admin-brand-wrap',
        href: '/',
        onClick: (e) => { e.preventDefault(); navigate('/'); },
      }, [
        el('img', { src: '/assets/logo-mark.webp?v=20261208', alt: 'Mock Setu', width: 30, height: 30, style: { borderRadius: '6px' } }),
        el('span', { className: 'admin-brand-text', text: 'Mock Setu CMS' }),
      ]),
      collapseBtn,
    ]),
    navContainer,
    el('div', { className: 'admin-sidebar-footer' }, [
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        style: { width: '100%' },
        onClick: () => navigate('/'),
      }, [icon('external', 15), el('span', { className: 'admin-sidebar-footer-text', text: 'View Live Site' })]),
    ])
  );

  const topbar = el('header', { className: 'admin-topbar' }, [
    el('div', { className: 'admin-topbar-left' }, [
      el('button', {
        type: 'button',
        className: 'admin-icon-btn admin-mobile-menu-btn',
        'aria-label': 'Open navigation drawer',
        onClick: () => { mobileMenuOpen = !mobileMenuOpen; syncSidebarClasses(); },
      }, [icon('menu', 18)]),
      breadcrumbsEl,
    ]),
    el('div', { className: 'admin-topbar-right' }, [
      el('div', { className: 'admin-search-box' }, [
        el('div', { className: 'admin-search-input-wrap' }, [
          el('span', { className: 'admin-search-icon' }, [icon('search', 15)]),
          searchInput,
        ]),
        searchResultsEl,
      ]),
      notifWrap,
      profileWrap,
    ]),
  ]);

  const mainWrap = el('div', { className: 'admin-main-wrap' }, [topbar, contentHost]);
  adminApp.append(sidebarBackdrop, sidebarEl, mainWrap);

  renderSidebarNav();
  await loadSection();

  return {
    adminFocusMode: true,
    node: adminApp,
    cleanup() {
      if (typeof activeCleanup === 'function') {
        try { activeCleanup(); } catch {}
      }
      clearTimeout(searchTimer);
    },
  };
}
