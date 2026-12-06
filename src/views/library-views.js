/**
 * Secondary Pages: Daily Practice (#/daily), PYQ Library (#/pyq),
 * Study Material (#/material), About, Contact, Privacy, and Terms.
 * Honors honest empty-states and website_content.md bilingual policies.
 */

import { escapeHtml } from '../core/sanitize.js';
import { t } from '../data/i18n.js';
import { buildCustomOrRevisionPlan, filterAvailableQuestions } from '../core/test-builder.js';

function dateSeedFromToday() {
  const iso = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return Number(iso) || 20260101;
}

export async function renderDailyPracticeView(container, ctx) {
  const { repo, state, openPretestModal, showToast } = ctx;
  const lang = state.siteLang;
  const allQuestions = await repo.getAllQuestions();
  const avail = filterAvailableQuestions(allQuestions, { includePendingReview: state.includePendingReviewDemo });
  const todayStr = new Date().toISOString().slice(0, 10);

  container.innerHTML = `
    <div class="container page-section">
      <div class="page-header">
        <div>
          <h1>${lang === 'hi' ? 'दैनिक अभ्यास' : 'Daily Practice Challenge'}</h1>
          <p class="text-secondary">Date-seeded 10-question mixed bilingual drill for ${escapeHtml(todayStr)}.</p>
        </div>
      </div>

      ${
        avail.length > 0
          ? `<div class="card">
              <h2 style="margin-top:0;">Daily Mixed Practice (${Math.min(10, avail.length)} Qs &middot; 10 min)</h2>
              <p class="text-secondary">Questions are selected deterministically for today (${escapeHtml(todayStr)}) from available subject pools.</p>
              <button type="button" id="btn-start-daily" class="btn btn-primary btn-lg">Start Today's Practice</button>
            </div>`
          : `<div class="empty-state"><h2>No Questions Available</h2><p>${escapeHtml(t(lang, 'emptyStates.noTest'))}</p></div>`
      }
    </div>
  `;

  container.querySelector('#btn-start-daily')?.addEventListener('click', () => {
    const built = buildCustomOrRevisionPlan({
      allQuestions,
      title: `Daily Practice — ${todayStr}`,
      mode: 'daily',
      maxQuestions: 10,
      durationMin: 10,
      includePendingReview: state.includePendingReviewDemo,
      seed: dateSeedFromToday()
    });
    if (!built.ok) {
      showToast('No questions available for Daily Practice.', 'error');
      return;
    }
    openPretestModal(built.plan);
  });
}

export async function renderPyqLibraryView(container, ctx) {
  const { repo, state, config, openPretestModal } = ctx;
  const lang = state.siteLang;
  const [allQuestions, resources] = await Promise.all([repo.getAllQuestions(), repo.getResources()]);
  const verifiedPyqs = allQuestions.filter((q) => q.origin === 'verified_pyq' && q.reviewStatus === 'published');
  const pyqResources = resources.filter((r) => r.kind === 'pyq' && r.status === 'published');

  container.innerHTML = `
    <div class="container page-section">
      <div class="page-header">
        <div>
          <h1>${lang === 'hi' ? 'PYQ पुस्तकालय' : 'Previous Year Questions (PYQ) Library'}</h1>
          <p class="text-secondary">Strictly verified official previous-year papers with year, shift, and authorized attribution.</p>
        </div>
      </div>

      ${
        verifiedPyqs.length === 0 && pyqResources.length === 0
          ? `<div class="empty-state">
              <h2>${lang === 'hi' ? 'कोई सत्यापित PYQ उपलब्ध नहीं' : 'No Verified PYQs Published Yet'}</h2>
              <p>${escapeHtml(t(lang, 'emptyStates.noPyq'))}</p>
              <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                <a href="#/mocks" class="btn btn-primary">Try Original Practice Mocks</a>
                ${config.showLocalAdmin ? '<a href="#/admin" class="btn btn-outline">Add Verified PYQs in Local Admin</a>' : ''}
              </div>
            </div>`
          : `<div class="card">
              <p><strong>${verifiedPyqs.length}</strong> verified PYQ items available.</p>
              <button type="button" id="btn-start-pyq-pool" class="btn btn-primary">Practice Verified PYQs</button>
            </div>`
      }
    </div>
  `;

  container.querySelector('#btn-start-pyq-pool')?.addEventListener('click', () => {
    const built = buildCustomOrRevisionPlan({
      allQuestions: verifiedPyqs,
      title: 'Verified PYQ Practice',
      mode: 'custom',
      maxQuestions: verifiedPyqs.length,
      durationMin: Math.max(10, verifiedPyqs.length),
      includePendingReview: false,
      seed: Date.now()
    });
    if (built.ok) openPretestModal(built.plan);
  });
}

