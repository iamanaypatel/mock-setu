/**
 * Test builder supporting all 8 modes, exact quota enforcement, deduplication,
 * deterministic seeded shuffling, and immutable question snapshot freezing.
 */
import { PALETTE_STATES } from '../config.js';
import { seededShuffle, shuffleOptionsAligned } from '../utils/prng.js';

export function filterEligibleQuestions(questions, options = {}) {
  const {
    includePendingReview = true,
    subjectPool = null,
    topic = null,
    difficulty = null,
    origin = null,
  } = options;

  const seenIds = new Set();
  const eligible = [];
  for (const q of questions || []) {
    if (!q || !q.id || seenIds.has(q.id)) continue;
    if (q.reviewStatus === 'archived') continue;
    if (q.reviewStatus !== 'published' && !(includePendingReview && q.reviewStatus === 'pending_review')) {
      continue;
    }
    if (subjectPool && q.subjectPool !== subjectPool) continue;
    if (topic && q.topic !== topic) continue;
    if (difficulty && difficulty !== 'all' && q.difficulty !== difficulty) continue;
    if (origin && q.origin !== origin) continue;
    seenIds.add(q.id);
    eligible.push(q);
  }
  return eligible;
}

function freezeQuestionSnapshot(q, sectionInfo = {}, optionShuffleSeed = null) {
  let optionsEn = [...(q.options_en || [])];
  let optionsHi = [...(q.options_hi || [])];
  let correctIndex = q.correctIndex;
  let optionPermutation = [0, 1, 2, 3];

  if (optionShuffleSeed) {
    const shuffled = shuffleOptionsAligned(optionsEn, optionsHi, correctIndex, optionShuffleSeed);
    optionsEn = shuffled.options_en;
    optionsHi = shuffled.options_hi;
    correctIndex = shuffled.correctIndex;
    optionPermutation = shuffled.permutation;
  }

  return {
    id: q.id,
    version: q.version || 1,
    subjectPool: q.subjectPool,
    sectionId: sectionInfo.sectionId || q.subjectPool,
    sectionTitle_en: sectionInfo.title_en || q.subjectPool,
    sectionTitle_hi: sectionInfo.title_hi || q.subjectPool,
    languagePolicy: sectionInfo.languagePolicy || 'bilingual',
    topic: q.topic || 'general',
    difficulty: q.difficulty || 'medium',
    questionType: q.questionType || 'mcq_single',
    question_en: q.question_en || '',
    question_hi: q.question_hi || '',
    options_en: optionsEn,
    options_hi: optionsHi,
    correctIndex,
    optionPermutation,
    explanation_en: q.explanation_en || '',
    explanation_hi: q.explanation_hi || '',
    origin: q.origin || 'original_practice',
    reviewStatus: q.reviewStatus || 'pending_review',
    sourceTitle: q.sourceTitle || null,
    sourceUrl: q.sourceUrl || null,
  };
}

export function createAttemptRecord({
  attemptId,
  mode,
  title_en,
  title_hi,
  examId = null,
  blueprintSlug = null,
  isFixedPaper = false,
  isTimed = true,
  configuredDurationMin = 0,
  sectionalTiming = false,
  sectionalLock = false,
  answeredMarkedCountsAsAttempted = true,
  showInstantExplanation = false,
  positiveMarks = 1,
  negativeMarks = { numerator: 0, denominator: 1 },
  languagePolicy = 'bilingual',
  candidateName = 'Guest Learner',
  seed = null,
  sections = [],
  frozenQuestions = [],
  notice = null,
}) {
  const now = Date.now();
  const configuredDurationSec = isTimed ? Math.max(60, Math.round(Number(configuredDurationMin) * 60)) : 0;
  const paletteStates = {};
  const timeSpentMs = {};

  frozenQuestions.forEach((fq, idx) => {
    paletteStates[fq.id] = idx === 0 ? PALETTE_STATES.NOT_ANSWERED : PALETTE_STATES.NOT_VISITED;
    timeSpentMs[fq.id] = 0;
  });

  // Compute section start/end indices & optional per-section deadlines
  const normalizedSections = [];
  let cursor = 0;
  for (const sec of sections) {
    const count = sec.count ?? frozenQuestions.filter((q) => q.sectionId === sec.sectionId).length;
    const secDurSec = sectionalTiming && sec.durationMin ? Math.round(sec.durationMin * 60) : null;
    normalizedSections.push({
      sectionId: sec.sectionId,
      subjectPool: sec.subjectPool,
      title_en: sec.title_en,
      title_hi: sec.title_hi,
      languagePolicy: sec.languagePolicy || languagePolicy || 'bilingual',
      startIndex: cursor,
      endIndex: cursor + count - 1,
      count,
      durationMin: sec.durationMin || null,
      durationSec: secDurSec,
    });
    cursor += count;
  }

  let sectionDeadlineMs = null;
  if (isTimed && sectionalTiming && normalizedSections[0]?.durationSec) {
    sectionDeadlineMs = now + normalizedSections[0].durationSec * 1000;
  }

  return {
    schemaVersion: 2,
    id: attemptId || `att_${now}_${Math.random().toString(36).slice(2, 8)}`,
    mode,
    title_en,
    title_hi: title_hi || title_en,
    examId,
    blueprintSlug,
    isFixedPaper,
    isTimed,
    configuredDurationMin: isTimed ? Number(configuredDurationMin) : 0,
    configuredDurationSec,
    startedAtMs: now,
    updatedAtMs: now,
    submittedAtMs: null,
    deadlineMs: isTimed ? now + configuredDurationSec * 1000 : null,
    sectionDeadlineMs,
    activeSectionIndex: 0,
    currentIndex: 0,
    sectionalTiming,
    sectionalLock,
    answeredMarkedCountsAsAttempted,
    showInstantExplanation,
    positiveMarks,
    negativeMarks,
    languagePolicy,
    candidateName,
    seed,
    notice,
    status: 'in_progress',
    sections: normalizedSections,
    questionOrder: frozenQuestions.map((q) => q.id),
    questionSnapshots: Object.fromEntries(frozenQuestions.map((q) => [q.id, q])),
    savedResponses: {},
    draftResponses: {},
    markedFlags: {},
    visitedFlags: frozenQuestions[0] ? { [frozenQuestions[0].id]: true } : {},
    paletteStates,
    timeSpentMs,
    result: null,
  };
}

