/**
 * Homepage View (#/home)
 * Uses website_content.md bilingual copy, dynamic repo statistics,
 * unfinished test resume banner, quick search, categories, blueprints, and CSS CBT preview.
 */

import { escapeHtml } from '../core/sanitize.js';
import { t } from '../data/i18n.js';
import { formatFraction } from '../core/scoring.js';
import { filterAvailableQuestions } from '../core/test-builder.js';

export async function renderHomeView(container, ctx) {
  const { repo, state, config, navigateTo, openPretestForSlug, resumeActiveSession, discardActiveSession } = ctx;
  const lang = state.siteLang;
  const includePending = state.includePendingReviewDemo;

  const [catalog, allQuestions, blueprints, attempts, activeSession] = await Promise.all([
    repo.getCatalog(),
    repo.getAllQuestions(),
    repo.getBlueprints(),
    repo.getAttempts(),
    repo.getActiveSession()
  ]);

  const availableQuestions = filterAvailableQuestions(allQuestions, { includePendingReview: includePending });
  const totalExamsCount = catalog.reduce((sum, cat) => sum + cat.exams.length, 0);

  const resumeBannerHtml = activeSession
    ? `
      <div class="notice-box" style="margin-bottom: 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;">
        <div>
          <strong>${lang === 'hi' ? 'अधूरा टेस्ट उपलब्ध है' : 'Continue Your Unfinished Test'}</strong>
          <p class="small-text text-secondary" style="margin: 4px 0 0;">
            ${escapeHtml(activeSession.title)} &middot; ${activeSession.questions.length} ${lang === 'hi' ? 'प्रश्न' : 'Questions'}
          </p>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button type="button" id="btn-home-resume" class="btn btn-primary btn-sm">
            ${lang === 'hi' ? 'टेस्ट जारी रखें' : 'Continue Last Test'}
          </button>
          <button type="button" id="btn-home-discard" class="btn btn-outline btn-sm">
            ${lang === 'hi' ? 'हटाएँ' : 'Discard'}
          </button>
        </div>
      </div>
    `
    : '';

  const categoriesHtml = catalog
    .map((cat) => {
      const catPools = new Set();
      cat.exams.forEach((ex) => ex.subjects.forEach((s) => catPools.add(s.subjectPool)));
      const qCount = availableQuestions.filter((q) => catPools.has(q.subjectPool)).length;
      const catLabel = lang === 'hi' && cat.name_hi ? cat.name_hi : cat.name;
      return `
        <article class="card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
            <h3 style="margin:0; font-size:1.1rem;">${escapeHtml(catLabel)}</h3>
            <span class="badge badge-blue">${cat.exams.length} ${lang === 'hi' ? 'परीक्षाएँ' : 'Exams'}</span>
          </div>
          <p class="small-text text-secondary" style="margin:0 0 12px;">${escapeHtml(cat.fullName)}</p>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="small-text text-secondary">${qCount} ${lang === 'hi' ? 'उपलब्ध प्रश्न' : 'available Qs'}</span>
            <a href="#/exams?category=${encodeURIComponent(cat.id)}" class="btn btn-outline btn-sm">
              ${lang === 'hi' ? 'परीक्षाएँ देखें' : 'View Exams'}
            </a>
          </div>
        </article>
      `;
    })
    .join('');

  const visibleBlueprints = includePending
    ? blueprints
    : blueprints.filter((bp) => bp.reviewStatus === 'published');

  const blueprintsHtml =
    visibleBlueprints.length > 0
      ? visibleBlueprints
          .map((bp) => {
            const negStr = formatFraction(bp.negativeMarks);
            const statusLabel =
              bp.reviewStatus === 'published'
                ? lang === 'hi' ? 'प्रकाशित अभ्यास सेट' : 'Published Practice'
                : lang === 'hi' ? 'प्रारंभिक सेट · समीक्षा लंबित' : 'Original Practice · Pending Review';
            const badgeCls = bp.reviewStatus === 'published' ? 'badge-green' : 'badge-amber';
            return `
              <article class="card">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
                  <span class="badge ${badgeCls}">${escapeHtml(statusLabel)}</span>
                  <span class="badge">${bp.totalQuestions} Qs &middot; ${bp.durationMin}m</span>
                </div>
                <h3 style="margin:0 0 6px; font-size:1.05rem;">${escapeHtml(bp.title)}</h3>
                <p class="small-text text-secondary" style="margin:0 0 14px;">
                  +${bp.positiveMarks} / -${negStr} &middot; ${bp.sections.length} ${lang === 'hi' ? 'अनुभाग' : 'Sections'}
                </p>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm btn-launch-bp" data-slug="${escapeHtml(bp.slug)}">
                    ${lang === 'hi' ? 'अभ्यास शुरू करें' : 'Start Practice'}
                  </button>
                  <a href="#/test/${encodeURIComponent(bp.slug)}" class="btn btn-outline btn-sm">
                    ${lang === 'hi' ? 'सीधा लिंक' : 'Share Link'}
                  </a>
                </div>
              </article>
            `;
          })
          .join('')
      : `<div class="empty-state"><p>${escapeHtml(t(lang, 'emptyStates.noTest'))}</p></div>`;

  const features = t(lang, 'features');
  const featuresHtml = features
    .map(
      (f, idx) => `
      <article class="editorial-row">
        <div class="editorial-num">0${idx + 1}</div>
        <div class="editorial-body">
          <h3>${escapeHtml(f.title)}</h3>
          <p>${escapeHtml(f.body)}</p>
        </div>
      </article>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="container page-section">
      ${resumeBannerHtml}

      <div class="hero-grid">
        <div>
          <p class="hero-eyebrow">${escapeHtml(t(lang, 'hero.eyebrow'))}</p>
          <h1 class="hero-title">${escapeHtml(t(lang, 'hero.title'))}</h1>
          <p class="hero-subtitle">${escapeHtml(t(lang, 'hero.subtitle'))}</p>
          <div class="hero-actions">
            <a href="#/mocks" class="btn btn-primary btn-lg" id="btn-home-start">${escapeHtml(t(lang, 'hero.primaryCta'))}</a>
            <a href="#/exams" class="btn btn-outline btn-lg">${escapeHtml(t(lang, 'hero.secondaryCta'))}</a>
          </div>
          <p class="hero-disclaimer">${escapeHtml(t(lang, 'disclaimer'))}</p>
        </div>

        <!-- Working Semantic HTML/CSS CBT Preview Illustration -->
        <aside class="cbt-preview-shell" aria-label="CBT Interface Preview">
          <div class="cbt-preview-topbar">
            <span>SSC-style Practice Preview</span>
            <span class="badge">EN / हिंदी</span>
            <span class="badge badge-blue">00:58:20</span>
          </div>
          <div class="cbt-preview-body">
            <div class="cbt-preview-q">
              <p class="cbt-preview-q-title">Question 1 &middot; +2 / -0.5</p>
              <p class="cbt-preview-q-stem">Which Article guarantees Equality before Law? / कानून के समक्ष समानता किस अनुच्छेद में है?</p>
              <div class="cbt-preview-opt"><span>A.</span><span>Article 12</span></div>
              <div class="cbt-preview-opt is-picked"><span>B.</span><span>Article 14 / अनुच्छेद 14</span></div>
              <div class="cbt-preview-opt"><span>C.</span><span>Article 19</span></div>
              <div class="cbt-preview-opt"><span>D.</span><span>Article 21</span></div>
            </div>
            <div class="cbt-preview-palette">
              <strong style="font-size:0.75rem; text-transform:uppercase; color:var(--text-secondary);">Question Palette</strong>
              <div class="cbt-preview-grid">
                <span class="cbt-preview-cell status-answered">1</span>
                <span class="cbt-preview-cell status-answered">2</span>
                <span class="cbt-preview-cell status-not-answered">3</span>
                <span class="cbt-preview-cell status-marked">4</span>
                <span class="cbt-preview-cell status-answered-marked">5</span>
                <span class="cbt-preview-cell status-not-visited">6</span>
                <span class="cbt-preview-cell status-not-visited">7</span>
                <span class="cbt-preview-cell status-not-visited">8</span>
                <span class="cbt-preview-cell status-not-visited">9</span>
                <span class="cbt-preview-cell status-not-visited">10</span>
              </div>
              <p class="small-text text-secondary" style="margin:10px 0 0; font-size:0.75rem;">
                5 mutually exclusive statuses &middot; Wall-clock timer &middot; Autosave
              </p>
            </div>
          </div>
          <div class="cbt-preview-footer">
            <span>Previous &middot; Clear Response</span>
            <span>Mark for Review &amp; Save &amp; Next</span>
          </div>
        </aside>
      </div>

      <!-- Real Counts Derived from Local Repository -->
      <div class="stats-strip" aria-label="Available Content Summary">
        <div class="stat-card">
          <span class="stat-card-label">${lang === 'hi' ? 'उपलब्ध प्रश्न' : 'Available Questions'}</span>
          <strong>${availableQuestions.length}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-card-label">${lang === 'hi' ? 'अभ्यास सेट' : 'Practice Blueprints'}</span>
          <strong>${visibleBlueprints.length}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-card-label">${lang === 'hi' ? 'परीक्षा प्रारूप' : 'Exam Configurations'}</span>
          <strong>${totalExamsCount}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-card-label">${lang === 'hi' ? 'आपके प्रयास' : 'Your Attempts'}</span>
          <strong>${attempts.length}</strong>
        </div>
      </div>

      <!-- Quick Catalog Search -->
      <form id="home-search-form" class="filter-bar" role="search">
        <div class="form-group">
          <label for="home-search-input">${lang === 'hi' ? 'परीक्षा या विषय खोजें' : 'Search Exams or Subjects'}</label>
          <input type="search" id="home-search-input" class="form-control" placeholder="e.g. SSC CGL, RRB NTPC, Home Science, Quantitative..." />
        </div>
        <div style="display:flex; align-items:flex-end;">
          <button type="submit" class="btn btn-primary">${lang === 'hi' ? 'खोजें' : 'Search Catalog'}</button>
        </div>
      </form>

      <div class="section-head">
        <h2>${lang === 'hi' ? 'परीक्षा श्रेणियाँ' : 'Exam Categories'}</h2>
        <a href="#/exams" class="btn btn-outline btn-sm">${lang === 'hi' ? 'सभी देखें' : 'Explore All Exams'}</a>
      </div>
      <div class="card-grid">${categoriesHtml}</div>

      <div class="section-head">
        <h2>${lang === 'hi' ? 'उपलब्ध अभ्यास ब्लूप्रिंट' : 'Practice Test Blueprints'}</h2>
        <a href="#/mocks?mode=blueprint" class="btn btn-outline btn-sm">${lang === 'hi' ? 'सभी मॉक टेस्ट' : 'All Test Modes'}</a>
      </div>
      <div class="card-grid-2">${blueprintsHtml}</div>

      <div class="editorial-sections">${featuresHtml}</div>
    </div>
  `;

  container.querySelector('#btn-home-resume')?.addEventListener('click', () => resumeActiveSession());
  container.querySelector('#btn-home-discard')?.addEventListener('click', () => discardActiveSession());

  container.querySelector('#home-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = container.querySelector('#home-search-input').value.trim();
    if (q) {
      window.location.hash = `#/exams?q=${encodeURIComponent(q)}`;
    } else {
      navigateTo('exams');
    }
  });

  container.querySelectorAll('.btn-launch-bp').forEach((btn) => {
    btn.addEventListener('click', () => openPretestForSlug(btn.dataset.slug));
  });
}
