/**
 * Deterministic Test Builder & Quota Enforcement for Mock Setu 2.0.
 * Supports all 8 test modes, seeded PRNG, deduplication by canonical ID,
 * exact quota validation, shorter-practice fallback, fixed blueprint assembly,
 * and language-aligned option shuffling.
 */

import { resolveSubjectPoolForExamSubject, SUBJECT_POOLS } from './catalog.js';

export function mulberry32(seed) {
  let t = Number(seed) >>> 0;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(items, seed) {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function deduplicateQuestions(questions) {
  const seen = new Set();
  const out = [];
  for (const q of questions) {
    if (!q || !q.id || q.deletedAt) continue;
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    out.push(q);
  }
  return out;
}

export function filterAvailableQuestions(
  allQuestions,
  {
    includePendingReview = true,
    subjectPool = null,
    examId = null,
    subjectId = null,
    topic = null,
    difficulty = null
  } = {}
) {
  const deduped = deduplicateQuestions(allQuestions);
  return deduped.filter((q) => {
    if (q.reviewStatus === 'archived' || q.reviewStatus === 'draft') return false;
    if (!includePendingReview && q.reviewStatus !== 'published') return false;

    if (subjectPool) {
      const poolMatch =
        q.subjectPool === subjectPool ||
        (examId && subjectId && Array.isArray(q.legacyMappings) &&
          q.legacyMappings.some((m) => m.examId === examId && m.subjectId === subjectId));
      if (!poolMatch) return false;
    }

    if (topic && topic !== 'all' && q.topic !== topic) return false;
    if (difficulty && difficulty !== 'all' && q.difficulty !== difficulty) return false;
    return true;
  });
}

/**
 * Permutes options consistently for both EN and HI while remapping correctIndex.
 */
export function applyOptionOrderToQuestion(question, optionOrder = null) {
  if (!optionOrder || optionOrder.length !== 4) {
    return {
      ...question,
      optionOrder: [0, 1, 2, 3],
      options_en: [...question.options_en],
      options_hi: [...question.options_hi],
      correctIndex: question.correctIndex
    };
  }
  const newOptionsEn = optionOrder.map((origIdx) => question.options_en[origIdx]);
  const newOptionsHi = optionOrder.map((origIdx) => question.options_hi[origIdx]);
  const newCorrectIdx = optionOrder.indexOf(question.correctIndex);
  return {
    ...question,
    optionOrder: [...optionOrder],
    options_en: newOptionsEn,
    options_hi: newOptionsHi,
    correctIndex: newCorrectIdx
  };
}

export function generateOptionPermutation(seed, qIndex) {
  return seededShuffle([0, 1, 2, 3], (seed + qIndex * 2654435761) >>> 0);
}

/**
 * Inspects exact section quota availability for an exam or custom selection.
 * Never duplicates questions across sections within one attempt.
 */
export function inspectExamQuotas(exam, selectedSubjectIds, allQuestions, options = {}) {
  const { includePendingReview = true } = options;
  const usedIds = new Set();
  const sectionReports = [];
  let canMeetAllQuotas = true;
  let totalRequired = 0;
  let totalAvailable = 0;

  for (const subject of exam.subjects) {
    if (!selectedSubjectIds.includes(subject.id)) continue;
    const canonicalPool = resolveSubjectPoolForExamSubject(subject);
    const candidates = filterAvailableQuestions(allQuestions, {
      includePendingReview,
      subjectPool: canonicalPool,
      examId: exam.id,
      subjectId: subject.id
    }).filter((q) => !usedIds.has(q.id));

    const required = subject.totalQuestions;
    const available = candidates.length;
    const shortfall = Math.max(0, required - available);
    if (shortfall > 0) canMeetAllQuotas = false;

    // Reserve up to required if just checking cumulative availability without cross-section overlap
    for (const c of candidates.slice(0, required)) {
      usedIds.add(c.id);
    }

    totalRequired += required;
    totalAvailable += Math.min(available, required);

    sectionReports.push({
      subjectId: subject.id,
      subjectName: subject.name,
      subjectPool: canonicalPool,
      requiredCount: required,
      availableCount: available,
      usableCount: Math.min(available, required),
      shortfall,
      durationMin: subject.durationMin,
      languages: subject.languages || ['en', 'hi'],
      candidates
    });
  }

  return {
    canMeetAllQuotas,
    totalRequired,
    totalAvailable,
    sectionReports
  };
}

/**
 * Builds a deterministic, deduplicated test payload ready for pre-test instructions & CBT start.
 */
export function buildExamTestPlan({
  exam,
  selectedSubjectIds,
  allQuestions,
  mode = 'full_mock', // 'full_mock' | 'sectional' | 'shorter_practice' | 'untimed_learning'
  includePendingReview = true,
  enforceExactQuota = true,
  randomizeQuestions = true,
  randomizeOptions = false,
  customDurationMin = null,
  seed = Date.now()
}) {
  const quotaReport = inspectExamQuotas(exam, selectedSubjectIds, allQuestions, {
    includePendingReview
  });

  if (enforceExactQuota && !quotaReport.canMeetAllQuotas) {
    return {
      ok: false,
      reason: 'insufficient_quota',
      quotaReport
    };
  }

  const usedIds = new Set();
  const questions = [];
  const sections = [];
  let defaultDurationMin = 0;

  for (const rep of quotaReport.sectionReports) {
    const pool = rep.candidates.filter((q) => !usedIds.has(q.id));
    const ordered = randomizeQuestions ? seededShuffle(pool, (seed + sections.length * 1013) >>> 0) : pool;
    const targetCount = enforceExactQuota ? rep.requiredCount : Math.min(rep.requiredCount, ordered.length);
    const chosen = ordered.slice(0, targetCount);

    if (chosen.length === 0) continue;

    sections.push({
      id: rep.subjectId,
      name: rep.subjectName,
      subjectPool: rep.subjectPool,
      startIndex: questions.length,
      count: chosen.length,
      requiredCount: rep.requiredCount,
      durationMin: rep.durationMin,
      languages: rep.languages
    });

    chosen.forEach((q) => {
      usedIds.add(q.id);
      const qIdx = questions.length;
      const optPerm = randomizeOptions ? generateOptionPermutation(seed, qIdx) : [0, 1, 2, 3];
      const transformed = applyOptionOrderToQuestion(q, optPerm);
      questions.push({
        ...transformed,
        subjectId: rep.subjectId,
        subjectName: rep.subjectName,
        allowedLanguages: rep.languages
      });
    });

    defaultDurationMin += rep.durationMin;
  }

  if (questions.length === 0) {
    return {
      ok: false,
      reason: 'no_questions_available',
      quotaReport
    };
  }

  const finalDurationMin =
    mode === 'untimed_learning'
      ? null
      : Math.max(1, Number(customDurationMin) || Math.max(1, defaultDurationMin));

  return {
    ok: true,
    plan: {
      testSlug: null,
      title:
        mode === 'shorter_practice'
          ? `${exam.name} — Shorter Practice (${questions.length} Qs)`
          : mode === 'sectional'
            ? `${exam.name} — Sectional Practice`
            : mode === 'untimed_learning'
              ? `${exam.name} — Untimed Learning Practice`
              : `${exam.name} — Practice Mock`,
      examId: exam.id,
      examName: exam.name,
      mode,
      isOfficialPaper: false,
      verificationStatus: exam.verificationStatus || 'practice_draft',
      seed,
      randomizeOptions,
      untimed: mode === 'untimed_learning',
      durationMin: finalDurationMin,
      positiveMarks: exam.positiveMarks,
      negativeMarks: exam.negativeMarks,
      sectionalLock: Boolean(exam.sectionalLock && mode === 'full_mock'),
      answeredMarkedCountsAsAttempted: exam.answeredMarkedCountsAsAttempted !== false,
      sections,
      questions,
      quotaReport
    }
  };
}

/**
 * Builds a fixed published/blueprint practice paper preserving exact order.
 */
export function buildBlueprintTestPlan({
  blueprint,
  allQuestions,
  includePendingReview = true,
  randomizeOptions = false,
  customDurationMin = null,
  seed = 1
}) {
  const byId = new Map(deduplicateQuestions(allQuestions).map((q) => [q.id, q]));
  const seenInTest = new Set();
  const questions = [];
  const sections = [];
  const missingIds = [];

  for (const sec of blueprint.sections) {
    const startIdx = questions.length;
    let countInSec = 0;

    for (const qid of sec.questionIds) {
      if (seenInTest.has(qid)) continue;
      const q = byId.get(qid);
      if (!q) {
        missingIds.push(qid);
        continue;
      }
      if (!includePendingReview && q.reviewStatus !== 'published') {
        missingIds.push(qid);
        continue;
      }
      seenInTest.add(qid);
      const qIdx = questions.length;
      const optPerm = randomizeOptions ? generateOptionPermutation(seed, qIdx) : [0, 1, 2, 3];
      const transformed = applyOptionOrderToQuestion(q, optPerm);
      const poolMeta = SUBJECT_POOLS[sec.subjectPool];
      const allowedLanguages = sec.subjectPool === 'english' ? ['en'] : ['en', 'hi'];
      questions.push({
        ...transformed,
        subjectId: sec.subjectPool,
        subjectName: poolMeta ? poolMeta.name_en : sec.subjectPool,
        allowedLanguages
      });
      countInSec += 1;
    }

    if (countInSec > 0) {
      const poolMeta = SUBJECT_POOLS[sec.subjectPool];
      sections.push({
        id: sec.subjectPool,
        name: poolMeta ? poolMeta.name_en : sec.subjectPool,
        subjectPool: sec.subjectPool,
        startIndex: startIdx,
        count: countInSec,
        requiredCount: sec.requiredCount,
        languages: sec.subjectPool === 'english' ? ['en'] : ['en', 'hi']
      });
    }
  }

  if (missingIds.length > 0 || questions.length < blueprint.totalQuestions) {
    return {
      ok: false,
      reason: 'incomplete_blueprint_bank',
      missingIds,
      availableCount: questions.length,
      requiredCount: blueprint.totalQuestions
    };
  }

  return {
    ok: true,
    plan: {
      testSlug: blueprint.slug,
      title: blueprint.title,
      examId: blueprint.slug,
      examName: blueprint.title,
      mode: blueprint.mode || 'original_practice',
      isOfficialPaper: false,
      verificationStatus: blueprint.reviewStatus || 'pending_review',
      seed,
      randomizeOptions,
      untimed: false,
      durationMin: Math.max(1, Number(customDurationMin) || blueprint.durationMin),
      positiveMarks: blueprint.positiveMarks,
      negativeMarks: blueprint.negativeMarks,
      sectionalLock: false,
      answeredMarkedCountsAsAttempted: true,
      sections,
      questions
    }
  };
}

/**
 * Builds custom, topic-wise, mini-mock, untimed learning, wrong-answer revision,
 * or bookmarked question practice tests.
 */
export function buildCustomOrRevisionPlan({
  allQuestions,
  title,
  mode = 'custom', // 'topic' | 'mini_mock' | 'untimed_learning' | 'wrong_revision' | 'bookmarks' | 'custom' | 'daily'
  subjectPools = [],
  topics = [],
  difficulty = 'all',
  questionIds = null,
  maxQuestions = 20,
  durationMin = 15,
  untimed = false,
  positiveMarks = { numerator: 1, denominator: 1 },
  negativeMarks = { numerator: 0, denominator: 1 },
  includePendingReview = true,
  randomizeQuestions = true,
  randomizeOptions = false,
  seed = Date.now()
}) {
  const deduped = deduplicateQuestions(allQuestions);
  let pool;

  if (Array.isArray(questionIds)) {
    const idSet = new Set(questionIds);
    pool = deduped.filter((q) => idSet.has(q.id));
  } else {
    pool = filterAvailableQuestions(deduped, {
      includePendingReview,
      difficulty
    }).filter((q) => {
      if (subjectPools.length > 0 && !subjectPools.includes(q.subjectPool)) return false;
      if (topics.length > 0 && !topics.includes(q.topic)) return false;
      return true;
    });
  }

  if (pool.length === 0) {
    return {
      ok: false,
      reason: 'no_questions_available',
      availableCount: 0
    };
  }

  const ordered = randomizeQuestions ? seededShuffle(pool, seed) : pool;
  const count = Math.min(Math.max(1, Number(maxQuestions) || pool.length), ordered.length);
  const chosen = ordered.slice(0, count);

  const questions = [];
  const sectionsMap = new Map();

  chosen.forEach((q, idx) => {
    const optPerm = randomizeOptions ? generateOptionPermutation(seed, idx) : [0, 1, 2, 3];
    const transformed = applyOptionOrderToQuestion(q, optPerm);
    const poolKey = q.subjectPool || 'general';
    const poolMeta = SUBJECT_POOLS[poolKey];
    if (!sectionsMap.has(poolKey)) {
      sectionsMap.set(poolKey, {
        id: poolKey,
        name: poolMeta ? poolMeta.name_en : poolKey,
        subjectPool: poolKey,
        startIndex: null,
        count: 0,
        languages: poolKey === 'english' ? ['en'] : ['en', 'hi']
      });
    }
    questions.push({
      ...transformed,
      subjectId: poolKey,
      subjectName: poolMeta ? poolMeta.name_en : poolKey,
      allowedLanguages: poolKey === 'english' ? ['en'] : ['en', 'hi']
    });
  });

  // Sort questions grouped by section so CBT subject tabs point to contiguous slices
  questions.sort((a, b) => a.subjectId.localeCompare(b.subjectId));
  const sections = [];
  questions.forEach((q, idx) => {
    const last = sections[sections.length - 1];
    if (!last || last.id !== q.subjectId) {
      const meta = sectionsMap.get(q.subjectId);
      sections.push({
        ...meta,
        startIndex: idx,
        count: 1
      });
    } else {
      last.count += 1;
    }
  });

  return {
    ok: true,
    plan: {
      testSlug: null,
      title: title || 'Custom Practice Test',
      examId: mode,
      examName: title || 'Custom Practice Test',
      mode,
      isOfficialPaper: false,
      verificationStatus: 'practice_draft',
      seed,
      randomizeOptions,
      untimed: Boolean(untimed || mode === 'untimed_learning'),
      durationMin: untimed || mode === 'untimed_learning' ? null : Math.max(1, Number(durationMin) || 15),
      positiveMarks,
      negativeMarks,
      sectionalLock: false,
      answeredMarkedCountsAsAttempted: true,
      sections,
      questions
    }
  };
}