export async function renderStudyMaterialView(container, ctx) {
  const { repo, state, config } = ctx;
  const lang = state.siteLang;
  const resources = await repo.getResources();
  const approved = resources.filter((r) => r.kind !== 'pyq' && r.status === 'published');

  container.innerHTML = `
    <div class="container page-section">
      <div class="page-header">
        <div>
          <h1>${lang === 'hi' ? 'अध्ययन सामग्री' : 'Study Material'}</h1>
          <p class="text-secondary">Topic notes, formula sheets, and curated practice guides.</p>
        </div>
      </div>

      ${
        approved.length > 0
          ? `<div class="card-grid-2">
              ${approved
                .map(
                  (r) => `
                <article class="card">
                  <span class="badge badge-blue">${escapeHtml(r.subjectPool || 'General')}</span>
                  <h3 style="margin:8px 0 6px;">${escapeHtml(r.title)}</h3>
                  <p class="small-text text-secondary" style="white-space:pre-wrap;">${escapeHtml(r.summary || '')}</p>
                  ${r.url ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Open Resource</a>` : ''}
                </article>
              `
                )
                .join('')}
            </div>`
          : `<div class="empty-state">
              <h2>${lang === 'hi' ? 'अभी कोई अध्ययन सामग्री उपलब्ध नहीं' : 'No Study Resources Published Yet'}</h2>
              <p>${escapeHtml(t(lang, 'emptyStates.noMaterial'))}</p>
              <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                <a href="#/mocks?mode=topic" class="btn btn-primary">Practice Topic-Wise MCQs</a>
                ${config.showLocalAdmin ? '<a href="#/admin" class="btn btn-outline">Add Local Study Material</a>' : ''}
              </div>
            </div>`
      }
    </div>
  `;
}

export async function renderStaticPageView(container, ctx, pageName) {
  const { state, config, repo } = ctx;
  const lang = state.siteLang;

  if (pageName === 'about') {
    container.innerHTML = `
      <div class="container page-section" style="max-width:820px;">
        <div class="page-header"><h1>${escapeHtml(t(lang, 'about.title'))}</h1></div>
        <div class="card">
          <p>${escapeHtml(t(lang, 'about.body'))}</p>
          <p class="text-secondary">${escapeHtml(t(lang, 'disclaimer'))}</p>
          <p class="small-text text-secondary" style="margin-bottom:0;">
            Current Runtime: <strong>${config.isLocalDemo ? 'Stage A — Local Browser Demo' : 'Stage B — Public Deployment'}</strong>.
          </p>
        </div>
      </div>
    `;
    return;
  }

  if (pageName === 'contact') {
    const reports = await repo.getIssueReports();
    const contactVal = config.supportContact
      ? escapeHtml(config.supportContact)
      : 'Not configured in local demo (configure PUBLIC_SUPPORT_CONTACT for public deployment).';

    container.innerHTML = `
      <div class="container page-section" style="max-width:820px;">
        <div class="page-header"><h1>${lang === 'hi' ? 'संपर्क एवं त्रुटि रिपोर्ट' : 'Contact & Question Feedback'}</h1></div>
        <div class="card" style="margin-bottom:20px;">
          <h2 style="margin-top:0; font-size:1.1rem;">Support Contact</h2>
          <p class="text-secondary">${contactVal}</p>
          <p class="small-text text-secondary" style="margin-bottom:0;">
            You can report question errors directly inside any Result Review screen. Submitted reports are stored locally in this browser (${reports.length} recorded).
          </p>
        </div>
      </div>
    `;
    return;
  }

  if (pageName === 'privacy') {
    container.innerHTML = `
      <div class="container page-section" style="max-width:820px;">
        <div class="page-header"><h1>${lang === 'hi' ? 'गोपनीयता नीति (स्थानीय डेमो)' : 'Privacy Policy (Local Demo Notice)'}</h1></div>
        <div class="card">
          <p>
            In Stage A (Local Demo), Mock Setu stores question bank entries, preferences, active CBT sessions, bookmarks, study goals, and attempt history strictly inside your browser (IndexedDB and localStorage). Nothing is transmitted to external servers.
          </p>
          <p class="text-secondary">
            You can export or delete all personal attempt records anytime from <a href="#/dashboard" style="color:var(--accent); text-decoration:underline;">My Dashboard</a>. A public Stage B deployment must publish an updated policy specifying account data, retention, deletion rights, and hosting providers.
          </p>
        </div>
      </div>
    `;
    return;
  }

  // Terms
  container.innerHTML = `
    <div class="container page-section" style="max-width:820px;">
      <div class="page-header"><h1>${lang === 'hi' ? 'उपयोग की शर्तें' : 'Terms of Use'}</h1></div>
      <div class="card">
        <p>${escapeHtml(t(lang, 'about.body'))}</p>
        <p>${escapeHtml(t(lang, 'disclaimer'))}</p>
        <p class="text-secondary" style="margin-bottom:0;">
          Original starter practice questions are labeled pending human expert review and do not represent official government exam notifications or cutoffs.
        </p>
      </div>
    </div>
  `;
}
