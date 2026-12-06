/**
 * Pure CBT Engine for Mock Setu 3.0:
 * - Authoritative server deadline with clock-skew compensation
 * - 5 mutually exclusive palette states summing to items.length
 * - Explicit draft-vs-saved preservation (zero silent loss on nav/lang toggle)
 * - Sectional lock enforcement
 * - Dirty queue for bounded batched server response syncing
 */
import { PALETTE_STATES } from '../../lib/config.js';

export function computePaletteState(rec) {
  if (!rec) return PALETTE_STATES.NOT_VISITED;
  const hasSaved = rec.saved_index !== null && rec.saved_index !== undefined;
  if (hasSaved && rec.is_marked) return PALETTE_STATES.ANSWERED_MARKED;
  if (hasSaved) return PALETTE_STATES.ANSWERED;
  if (rec.is_marked) return PALETTE_STATES.MARKED;
  if (rec.is_visited) return PALETTE_STATES.NOT_ANSWERED;
  return PALETTE_STATES.NOT_VISITED;
}

export function summarizePalette(items, responseMap) {
  const counts = {
    [PALETTE_STATES.NOT_VISITED]: 0,
    [PALETTE_STATES.NOT_ANSWERED]: 0,
    [PALETTE_STATES.ANSWERED]: 0,
    [PALETTE_STATES.MARKED]: 0,
    [PALETTE_STATES.ANSWERED_MARKED]: 0,
    total: items.length,
    unsavedDrafts: 0,
  };
  for (const item of items) {
    const rec = responseMap.get(item.sort_order);
    const st = computePaletteState(rec);
    counts[st] += 1;
    if (rec && rec.draft_index !== null && rec.draft_index !== undefined && rec.draft_index !== rec.saved_index) {
      counts.unsavedDrafts += 1;
    }
  }
  return counts;
}

export class ServerCbtEngine {
  constructor({ attempt, items, initialResponses = [], serverNowIso, nowMs = Date.now() }) {
    this.attempt = { ...attempt };
    this.items = [...items].sort((a, b) => a.sort_order - b.sort_order);
    this.clockOffsetMs = serverNowIso ? new Date(serverNowIso).getTime() - nowMs : 0;
    this.deadlineMs = attempt.deadline_at ? new Date(attempt.deadline_at).getTime() : null;
    this.currentIndex = Math.min(Math.max(0, attempt.active_question_index || 0), Math.max(0, this.items.length - 1));
    this.activeSectionIndex = attempt.active_section_index || 0;
    this.syncSeq = Number(attempt.sync_seq || 0);
    this.status = attempt.status || 'in_progress';

    this.responses = new Map();
    for (const item of this.items) {
      this.responses.set(item.sort_order, {
        question_index: item.sort_order,
        question_id: item.question_id,
        draft_index: null,
        saved_index: null,
        is_marked: false,
        is_visited: item.sort_order === this.currentIndex,
        time_spent_ms: 0,
      });
    }
    for (const r of initialResponses) {
      this.responses.set(r.question_index, {
        question_index: r.question_index,
        question_id: r.question_id,
        draft_index: r.draft_index ?? null,
        saved_index: r.saved_index ?? null,
        is_marked: Boolean(r.is_marked),
        is_visited: Boolean(r.is_visited),
        time_spent_ms: Number(r.time_spent_ms || 0),
      });
    }

    this.dirtyIndices = new Set();
    this.activeSegmentStartedMs = this.status === 'in_progress' ? nowMs : null;
    this.isPaused = false;
    this.sections = this._buildSections();
  }

  _buildSections() {
    const map = new Map();
    for (const item of this.items) {
      const idx = item.section_index ?? 0;
      if (!map.has(idx)) {
        map.set(idx, {
          section_index: idx,
          section_id: item.section_id,
          title_en: item.section_title_en,
          title_hi: item.section_title_hi,
          startIndex: item.sort_order,
          endIndex: item.sort_order,
          count: 0,
        });
      }
      const sec = map.get(idx);
      sec.startIndex = Math.min(sec.startIndex, item.sort_order);
      sec.endIndex = Math.max(sec.endIndex, item.sort_order);
      sec.count += 1;
    }
    return Array.from(map.values()).sort((a, b) => a.section_index - b.section_index);
  }

  getEstimatedServerNowMs(clientNowMs = Date.now()) {
    return clientNowMs + this.clockOffsetMs;
  }

  getRemainingSeconds(clientNowMs = Date.now()) {
    if (!this.attempt.is_timed || !this.deadlineMs) return null;
    const serverNow = this.getEstimatedServerNowMs(clientNowMs);
    return Math.max(0, Math.ceil((this.deadlineMs - serverNow) / 1000));
  }

  isExpired(clientNowMs = Date.now()) {
    if (!this.attempt.is_timed || !this.deadlineMs) return false;
    return this.getEstimatedServerNowMs(clientNowMs) >= this.deadlineMs;
  }

  flushActiveTime(clientNowMs = Date.now()) {
    if (this.status !== 'in_progress' || this.isPaused || !this.activeSegmentStartedMs) return;
    const rec = this.responses.get(this.currentIndex);
    if (rec) {
      const delta = Math.max(0, Math.min(clientNowMs - this.activeSegmentStartedMs, 3600 * 1000));
      rec.time_spent_ms += delta;
      this.dirtyIndices.add(this.currentIndex);
    }
    this.activeSegmentStartedMs = clientNowMs;
  }

