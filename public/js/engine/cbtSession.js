/**
 * Authentic CBT session state machine:
 * - Deadline timestamps (no remaining-- drift)
 * - 5 mutually exclusive palette states whose sum always equals questionOrder.length
 * - Explicit draft-vs-saved preservation (never silently drops selections on navigation/lang change)
 * - Sectional lock enforcement
 * - Non-overlapping time-on-question tracking (pauses cleanly on tab hide)
 * - Single-submit idempotency and BroadcastChannel multi-tab sync
 */
import { PALETTE_STATES } from '../config.js';
import { scoreAttempt } from './scoring.js';

export function computePaletteState(attempt, qId) {
  const hasSaved = attempt.savedResponses?.[qId] !== undefined && attempt.savedResponses?.[qId] !== null;
  const isMarked = Boolean(attempt.markedFlags?.[qId]);
  const isVisited = Boolean(attempt.visitedFlags?.[qId]);

  if (hasSaved && isMarked) return PALETTE_STATES.ANSWERED_MARKED;
  if (hasSaved) return PALETTE_STATES.ANSWERED;
  if (isMarked) return PALETTE_STATES.MARKED;
  if (isVisited) return PALETTE_STATES.NOT_ANSWERED;
  return PALETTE_STATES.NOT_VISITED;
}

export function getPaletteSummary(attempt) {
  const counts = {
    [PALETTE_STATES.NOT_VISITED]: 0,
    [PALETTE_STATES.NOT_ANSWERED]: 0,
    [PALETTE_STATES.ANSWERED]: 0,
    [PALETTE_STATES.MARKED]: 0,
    [PALETTE_STATES.ANSWERED_MARKED]: 0,
    total: (attempt.questionOrder || []).length,
    unsavedDrafts: 0,
  };

  for (const qId of attempt.questionOrder || []) {
    const st = computePaletteState(attempt, qId);
    counts[st] += 1;
    const draft = attempt.draftResponses?.[qId];
    const saved = attempt.savedResponses?.[qId];
    if (draft !== undefined && draft !== null && draft !== saved) {
      counts.unsavedDrafts += 1;
    }
  }
  return counts;
}

export class CbtSession {
  constructor(attempt, { repo, onChange, onSubmitted, onConflict } = {}) {
    this.attempt = attempt;
    this.repo = repo || null;
    this.onChange = onChange || (() => {});
    this.onSubmitted = onSubmitted || (() => {});
    this.onConflict = onConflict || (() => {});
    this.tabInstanceId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.activeSegmentStartedAtMs = attempt.status === 'in_progress' ? Date.now() : null;
    this.isPausedForVisibility = false;
    this._submitting = false;
    this._channel = null;

    // Ensure paletteStates match canonical state on load/restore
    this._recomputeAllStates();
    this._initChannel();
  }

