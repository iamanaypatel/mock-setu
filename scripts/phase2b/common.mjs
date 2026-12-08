/**
 * Shared authoring & deterministic option-placement helpers for Mock Setu 4.0 Phase 2B.
 * Every question preserves schema parity with public.questions / question_versions / answer_keys.
 */
import { getCompatibleExamIdsForSubject } from '../../src/lib/examPatterns.js';
import { validateQuestionInput } from '../../src/lib/validation.js';

const COMPAT_CACHE = new Map();

export function compatFor(pool, extra = []) {
  if (!COMPAT_CACHE.has(pool)) {
    COMPAT_CACHE.set(pool, getCompatibleExamIdsForSubject(pool));
  }
  const base = COMPAT_CACHE.get(pool);
  return extra.length ? Array.from(new Set([...base, ...extra])) : [...base];
}

/**
 * Places correct option at deterministic pseudo-balanced slot (0..3) derived from seed/seq
 * while preserving exact EN/HI option alignment and validating schema cleanly.
 */
export function buildBalancedMcq({
  seq,
  correctEn,
  correctHi = correctEn,
  distractorsEn,
  distractorsHi = distractorsEn,
  slotOverride = null,
}) {
  if (!Array.isArray(distractorsEn) || distractorsEn.length !== 3) {
    throw new Error(`MS2B-${seq}: Expected exactly 3 distractorsEn`);
  }
  if (!Array.isArray(distractorsHi) || distractorsHi.length !== 3) {
    throw new Error(`MS2B-${seq}: Expected exactly 3 distractorsHi`);
  }
  const targetSlot = slotOverride !== null ? ((slotOverride % 4) + 4) % 4 : ((seq - 1) * 7 + 3) % 4;
  const options_en = [];
  const options_hi = [];
  let dIdx = 0;
  for (let i = 0; i < 4; i += 1) {
    if (i === targetSlot) {
      options_en.push(String(correctEn).trim());
      options_hi.push(String(correctHi).trim());
    } else {
      options_en.push(String(distractorsEn[dIdx]).trim());
      options_hi.push(String(distractorsHi[dIdx]).trim());
      dIdx += 1;
    }
  }
  return { options_en, options_hi, correctIndex: targetSlot };
}

export function createPhase2BQuestion({
  seq,
  subjectPool,
  topic,
  subtopic,
  difficulty,
  batchId,
  question_en,
  question_hi,
  correctEn,
  correctHi,
  distractorsEn,
  distractorsHi,
  explanation_en,
  explanation_hi,
  formula_en = '',
  formula_hi = '',
  shortcut_en = '',
  shortcut_hi = '',
  common_mistakes_en = '',
  common_mistakes_hi = '',
  passage_en = '',
  passage_hi = '',
  tags = [],
  estimatedTimeSec = 60,
  slotOverride = null,
}) {
  const id = `MS2B-${String(seq).padStart(4, '0')}`;
  const { options_en, options_hi, correctIndex } = buildBalancedMcq({
    seq,
    correctEn,
    correctHi,
    distractorsEn,
    distractorsHi,
    slotOverride,
  });

  const payload = {
    id,
    subjectPool,
    topic,
    subtopic,
    difficulty,
    question_en: String(question_en).trim(),
    question_hi: String(question_hi).trim(),
    passage_en: String(passage_en || '').trim(),
    passage_hi: String(passage_hi || '').trim(),
    mediaUrl: null,
    options_en,
    options_hi,
    correctIndex,
    explanation_en: String(explanation_en).trim(),
    explanation_hi: String(explanation_hi).trim(),
    origin: 'original_practice',
    sourceTitle: 'Mock Setu 4.0 Phase 2B Original Curriculum Authoring',
    sourceUrl: null,
    reviewStatus: 'pending_review',
    tags: Array.from(new Set([topic, subtopic, ...tags].filter(Boolean))),
    examCompatibility: compatFor(subjectPool),
    pyqExamId: null,
    pyqYear: null,
    pyqStage: null,
    pyqDate: null,
    pyqShift: null,
    usageRights: 'original_authored_mock_setu',
    estimatedTimeSec,
    formula_en: String(formula_en || '').trim(),
    formula_hi: String(formula_hi || '').trim(),
    shortcut_en: String(shortcut_en || '').trim(),
    shortcut_hi: String(shortcut_hi || '').trim(),
    alt_solution_en: '',
    alt_solution_hi: '',
    common_mistakes_en: String(common_mistakes_en || '').trim(),
    common_mistakes_hi: String(common_mistakes_hi || '').trim(),
    batchId,
  };

  const check = validateQuestionInput(payload);
  if (!check.ok) {
    throw new Error(`Invalid question ${id}: ${check.errors.join('; ')}`);
  }
  return check.question;
}
