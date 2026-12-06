/**
 * Pure CBT State Machine for Mock Setu 2.0.
 * - Five mutually exclusive question palette statuses
 * - Explicit draft vs saved consistency (zero silent loss)
 * - No automatic wrap from last question back to first
 * - Sectional locks respected across navigation, tabs, and palette clicks
 */

import { commitActiveQuestionTime } from './timer.js';

export const PALETTE_STATUSES = [
  'not-visited',
  'not-answered',
  'answered',
  'marked',
  'answered-marked'
];

export function getQuestionStatus(session, idx) {
  if (!session) return 'not-visited';
  const hasAnswer = session.answers[idx] !== null && session.answers[idx] !== undefined;
  const isMarked = Boolean(session.marked[idx]);
  const isVisited = Boolean(session.visited[idx]);

  if (hasAnswer && isMarked) return 'answered-marked';
  if (!hasAnswer && isMarked) return 'marked';
  if (hasAnswer && !isMarked) return 'answered';
  if (isVisited) return 'not-answered';
  return 'not-visited';
}

export function getPaletteCounts(session) {
  const counts = {
    'not-visited': 0,
    'not-answered': 0,
    answered: 0,
    marked: 0,
    'answered-marked': 0
  };
  if (!session) return counts;
  for (let i = 0; i < session.questions.length; i += 1) {
    counts[getQuestionStatus(session, i)] += 1;
  }
  return counts;
}

export function getCurrentSection(session) {
  if (!session || !session.sections?.length) return null;
  const q = session.questions[session.currentIndex];
  return session.sections.find((s) => s.id === q?.subjectId) || session.sections[0];
}

export function canNavigateToIndex(session, targetIdx) {
  if (!session || targetIdx < 0 || targetIdx >= session.questions.length) {
    return { allowed: false, reason: 'out_of_bounds' };
  }
  if (!session.sectionalLock) {
    return { allowed: true };
  }
  const activeSecIdx = session.activeSectionIndex ?? 0;
  const targetQ = session.questions[targetIdx];
  const targetSecIdx = session.sections.findIndex((s) => s.id === targetQ.subjectId);
  if (targetSecIdx === activeSecIdx) {
    return { allowed: true };
  }
  if (targetSecIdx < activeSecIdx) {
    return { allowed: false, reason: 'section_locked_previous' };
  }
  return { allowed: false, reason: 'section_locked_switch_required', nextSectionIndex: targetSecIdx };
}

export function getEffectiveLanguageForQuestion(session, idx = session?.currentIndex) {
  if (!session) return 'en';
  const q = session.questions[idx];
  const allowedLangs = q?.allowedLanguages;
  if (Array.isArray(allowedLangs) && allowedLangs.length === 1) {
    return allowedLangs[0];
  }
  return session.lang || 'en';
}

export function selectOption(session, optionIndex, nowMs = Date.now()) {
  if (!session || session.status !== 'in_progress') return session;
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) return session;
  const nextAnswers = [...session.answers];
  nextAnswers[session.currentIndex] = optionIndex;
  const nextDrafts = [...(session.draftAnswers || session.answers)];
  nextDrafts[session.currentIndex] = optionIndex;

  return {
    ...session,
    answers: nextAnswers,
    draftAnswers: nextDrafts,
    updatedAtMs: nowMs
  };
}

export function clearCurrentResponse(session, nowMs = Date.now()) {
  if (!session || session.status !== 'in_progress') return session;
  const nextAnswers = [...session.answers];
  const nextMarked = [...session.marked];
  const nextDrafts = [...(session.draftAnswers || session.answers)];
  nextAnswers[session.currentIndex] = null;
  nextDrafts[session.currentIndex] = null;
  nextMarked[session.currentIndex] = false;
  return {
    ...session,
    answers: nextAnswers,
    draftAnswers: nextDrafts,
    marked: nextMarked,
    updatedAtMs: nowMs
  };
}