/**
 * Builds an attempt from a fixed published/starter blueprint manifest (preserving exact question order).
 */
export function buildFixedBlueprintAttempt({
  blueprint,
  allQuestions,
  catalog,
  candidateName = 'Guest Learner',
  randomizeOptions = false,
  customDurationMin = null,
}) {
  if (!blueprint) return { ok: false, reason: 'missing_blueprint' };
  const byId = new Map((allQuestions || []).map((q) => [q.id, q]));
  const seen = new Set();
  const frozenQuestions = [];
  const sections = [];
  const missingIds = [];

  (blueprint.sections || []).forEach((sec, secIdx) => {
    const poolMeta = catalog?.getSubjectPoolMeta(sec.subjectPool);
    const sectionId = sec.subjectId || `${sec.subjectPool}_${secIdx}`;
    const secPolicy = sec.languagePolicy || (sec.subjectPool === 'english' ? 'english_only' : 'bilingual');
    const title_en = sec.title_en || poolMeta?.name_en || sec.subjectPool;
    const title_hi = sec.title_hi || poolMeta?.name_hi || sec.subjectPool;
    let count = 0;

    for (const qid of sec.questionIds || []) {
      if (seen.has(qid)) continue;
      const q = byId.get(qid);
      if (!q || q.reviewStatus === 'archived') {
        missingIds.push(qid);
        continue;
      }
      seen.add(qid);
      const optSeed = randomizeOptions ? `${blueprint.slug}:${qid}:${Date.now()}` : null;
      frozenQuestions.push(freezeQuestionSnapshot(q, { sectionId, title_en, title_hi, languagePolicy: secPolicy }, optSeed));
      count += 1;
    }

    if (count > 0) {
      sections.push({
        sectionId,
        subjectPool: sec.subjectPool,
        title_en,
        title_hi,
        languagePolicy: secPolicy,
        count,
        durationMin: sec.durationMin || null,
      });
    }
  });

  if (missingIds.length > 0 || frozenQuestions.length === 0) {
    return { ok: false, reason: 'missing_blueprint_questions', missingIds };
  }

  const dur = customDurationMin && customDurationMin > 0 ? Number(customDurationMin) : blueprint.durationMin;

  const attempt = createAttemptRecord({
    mode: 'fixed_blueprint',
    title_en: blueprint.title,
    title_hi: blueprint.title_hi || blueprint.title,
    blueprintSlug: blueprint.slug,
    isFixedPaper: true,
    isTimed: true,
    configuredDurationMin: dur,
    positiveMarks: blueprint.positiveMarks,
    negativeMarks: blueprint.negativeMarks,
    languagePolicy: 'section_specific',
    candidateName,
    sections,
    frozenQuestions,
    notice: blueprint.reviewStatus === 'pending_review'
      ? 'Original practice blueprint (starter bank pending human review; not an official exam paper).'
      : 'Fixed original practice test.',
  });

  return { ok: true, attempt };
}

