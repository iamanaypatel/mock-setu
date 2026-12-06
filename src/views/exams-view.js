/**
 * Explore Exams Catalog View (#/exams)
 * Displays preserved 8 V1 exams + expandable catalog entries with verification status,
 * source notice metadata, language policy, rational marking, and live quota availability.
 */

import { escapeHtml } from '../core/sanitize.js';
import { formatFraction } from '../core/scoring.js';
import { filterAvailableQuestions, inspectExamQuotas } from '../core/test-builder.js';

export async function renderExamsView(container, ctx, route) {
  const { repo, state } = ctx;
  const lang = state.siteLang;
  const includePending = state.includePendingReviewDemo;

  const [catalog, allQuestions] = await Promise.all([
    repo.getCatalog(),
    repo.getAllQuestions()
  ]);

  const availablePool = filterAvailableQuestions(allQuestions, { includePendingReview: includePending });

  let searchQuery = route.query?.get('q') || '';
  let filterCategory = route.query?.get('category') || 'all';
  let filterStatus = route.query?.get('status') || 'all';

  function render() {
    const qLower = searchQuery.trim().toLowerCase();
    const rows = [];

    for (const cat of catalog) {
      if (filterCategory !== 'all' && cat.id !== filterCategory) continue;
      for (const exam of cat.exams) {
        if (filterStatus === 'core' && !exam.isV1Core) continue;
        if (filterStatus !== 'all' && filterStatus !== 'core' && exam.verificationStatus !== filterStatus) continue;

        const matchText =
          !qLower ||
          exam.name.toLowerCase().includes(qLower) ||
          cat.name.toLowerCase().includes(qLower) ||
          cat.fullName.toLowerCase().includes(qLower) ||
          exam.subjects.some((s) => s.name.toLowerCase().includes(qLower));

        if (!matchText) continue;

        const subjectIds = exam.subjects.map((s) => s.id);
        const quota = inspectExamQuotas(exam, subjectIds, availablePool, {
          includePendingReview: includePending
        });
        const totalMin = exam.subjects.reduce((sum, s) => sum + s.durationMin, 0);

        rows.push({ cat, exam, quota, totalMin });
      }
    }

    const cardsHtml =
      rows.length > 0
        ? rows
            .map(({ cat, exam, quota, totalMin }) => {
              const statusBadge =
                exam.verificationStatus === 'verified'
                  ? '<span class="badge badge-green">Verified Pattern</span>'
                  : exam.verificationStatus === 'practice_draft'
                    ? '<span class="badge badge-amber">Practice Config (Unverified)</span>'
                    : '<span class="badge">Proposed Draft Entry</span>';

              const quotaBadge = quota.canMeetAllQuotas
                ? `<span class="badge badge-green">Quota Met (${quota.totalAvailable}/${quota.totalRequired})</span>`
                : `<span class="badge badge-red">Shortfall (${quota.totalAvailable}/${quota.totalRequired})</span>`;

              const posStr = formatFraction(exam.positiveMarks);
              const negStr = formatFraction(exam.negativeMarks);

              const subjectRows = quota.sectionReports
                .map(
                  (rep) => `
                  <li>
                    <strong>${escapeHtml(rep.subjectName)}</strong>:
                    ${rep.availableCount} / ${rep.requiredCount} Qs &middot; ${rep.durationMin}m
                    (${rep.languages.length === 1 ? 'English only' : 'EN / HI'})
                  </li>
                `
                )
                .join('');

              const verificationNote = exam.verifiedDate
                ? `Verified ${escapeHtml(exam.verifiedDate)}${exam.sourceTitle ? ` — ${escapeHtml(exam.sourceTitle)}` : ''}`
                : 'Official notification not verified yet; timings & marks are practice configuration.';

              return `
                <article class="card">
                  <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; margin-bottom:10px;">
                    <span class="badge badge-blue">${escapeHtml(cat.name)} &middot; ${escapeHtml(exam.stage || 'CBT')}</span>
                    ${statusBadge}
                  </div>
                  <h2 style="margin:0 0 6px; font-size:1.15rem;">${escapeHtml(exam.name)}</h2>
                  <p class="small-text text-secondary" style="margin:0 0 10px;">
                    +${posStr} / -${negStr} &middot; ${totalMin} min &middot;
                    ${exam.sectionalLock ? 'Sectional Lock On' : 'Free Section Switch'}
                  </p>
                  <div style="margin-bottom:10px;">${quotaBadge}</div>
                  <ul class="small-text text-secondary" style="margin:0 0 12px; padding-left:18px;">
                    ${subjectRows}
                  </ul>
                  <p class="small-text text-secondary" style="margin:0 0 14px; font-size:0.8rem;">
                    ${escapeHtml(verificationNote)}
                  </p>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <a href="#/mocks?exam=${encodeURIComponent(exam.id)}" class="btn btn-primary btn-sm">
                      ${lang === 'hi' ? 'मॉक / अभ्यास चुनें' : 'Configure Test'}
                    </a>
                  </div>
                </article>
              `;
            })
            .join('')
        : `<div class="empty-state"><h2>${lang === 'hi' ? 'कोई परीक्षा नहीं मिली' : 'No Matching Exams'}</h2><p>Adjust your search or category filter.</p></div>`;

    container.innerHTML = `
      <div class="container page-section">
        <div class="page-header">
          <div>
            <h1>${lang === 'hi' ? 'परीक्षा सूची एवं प्रारूप' : 'Explore Exams & Catalog'}</h1>
            <p class="text-secondary">
              ${lang === 'hi'
                ? 'मौजूदा 8 प्रमुख परीक्षाएँ और प्रस्तावित श्रेणी प्रविष्टियाँ। आधिकारिक अधिसूचना सत्यापन स्थिति स्पष्ट रूप से दिखाई गई है।'
                : 'Preserved core exam paths plus expandable catalog entries. Practice configurations are explicitly separated from officially verified notifications.'}
            </p>
          </div>
          <a href="#/mocks" class="btn btn-primary">${lang === 'hi' ? 'कस्टम टेस्ट बनाएँ' : 'Open Test Builder'}</a>
        </div>

        <div class="filter-bar">
          <div class="form-group">
            <label for="exam-filter-q">${lang === 'hi' ? 'खोजें' : 'Search'}</label>
            <input type="search" id="exam-filter-q" class="form-control" value="${escapeHtml(searchQuery)}" placeholder="Search exam or subject..." />
          </div>
          <div class="form-group">
            <label for="exam-filter-cat">${lang === 'hi' ? 'श्रेणी' : 'Category'}</label>
            <select id="exam-filter-cat" class="form-control">
              <option value="all"${filterCategory === 'all' ? ' selected' : ''}>All Categories</option>
              ${catalog.map((c) => `<option value="${escapeHtml(c.id)}"${filterCategory === c.id ? ' selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.fullName)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="exam-filter-status">${lang === 'hi' ? 'स्थिति' : 'Catalog Status'}</label>
            <select id="exam-filter-status" class="form-control">
              <option value="all"${filterStatus === 'all' ? ' selected' : ''}>All Entries</option>
              <option value="core"${filterStatus === 'core' ? ' selected' : ''}>Core 8 Exam IDs</option>
              <option value="practice_draft"${filterStatus === 'practice_draft' ? ' selected' : ''}>Practice Configs</option>
              <option value="draft"${filterStatus === 'draft' ? ' selected' : ''}>Proposed Drafts</option>
              <option value="verified"${filterStatus === 'verified' ? ' selected' : ''}>Verified Patterns</option>
            </select>
          </div>
        </div>

        <div class="card-grid-2">${cardsHtml}</div>
      </div>
    `;

    container.querySelector('#exam-filter-q').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      render();
      const input = container.querySelector('#exam-filter-q');
      input.focus();
      input.setSelectionRange(searchQuery.length, searchQuery.length);
    });

    container.querySelector('#exam-filter-cat').addEventListener('change', (e) => {
      filterCategory = e.target.value;
      render();
    });

    container.querySelector('#exam-filter-status').addEventListener('change', (e) => {
      filterStatus = e.target.value;
      render();
    });
  }

  render();
}