  _initChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this._channel = new BroadcastChannel('mock_setu_attempt_sync');
      this._channel.onmessage = (ev) => {
        const msg = ev?.data;
        if (!msg || msg.attemptId !== this.attempt.id || msg.sender === this.tabInstanceId) return;
        if (msg.type === 'attempt_submitted') {
          this.attempt = msg.attempt;
          this.activeSegmentStartedAtMs = null;
          this.onSubmitted(this.attempt, { fromSiblingTab: true });
        } else if (msg.type === 'attempt_heartbeat') {
          this.onConflict({ attemptId: this.attempt.id, reason: 'duplicate_tab_active' });
        }
      };
      this._channel.postMessage({
        type: 'attempt_heartbeat',
        attemptId: this.attempt.id,
        sender: this.tabInstanceId,
      });
    } catch {
      this._channel = null;
    }
  }

  destroy() {
    if (this._channel) {
      try {
        this._channel.close();
      } catch {
        // Ignore
      }
      this._channel = null;
    }
  }

  _recomputeAllStates() {
    for (const qId of this.attempt.questionOrder || []) {
      this.attempt.paletteStates[qId] = computePaletteState(this.attempt, qId);
    }
  }

  _flushActiveTime(nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress' || this.isPausedForVisibility || !this.activeSegmentStartedAtMs) {
      return;
    }
    const qId = this.getCurrentQuestionId();
    if (qId) {
      const delta = Math.max(0, Math.min(nowMs - this.activeSegmentStartedAtMs, 3600 * 1000));
      this.attempt.timeSpentMs[qId] = (this.attempt.timeSpentMs[qId] || 0) + delta;
    }
    this.activeSegmentStartedAtMs = nowMs;
  }

  setVisibilityPaused(hidden, nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return;
    if (hidden) {
      this._flushActiveTime(nowMs);
      this.isPausedForVisibility = true;
      void this._persist();
    } else {
      this.isPausedForVisibility = false;
      this.activeSegmentStartedAtMs = nowMs;
    }
  }

  async _persist() {
    this.attempt.updatedAtMs = Date.now();
    this._recomputeAllStates();
    if (this.repo) {
      await this.repo.saveAttempt(this.attempt);
    }
  }

  getCurrentQuestionId() {
    return this.attempt.questionOrder?.[this.attempt.currentIndex] || null;
  }

  getCurrentQuestion() {
    const id = this.getCurrentQuestionId();
    return id ? this.attempt.questionSnapshots?.[id] || null : null;
  }

  getActiveSection() {
    return this.attempt.sections?.[this.attempt.activeSectionIndex] || null;
  }

  getSelectedOptionForDisplay(qId = this.getCurrentQuestionId()) {
    if (!qId) return null;
    if (this.attempt.draftResponses?.[qId] !== undefined && this.attempt.draftResponses?.[qId] !== null) {
      return this.attempt.draftResponses[qId];
    }
    if (this.attempt.savedResponses?.[qId] !== undefined && this.attempt.savedResponses?.[qId] !== null) {
      return this.attempt.savedResponses[qId];
    }
    return null;
  }

  hasUnsavedDraft(qId = this.getCurrentQuestionId()) {
    if (!qId) return false;
    const draft = this.attempt.draftResponses?.[qId];
    const saved = this.attempt.savedResponses?.[qId];
    return draft !== undefined && draft !== null && draft !== saved;
  }

  getRemainingSeconds(nowMs = Date.now()) {
    if (!this.attempt.isTimed || !this.attempt.deadlineMs) return null;
    return Math.max(0, Math.ceil((this.attempt.deadlineMs - nowMs) / 1000));
  }

  getSectionRemainingSeconds(nowMs = Date.now()) {
    if (!this.attempt.isTimed || !this.attempt.sectionalTiming || !this.attempt.sectionDeadlineMs) return null;
    return Math.max(0, Math.ceil((this.attempt.sectionDeadlineMs - nowMs) / 1000));
  }

  isIndexAllowed(index) {
    if (index < 0 || index >= (this.attempt.questionOrder || []).length) return false;
    if (!this.attempt.sectionalLock) return true;
    const sec = this.getActiveSection();
    if (!sec) return true;
    return index >= sec.startIndex && index <= sec.endIndex;
  }

  _syncActiveSectionFromIndex(index) {
    const secIdx = (this.attempt.sections || []).findIndex((s) => index >= s.startIndex && index <= s.endIndex);
    if (secIdx >= 0) this.attempt.activeSectionIndex = secIdx;
  }

  async setDraftOption(optionIndex, nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return false;
    const qId = this.getCurrentQuestionId();
    if (!qId) return false;
    this.attempt.draftResponses[qId] = optionIndex;
    this.attempt.visitedFlags[qId] = true;
    this._flushActiveTime(nowMs);
    await this._persist();
    this.onChange(this.attempt);
    return true;
  }

  async goToQuestion(targetIndex, nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return { moved: false, reason: 'submitted' };
    if (!this.isIndexAllowed(targetIndex)) {
      return { moved: false, reason: 'section_locked' };
    }
    this._flushActiveTime(nowMs);
    this.attempt.currentIndex = targetIndex;
    this._syncActiveSectionFromIndex(targetIndex);
    const nextId = this.getCurrentQuestionId();
    if (nextId) this.attempt.visitedFlags[nextId] = true;
    await this._persist();
    this.onChange(this.attempt);
    return { moved: true };
  }

  async switchSection(sectionIndex, nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return { moved: false, reason: 'submitted' };
    if (this.attempt.sectionalLock && sectionIndex !== this.attempt.activeSectionIndex) {
      return { moved: false, reason: 'section_locked' };
    }
    const sec = this.attempt.sections?.[sectionIndex];
    if (!sec) return { moved: false, reason: 'invalid_section' };
    return this.goToQuestion(sec.startIndex, nowMs);
  }

  async advanceLockedSection(nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return { advanced: false };
    const nextSecIdx = this.attempt.activeSectionIndex + 1;
    if (nextSecIdx >= (this.attempt.sections || []).length) {
      const submitted = await this.submit('section_timer_or_final', nowMs);
      return { advanced: false, submitted };
    }
    this._flushActiveTime(nowMs);
    this.attempt.activeSectionIndex = nextSecIdx;
    const sec = this.attempt.sections[nextSecIdx];
    this.attempt.currentIndex = sec.startIndex;
    if (this.attempt.sectionalTiming && sec.durationSec) {
      this.attempt.sectionDeadlineMs = nowMs + sec.durationSec * 1000;
    }
    const qId = this.getCurrentQuestionId();
    if (qId) this.attempt.visitedFlags[qId] = true;
    await this._persist();
    this.onChange(this.attempt);
    return { advanced: true };
  }

  _moveNextInBounds(nowMs) {
    const cur = this.attempt.currentIndex;
    const sec = this.getActiveSection();
    const maxAllowed = this.attempt.sectionalLock && sec ? sec.endIndex : this.attempt.questionOrder.length - 1;
    if (cur >= maxAllowed) {
      // Do NOT auto-wrap to index 0! Signal end of section/test for review/submit.
      return { moved: false, atEnd: true };
    }
    return this.goToQuestion(cur + 1, nowMs);
  }

  async previous(nowMs = Date.now()) {
    const cur = this.attempt.currentIndex;
    const sec = this.getActiveSection();
    const minAllowed = this.attempt.sectionalLock && sec ? sec.startIndex : 0;
    if (cur <= minAllowed) return { moved: false, atStart: true };
    return this.goToQuestion(cur - 1, nowMs);
  }

  async saveAndNext(nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return { atEnd: false };
    const qId = this.getCurrentQuestionId();
    if (qId) {
      this.attempt.visitedFlags[qId] = true;
      const draft = this.attempt.draftResponses?.[qId];
      if (draft !== undefined && draft !== null) {
        this.attempt.savedResponses[qId] = draft;
      }
      // Standard CBT: Save & Next clears review mark if user explicitly saves
      delete this.attempt.markedFlags[qId];
    }
    const nav = await this._moveNextInBounds(nowMs);
    if (!nav.moved) {
      await this._persist();
      this.onChange(this.attempt);
    }
    return nav;
  }

  async markForReviewAndNext(nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return { atEnd: false };
    const qId = this.getCurrentQuestionId();
    if (qId) {
      this.attempt.visitedFlags[qId] = true;
      const draft = this.attempt.draftResponses?.[qId];
      if (draft !== undefined && draft !== null) {
        this.attempt.savedResponses[qId] = draft;
      }
      this.attempt.markedFlags[qId] = true;
    }
    const nav = await this._moveNextInBounds(nowMs);
    if (!nav.moved) {
      await this._persist();
      this.onChange(this.attempt);
    }
    return nav;
  }

  async clearResponse(nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return;
    const qId = this.getCurrentQuestionId();
    if (!qId) return;
    delete this.attempt.draftResponses[qId];
    delete this.attempt.savedResponses[qId];
    delete this.attempt.markedFlags[qId];
    this.attempt.visitedFlags[qId] = true;
    this._flushActiveTime(nowMs);
    await this._persist();
    this.onChange(this.attempt);
  }

  commitAllDraftsToSaved() {
    for (const [qId, opt] of Object.entries(this.attempt.draftResponses || {})) {
      if (opt !== undefined && opt !== null) {
        this.attempt.savedResponses[qId] = opt;
      }
    }
    this._recomputeAllStates();
  }

  async checkExpiration(nowMs = Date.now()) {
    if (this.attempt.status !== 'in_progress') return null;
    if (this.attempt.isTimed && this.attempt.deadlineMs && nowMs >= this.attempt.deadlineMs) {
      return this.submit('auto_expired', nowMs);
    }
    if (
      this.attempt.isTimed &&
      this.attempt.sectionalTiming &&
      this.attempt.sectionDeadlineMs &&
      nowMs >= this.attempt.sectionDeadlineMs
    ) {
      const res = await this.advanceLockedSection(nowMs);
      return res.submitted || null;
    }
    return null;
  }

  async submit(reason = 'manual', nowMs = Date.now(), options = {}) {
    if (this.attempt.status === 'submitted' && this.attempt.result) {
      return this.attempt; // Idempotent: prevent double-scoring
    }
    if (this._submitting) return this.attempt;
    this._submitting = true;
    try {
      this._flushActiveTime(nowMs);
      if (options.saveDrafts) {
        this.commitAllDraftsToSaved();
      }
      this.attempt.status = 'submitted';
      this.attempt.submittedAtMs = nowMs;
      this.attempt.submitReason = reason;
      this._recomputeAllStates();
      this.attempt.result = scoreAttempt(this.attempt, nowMs);
      this.activeSegmentStartedAtMs = null;

      if (this.repo) {
        await this.repo.saveAttempt(this.attempt);
      }
      if (this._channel) {
        try {
          this._channel.postMessage({
            type: 'attempt_submitted',
            attemptId: this.attempt.id,
            attempt: this.attempt,
            sender: this.tabInstanceId,
          });
        } catch {
          // Ignore broadcast error
        }
        this.destroy();
      }
      this.onSubmitted(this.attempt, { reason });
      return this.attempt;
    } finally {
      this._submitting = false;
    }
  }
}
