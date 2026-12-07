/**
 * Static Legal, Informational, Contact/Support & Service-Unavailable Recovery Views.
 */
import { getPublicConfig } from '../lib/config.js';
import { classifyBackendError } from '../lib/backendDiagnostics.js';
import { el } from '../lib/dom.js';
import { navigate } from '../lib/router.js';
import { getSupabaseClient } from '../lib/supabase.js';
import { t } from '../i18n/strings.js';
import { ensureGuestToken } from '../features/auth/authService.js';

export function renderBackendUnavailableView(ctx, errDetail = null) {
  const { lang } = ctx.state;
  const diag = classifyBackendError(errDetail, getPublicConfig());
  return el('article', { className: 'card notice-banner warn stack-md' }, [
    el('div', { className: 'flex-row' }, [
      el('span', { className: 'badge badge-danger', text: diag.badge }),
      diag.code ? el('span', { className: 'badge badge-warn', text: diag.code }) : null,
    ]),
    el('h1', { text: diag.title || t('serviceUnavailableTitle', lang) }),
    el('p', { text: diag.summary || t('serviceUnavailableBody', lang) }),
    diag.detail ? el('p', { className: 'small', text: `Diagnostic: ${diag.detail}` }) : null,
    el('div', { className: 'card-pale stack-sm' }, [
      el('h2', { text: 'Operator Remediation' }),
      el('p', { className: 'small', text: diag.remediation }),
    ]),
    el('div', { className: 'flex-row' }, [
      el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Retry Connection', onClick: () => window.location.reload() }),
      el('button', { type: 'button', className: 'btn btn-sm', text: 'View Disclaimer', onClick: () => navigate('/disclaimer') }),
    ]),
  ]);
}

export function renderStaticPageView(ctx, pageName) {
  const { lang, user } = ctx.state;
  const cfg = getPublicConfig();

  if (pageName === 'about') {
    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: 'About Mock Setu' }),
      el('p', { text: t('aboutText', lang) }),
      el('p', { className: 'muted', text: t('disclaimerText', lang) }),
      el('h2', { text: 'Assessment Integrity' }),
      el('p', { className: 'muted small', text: 'All ranked mock tests use server-side PostgreSQL timers, restricted answer-key storage, and exact rational scoring.' }),
    ]);
  }

  if (pageName === 'contact') {
    let subject = '';
    let notes = '';
    const statusBox = el('p', { className: 'small' });
    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: 'Contact & Learner Support' }),
      el('p', { className: 'muted' }, [
        'Primary Support Channel: ',
        cfg.supportContact
          ? /^https?:\/\//i.test(cfg.supportContact)
            ? el('a', { href: cfg.supportContact, text: cfg.supportContact })
            : cfg.supportContact.includes('@')
              ? el('a', { href: `mailto:${cfg.supportContact}`, text: cfg.supportContact })
              : cfg.supportContact
          : 'Mock Setu Built-In Support & Question Correction Desk (below)',
      ]),
      cfg.isConfigured
        ? el('div', { className: 'stack-sm' }, [
            el('h2', { text: 'Submit Support Request or Content Correction' }),
            el('label', { className: 'field-label', text: 'Subject / Exam' }),
            el('input', { type: 'text', onInput: (e) => { subject = e.target.value; } }),
            el('label', { className: 'field-label', text: 'Message' }),
            el('textarea', { onInput: (e) => { notes = e.target.value; } }),
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              text: 'Send Support Request',
              onClick: async () => {
                if (!notes.trim()) return;
                try {
                  const client = getSupabaseClient();
                  const guestToken = user ? null : await ensureGuestToken();
                  const { error } = await client.rpc('submit_issue_report', {
                    p_question_id: null,
                    p_attempt_id: null,
                    p_reason: subject.trim() || 'support_request',
                    p_notes: notes.trim(),
                    p_guest_token: guestToken,
                  });
                  if (error) throw error;
                  statusBox.textContent = 'Submitted to support inbox.';
                } catch (err) {
                  statusBox.textContent = err.message;
                }
              },
            }),
            statusBox,
          ])
        : null,
    ]);
  }

  if (pageName === 'privacy') {
    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: 'Privacy Policy (Draft Template — Operator Review Required)' }),
      el('p', { className: 'notice-banner warn', text: 'Operator notice: Complete controller identity, real support contact, and applicable legal review (especially for minor learners) before public launch.' }),
      el('h2', { text: 'Data Collected' }),
      el('p', { text: 'Account sign-in collects email and optional display name via Supabase Auth. Attempts store selected options, timing estimates, and scores. Guest practice uses a cryptographic session token hash without collecting phone numbers or government IDs.' }),
      el('h2', { text: 'Browser Storage' }),
      el('p', { text: 'IndexedDB stores recoverable pending responses during active tests; localStorage holds UI language/text-size preferences and guest session tokens. No third-party advertising trackers are used.' }),
      el('h2', { text: 'Export & Deletion Rights' }),
      el('p', { text: 'Signed-in learners can export or permanently delete their attempt history, bookmarks, and profile data directly from Profile & Data Controls.' }),
    ]);
  }

  if (pageName === 'terms' || pageName === 'disclaimer') {
    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: pageName === 'disclaimer' ? 'Independent Practice Disclaimer' : 'Terms of Use (Draft Template)' }),
      el('p', { text: t('disclaimerText', lang) }),
      el('p', { className: 'muted', text: 'Mock Setu provides independent educational practice. Leaderboards reflect only eligible signed-in first attempts on fixed tests within this platform and do not represent official recruitment ranks or cutoffs.' }),
    ]);
  }

  return el('div', { className: 'card stack-md' }, [
    el('h1', { text: '404 — Page Not Found' }),
    el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Return Home', onClick: () => navigate('/') }),
  ]);
}