/**
 * Builds an exam-based mock with strict exact quota enforcement.
 */
export function buildExamMockAttempt({
  exam,
  allQuestions,
  catalog,
  includePendingReview = true,
  allowShorterPractice = false,
  seed = null,
  randomizeOptions = false,
  customDurationMin = null,
  candidateName = 'Guest Learner',
}) {
  if (!exam || !catalog) return { ok: false, reason: 'invalid_exam' };
  const eligible = filterEligibleQuestions(allQuestions, { includePendingReview });
  const quotaReport = catalog.getExamQuotaReport(exam, eligible);

  if (!allowShorterPractice && !quotaReport.canStartFullMock) {
    return {
      ok: false,
      reason: 'insufficient_quota',
      quotaReport,
    };
  }
  if (allowShorterPractice && !quotaReport.canStartShorterPractice) {
    return {
      ok: false,
      reason: 'no_questions_available',
      quotaReport,
    };
  }

  const effectiveSeed = seed || `${exam.id}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
  const usedIds = new Set();
  const frozenQuestions = [];
  const sections = [];

  quotaReport.sections.forEach((sec, idx) => {
    const poolCandidates = eligible.filter((q) => q.subjectPool === sec.subjectPool && !usedIds.has(q.id));
    const shuffled = seededShuffle(poolCandidates, `${effectiveSeed}:sec:${idx}:${sec.subjectPool}`);
    const takeCount = allowShorterPractice ? Math.min(sec.requiredCount, shuffled.length) : sec.requiredCount;
    const picked = shuffled.slice(0, takeCount);
    const sectionId = sec.subjectId || `${sec.subjectPool}_${idx}`;

    picked.forEach((q) => {
      usedIds.add(q.id);
      const optSeed = randomizeOptions ? `${effectiveSeed}:opt:${q.id}` : null;
      frozenQuestions.push(
        freezeQuestionSnapshot(
          q,
          {
            sectionId,
            title_en: sec.title_en,
            title_hi: sec.title_hi,
            languagePolicy: sec.languagePolicy || 'bilingual',
          },
          optSeed
        )
      );
    });

    if (picked.length > 0) {
      sections.push({
        sectionId,
        subjectPool: sec.subjectPool,
        title_en: sec.title_en,
        title_hi: sec.title_hi,
        languagePolicy: sec.languagePolicy || 'bilingual',
        count: picked.length,
        durationMin: allowShorterPractice ? null : sec.durationMin,
      });
    }
  });

  const isShorter = allowShorterPractice && !quotaReport.canStartFullMock;
  const proportionalDuration = isShorter && quotaReport.totalRequired > 0
    ? Math.max(5, Math.round((exam.durationMin * frozenQuestions.length) / quotaReport.totalRequired))
    : exam.durationMin;
  const dur = customDurationMin && customDurationMin > 0 ? Number(customDurationMin) : proportionalDuration;

  const attempt = createAttemptRecord({
    mode: isShorter ? 'shorter_practice' : 'full_mock',
    title_en: isShorter ? `${exam.title_en} — Shorter Practice (${frozenQuestions.length} Qs)` : exam.title_en,
    title_hi: isShorter ? `${exam.title_hi} — छोटा अभ्यास (${frozenQuestions.length} प्रश्न)` : exam.title_hi,
    examId: exam.id,
    isFixedPaper: false,
    isTimed: true,
    configuredDurationMin: dur,
    sectionalTiming: isShorter ? false : Boolean(exam.sectionalTiming),
    sectionalLock: isShorter ? false : Boolean(exam.sectionalLock),
    answeredMarkedCountsAsAttempted: exam.answeredMarkedCountsAsAttempted !== false,
    positiveMarks: exam.positiveMarks,
    negativeMarks: exam.negativeMarks,
    languagePolicy: exam.languagePolicy || 'bilingual',
    candidateName,
    seed: effectiveSeed,
    sections,
    frozenQuestions,
    notice: exam.notes_en || null,
  });

  return { ok: true, attempt, quotaReport };
}

/**
 * Builds sectional, topic, mini, untimed, wrong-revision, bookmarked, daily, or custom attempts.
 */
export function buildFlexibleAttempt({
  mode,
  title_en,
  title_hi,
  allQuestions,
  catalog,
  subjectPools = [],
  topic = null,
  difficulty = 'all',
  questionIds = null,
  count = 15,
  isTimed = true,
  durationMin = 15,
  positiveMarks = 1,
  negativeMarks = { numerator: 0, denominator: 1 },
  includePendingReview = true,
  showInstantExplanation = false,
  randomizeOptions = false,
  seed = null,
  candidateName = 'Guest Learner',
}) {
  const poolSet = new Set((subjectPools || []).filter(Boolean));
  let candidates = filterEligibleQuestions(allQuestions, {
    includePendingReview,
    topic: topic || null,
    difficulty,
  });

  if (Array.isArray(questionIds)) {
    const idSet = new Set(questionIds);
    candidates = candidates.filter((q) => idSet.has(q.id));
  } else if (poolSet.size > 0) {
    candidates = candidates.filter((q) => poolSet.has(q.subjectPool));
  }

  if (candidates.length === 0) {
    return { ok: false, reason: 'no_matching_questions' };
  }

  const effectiveSeed = seed || `${mode}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
  const shuffled = seededShuffle(candidates, effectiveSeed);
  const finalCount = Math.min(Math.max(1, Number(count) || candidates.length), shuffled.length);
  const picked = shuffled.slice(0, finalCount);

  // Group cleanly by subjectPool so sectional labels remain meaningful
  const groups = new Map();
  for (const q of picked) {
    if (!groups.has(q.subjectPool)) groups.set(q.subjectPool, []);
    groups.get(q.subjectPool).push(q);
  }

  const frozenQuestions = [];
  const sections = [];
  for (const [poolId, items] of groups.entries()) {
    const meta = catalog?.getSubjectPoolMeta(poolId);
    const secPolicy = poolId === 'english' ? 'english_only' : 'bilingual';
    const titleEn = meta?.name_en || poolId;
    const titleHi = meta?.name_hi || poolId;
    for (const q of items) {
      const optSeed = randomizeOptions ? `${effectiveSeed}:opt:${q.id}` : null;
      frozenQuestions.push(
        freezeQuestionSnapshot(q, { sectionId: poolId, title_en: titleEn, title_hi: titleHi, languagePolicy: secPolicy }, optSeed)
      );
    }
    sections.push({
      sectionId: poolId,
      subjectPool: poolId,
      title_en: titleEn,
      title_hi: titleHi,
      languagePolicy: secPolicy,
      count: items.length,
      durationMin: null,
    });
  }

  const attempt = createAttemptRecord({
    mode,
    title_en,
    title_hi: title_hi || title_en,
    isFixedPaper: false,
    isTimed,
    configuredDurationMin: isTimed ? durationMin : 0,
    showInstantExplanation,
    positiveMarks,
    negativeMarks,
    languagePolicy: 'section_specific',
    candidateName,
    seed: effectiveSeed,
    sections,
    frozenQuestions,
  });

  return { ok: true, attempt };
}

