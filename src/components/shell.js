/**
 * Shared Production Shell: Header, Mobile Drawer, Modals, Toasts, and Footer.
 * Admin link is NEVER rendered to public/learner users.
 */
import { clear, el } from '../lib/dom.js';
import { getPublicConfig } from '../lib/config.js';
import { navigate } from '../lib/router.js';
import { sanitizeHttpUrl } from '../lib/validation.js';
import { t } from '../i18n/strings.js';

export function announce(text) {
  const sr = document.getElementById('sr-live');
  if (!sr) return;
  sr.textContent = '';
  setTimeout(() => {
    sr.textContent = String(text || '');
  }, 20);
}

export function showToast(message) {
  let toast = document.getElementById('toast-pill');
  if (!toast) {
    toast = el('div', { id: 'toast-pill', className: 'toast-pill', role: 'status' });
    document.body.appendChild(toast);
  }
  toast.textContent = String(message);
  toast.style.display = 'block';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.display = 'none';
  }, 3400);
}

export function createBrandLoader(message = 'Loading Mock Setu...') {
  return el('div', { className: 'card brand-loader-card', role: 'status', 'aria-busy': 'true', 'aria-label': message }, [
    el('div', { className: 'brand-loader-orbit', 'aria-hidden': 'true' }, [
      el('span', { className: 'brand-loader-ring' }),
      el('img', {
        src: '/assets/logo-mark.webp?v=20261208',
        alt: 'Mock Setu',
        width: 44,
        height: 44,
        className: 'brand-loader-img',
      }),
    ]),
    el('p', { className: 'brand-loader-label', text: message }),
  ]);
}

let transitionHideTimer = null;
export function flashWindowTransitionLoader(label = 'Loading...') {
  if (typeof document === 'undefined' || !document.body) return;
  let badge = document.getElementById('window-transition-badge');
  if (!badge) {
    badge = el('div', {
      id: 'window-transition-badge',
      className: 'window-transition-badge',
      role: 'status',
      'aria-live': 'polite',
    }, [
      el('div', { className: 'window-transition-orbit', 'aria-hidden': 'true' }, [
        el('span', { className: 'brand-loader-ring' }),
        el('img', { src: '/assets/logo-mark.webp?v=20261208', alt: '', width: 19, height: 19 }),
      ]),
      el('span', { className: 'small', style: { fontWeight: 600, color: 'var(--text)' } }),
    ]);
    document.body.appendChild(badge);
  }
  const textSpan = badge.querySelector('span.small');
  if (textSpan) textSpan.textContent = label;
  badge.classList.add('visible');
  clearTimeout(transitionHideTimer);
  transitionHideTimer = setTimeout(() => {
    badge.classList.remove('visible');
  }, 360);
}

export function closeModal() {
  document.getElementById('active-modal-overlay')?.remove();
}

export function openModal({ title, bodyNodes = [], actions = [], onClose = null }) {
  closeModal();
  const prev = document.activeElement;
  const overlay = el('div', {
    id: 'active-modal-overlay',
    className: 'modal-overlay',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'modal-title',
  });

  function close() {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
    if (onClose) onClose();
    if (prev && typeof prev.focus === 'function') prev.focus();
  }

  function onKey(ev) {
    if (ev.key === 'Escape') close();
  }
  document.addEventListener('keydown', onKey);

  const card = el('div', { className: 'modal-card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('h2', { id: 'modal-title', text: title }),
      el('button', { type: 'button', className: 'btn btn-sm', 'aria-label': 'Close dialog', text: '✕', onClick: close }),
    ]),
    el('div', { className: 'stack-sm' }, bodyNodes),
    el('div', { className: 'flex-row', style: { justifyContent: 'flex-end' } }, actions.map((a) =>
      el('button', {
        type: 'button',
        className: `btn ${a.variant || ''}`.trim(),
        text: a.label,
        onClick: async () => {
          if (a.onClick) {
            const ok = await a.onClick();
            if (ok !== false) close();
          } else {
            close();
          }
        },
      })
    )),
  ]);

  overlay.appendChild(card);
  document.body.appendChild(overlay);
  card.querySelector('button, input, select, textarea')?.focus();
  return { close };
}

