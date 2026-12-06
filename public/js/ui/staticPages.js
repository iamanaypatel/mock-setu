/**
 * Static informational pages: About, Contact, Privacy, Terms.
 * Zero invented contact emails, legal entities, or unsubstantiated claims.
 */
import { DEFAULT_CONFIG } from '../config.js';
import { el } from '../utils/dom.js';
import { t } from '../utils/i18n.js';

export function renderStaticPage(ctx, pageName) {
  const { lang } = ctx.state;

  if (pageName === 'about') {
    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: t('footerAbout', lang) }),
      el('p', { text: t('aboutText', lang) }),
      el('p', { className: 'muted', text: t('disclaimerText', lang) }),
      el('h2', { text: lang === 'hi' ? 'प्लेटफ़ॉर्म लिंक' : 'Project & Live Links' }),
      el('ul', { className: 'stack-sm', style: { paddingLeft: '18px', margin: 0 } }, [
        el('li', {}, [
          el('strong', { text: lang === 'hi' ? 'लाइव ऐप (Vercel): ' : 'Live App (Vercel): ' }),
          el('a', { href: 'https://mock-setu-jet.vercel.app', target: '_blank', rel: 'noopener noreferrer', text: 'https://mock-setu-jet.vercel.app' }),
        ]),
        el('li', {}, [
          el('strong', { text: lang === 'hi' ? 'GitHub रिपॉज़िटरी: ' : 'GitHub Repository: ' }),
          el('a', { href: 'https://github.com/iamanaypatel/mock-setu', target: '_blank', rel: 'noopener noreferrer', text: 'https://github.com/iamanaypatel/mock-setu' }),
        ]),
      ]),
      el('h2', { text: lang === 'hi' ? 'संस्करण जानकारी' : 'Current Deployment Mode (Stage A)' }),
      el('p', { className: 'muted small', text: t('localDemoBanner', lang) }),
    ]);
  }

  if (pageName === 'contact') {
    let feedbackSubject = '';
    let feedbackMsg = '';
    const statusMsg = el('p', { className: 'small' });

    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: t('footerContact', lang) }),
      el('p', { className: 'muted', text: DEFAULT_CONFIG.supportEmail || DEFAULT_CONFIG.supportContactLabel }),
      el('h2', { text: 'Submit Local Feedback / Content Suggestion' }),
      el('div', { className: 'stack-sm' }, [
        el('label', { className: 'field-label', text: 'Topic / Exam' }),
        el('input', { type: 'text', placeholder: 'e.g., Question correction or feature suggestion', onInput: (ev) => { feedbackSubject = ev.target.value; } }),
        el('label', { className: 'field-label', text: 'Message' }),
        el('textarea', { placeholder: 'Write details here...', onInput: (ev) => { feedbackMsg = ev.target.value; } }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Save Feedback Note',
          onClick: async () => {
            if (!feedbackMsg.trim()) return;
            await ctx.repo.saveIssueReport({
              questionId: 'GENERAL_FEEDBACK',
              reason: feedbackSubject.trim() || 'contact_feedback',
              detail: feedbackMsg.trim(),
            });
            statusMsg.textContent = 'Feedback logged locally for Admin review (see Admin → Issue Reports).';
          },
        }),
        statusMsg,
      ]),
    ]);
  }

  if (pageName === 'privacy') {
    return el('article', { className: 'card stack-md' }, [
      el('h1', { text: t('footerPrivacy', lang) }),
      el('p', { text: 'Stage A Local Demo stores question bank edits, preferences, bookmarks, and test attempts strictly inside your local browser (IndexedDB and localStorage). No data is transmitted to third-party servers, analytics trackers, or external advertising networks.' }),
      el('p', { className: 'muted small', text: 'You can export or permanently clear all personal attempts and bookmarks at any time from My Dashboard. Before launching a public multi-user Stage B cloud deployment, update this notice to disclose hosting, authentication, retention, and deletion endpoints.' }),
    ]);
  }

  return el('article', { className: 'card stack-md' }, [
    el('h1', { text: t('footerTerms', lang) }),
    el('p', { text: t('disclaimerText', lang) }),
    el('p', { className: 'muted small', text: 'Starter practice items are original practice material pending human review. Local browser-side admin controls and answer keys are inspectable locally and are not intended for high-stakes competitive testing.' }),
  ]);
}
