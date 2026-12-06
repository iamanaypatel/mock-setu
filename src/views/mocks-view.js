/**
 * Mock Tests & Multi-Mode Test Builder (#/mocks, #/select, #/exam/:id)
 * Implements all 8 test modes, strict quota enforcement with shorter practice fallback,
 * seeded shuffle, option randomization, bookmarks/mistake revision, and pre-test instructions.
 */

import { escapeHtml } from '../core/sanitize.js';
import { SUBJECT_POOLS, findExamInCatalog } from '../core/catalog.js';
import { formatFraction } from '../core/scoring.js';
import {
  buildExamTestPlan,
  buildBlueprintTestPlan,
  buildCustomOrRevisionPlan,
  filterAvailableQuestions,
  inspectExamQuotas
} from '../core/test-builder.js';

export async function renderMocksView(container, ctx, route) {
  const { repo, state, showToast, openPretestModal } = ctx;
  const lang = state.siteLang;
  const includePending = state.includePendingReviewDemo;

  const [catalog, allQuestions, blueprints, attempts, bookmarks] = await Promise.all([
    repo.getCatalog(),
    repo.getAllQuestions(),
    repo.getBlueprints(),
    repo.getAttempts(),
    repo.getBookmarks()
  ]);

  const availablePool = filterAvailableQuestions(allQuestions, { includePendingReview: includePending });

  const preselectedExamId = route.params?.examId || route.query?.get('exam') || null;
  let activeMode = route.query?.get('mode') || (preselectedExamId ? 'full_mock' : 'full_mock');

  let selectedCategoryId = catalog[0]?.id || 'ssc';
  let selectedExamId = preselectedExamId || catalog[0]?.exams[0]?.id || 'ssc_cgl';

  if (preselectedExamId) {
    const found = findExamInCatalog(catalog, preselectedExamId);
    if (found) {
      selectedCategoryId = found.category.id;
      selectedExamId = found.exam.id;
    }
  }

  let selectedSubjectIds = new Set();
  function syncDefaultSubjectsForExam(examId) {
    const found = findExamInCatalog(catalog, examId);
    selectedSubjectIds = new Set(found ? found.exam.subjects.map((s) => s.id) : []);
  }
  syncDefaultSubjectsForExam(selectedExamId);

  let customTimerMin = null;
  let randomizeOptions = false;

  // Topic/Custom state
  let selectedPool = 'quant';
  let selectedTopic = 'all';
  let selectedDifficulty = 'all';
  let customCount = 15;
  let customDuration = 15;
  let customPos = 1;
  let customNegDen = 4; // 0 = no negative, 2 = 1/2, 3 = 1/3, 4 = 1/4
  let customPools = new Set(['quant', 'reasoning']);

  const wrongIdsSet = new Set();
  for (const att of attempts) {
    const itemRes = att.scoring?.itemResults || [];
    for (const item of itemRes) {
      if (item.outcome === 'incorrect') wrongIdsSet.add(item.questionId);
    }
  }
  const wrongIds = Array.from(wrongIdsSet);
  const bookmarkIds = bookmarks.map((b) => b.questionId);

  const MODES = [
    { id: 'full_mock', label: 'Full / Exam Mock' },
    { id: 'blueprint', label: 'Fixed Practice Papers' },
    { id: 'sectional', label: 'Sectional Test' },
    { id: 'topic', label: 'Topic-Wise Practice' },
    { id: 'mini_mock', label: 'Timed Mini Mock' },
    { id: 'untimed_learning', label: 'Untimed Learning' },
    { id: 'wrong_revision', label: `Wrong-Answer Revision (${wrongIds.length})` },
    { id: 'bookmarks', label: `Bookmarked Qs (${bookmarkIds.length})` },
    { id: 'custom', label: 'Custom Test' }
  ];

  function render() {
    const modeTabsHtml = MODES.map(
      (m) => `<button type="button" class="tab-btn${activeMode === m.id ? ' active' : ''}" data-mode="${m.id}">${escapeHtml(m.label)}</button>`
    ).join('');

    let panelHtml = '';

    if (activeMode === 'full_mock' || activeMode === 'sectional' || activeMode === 'untimed_learning') {
      const activeCat = catalog.find((c) => c.id === selectedCategoryId) || catalog[0];
      const found = findExamInCatalog(catalog, selectedExamId);
      const activeExam = found?.exam || activeCat.exams[0];

      const catPills = catalog
        .map(
          (c) => `
          <button type="button" class="pill-btn${c.id === activeCat.id ? ' active' : ''}" data-pick-cat="${escapeHtml(c.id)}">
            <strong>${escapeHtml(c.name)}</strong>
            <span>${escapeHtml(c.fullName)}</span>
          </button>
        `
        )
        .join('');

      const examCards = activeCat.exams
        .map((ex) => {
          const totalMin = ex.subjects.reduce((s, x) => s + x.durationMin, 0);
          return `
            <button type="button" class="pill-btn${ex.id === activeExam.id ? ' active' : ''}" data-pick-exam="${escapeHtml(ex.id)}">
              <strong>${escapeHtml(ex.name)}</strong>
              <span>${ex.subjects.length} Subjects &middot; ${totalMin}m &middot; +${formatFraction(ex.positiveMarks)} / -${formatFraction(ex.negativeMarks)}</span>
            </button>
          `;
        })
        .join('');

      const subIdsArr = activeExam.subjects
        .filter((s) => selectedSubjectIds.has(s.id))
        .map((s) => s.id);
      const quota = inspectExamQuotas(activeExam, subIdsArr, availablePool, {
        includePendingReview: includePending
      });

      const subjectChecksHtml = activeExam.subjects
        .map((s) => {
          const rep = quota.sectionReports.find((r) => r.subjectId === s.id);
          const avail = filterAvailableQuestions(availablePool, {
            includePendingReview: includePending,
            subjectPool: s.subjectPool,
            examId: activeExam.id,
            subjectId: s.id
          }).length;
          const shortfall = Math.max(0, s.totalQuestions - avail);
          const checked = selectedSubjectIds.has(s.id);
          return `
            <label class="subject-item">
              <input type="checkbox" class="sub-check" value="${escapeHtml(s.id)}" ${checked ? 'checked' : ''} />
              <div>
                <strong>${escapeHtml(s.name)}</strong>
                <div class="small-text text-secondary">
                  Available: <strong>${avail}</strong> / Required: <strong>${s.totalQuestions}</strong>
                  ${shortfall > 0 ? `<span class="text-red"> (Shortfall: ${shortfall})</span>` : '<span class="text-green"> (Quota met)</span>'}
                  &middot; ${s.durationMin}m
                </div>
              </div>
            </label>
          `;
        })
        .join('');

      const defaultDur = Math.max(
        1,
        quota.sectionReports.reduce((sum, r) => sum + r.durationMin, 0)
      );
      const timerVal = customTimerMin || defaultDur;

      const isFullStrict = activeMode === 'full_mock';
      const canStartStrict = subIdsArr.length > 0 && quota.canMeetAllQuotas;
      const canStartShorter = subIdsArr.length > 0 && quota.totalAvailable > 0;

      panelHtml = `
        <div class="card">
          <h2 style="margin-top:0;">1. Select Exam Category</h2>
          <div class="option-pill-group" style="margin-bottom:20px;">${catPills}</div>

          <h2>2. Select Specific Exam</h2>
          <div class="option-pill-group" style="margin-bottom:20px;">${examCards}</div>

          <h2>3. Select Subjects &amp; Review Quotas</h2>
          <div class="subject-list">${subjectChecksHtml}</div>

          <div class="filter-bar" style="align-items:flex-end;">
            ${
              activeMode !== 'untimed_learning'
                ? `<div class="form-group">
                    <label for="mock-timer-input">Duration (Minutes)</label>
                    <input type="number" id="mock-timer-input" class="form-control" min="1" max="300" value="${timerVal}" />
                  </div>`
                : '<div class="form-group"><span class="badge badge-blue">Untimed Learning Mode (No Countdown)</span></div>'
            }
            <div class="form-group">
              <label class="checkbox-row">
                <input type="checkbox" id="chk-shuffle-options" ${randomizeOptions ? 'checked' : ''} />
                <span>Randomize Options (A–D)</span>
              </label>
            </div>
          </div>

          ${
            isFullStrict && !quota.canMeetAllQuotas && subIdsArr.length > 0
              ? `<div class="notice-box is-warning" style="margin-bottom:16px;">
                  <strong>Quota Check: Cannot Start Full-Length Mock</strong>
                  <p class="small-text" style="margin:4px 0 0;">
                    Full-length ${escapeHtml(activeExam.name)} requires exact section quotas (${quota.totalRequired} questions), but only ${quota.totalAvailable} unique questions are available in the selected pool(s).
                    You can launch an explicitly labeled shorter practice test with the ${quota.totalAvailable} available questions instead.
                  </p>
                </div>`
              : ''
          }

          <div style="display:flex; flex-wrap:wrap; gap:12px;">
            ${
              isFullStrict
                ? `<button type="button" id="btn-launch-strict" class="btn btn-primary btn-lg" ${canStartStrict ? '' : 'disabled'}>
                    Start Full-Length Mock (${quota.totalRequired} Qs)
                  </button>`
                : ''
            }
            ${
              !isFullStrict || !quota.canMeetAllQuotas
                ? `<button type="button" id="btn-launch-shorter" class="btn ${isFullStrict ? 'btn-secondary' : 'btn-primary'} btn-lg" ${canStartShorter ? '' : 'disabled'}>
                    ${
                      activeMode === 'untimed_learning'
                        ? `Start Untimed Practice (${quota.totalAvailable} Qs)`
                        : isFullStrict
                          ? `Start Shorter Practice Test (${quota.totalAvailable} Qs)`
                          : `Start Sectional Practice (${quota.totalAvailable} Qs)`
                    }
                  </button>`
                : ''
            }
          </div>
        </div>
      `;
    } else if (activeMode === 'blueprint') {
      const visibleBps = includePending
        ? blueprints
        : blueprints.filter((b) => b.reviewStatus === 'published');

      panelHtml =
        visibleBps.length > 0
          ? `<div class="card-grid-2">
              ${visibleBps
                .map(
                  (bp) => `
                <article class="card">
                  <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:8px;">
                    <span class="badge ${bp.reviewStatus === 'published' ? 'badge-green' : 'badge-amber'}">
                      ${bp.reviewStatus === 'published' ? 'Published Practice' : 'Original Practice · Pending Review'}
                    </span>
                    <span class="badge">${bp.totalQuestions} Qs &middot; ${bp.durationMin}m</span>
                  </div>
                  <h3 style="margin:0 0 6px;">${escapeHtml(bp.title)}</h3>
                  <p class="small-text text-secondary" style="margin:0 0 12px;">
                    Marks: +${bp.positiveMarks} / -${formatFraction(bp.negativeMarks)} &middot; Fixed question order
                  </p>
                  <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    <button type="button" class="btn btn-primary btn-sm btn-start-bp" data-slug="${escapeHtml(bp.slug)}">Start Practice Set</button>
                    <button type="button" class="btn btn-outline btn-sm btn-copy-share" data-slug="${escapeHtml(bp.slug)}">Copy Share Link</button>
                  </div>
                </article>
              `
                )
                .join('')}
            </div>`
          : `<div class="empty-state"><h2>No Published Fixed Tests</h2><p>Enable the starter bank preview toggle or publish a test in Admin Panel.</p></div>`;
    } else if (activeMode === 'topic' || activeMode === 'mini_mock') {
      const poolTopics = Array.from(
        new Set(
          availablePool
            .filter((q) => q.subjectPool === selectedPool)
            .map((q) => q.topic)
            .filter(Boolean)
        )
      ).sort();

      const matchingCount = availablePool.filter(
        (q) =>
          q.subjectPool === selectedPool &&
          (selectedTopic === 'all' || q.topic === selectedTopic) &&
          (selectedDifficulty === 'all' || q.difficulty === selectedDifficulty)
      ).length;

      const defaultQCount = activeMode === 'mini_mock' ? Math.min(15, matchingCount || 15) : Math.min(customCount, matchingCount || 1);

      panelHtml = `
        <div class="card">
          <h2 style="margin-top:0;">${activeMode === 'mini_mock' ? 'Timed Mini Mock' : 'Topic-Wise Practice'}</h2>
          <div class="filter-bar">
            <div class="form-group">
              <label for="topic-pool">Subject Pool</label>
              <select id="topic-pool" class="form-control">
                ${Object.values(SUBJECT_POOLS)
                  .map((p) => `<option value="${escapeHtml(p.id)}"${selectedPool === p.id ? ' selected' : ''}>${escapeHtml(p.name_en)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="topic-select">Topic</label>
              <select id="topic-select" class="form-control">
                <option value="all"${selectedTopic === 'all' ? ' selected' : ''}>All Topics</option>
                ${poolTopics.map((tp) => `<option value="${escapeHtml(tp)}"${selectedTopic === tp ? ' selected' : ''}>${escapeHtml(tp)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="topic-diff">Difficulty</label>
              <select id="topic-diff" class="form-control">
                <option value="all"${selectedDifficulty === 'all' ? ' selected' : ''}>Any</option>
                <option value="easy"${selectedDifficulty === 'easy' ? ' selected' : ''}>Easy</option>
                <option value="medium"${selectedDifficulty === 'medium' ? ' selected' : ''}>Medium</option>
                <option value="hard"${selectedDifficulty === 'hard' ? ' selected' : ''}>Hard</option>
              </select>
            </div>
            <div class="form-group">
              <label for="topic-count">Questions (Available: ${matchingCount})</label>
              <input type="number" id="topic-count" class="form-control" min="1" max="${Math.max(1, matchingCount)}" value="${defaultQCount}" />
            </div>
            <div class="form-group">
              <label for="topic-mins">Timer (Minutes)</label>
              <input type="number" id="topic-mins" class="form-control" min="1" max="180" value="${activeMode === 'mini_mock' ? 12 : customDuration}" />
            </div>
          </div>

          <button type="button" id="btn-start-topic-mode" class="btn btn-primary btn-lg" ${matchingCount === 0 ? 'disabled' : ''}>
            Start ${activeMode === 'mini_mock' ? 'Mini Mock' : 'Topic Practice'} (${matchingCount === 0 ? 0 : Math.min(defaultQCount, matchingCount)} Qs)
          </button>
        </div>
      `;
    } else if (activeMode === 'wrong_revision') {
      panelHtml =
        wrongIds.length > 0
          ? `<div class="card">
              <h2 style="margin-top:0;">Wrong-Answer Revision</h2>
              <p class="text-secondary">Practice the <strong>${wrongIds.length}</strong> unique questions you previously answered incorrectly across saved attempts.</p>
              <button type="button" id="btn-start-wrong-rev" class="btn btn-primary btn-lg">Start Wrong-Answer Revision (${wrongIds.length} Qs)</button>
            </div>`
          : `<div class="empty-state"><h2>No Wrong Answers Recorded Yet</h2><p>Complete a mock test first. Any questions you miss will appear here and in your Mistake Notebook for targeted revision.</p></div>`;
    } else if (activeMode === 'bookmarks') {
      panelHtml =
        bookmarkIds.length > 0
          ? `<div class="card">
              <h2 style="margin-top:0;">Bookmarked Questions Practice</h2>
              <p class="text-secondary">Review and practice your <strong>${bookmarkIds.length}</strong> bookmarked questions in CBT mode.</p>
              <button type="button" id="btn-start-bookmarks" class="btn btn-primary btn-lg">Practice Bookmarked Questions (${bookmarkIds.length} Qs)</button>
            </div>`
          : `<div class="empty-state"><h2>No Bookmarked Questions Yet</h2><p>Bookmark questions during Result Review to build your personal revision set.</p></div>`;
    } else if (activeMode === 'custom') {
      const customAvail = availablePool.filter(
        (q) =>
          (customPools.size === 0 || customPools.has(q.subjectPool)) &&
          (selectedDifficulty === 'all' || q.difficulty === selectedDifficulty)
      ).length;

      panelHtml = `
        <div class="card">
          <h2 style="margin-top:0;">Custom Test Builder</h2>
          <p class="small-text text-secondary">Note: Local custom tests run in your browser and are not globally shareable without Stage B backend. Use Fixed Practice Papers for shareable URLs.</p>

          <div class="subject-list">
            ${Object.values(SUBJECT_POOLS)
              .map(
                (p) => `
              <label class="subject-item">
                <input type="checkbox" class="custom-pool-chk" value="${escapeHtml(p.id)}" ${customPools.has(p.id) ? 'checked' : ''} />
                <div><strong>${escapeHtml(p.name_en)}</strong></div>
              </label>
            `
              )
              .join('')}
          </div>

          <div class="filter-bar">
            <div class="form-group">
              <label for="c-diff">Difficulty</label>
              <select id="c-diff" class="form-control">
                <option value="all"${selectedDifficulty === 'all' ? ' selected' : ''}>All</option>
                <option value="easy"${selectedDifficulty === 'easy' ? ' selected' : ''}>Easy</option>
                <option value="medium"${selectedDifficulty === 'medium' ? ' selected' : ''}>Medium</option>
                <option value="hard"${selectedDifficulty === 'hard' ? ' selected' : ''}>Hard</option>
              </select>
            </div>
            <div class="form-group">
              <label for="c-count">Question Count (Max ${customAvail})</label>
              <input type="number" id="c-count" class="form-control" min="1" max="${Math.max(1, customAvail)}" value="${Math.min(customCount, Math.max(1, customAvail))}" />
            </div>
            <div class="form-group">
              <label for="c-pos">Positive Marks</label>
              <input type="number" id="c-pos" class="form-control" min="1" max="10" value="${customPos}" />
            </div>
            <div class="form-group">
              <label for="c-neg">Negative Deduction</label>
              <select id="c-neg" class="form-control">
                <option value="0"${customNegDen === 0 ? ' selected' : ''}>No Negative (0)</option>
                <option value="4"${customNegDen === 4 ? ' selected' : ''}>-1/4 (-0.25)</option>
                <option value="3"${customNegDen === 3 ? ' selected' : ''}>-1/3 (Exact 1/3)</option>
                <option value="2"${customNegDen === 2 ? ' selected' : ''}>-1/2 (-0.5)</option>
              </select>
            </div>
            <div class="form-group">
              <label for="c-dur">Timer Minutes (0 = Untimed)</label>
              <input type="number" id="c-dur" class="form-control" min="0" max="300" value="${customDuration}" />
            </div>
          </div>

          <button type="button" id="btn-start-custom" class="btn btn-primary btn-lg" ${customAvail === 0 ? 'disabled' : ''}>
            Build &amp; Preview Custom Test (${customAvail === 0 ? 0 : Math.min(customCount, customAvail)} Qs)
          </button>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="container page-section">
        <div class="page-header">
          <div>
            <h1>${lang === 'hi' ? 'मॉक टेस्ट एवं अभ्यास मोड' : 'Mock Tests & Practice Modes'}</h1>
            <p class="text-secondary">Choose full-length quota-checked mocks, fixed practice blueprints, topic drills, untimed study, or mistake revision.</p>
          </div>
        </div>

        <div class="tab-bar" role="tablist" aria-label="Test Modes">${modeTabsHtml}</div>
        ${panelHtml}
      </div>
    `;

    // Bind mode tabs
    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMode = btn.dataset.mode;
        render();
      });
    });

    // Bind exam/category selectors
    container.querySelectorAll('[data-pick-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCategoryId = btn.dataset.pickCat;
        const cat = catalog.find((c) => c.id === selectedCategoryId);
        if (cat && cat.exams.length > 0) {
          selectedExamId = cat.exams[0].id;
          syncDefaultSubjectsForExam(selectedExamId);
          customTimerMin = null;
        }
        render();
      });
    });

    container.querySelectorAll('[data-pick-exam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedExamId = btn.dataset.pickExam;
        syncDefaultSubjectsForExam(selectedExamId);
        customTimerMin = null;
        render();
      });
    });

    container.querySelectorAll('.sub-check').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (chk.checked) selectedSubjectIds.add(chk.value);
        else selectedSubjectIds.delete(chk.value);
        customTimerMin = null;
        render();
      });
    });

    container.querySelector('#mock-timer-input')?.addEventListener('change', (e) => {
      customTimerMin = Math.max(1, parseInt(e.target.value, 10) || 15);
    });

    container.querySelector('#chk-shuffle-options')?.addEventListener('change', (e) => {
      randomizeOptions = e.target.checked;
    });

    function launchExamPlan(enforceQuota, modeOverride) {
      const found = findExamInCatalog(catalog, selectedExamId);
      if (!found) return;
      const timerInput = container.querySelector('#mock-timer-input');
      const dur = timerInput ? parseInt(timerInput.value, 10) : customTimerMin;

      const built = buildExamTestPlan({
        exam: found.exam,
        selectedSubjectIds: Array.from(selectedSubjectIds),
        allQuestions,
        mode: modeOverride,
        includePendingReview: includePending,
        enforceExactQuota: enforceQuota,
        randomizeQuestions: true,
        randomizeOptions,
        customDurationMin: dur,
        seed: Date.now()
      });

      if (!built.ok) {
        showToast('Quota requirements not met for full-length mock. Use shorter practice instead.', 'error');
        return;
      }
      openPretestModal(built.plan);
    }

    container.querySelector('#btn-launch-strict')?.addEventListener('click', () => launchExamPlan(true, 'full_mock'));
    container.querySelector('#btn-launch-shorter')?.addEventListener('click', () => {
      const modeOut =
        activeMode === 'untimed_learning'
          ? 'untimed_learning'
          : activeMode === 'sectional'
            ? 'sectional'
            : 'shorter_practice';
      launchExamPlan(false, modeOut);
    });

    // Blueprint actions
    container.querySelectorAll('.btn-start-bp').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bp = blueprints.find((b) => b.slug === btn.dataset.slug);
        if (!bp) return;
        const built = buildBlueprintTestPlan({
          blueprint: bp,
          allQuestions,
          includePendingReview: includePending
        });
        if (!built.ok) {
          showToast(`Blueprint is missing ${built.missingIds.length} approved questions.`, 'error');
          return;
        }
        openPretestModal(built.plan);
      });
    });

    container.querySelectorAll('.btn-copy-share').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const url = `${window.location.origin}${window.location.pathname}#/test/${encodeURIComponent(btn.dataset.slug)}`;
        try {
          await navigator.clipboard.writeText(url);
          showToast('Shareable test link copied to clipboard.', 'success');
        } catch {
          showToast(`Share URL: #/test/${btn.dataset.slug}`, 'success');
        }
      });
    });

    // Topic / Mini mock
    container.querySelector('#topic-pool')?.addEventListener('change', (e) => {
      selectedPool = e.target.value;
      selectedTopic = 'all';
      render();
    });
    container.querySelector('#topic-select')?.addEventListener('change', (e) => {
      selectedTopic = e.target.value;
      render();
    });
    container.querySelector('#topic-diff')?.addEventListener('change', (e) => {
      selectedDifficulty = e.target.value;
      render();
    });
    container.querySelector('#btn-start-topic-mode')?.addEventListener('click', () => {
      const cnt = parseInt(container.querySelector('#topic-count').value, 10) || 10;
      const mins = parseInt(container.querySelector('#topic-mins').value, 10) || 10;
      const built = buildCustomOrRevisionPlan({
        allQuestions,
        title: `${SUBJECT_POOLS[selectedPool]?.name_en || selectedPool}${selectedTopic !== 'all' ? ` — ${selectedTopic}` : ''}`,
        mode: activeMode,
        subjectPools: [selectedPool],
        topics: selectedTopic === 'all' ? [] : [selectedTopic],
        difficulty: selectedDifficulty,
        maxQuestions: cnt,
        durationMin: mins,
        includePendingReview: includePending,
        seed: Date.now()
      });
      if (!built.ok) {
        showToast('No matching questions found.', 'error');
        return;
      }
      openPretestModal(built.plan);
    });

    // Wrong answer revision & Bookmarks
    container.querySelector('#btn-start-wrong-rev')?.addEventListener('click', () => {
      const built = buildCustomOrRevisionPlan({
        allQuestions,
        title: 'Wrong-Answer Revision Drill',
        mode: 'wrong_revision',
        questionIds: wrongIds,
        maxQuestions: wrongIds.length,
        untimed: true,
        includePendingReview: true,
        seed: Date.now()
      });
      if (built.ok) openPretestModal(built.plan);
    });

    container.querySelector('#btn-start-bookmarks')?.addEventListener('click', () => {
      const built = buildCustomOrRevisionPlan({
        allQuestions,
        title: 'Bookmarked Questions Practice',
        mode: 'bookmarks',
        questionIds: bookmarkIds,
        maxQuestions: bookmarkIds.length,
        untimed: true,
        includePendingReview: true,
        seed: Date.now()
      });
      if (built.ok) openPretestModal(built.plan);
    });

    // Custom test
    container.querySelectorAll('.custom-pool-chk').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (chk.checked) customPools.add(chk.value);
        else customPools.delete(chk.value);
        render();
      });
    });
    container.querySelector('#c-diff')?.addEventListener('change', (e) => {
      selectedDifficulty = e.target.value;
      render();
    });
    container.querySelector('#btn-start-custom')?.addEventListener('click', () => {
      customCount = parseInt(container.querySelector('#c-count').value, 10) || 10;
      customPos = Math.max(1, parseInt(container.querySelector('#c-pos').value, 10) || 1);
      customNegDen = parseInt(container.querySelector('#c-neg').value, 10) || 0;
      customDuration = parseInt(container.querySelector('#c-dur').value, 10);

      const built = buildCustomOrRevisionPlan({
        allQuestions,
        title: 'Custom Practice Test',
        mode: 'custom',
        subjectPools: Array.from(customPools),
        difficulty: selectedDifficulty,
        maxQuestions: customCount,
        durationMin: customDuration === 0 ? null : customDuration,
        untimed: customDuration === 0,
        positiveMarks: { numerator: customPos, denominator: 1 },
        negativeMarks: customNegDen === 0 ? { numerator: 0, denominator: 1 } : { numerator: 1, denominator: customNegDen },
        includePendingReview: includePending,
        seed: Date.now()
      });
      if (!built.ok) {
        showToast('No questions available for custom filter.', 'error');
        return;
      }
      openPretestModal(built.plan);
    });
  }

  render();
}
