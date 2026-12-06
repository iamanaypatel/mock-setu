/**
 * Authentic CBT Test Engine View (#/cbt)
 * - Deadline-based timer (`deadlineMs - Date.now()`) + background/sleep recovery + auto-submit once
 * - 5 mutually exclusive palette statuses whose counts always equal totalQuestions
 * - Autosaves on every state change; recovers seamlessly after refresh
 * - Sectional locks enforced across navigation, tabs, and palette
 * - Duplicate tab guard via BroadcastChannel + localStorage heartbeat
 * - Full keyboard shortcuts, mobile palette drawer, text scaling, fullscreen fallback
 */

import { escapeHtml } from '../core/sanitize.js';
import {
  getQuestionStatus,
  getPaletteCounts,
  getEffectiveLanguageForQuestion,
  selectOption,
  clearCurrentResponse,
  navigateToIndex,
  saveAndNext,
  markForReviewAndNext,
  advanceLockedSection,
  canNavigateToIndex
} from '../core/cbt-state.js';
import {
  getRemainingMs,
  isExpired,
  formatDurationMs,
  pauseQuestionTime,
  resumeQuestionTime,
  commitActiveQuestionTime
} from '../core/timer.js';
import { formatFraction, scoreAttempt } from '../core/scoring.js';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export function createCbtController(ctx) {
  const { repo, config, showToast, openConfirmModal, onAttemptCompleted } = ctx;

  let container = null;
  let session = null;
  let timerInterval = null;
  let submittingLock = false;
  let paletteDrawerOpen = false;
  let learningRevealIndex = null;
  let duplicateTabConflict = false;
  let tabChannel = null;
  const tabSessionId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  function stopTimers() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function cleanupListeners() {
    stopTimers();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('focus', handleWindowFocus);
    window.removeEventListener('keydown', handleKeyDown);
    if (tabChannel) {
      tabChannel.close();
      tabChannel = null;
    }
  }

  function broadcastTabActive() {
    if (!session || typeof BroadcastChannel === 'undefined') return;
    if (!tabChannel) {
      tabChannel = new BroadcastChannel('mock_setu_cbt_sync');
      tabChannel.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || !session) return;
        if (msg.attemptId === session.attemptId && msg.tabSessionId !== tabSessionId) {
          if (msg.type === 'ping') {
            tabChannel.postMessage({ type: 'pong', attemptId: session.attemptId, tabSessionId });
          } else if (msg.type === 'pong' || msg.type === 'takeover') {
            duplicateTabConflict = true;
            renderDuplicateBanner();
          }
        }
      };
    }
    try {
      localStorage.setItem(
        `${config.localStorageKeys.tabLockPrefix}${session.attemptId}`,
        JSON.stringify({ tabSessionId, updatedAt: Date.now() })
      );
      tabChannel.postMessage({ type: 'ping', attemptId: session.attemptId, tabSessionId });
    } catch {
      // Ignore storage quota errors in tab sync
    }
  }

  function renderDuplicateBanner() {
    const el = container?.querySelector('#cbt-dup-tab-banner');
    if (el) el.hidden = !duplicateTabConflict;
  }

  async function persistSession() {
    if (!session || session.status !== 'in_progress') return;
    try {
      await repo.saveActiveSession(session);
    } catch (err) {
      showToast(`Warning: Autosave failed (${err.message}).`, 'error');
    }
  }

  function handleVisibilityChange() {
    if (!session || session.status !== 'in_progress') return;
    const now = Date.now();
    if (document.hidden) {
      session = pauseQuestionTime(session, now);
      persistSession();
    } else {
      if (!session.untimed && isExpired(session.deadlineMs, now)) {
        triggerFinalize(true);
        return;
      }
      session = resumeQuestionTime(session, now);
      updateTimerDom();
    }
  }

  function handleWindowFocus() {
    if (!session || session.status !== 'in_progress') return;
    if (!session.untimed && isExpired(session.deadlineMs, Date.now())) {
      triggerFinalize(true);
    } else {
      updateTimerDom();
    }
  }

  function updateTimerDom() {
    if (!container || !session) return;
    const timerEl = container.querySelector('#cbt-timer');
    if (!timerEl) return;

    if (session.untimed) {
      timerEl.textContent = 'Untimed';
      timerEl.classList.remove('is-warning');
      return;
    }

    const remMs = getRemainingMs(session.deadlineMs, Date.now());
    timerEl.textContent = formatDurationMs(remMs);
    timerEl.classList.toggle('is-warning', remMs < 120000);

    if (remMs <= 0 && !submittingLock && session.status === 'in_progress') {
      triggerFinalize(true);
    }
  }

  function closeOpenCbtModals() {
    const submitModal = container?.querySelector('#cbt-submit-modal');
    if (submitModal) submitModal.hidden = true;
    const shortcutModal = container?.querySelector('#cbt-shortcut-modal');
    if (shortcutModal) shortcutModal.hidden = true;
    const genericBackdrop = document.getElementById('app-modal');
    if (genericBackdrop) genericBackdrop.hidden = true;
  }

  async function triggerFinalize(autoSubmitted = false) {
    if (!session || submittingLock || session.status !== 'in_progress') return;
    submittingLock = true;
    stopTimers();
    closeOpenCbtModals();

    const nowMs = Date.now();
    const committed = commitActiveQuestionTime(session, nowMs);

    const scoring = scoreAttempt({
      questions: committed.questions,
      answers: committed.answers,
      marked: committed.marked,
      timeSpentMs: committed.timeSpentMs,
      positiveMarks: committed.positiveMarks,
      negativeMarks: committed.negativeMarks,
      answeredMarkedCountsAsAttempted: committed.answeredMarkedCountsAsAttempted
    });

    // Freeze immutable attempt snapshot
    const attemptRecord = {
      attemptId: committed.attemptId,
      testSlug: committed.testSlug,
      title: committed.title,
      examId: committed.examId,
      examName: committed.examName,
      mode: committed.mode,
      isOfficialPaper: false,
      seed: committed.seed,
      durationMin: committed.durationMin,
      untimed: committed.untimed,
      positiveMarks: committed.positiveMarks,
      negativeMarks: committed.negativeMarks,
      sectionalLock: committed.sectionalLock,
      answeredMarkedCountsAsAttempted: committed.answeredMarkedCountsAsAttempted,
      startedAtMs: committed.startedAtMs,
      submittedAtMs: nowMs,
      autoSubmitted,
      sections: committed.sections,
      questions: committed.questions, // Frozen snapshot!
      answers: committed.answers,
      marked: committed.marked,
      visited: committed.visited,
      timeSpentMs: committed.timeSpentMs,
      reviewLang: committed.lang,
      scoring
    };

    session = { ...committed, status: 'submitted', submittedAtMs: nowMs };
    await repo.saveCompletedAttempt(attemptRecord);
    cleanupListeners();
    submittingLock = false;

    if (autoSubmitted) {
      showToast('Time is up! Test submitted automatically.', 'success');
    } else {
      showToast('Test submitted successfully.', 'success');
    }
    onAttemptCompleted(attemptRecord);
  }

  function handleKeyDown(e) {
    if (!session || session.status !== 'in_progress') return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' && e.target.type !== 'radio') return;
    if (tag === 'textarea' || tag === 'select') return;

    const submitModal = container?.querySelector('#cbt-submit-modal');
    if (submitModal && !submitModal.hidden) {
      if (e.key === 'Escape') submitModal.hidden = true;
      return;
    }

    if (e.key === 'Escape' && paletteDrawerOpen) {
      paletteDrawerOpen = false;
      renderPalettePanel();
      return;
    }

    const k = e.key.toLowerCase();
    if (['1', '2', '3', '4'].includes(k)) {
      e.preventDefault();
      onSelectOption(Number(k) - 1);
    } else if (['a', 'b', 'c', 'd'].includes(k)) {
      e.preventDefault();
      onSelectOption(OPTION_LABELS.indexOf(k.toUpperCase()));
    } else if (e.key === 'ArrowRight' || k === 'n') {
      e.preventDefault();
      onSaveAndNext();
    } else if (e.key === 'ArrowLeft' || k === 'p') {
      e.preventDefault();
      onPrev();
    } else if (k === 'm') {
      e.preventDefault();
      onMarkAndNext();
    } else if (k === 'c') {
      e.preventDefault();
      onClear();
    } else if (k === 'l') {
      e.preventDefault();
      onToggleLang(session.lang === 'en' ? 'hi' : 'en');
    }
  }

  function onSelectOption(optIdx) {
    if (!session || session.status !== 'in_progress') return;
    session = selectOption(session, optIdx, Date.now());
    learningRevealIndex = null;
    persistSession();
    renderQuestionPanel();
    renderPalettePanel();
  }

  function onClear() {
    if (!session || session.status !== 'in_progress') return;
    session = clearCurrentResponse(session, Date.now());
    learningRevealIndex = null;
    persistSession();
    renderQuestionPanel();
    renderPalettePanel();
  }

  function onPrev() {
    if (!session || session.status !== 'in_progress') return;
    if (session.currentIndex <= 0) return;
    const res = navigateToIndex(session, session.currentIndex - 1, Date.now());
    if (res.blockedReason === 'section_locked_previous') {
      showToast('Previous section is locked in sectional-lock mode.', 'error');
      return;
    }
    session = res.session;
    learningRevealIndex = null;
    persistSession();
    renderAllParts();
  }

  function onSaveAndNext() {
    if (!session || session.status !== 'in_progress') return;
    const res = saveAndNext(session, Date.now());
    session = res.session;
    learningRevealIndex = null;
    if (res.blockedReason === 'section_locked_switch_required') {
      promptSectionSwitch(res.nextSectionIndex);
      return;
    }
    persistSession();
    renderAllParts();
  }

  function onMarkAndNext() {
    if (!session || session.status !== 'in_progress') return;
    const res = markForReviewAndNext(session, Date.now());
    session = res.session;
    learningRevealIndex = null;
    if (res.blockedReason === 'section_locked_switch_required') {
      promptSectionSwitch(res.nextSectionIndex);
      return;
    }
    persistSession();
    renderAllParts();
  }

  function promptSectionSwitch(nextSecIdx) {
    const nextSec = session.sections[nextSecIdx];
    if (!nextSec) return;
    openConfirmModal({
      title: 'Advance to Next Section?',
      message: `In sectional-lock mode, advancing to "${nextSec.name}" will permanently lock the current section. Continue?`,
      confirmLabel: 'Lock & Continue',
      onConfirm: () => {
        session = advanceLockedSection(session, nextSecIdx, Date.now());
        persistSession();
        renderAllParts();
      }
    });
  }

  function onJumpToIndex(targetIdx) {
    if (!session || session.status !== 'in_progress') return;
    const res = navigateToIndex(session, targetIdx, Date.now());
    if (res.blockedReason === 'section_locked_previous') {
      showToast('Previous section is locked.', 'error');
      return;
    }
    if (res.blockedReason === 'section_locked_switch_required') {
      promptSectionSwitch(res.nextSectionIndex);
      return;
    }
    session = res.session;
    learningRevealIndex = null;
    paletteDrawerOpen = false;
    persistSession();
    renderAllParts();
  }

  function onToggleLang(targetLang) {
    if (!session || session.status !== 'in_progress') return;
    const q = session.questions[session.currentIndex];
    if (Array.isArray(q?.allowedLanguages) && q.allowedLanguages.length === 1 && targetLang !== q.allowedLanguages[0]) {
      showToast('This section follows an English-only language policy.', 'error');
      return;
    }
    session = { ...session, lang: targetLang, updatedAtMs: Date.now() };
    persistSession();
    renderHeader();
    renderQuestionPanel();
  }

  function openSubmitSummaryModal() {
    if (!container || !session) return;
    const counts = getPaletteCounts(session);
    const modal = container.querySelector('#cbt-submit-modal');
    if (!modal) return;
    container.querySelector('#sub-m-total').textContent = session.questions.length;
    container.querySelector('#sub-m-answered').textContent = counts.answered;
    container.querySelector('#sub-m-ans-marked').textContent = counts['answered-marked'];
    container.querySelector('#sub-m-marked').textContent = counts.marked;
    container.querySelector('#sub-m-not-ans').textContent = counts['not-answered'];
    container.querySelector('#sub-m-not-vis').textContent = counts['not-visited'];
    modal.hidden = false;
  }

  function renderHeader() {
    if (!container || !session) return;
    const activeQ = session.questions[session.currentIndex];
    const effLang = getEffectiveLanguageForQuestion(session);
    const sectionOnlyEn = Array.isArray(activeQ?.allowedLanguages) && activeQ.allowedLanguages.length === 1;

    container.querySelector('#cbt-exam-name').textContent = session.title;
    const tabsEl = container.querySelector('#cbt-subject-tabs');
    tabsEl.innerHTML = '';

    session.sections.forEach((sec, secIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCurrent = activeQ.subjectId === sec.id;
      const isLockedPrev = session.sectionalLock && secIdx < (session.activeSectionIndex ?? 0);
      btn.className = `subject-tab${isCurrent ? ' active' : ''}`;
      btn.textContent = sec.name + (isLockedPrev ? ' 🔒' : '');
      btn.disabled = isLockedPrev;
      btn.addEventListener('click', () => onJumpToIndex(sec.startIndex));
      tabsEl.appendChild(btn);
    });

    container.querySelectorAll('[data-cbt-lang]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cbtLang === effLang);
      b.disabled = sectionOnlyEn && b.dataset.cbtLang !== effLang;
    });
  }

  function renderQuestionPanel() {
    if (!container || !session) return;
    const idx = session.currentIndex;
    const q = session.questions[idx];
    const effLang = getEffectiveLanguageForQuestion(session, idx);
    const selectedOpt = session.answers[idx];
    const isLast = idx === session.questions.length - 1;

    container.querySelector('#cbt-q-number').textContent = `Question ${idx + 1} of ${session.questions.length}`;
    container.querySelector('#cbt-q-subject').textContent = q.subjectName;

    const posStr = formatFraction(q.positiveMarks ?? session.positiveMarks);
    const negStr = formatFraction(q.negativeMarks ?? session.negativeMarks);
    container.querySelector('#cbt-q-marking').textContent = `+${posStr} / -${negStr}`;

    const langNotice = container.querySelector('#cbt-lang-policy-note');
    if (Array.isArray(q.allowedLanguages) && q.allowedLanguages.length === 1) {
      langNotice.textContent = 'English-only section policy';
      langNotice.hidden = false;
    } else {
      langNotice.hidden = true;
    }

    container.querySelector('#cbt-q-text').textContent = effLang === 'hi' ? q.question_hi : q.question_en;

    const optionsEl = container.querySelector('#cbt-options');
    optionsEl.innerHTML = '';
    const opts = effLang === 'hi' ? q.options_hi : q.options_en;

    opts.forEach((optText, optIdx) => {
      const row = document.createElement('label');
      row.className = `cbt-option-row${selectedOpt === optIdx ? ' selected' : ''}`;

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'cbt-option';
      radio.value = String(optIdx);
      radio.checked = selectedOpt === optIdx;
      radio.addEventListener('change', () => onSelectOption(optIdx));

      const keySpan = document.createElement('span');
      keySpan.className = 'cbt-option-key';
      keySpan.textContent = `${OPTION_LABELS[optIdx]}.`;

      const textSpan = document.createElement('span');
      textSpan.textContent = optText;

      row.appendChild(radio);
      row.appendChild(keySpan);
      row.appendChild(textSpan);
      optionsEl.appendChild(row);
    });

    // Previous button disabled on Q1 or first question of locked section
    const prevCheck = canNavigateToIndex(session, idx - 1);
    container.querySelector('#btn-cbt-prev').disabled = idx === 0 || !prevCheck.allowed;

    // Last question prompt banner (never auto-wraps to Q1)
    const endBanner = container.querySelector('#cbt-end-banner');
    endBanner.hidden = !(isLast && session.reachedEndPrompt);

    // Optional untimed learning reveal (STRICTLY disabled in scored timed tests!)
    const learnWrap = container.querySelector('#cbt-learning-assist');
    if (session.untimed) {
      learnWrap.hidden = false;
      const revealBox = container.querySelector('#cbt-learning-answer-box');
      if (learningRevealIndex === idx) {
        const expText =
          effLang === 'hi'
            ? q.explanation_hi || 'इस प्रश्न के लिए कोई व्याख्या उपलब्ध नहीं है।'
            : q.explanation_en || 'No explanation added yet.';
        revealBox.innerHTML = `
          <div class="notice-box" style="margin-top:10px;">
            <strong>Correct Option: ${OPTION_LABELS[q.correctIndex]}</strong>
            <p class="small-text" style="margin:6px 0 0;">${escapeHtml(expText)}</p>
          </div>
        `;
        revealBox.hidden = false;
      } else {
        revealBox.hidden = true;
      }
    } else {
      learnWrap.hidden = true;
    }
  }

  function renderPalettePanel() {
    if (!container || !session) return;
    const counts = getPaletteCounts(session);

    container.querySelector('#count-answered').textContent = counts.answered;
    container.querySelector('#count-not-answered').textContent = counts['not-answered'];
    container.querySelector('#count-marked').textContent = counts.marked;
    container.querySelector('#count-answered-marked').textContent = counts['answered-marked'];
    container.querySelector('#count-not-visited').textContent = counts['not-visited'];

    const mobileCountBtn = container.querySelector('#btn-cbt-mobile-palette');
    if (mobileCountBtn) {
      mobileCountBtn.textContent = `Palette (${counts.answered + counts['answered-marked']}/${session.questions.length})`;
    }

    const panelEl = container.querySelector('#cbt-palette-panel');
    panelEl.classList.toggle('is-open', paletteDrawerOpen);

    const grid = container.querySelector('#cbt-palette-grid');
    grid.innerHTML = '';

    session.questions.forEach((_, idx) => {
      const status = getQuestionStatus(session, idx);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `palette-btn status-${status}${idx === session.currentIndex ? ' is-current' : ''}`;
      btn.textContent = String(idx + 1);
      btn.setAttribute('aria-label', `Question ${idx + 1}, status: ${status.replace('-', ' ')}`);
      btn.addEventListener('click', () => onJumpToIndex(idx));
      grid.appendChild(btn);
    });
  }

  function renderAllParts() {
    renderHeader();
    renderQuestionPanel();
    renderPalettePanel();
    updateTimerDom();
  }

  function mountShell() {
    container.innerHTML = `
      <header class="cbt-header">
        <div class="cbt-header-left">
          <div>
            <span id="cbt-exam-name" class="cbt-exam-title">Exam</span>
            <span class="badge cbt-candidate-badge" id="cbt-candidate-label">Candidate: Guest Learner</span>
          </div>
          <div id="cbt-subject-tabs" class="cbt-subject-tabs" role="tablist"></div>
        </div>
        <div class="cbt-header-right">
          <div class="cbt-text-controls" role="group" aria-label="Text Size">
            <button type="button" class="cbt-text-btn" data-scale="0.9">A-</button>
            <button type="button" class="cbt-text-btn active" data-scale="1">A</button>
            <button type="button" class="cbt-text-btn" data-scale="1.15">A+</button>
          </div>
          <div class="lang-toggle" role="group" aria-label="Question Language">
            <button type="button" class="lang-btn" data-cbt-lang="en">English</button>
            <button type="button" class="lang-btn" data-cbt-lang="hi">हिंदी</button>
          </div>
          <button type="button" id="btn-cbt-fullscreen" class="btn btn-outline btn-sm" title="Toggle Fullscreen">Fullscreen</button>
          <button type="button" id="btn-cbt-shortcuts" class="btn btn-outline btn-sm" aria-label="Keyboard Shortcuts">?</button>
          <button type="button" id="btn-cbt-mobile-palette" class="btn btn-outline btn-sm cbt-mobile-palette-btn">Palette</button>
          <div id="cbt-timer" class="cbt-timer" aria-live="polite">00:00</div>
          <button type="button" id="btn-cbt-submit" class="btn btn-primary btn-sm">Submit Test</button>
        </div>
      </header>

      <div id="cbt-dup-tab-banner" class="notice-box is-warning" style="margin:8px 16px;" hidden>
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
          <span><strong>Another tab detected:</strong> This active attempt appears open in another browser tab.</span>
          <button type="button" id="btn-cbt-takeover" class="btn btn-outline btn-sm">Use This Tab</button>
        </div>
      </div>

      <div class="cbt-main">
        <div class="cbt-question-panel">
          <div class="cbt-q-meta">
            <div class="cbt-q-meta-left">
              <strong id="cbt-q-number">Question 1</strong>
              <span id="cbt-q-subject" class="badge">Subject</span>
              <span id="cbt-lang-policy-note" class="badge badge-amber" hidden></span>
            </div>
            <div id="cbt-q-marking" class="badge">+1 / -0</div>
          </div>

          <div class="cbt-q-body">
            <p id="cbt-q-text" class="cbt-q-text"></p>
            <div id="cbt-options" class="cbt-options" role="radiogroup" aria-label="Answer Options"></div>

            <div id="cbt-learning-assist" style="margin-top:18px;" hidden>
              <button type="button" id="btn-cbt-check-learning" class="btn btn-outline btn-sm">Check Answer (Learning Mode)</button>
              <div id="cbt-learning-answer-box" hidden></div>
            </div>

            <div id="cbt-end-banner" class="cbt-end-banner" hidden>
              <span><strong>Final Question Reached:</strong> You can review any question via the palette or submit your test.</span>
              <button type="button" id="btn-cbt-end-submit" class="btn btn-primary btn-sm">Review &amp; Submit</button>
            </div>
          </div>

          <div class="cbt-action-bar">
            <div class="cbt-action-left">
              <button type="button" id="btn-cbt-prev" class="btn btn-outline">Previous</button>
              <button type="button" id="btn-cbt-clear" class="btn btn-outline">Clear Response</button>
            </div>
            <div class="cbt-action-right">
              <button type="button" id="btn-cbt-review" class="btn btn-secondary">Mark for Review &amp; Next</button>
              <button type="button" id="btn-cbt-save-next" class="btn btn-primary">Save &amp; Next</button>
            </div>
          </div>
        </div>

        <aside id="cbt-palette-panel" class="cbt-palette-panel" aria-label="Question Palette">
          <div class="cbt-palette-mobile-head">
            <strong>Question Palette</strong>
            <button type="button" id="btn-cbt-close-palette" class="btn btn-outline btn-sm">Close</button>
          </div>

          <div class="palette-legend">
            <div class="legend-item">
              <span class="legend-dot status-answered" id="count-answered">0</span>
              <span>Answered</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot status-not-answered" id="count-not-answered">0</span>
              <span>Not Answered</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot status-marked" id="count-marked">0</span>
              <span>Marked (Unanswered)</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot status-answered-marked" id="count-answered-marked">0</span>
              <span>Answered &amp; Marked</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot status-not-visited" id="count-not-visited">0</span>
              <span>Not Visited</span>
            </div>
          </div>

          <div>
            <h3 class="palette-heading">Question Palette</h3>
            <div id="cbt-palette-grid" class="palette-grid"></div>
          </div>
        </aside>
      </div>

      <!-- Submit Confirmation Modal -->
      <div id="cbt-submit-modal" class="modal-backdrop" hidden>
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="cbt-sub-title">
          <div class="modal-header">
            <h2 id="cbt-sub-title">Submit Mock Test?</h2>
          </div>
          <p class="text-secondary small-text">Review your status counts before final submission. After submission, answers cannot be edited.</p>
          <table class="data-table" style="margin:14px 0;">
            <tbody>
              <tr><td>Total Questions</td><td style="text-align:right;"><strong id="sub-m-total">0</strong></td></tr>
              <tr><td>Answered</td><td style="text-align:right;"><strong id="sub-m-answered">0</strong></td></tr>
              <tr><td>Answered &amp; Marked for Review</td><td style="text-align:right;"><strong id="sub-m-ans-marked">0</strong></td></tr>
              <tr><td>Marked (Unanswered)</td><td style="text-align:right;"><strong id="sub-m-marked">0</strong></td></tr>
              <tr><td>Not Answered (Visited)</td><td style="text-align:right;"><strong id="sub-m-not-ans">0</strong></td></tr>
              <tr><td>Not Visited</td><td style="text-align:right;"><strong id="sub-m-not-vis">0</strong></td></tr>
            </tbody>
          </table>
          <div class="modal-actions">
            <button type="button" id="btn-cbt-modal-cancel" class="btn btn-outline">Cancel</button>
            <button type="button" id="btn-cbt-modal-confirm" class="btn btn-primary">Confirm Submit</button>
          </div>
        </div>
      </div>

      <!-- Keyboard Shortcuts Modal -->
      <div id="cbt-shortcut-modal" class="modal-backdrop" hidden>
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="cbt-sc-title">
          <div class="modal-header">
            <h2 id="cbt-sc-title">Keyboard Shortcuts</h2>
            <button type="button" id="btn-cbt-sc-close" class="btn btn-outline btn-sm">&times;</button>
          </div>
          <ul class="small-text" style="padding-left:18px; line-height:1.8;">
            <li><strong>1–4</strong> or <strong>A–D</strong>: Select Option A–D</li>
            <li><strong>ArrowRight</strong> or <strong>N</strong>: Save &amp; Next</li>
            <li><strong>ArrowLeft</strong> or <strong>P</strong>: Previous Question</li>
            <li><strong>M</strong>: Mark for Review &amp; Next</li>
            <li><strong>C</strong>: Clear Response</li>
            <li><strong>L</strong>: Switch Language (EN / हिंदी)</li>
          </ul>
        </div>
      </div>
    `;

    // Bind Controls
    container.querySelector('#btn-cbt-prev').addEventListener('click', onPrev);
    container.querySelector('#btn-cbt-clear').addEventListener('click', onClear);
    container.querySelector('#btn-cbt-review').addEventListener('click', onMarkAndNext);
    container.querySelector('#btn-cbt-save-next').addEventListener('click', onSaveAndNext);
    container.querySelector('#btn-cbt-submit').addEventListener('click', openSubmitSummaryModal);
    container.querySelector('#btn-cbt-end-submit').addEventListener('click', openSubmitSummaryModal);

    container.querySelector('#btn-cbt-modal-cancel').addEventListener('click', () => {
      container.querySelector('#cbt-submit-modal').hidden = true;
    });
    container.querySelector('#btn-cbt-modal-confirm').addEventListener('click', () => triggerFinalize(false));

    container.querySelectorAll('[data-cbt-lang]').forEach((btn) => {
      btn.addEventListener('click', () => onToggleLang(btn.dataset.cbtLang));
    });

    container.querySelectorAll('.cbt-text-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.documentElement.style.setProperty('--cbt-font-scale', btn.dataset.scale);
        container.querySelectorAll('.cbt-text-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    container.querySelector('#btn-cbt-fullscreen').addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        showToast('Fullscreen unavailable in this browser/window; continuing normal CBT view.', 'success');
      }
    });

    container.querySelector('#btn-cbt-shortcuts').addEventListener('click', () => {
      container.querySelector('#cbt-shortcut-modal').hidden = false;
    });
    container.querySelector('#btn-cbt-sc-close').addEventListener('click', () => {
      container.querySelector('#cbt-shortcut-modal').hidden = true;
    });

    container.querySelector('#btn-cbt-mobile-palette').addEventListener('click', () => {
      paletteDrawerOpen = !paletteDrawerOpen;
      renderPalettePanel();
    });
    container.querySelector('#btn-cbt-close-palette').addEventListener('click', () => {
      paletteDrawerOpen = false;
      renderPalettePanel();
    });

    container.querySelector('#btn-cbt-check-learning').addEventListener('click', () => {
      learningRevealIndex = session.currentIndex;
      renderQuestionPanel();
    });

    container.querySelector('#btn-cbt-takeover').addEventListener('click', () => {
      duplicateTabConflict = false;
      renderDuplicateBanner();
      tabChannel?.postMessage({ type: 'takeover', attemptId: session.attemptId, tabSessionId });
    });
  }

  async function startSession(targetContainer, initialSession) {
    cleanupListeners();
    container = targetContainer;
    session = initialSession;
    submittingLock = false;
    paletteDrawerOpen = false;
    learningRevealIndex = null;
    duplicateTabConflict = false;

    // Immediately check if deadline already elapsed on crash/refresh recovery!
    const nowMs = Date.now();
    if (!session.untimed && isExpired(session.deadlineMs, nowMs)) {
      mountShell();
      await triggerFinalize(true);
      return;
    }

    session = resumeQuestionTime(session, nowMs);
    await persistSession();
    mountShell();
    renderAllParts();

    broadcastTabActive();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('keydown', handleKeyDown);

    timerInterval = setInterval(updateTimerDom, 250);
  }

  function hasActiveSession() {
    return Boolean(session && session.status === 'in_progress');
  }

  function pauseIfNavigatedAway() {
    if (session && session.status === 'in_progress') {
      session = pauseQuestionTime(session, Date.now());
      persistSession();
    }
    cleanupListeners();
  }

  return {
    startSession,
    hasActiveSession,
    pauseIfNavigatedAway
  };
}