function navAnchor(href, label, active) {
  return el('a', {
    className: `nav-link ${active ? 'active' : ''}`,
    href,
    text: label,
    onClick: (ev) => {
      ev.preventDefault();
      navigate(href);
    },
  });
}

export function renderShell(root, ctx, activeRoute, contentNode, { cbtFocusMode = false } = {}) {
  const { lang, user, staffRole } = ctx.state;
  const cfg = getPublicConfig();
  const ss = ctx.state.siteSettings || {};
  const platformName = ss.platform_name || 'Mock Setu';
  clear(root);

  if (cbtFocusMode) {
    const main = el('main', { id: 'main-content', tabIndex: -1 }, [contentNode]);
    root.appendChild(main);
    return;
  }

  const navItems = [
    { id: 'exams', href: '/exams', label: t('navExams', lang) },
    { id: 'test-series', href: '/test-series', label: t('navSeries', lang) },
    { id: 'custom-test', href: '/custom-test', label: t('navPractice', lang) },
    { id: 'study', href: '/study', label: t('navStudy', lang) },
  ];

  let mobileNav = null;
  const activeUser = ctx.state.passwordRecovery ? null : user;
  const isStaff = Boolean(activeUser && ['owner', 'admin', 'editor', 'reviewer'].includes(staffRole));

  const header = el('header', { className: 'site-header no-print' }, [
    el('div', { className: 'container header-inner' }, [
      el('a', {
        className: 'brand-link',
        href: '/',
        'aria-label': 'Mock Setu Home',
        onClick: (ev) => {
          ev.preventDefault();
          navigate('/');
        },
      }, [
        el('img', { className: 'brand-logo-full', src: '/assets/logo.webp?v=20261208', alt: platformName, width: 191, height: 38 }),
        el('img', { className: 'brand-logo-compact', src: '/assets/logo-mark.webp?v=20261208', alt: platformName, width: 34, height: 34 }),
        el('span', { className: 'brand-title-mobile', text: platformName }),
      ]),
      el('nav', { className: 'main-nav', 'aria-label': 'Primary navigation' }, [
        ...navItems.map((i) => navAnchor(i.href, i.label, activeRoute === i.id)),
        activeUser ? navAnchor('/dashboard', t('navDashboard', lang), activeRoute === 'dashboard') : null,
        isStaff ? navAnchor('/admin', 'CMS Admin', activeRoute === 'admin') : null,
      ]),
      el('div', { className: 'header-actions' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          id: 'global-lang-toggle',
          text: lang === 'en' ? 'EN / हिं' : 'हिं / EN',
          'aria-label': 'Switch language between English and Hindi',
          onClick: () => ctx.toggleLang(),
        }),
        activeUser
          ? (() => {
              const dispName = ctx.state.profile?.display_name || activeUser.user_metadata?.full_name || activeUser.email?.split('@')[0] || 'Account';
              const safeAvatar = sanitizeHttpUrl(ctx.state.profile?.avatar_url || activeUser.user_metadata?.avatar_url || activeUser.user_metadata?.picture || '');
              return el('a', {
                className: 'btn btn-primary btn-sm',
                style: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
                href: '/profile',
                onClick: (ev) => {
                  ev.preventDefault();
                  navigate('/profile');
                },
              }, [
                safeAvatar
                  ? el('img', {
                      src: safeAvatar,
                      alt: dispName,
                      width: 20,
                      height: 20,
                      referrerPolicy: 'no-referrer',
                      style: { borderRadius: '50%', objectFit: 'cover', width: '20px', height: '20px' },
                    })
                  : null,
                el('span', { text: dispName.slice(0, 18) }),
              ]);
            })()
          : el('a', {
              className: 'btn btn-primary btn-sm',
              href: '/login',
              text: t('navLogin', lang),
              onClick: (ev) => {
                ev.preventDefault();
                navigate('/login');
              },
            }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm menu-toggle',
          'aria-label': 'Open navigation menu',
          'aria-expanded': 'false',
          text: '☰',
          onClick: (ev) => {
            if (!mobileNav) return;
            const open = mobileNav.classList.toggle('open');
            ev.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
          },
        }),
      ]),
    ]),
    (mobileNav = el('nav', { className: 'mobile-drawer-nav', 'aria-label': 'Mobile navigation' }, [
      navAnchor('/', 'Home', activeRoute === 'home'),
      ...navItems.map((i) => navAnchor(i.href, i.label, activeRoute === i.id)),
      navAnchor('/pyqs', 'PYQ Library', activeRoute === 'pyqs'),
      navAnchor('/daily', 'Daily Practice', activeRoute === 'daily'),
      navAnchor('/dashboard', t('navDashboard', lang), activeRoute === 'dashboard'),
      isStaff ? navAnchor('/admin', 'CMS Admin', activeRoute === 'admin') : null,
    ])),
  ]);

  const main = el('main', { id: 'main-content', className: 'main-area', tabIndex: -1 }, [
    el('div', { className: 'container' }, [contentNode]),
  ]);

  const supportVal = ss.support_email || cfg.supportContact;
  const footerNotice = lang === 'hi' ? (ss.footer_notice_hi || ss.footer_notice_en || t('disclaimerText', lang)) : (ss.footer_notice_en || t('disclaimerText', lang));
  const taglineText = lang === 'hi' ? (ss.tagline_hi || ss.tagline_en || t('aboutText', lang)) : (ss.tagline_en || t('aboutText', lang));
  const socialLinks = ss.social_links && typeof ss.social_links === 'object' ? Object.entries(ss.social_links).filter(([, u]) => sanitizeHttpUrl(u)) : [];

  const footer = el('footer', { className: 'site-footer no-print' }, [
    el('div', { className: 'container footer-grid' }, [
      el('div', { className: 'stack-sm' }, [
        el('img', { src: '/assets/logo.webp?v=20261208', alt: platformName, width: 181, height: 36, style: { height: '36px', width: 'auto', objectFit: 'contain' } }),
        el('p', { className: 'small muted', text: taglineText }),
        el('p', { className: 'small muted', text: footerNotice }),
        socialLinks.length
          ? el('div', { className: 'row', style: { gap: '10px' } },
              socialLinks.map(([k, u]) =>
                el('a', { className: 'small', href: sanitizeHttpUrl(u), target: '_blank', rel: 'noopener noreferrer', text: k.charAt(0).toUpperCase() + k.slice(1) })
              )
            )
          : null,
      ]),
      el('div', {}, [
        el('h3', { text: lang === 'hi' ? 'प्लेटफ़ॉर्म' : 'Platform' }),
        el('ul', { className: 'footer-links' }, [
          el('li', {}, navAnchor('/exams', t('navExams', lang), false)),
          el('li', {}, navAnchor('/test-series', t('navSeries', lang), false)),
          el('li', {}, navAnchor('/pyqs', 'PYQ Library', false)),
          el('li', {}, navAnchor('/current-affairs', 'Current Affairs', false)),
          el('li', {}, navAnchor('/study', t('navStudy', lang), false)),
        ]),
      ]),
      el('div', {}, [
        el('h3', { text: lang === 'hi' ? 'सहायता और नीतियाँ' : 'Legal & Support' }),
        el('ul', { className: 'footer-links' }, [
          el('li', {}, navAnchor('/about', 'About', false)),
          el('li', {}, navAnchor('/contact', 'Contact & Support', false)),
          el('li', {}, navAnchor('/privacy', 'Privacy Policy', false)),
          el('li', {}, navAnchor('/terms', 'Terms & Disclaimer', false)),
        ]),
        el('p', { className: 'small muted' }, [
          'Support: ',
          supportVal
            ? /^https?:\/\//i.test(supportVal)
              ? el('a', { href: supportVal, text: 'Learner Support Desk', target: '_blank', rel: 'noopener noreferrer' })
              : supportVal.includes('@')
                ? el('a', { href: `mailto:${supportVal}`, text: supportVal })
                : supportVal
            : navAnchor('/contact', 'Learner Support & Issue Desk', false),
        ]),
      ]),
    ]),
  ]);

  root.appendChild(header);
  root.appendChild(main);
  root.appendChild(footer);
}