/**
 * Retakes an existing attempt's exact frozen paper with its original configured duration (or explicit override).
 */
export function buildRetakeAttempt(previousAttempt, options = {}) {
  if (!previousAttempt || !Array.isArray(previousAttempt.questionOrder)) {
    return { ok: false, reason: 'invalid_previous_attempt' };
  }
  const durMin =
    options.customDurationMin && Number(options.customDurationMin) > 0
      ? Number(options.customDurationMin)
      : previousAttempt.configuredDurationMin;

  const frozenQuestions = previousAttempt.questionOrder
    .map((id) => previousAttempt.questionSnapshots?.[id])
    .filter(Boolean);

  if (frozenQuestions.length === 0) {
    return { ok: false, reason: 'missing_snapshots' };
  }

  const attempt = createAttemptRecord({
    mode: previousAttempt.mode,
    title_en: previousAttempt.title_en,
    title_hi: previousAttempt.title_hi,
    examId: previousAttempt.examId,
    blueprintSlug: previousAttempt.blueprintSlug,
    isFixedPaper: previousAttempt.isFixedPaper,
    isTimed: previousAttempt.isTimed,
    configuredDurationMin: durMin,
    sectionalTiming: previousAttempt.sectionalTiming,
    sectionalLock: previousAttempt.sectionalLock,
    answeredMarkedCountsAsAttempted: previousAttempt.answeredMarkedCountsAsAttempted,
    showInstantExplanation: previousAttempt.showInstantExplanation,
    positiveMarks: previousAttempt.positiveMarks,
    negativeMarks: previousAttempt.negativeMarks,
    languagePolicy: previousAttempt.languagePolicy,
    candidateName: options.candidateName || previousAttempt.candidateName,
    seed: previousAttempt.seed,
    sections: previousAttempt.sections.map((s) => ({
      sectionId: s.sectionId,
      subjectPool: s.subjectPool,
      title_en: s.title_en,
      title_hi: s.title_hi,
      languagePolicy: s.languagePolicy,
      count: s.count,
      durationMin: s.durationMin,
    })),
    frozenQuestions,
    notice: previousAttempt.notice,
  });

  return { ok: true, attempt };
}