  setVisibilityPaused(hidden, clientNowMs = Date.now()) {
    if (this.status !== 'in_progress') return;
    if (hidden) {
      this.flushActiveTime(clientNowMs);
      this.isPaused = true;
    } else {
      this.isPaused = false;
      this.activeSegmentStartedMs = clientNowMs;
    }
  }

  getCurrentItem() {
    return this.items[this.currentIndex] || null;
  }

  getCurrentRecord() {
    return this.responses.get(this.currentIndex) || null;
  }

  getSelectedOptionForDisplay(qIdx = this.currentIndex) {
    const r = this.responses.get(qIdx);
    if (!r) return null;
    return r.draft_index !== null && r.draft_index !== undefined ? r.draft_index : r.saved_index ?? null;
  }

  hasUnsavedDraft(qIdx = this.currentIndex) {
    const r = this.responses.get(qIdx);
    return Boolean(r && r.draft_index !== null && r.draft_index !== undefined && r.draft_index !== r.saved_index);
  }

  isIndexAllowed(idx) {
    if (idx < 0 || idx >= this.items.length) return false;
    if (!this.attempt.sectional_lock) return true;
    const item = this.items[idx];
    return item && item.section_index === this.activeSectionIndex;
  }

  setDraftOption(optIdx, nowMs = Date.now()) {
    if (this.status !== 'in_progress') return false;
    this.flushActiveTime(nowMs);
    const rec = this.responses.get(this.currentIndex);
    if (!rec) return false;
    rec.draft_index = optIdx;
    rec.is_visited = true;
    this.dirtyIndices.add(this.currentIndex);
    return true;
  }

  goToQuestion(targetIdx, nowMs = Date.now()) {
    if (this.status !== 'in_progress') return { moved: false, reason: 'submitted' };
    if (!this.isIndexAllowed(targetIdx)) return { moved: false, reason: 'section_locked' };
    this.flushActiveTime(nowMs);
    this.currentIndex = targetIdx;
    const item = this.items[targetIdx];
    if (item) this.activeSectionIndex = item.section_index ?? 0;
    const rec = this.responses.get(targetIdx);
    if (rec) {
      rec.is_visited = true;
      this.dirtyIndices.add(targetIdx);
    }
    return { moved: true };
  }

  previous(nowMs = Date.now()) {
    const sec = this.sections.find((s) => s.section_index === this.activeSectionIndex);
    const minIdx = this.attempt.sectional_lock && sec ? sec.startIndex : 0;
    if (this.currentIndex <= minIdx) return { moved: false, atStart: true };
    return this.goToQuestion(this.currentIndex - 1, nowMs);
  }

  _nextInScope(nowMs) {
    const sec = this.sections.find((s) => s.section_index === this.activeSectionIndex);
    const maxIdx = this.attempt.sectional_lock && sec ? sec.endIndex : this.items.length - 1;
    if (this.currentIndex >= maxIdx) return { moved: false, atEnd: true };
    return this.goToQuestion(this.currentIndex + 1, nowMs);
  }

  saveAndNext(nowMs = Date.now()) {
    if (this.status !== 'in_progress') return { moved: false };
    const rec = this.responses.get(this.currentIndex);
    if (rec) {
      rec.is_visited = true;
      if (rec.draft_index !== null && rec.draft_index !== undefined) rec.saved_index = rec.draft_index;
      rec.is_marked = false;
      this.dirtyIndices.add(this.currentIndex);
    }
    return this._nextInScope(nowMs);
  }

  markForReviewAndNext(nowMs = Date.now()) {
    if (this.status !== 'in_progress') return { moved: false };
    const rec = this.responses.get(this.currentIndex);
    if (rec) {
      rec.is_visited = true;
      if (rec.draft_index !== null && rec.draft_index !== undefined) rec.saved_index = rec.draft_index;
      rec.is_marked = true;
      this.dirtyIndices.add(this.currentIndex);
    }
    return this._nextInScope(nowMs);
  }

  clearResponse(nowMs = Date.now()) {
    if (this.status !== 'in_progress') return;
    this.flushActiveTime(nowMs);
    const rec = this.responses.get(this.currentIndex);
    if (!rec) return;
    rec.draft_index = null;
    rec.saved_index = null;
    rec.is_marked = false;
    rec.is_visited = true;
    this.dirtyIndices.add(this.currentIndex);
  }

  commitAllDrafts() {
    for (const [idx, rec] of this.responses.entries()) {
      if (rec.draft_index !== null && rec.draft_index !== undefined && rec.draft_index !== rec.saved_index) {
        rec.saved_index = rec.draft_index;
        this.dirtyIndices.add(idx);
      }
    }
  }

  drainDirtyBatch() {
    const batch = [];
    for (const idx of this.dirtyIndices) {
      const rec = this.responses.get(idx);
      if (rec) batch.push({ ...rec });
    }
    this.dirtyIndices.clear();
    return batch;
  }

  requeueBatch(batch) {
    for (const rec of batch) {
      this.dirtyIndices.add(rec.question_index);
    }
  }
}