export function navigateToIndex(session, targetIdx, nowMs = Date.now()) {
  if (!session || session.status !== 'in_progress') return { session, blockedReason: 'not_in_progress' };
  const check = canNavigateToIndex(session, targetIdx);
  if (!check.allowed) {
    return { session, blockedReason: check.reason, nextSectionIndex: check.nextSectionIndex };
  }
  const timed = commitActiveQuestionTime(session, nowMs);
  const nextVisited = [...timed.visited];
  nextVisited[targetIdx] = true;
  return {
    session: {
      ...timed,
      currentIndex: targetIdx,
      visited: nextVisited,
      reachedEndPrompt: false,
      updatedAtMs: nowMs
    },
    blockedReason: null
  };
}

export function saveAndNext(session, nowMs = Date.now()) {
  if (!session || session.status !== 'in_progress') return { session, reachedEnd: false };
  const idx = session.currentIndex;
  const nextMarked = [...session.marked];
  // Save & Next clears review flag (answer stays in session.answers, status becomes answered or not-answered)
  nextMarked[idx] = false;

  const updated = {
    ...session,
    marked: nextMarked,
    updatedAtMs: nowMs
  };

  if (idx >= session.questions.length - 1) {
    const timed = commitActiveQuestionTime(updated, nowMs);
    return {
      session: {
        ...timed,
        reachedEndPrompt: true,
        updatedAtMs: nowMs
      },
      reachedEnd: true
    };
  }

  const nextIdx = idx + 1;
  const check = canNavigateToIndex(updated, nextIdx);
  if (!check.allowed) {
    const timed = commitActiveQuestionTime(updated, nowMs);
    return {
      session: { ...timed, reachedEndPrompt: true },
      reachedEnd: false,
      blockedReason: check.reason,
      nextSectionIndex: check.nextSectionIndex
    };
  }

  const nav = navigateToIndex(updated, nextIdx, nowMs);
  return { session: nav.session, reachedEnd: false, blockedReason: nav.blockedReason };
}

export function markForReviewAndNext(session, nowMs = Date.now()) {
  if (!session || session.status !== 'in_progress') return { session, reachedEnd: false };
  const idx = session.currentIndex;
  const nextMarked = [...session.marked];
  nextMarked[idx] = true;

  const updated = {
    ...session,
    marked: nextMarked,
    updatedAtMs: nowMs
  };

  if (idx >= session.questions.length - 1) {
    const timed = commitActiveQuestionTime(updated, nowMs);
    return {
      session: {
        ...timed,
        reachedEndPrompt: true,
        updatedAtMs: nowMs
      },
      reachedEnd: true
    };
  }

  const nextIdx = idx + 1;
  const check = canNavigateToIndex(updated, nextIdx);
  if (!check.allowed) {
    const timed = commitActiveQuestionTime(updated, nowMs);
    return {
      session: { ...timed, reachedEndPrompt: true },
      reachedEnd: false,
      blockedReason: check.reason,
      nextSectionIndex: check.nextSectionIndex
    };
  }

  const nav = navigateToIndex(updated, nextIdx, nowMs);
  return { session: nav.session, reachedEnd: false, blockedReason: nav.blockedReason };
}

export function advanceLockedSection(session, targetSectionIndex, nowMs = Date.now()) {
  if (!session || session.status !== 'in_progress') return session;
  if (targetSectionIndex <= (session.activeSectionIndex ?? 0)) return session;
  if (targetSectionIndex >= session.sections.length) return session;

  const targetSection = session.sections[targetSectionIndex];
  const timed = commitActiveQuestionTime(session, nowMs);
  const nextVisited = [...timed.visited];
  nextVisited[targetSection.startIndex] = true;

  return {
    ...timed,
    activeSectionIndex: targetSectionIndex,
    currentIndex: targetSection.startIndex,
    visited: nextVisited,
    reachedEndPrompt: false,
    updatedAtMs: nowMs
  };
}
