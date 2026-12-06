/**
 * Shared layout shell: Header, navigation, language switch, modal dialogs, toast notifications, and Footer.
 */
import { DEFAULT_CONFIG, isAdminNavVisible } from '../config.js';
import { clear, el } from '../utils/dom.js';
import { t } from '../utils/i18n.js';
import { buildHash, navigate } from '../utils/router.js';

export function announceSr(text) {
  const sr = document.getElementById('sr-live');
  if (!sr) return;
  sr.textContent = '';
  setTimeout(() => {
    sr.textContent = String(text || '');
  }, 20);
}

export function showModal({ title, bodyNodes = [], actions = [], onClose = null }) {
  closeActiveModal();
  const prevFocus = document.activeElement;

  const overlay = el('div', {
    className: 'modal-overlay',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'modal-dialog-title',
    id: 'active-modal-overlay',
  });

  const card = el('div', { className: 'modal-card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('h2', { id: 'modal-dialog-title', text: title }),
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        'aria-label': 'Close dialog',
        text: '✕',
        onClick: () => close(),
      }),
    ]),
    el('div', { className: 'stack-sm' }, bodyNodes),
    el('div', { className: 'flex-row', style: { justifyContent: 'flex-end' } }, actions.map((act) => {
      const btn = el('button', {
        type: 'button',
        className: `btn ${act.variant || ''}`.trim(),
        text: act.label,
        onClick: async () => {
          if (act.onClick) {
            const shouldClose = await act.onClick();
            if (shouldClose !== false) close();
          } else {
            close();
          }
        },
      });
      return btn;
    })),
  ]);

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const keyHandler = (ev) => {
    if (ev.key === 'Escape') close();
  };
  document.addEventListener('keydown', keyHandler);

  function close() {
    document.removeEventListener('keydown', keyHandler);
    overlay.remove();
    if (onClose) onClose();
    if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
  }

  const firstBtn = card.querySelector('button, input, select, textarea');
  if (firstBtn) firstBtn.focus();
  return { close };
}

export function closeActiveModal() {
  const existing = document.getElementById('active-modal-overlay');
  if (existing) existing.remove();
}

