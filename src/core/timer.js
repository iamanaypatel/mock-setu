/**
 * Wall-clock deadline timer and non-double-counting per-question time tracker.
 * Computes remaining time from deadlineMs rather than decrementing a counter.
 */

export function computeDeadlineMs(startedAtMs, durationMin) {
  const safeMin = Math.max(1, Number(durationMin) || 1);
  return Number(startedAtMs) + safeMin * 60 * 1000;
}

export function getRemainingMs(deadlineMs, nowMs = Date.now()) {
  if (!deadlineMs) return 0;
  return Math.max(0, Number(deadlineMs) - Number(nowMs));
}

export function isExpired(deadlineMs, nowMs = Date.now()) {
  if (!deadlineMs) return false;
  return Number(nowMs) >= Number(deadlineMs);
}

export function formatDurationMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatElapsedSec(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${secs}s`;
}

/**
 * Pure per-question active time accumulator.
 * Prevents double-counting when tabs lose focus or rapid navigation occurs.
 */
export function commitActiveQuestionTime(session, nowMs = Date.now()) {
  if (!session) return session;
  if (session.activeQuestionStartedAtMs == null) return session;
  const idx = session.currentIndex;
  if (idx < 0 || idx >= session.timeSpentMs.length) return session;

  const delta = Math.max(0, Number(nowMs) - Number(session.activeQuestionStartedAtMs));
  // Cap single un-paused chunk to remaining/reasonable bounds if clock jumped wildly? No, use actual elapsed up to total test duration if timed.
  const nextTimes = [...session.timeSpentMs];
  nextTimes[idx] = (nextTimes[idx] || 0) + delta;

  return {
    ...session,
    timeSpentMs: nextTimes,
    activeQuestionStartedAtMs: Number(nowMs)
  };
}

export function pauseQuestionTime(session, nowMs = Date.now()) {
  if (!session) return session;
  const committed = commitActiveQuestionTime(session, nowMs);
  return {
    ...committed,
    activeQuestionStartedAtMs: null
  };
}

export function resumeQuestionTime(session, nowMs = Date.now()) {
  if (!session) return session;
  if (session.activeQuestionStartedAtMs !== null) return session;
  return {
    ...session,
    activeQuestionStartedAtMs: Number(nowMs)
  };
}