export function renderShell(root, ctx, activeRoute, contentNode, options = {}) {
  const { lang } = ctx.state;
  const hideChrome = Boolean(options.cbtFocusMode);
  clear(root);

  const navItems = [
    { id: 'exams', path: '/exams', label: t('navExams', lang) },
    { id: 'mocks', path: '/mocks', label: t('navMocks', lang) },
    { id: 'daily', path: '/daily', label: t('navDaily', lang) },
    { id: 'pyqs', path: '/pyqs', label: t('navPyq', lang) },
    { id: 'study', path: '/study', label: t('navStudy', lang) },
    { id: 'dashboard', path: '/dashboard', label: t('navDashboard', lang) },
  ];

  const showAdmin = isAdminNavVisible();
  if (showAdmin) {
    navItems.push({ id: 'admin', path: '/admin', label: t('navAdmin', lang) });
  }

  let mobileDrawerRef = null;

  const header = el('header', { className: 'site-header no-print' }, [
    el('div', { className: 'container header-inner' }, [
      el('a', { className: 'brand-link', href: buildHash('/'), 'aria-label': 'Mock Setu Home' }, [
        el('img', {
          className: 'brand-logo-full',
          src: './assets/logo.webp',
          alt: 'Mock Setu — Bilingual CBT Practice Platform',
          width: 175,
          height: 42,
        }),
        el('img', {
          className: 'brand-logo-compact',
          src: './assets/logo-mark.webp',
          alt: 'Mock Setu',
          width: 36,
          height: 36,
        }),
        el('span', { className: 'brand-title-mobile', text: 'Mock Setu' }),
      ]),
      !hideChrome
        ? el('nav', { className: 'main-nav', 'aria-label': 'Primary navigation' }, navItems.map((item) =>
            el('a', {
              className: `nav-link ${activeRoute === item.id ? 'active' : ''}`,
              href: buildHash(item.path),
              text: item.label,
            })
          ))
        : el('span', { className: 'badge badge-blue', text: lang === 'hi' ? 'फोकस्ड CBT मोड' : 'Focused CBT Session' }),
      el('div', { className: 'header-actions' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          id: 'global-lang-toggle',
          'aria-label': lang === 'en' ? 'Switch interface language to Hindi' : 'Switch interface language to English',
          text: lang === 'en' ? 'EN / हिं' : 'हिं / EN',
          onClick: () => ctx.toggleLanguage(),
        }),
        !hideChrome
          ? el('a', {
              className: 'btn btn-primary btn-sm',
              href: buildHash('/mocks'),
              text: t('startMock', lang),
            })
          : null,
        !hideChrome
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm menu-toggle',
              'aria-label': 'Toggle navigation menu',
              'aria-expanded': 'false',
              text: '☰',
              onClick: (ev) => {
                if (!mobileDrawerRef) return;
                const open = mobileDrawerRef.classList.toggle('open');
                ev.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
              },
            })
          : null,
      ]),
    ]),
    !hideChrome
      ? (mobileDrawerRef = el('nav', { className: 'mobile-drawer-nav', 'aria-label': 'Mobile navigation' }, [
          el('a', { className: `nav-link ${activeRoute === 'home' ? 'active' : ''}`, href: buildHash('/'), text: t('navHome', lang) }),
          ...navItems.map((item) =>
            el('a', {
              className: `nav-link ${activeRoute === item.id ? 'active' : ''}`,
              href: buildHash(item.path),
              text: item.label,
            })
          ),
        ]))
      : null,
  ]);

  const main = el(
    'main',
    {
      id: 'main-content',
      className: hideChrome ? '' : 'main-area',
      tabIndex: -1,
    },
    hideChrome ? [contentNode] : [el('div', { className: 'container' }, [contentNode])]
  );

  const footer = !hideChrome
    ? el('footer', { className: 'site-footer no-print' }, [
        el('div', { className: 'container footer-grid' }, [
          el('div', { className: 'stack-sm' }, [
            el('img', {
              src: './assets/logo.webp',
              alt: 'Mock Setu',
              width: 155,
              height: 38,
              style: { height: '38px', width: 'auto' },
            }),
            el('p', { className: 'muted small', text: t('aboutText', lang) }),
            el('p', { className: 'muted small', text: t('disclaimerText', lang) }),
          ]),
          el('div', {}, [
            el('h3', { text: lang === 'hi' ? 'अभ्यास' : 'Practice' }),
            el('ul', { className: 'footer-links' }, [
              el('li', {}, el('a', { href: buildHash('/exams'), text: t('navExams', lang) })),
              el('li', {}, el('a', { href: buildHash('/mocks'), text: t('navMocks', lang) })),
              el('li', {}, el('a', { href: buildHash('/daily'), text: t('navDaily', lang) })),
              el('li', {}, el('a', { href: buildHash('/dashboard'), text: t('navDashboard', lang) })),
            ]),
          ]),
          el('div', {}, [
            el('h3', { text: lang === 'hi' ? 'जानकारी' : 'Information' }),
            el('ul', { className: 'footer-links' }, [
              el('li', {}, el('a', { href: buildHash('/about'), text: t('footerAbout', lang) })),
              el('li', {}, el('a', { href: buildHash('/contact'), text: t('footerContact', lang) })),
              el('li', {}, el('a', { href: buildHash('/privacy'), text: t('footerPrivacy', lang) })),
              el('li', {}, el('a', { href: buildHash('/terms'), text: t('footerTerms', lang) })),
              el('li', {}, el('a', { href: buildHash('/admin'), text: t('footerAdmin', lang) })),
            ]),
            el('p', { className: 'muted small', text: DEFAULT_CONFIG.supportEmail || DEFAULT_CONFIG.supportContactLabel }),
          ]),
        ]),
      ])
    : null;

  root.appendChild(header);
  root.appendChild(main);
  if (footer) root.appendChild(footer);

  // Close mobile drawer on route change click
  if (mobileDrawerRef) {
    mobileDrawerRef.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => mobileDrawerRef.classList.remove('open'));
    });
  }
}

export function createCopyLinkButton(urlOrHash, lang = 'en') {
  return el('button', {
    type: 'button',
    className: 'btn btn-sm',
    text: lang === 'hi' ? 'लिंक कॉपी करें' : 'Copy Share Link',
    onClick: async (ev) => {
      const btn = ev.currentTarget;
      const fullUrl = `${globalThis.location?.origin || ''}${globalThis.location?.pathname || ''}${urlOrHash}`;
      try {
        await navigator.clipboard.writeText(fullUrl);
        btn.textContent = lang === 'hi' ? 'कॉपी हुआ ✓' : 'Copied ✓';
      } catch {
        navigate(urlOrHash.replace(/^#/, ''));
        btn.textContent = lang === 'hi' ? 'लिंक खुला' : 'Opened Link';
      }
      setTimeout(() => {
        btn.textContent = lang === 'hi' ? 'लिंक कॉपी करें' : 'Copy Share Link';
      }, 1800);
    },
  });
}
