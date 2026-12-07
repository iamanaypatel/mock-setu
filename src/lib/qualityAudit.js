/**
 * Mock Setu 4.0 — Content Quality Audit Library
 * Inspects question banks, batches, mock test blueprints, and resources for schema,
 * duplicate, translation, math, source provenance, URL, and pattern invariants.
 * Automated checks complement — never replace — subject-expert & editorial review.
 */
import {
  ALLOWED_DIFFICULTIES,
  ALLOWED_ORIGINS,
  ALLOWED_POOLS,
  computeQuestionFingerprint,
  sanitizeHttpUrl,
  validateQuestionInput,
} from './validation.js';

const PLACEHOLDER_EXP_RE = /option\s*[a-d0-3]\s*is\s*correct(\s*because\s*it\s*is\s*correct)?|correct\s*answer\s*only|^tbd$|^todo$|^n\/a$/i;
const MONOLINGUAL_POOLS = new Set(['english', 'hindi']);

/**
 * Deterministic arithmetic check for common quantitative question templates ("What is X% of Y?").
 */
export function verifyDeterministicMath(q) {
  const stem = String(q.question_en || '').trim();
  const pctMatch = stem.match(/^What is (\d+(?:\.\d+)?)% of (\d+(?:\.\d+)?)\??$/i);
  if (pctMatch) {
    const expected = Math.round(((Number(pctMatch[1]) / 100) * Number(pctMatch[2])) * 10000) / 10000;
    const ansText = String((q.options_en || [])[q.correctIndex] ?? '').replace(/[^0-9.-]/g, '');
    const actual = Number(ansText);
    if (!Number.isFinite(actual) || Math.abs(actual - expected) > 0.015) {
      return { ok: false, expected, actual };
    }
  }
  return { ok: true };
}

export function auditQuestionSet(questions = [], existingIds = new Set(), existingFps = new Set()) {
  const seenIds = new Set(existingIds);
  const seenFps = new Set(existingFps);
  const issues = [];
  const summary = {
    total: questions.length,
    passed: 0,
    duplicateIds: 0,
    duplicateContent: 0,
    duplicateOptions: 0,
    invalidAnswers: 0,
    missingOrPlaceholderExplanations: 0,
    missingTranslations: 0,
    invalidSubjectOrDifficulty: 0,
    numericalErrors: 0,
    missingPyqSources: 0,
    unsupportedQuestionType: 0,
    unreviewedPublishedCount: 0,
    brokenUrls: 0,
  };

  questions.forEach((raw, idx) => {
    const id = String(raw?.id || `ROW-${idx + 1}`);
    if (raw?.questionType && raw.questionType !== 'single_mcq' && raw.question_type && raw.question_type !== 'single_mcq') {
      summary.unsupportedQuestionType += 1;
      issues.push({ id, code: 'UNSUPPORTED_TYPE', detail: `Unsupported question type: ${raw.questionType || raw.question_type}` });
    }

    const pool = String(raw?.subjectPool || '').trim().toLowerCase();
    const diff = String(raw?.difficulty || 'medium').trim().toLowerCase();
    if (!ALLOWED_POOLS.includes(pool) || !ALLOWED_DIFFICULTIES.includes(diff)) {
      summary.invalidSubjectOrDifficulty += 1;
    }

    if (typeof raw?.correctIndex !== 'number' || !Number.isInteger(raw.correctIndex) || raw.correctIndex < 0 || raw.correctIndex > 3) {
      summary.invalidAnswers += 1;
    }

    const expEn = String(raw?.explanation_en || '').trim();
    const expHi = String(raw?.explanation_hi || '').trim();
    if (!expEn || expEn.length < 10 || PLACEHOLDER_EXP_RE.test(expEn) || (!MONOLINGUAL_POOLS.has(pool) && (!expHi || PLACEHOLDER_EXP_RE.test(expHi)))) {
      summary.missingOrPlaceholderExplanations += 1;
      issues.push({ id, code: 'EXPLANATION_DEFICIENCY', detail: 'Missing or low-substance explanation' });
    }

    if (!MONOLINGUAL_POOLS.has(pool)) {
      const qEn = String(raw?.question_en || '').trim();
      const qHi = String(raw?.question_hi || '').trim();
      if (!qHi || qHi === qEn || !Array.isArray(raw?.options_hi) || raw.options_hi.length !== 4) {
        summary.missingTranslations += 1;
        issues.push({ id, code: 'MISSING_HINDI_TRANSLATION', detail: 'Missing or identical Hindi translation on bilingual subject' });
      }
    }

    if (Array.isArray(raw?.options_en)) {
      const norm = raw.options_en.map((o) => String(o || '').trim().toLowerCase());
      if (new Set(norm).size !== norm.length) summary.duplicateOptions += 1;
    }

    if (raw?.sourceUrl && !sanitizeHttpUrl(raw.sourceUrl)) {
      summary.brokenUrls += 1;
      issues.push({ id, code: 'BROKEN_SOURCE_URL', detail: `Invalid sourceUrl: ${raw.sourceUrl}` });
    }
    if (raw?.mediaUrl && !sanitizeHttpUrl(raw.mediaUrl)) {
      summary.brokenUrls += 1;
      issues.push({ id, code: 'BROKEN_MEDIA_URL', detail: `Invalid mediaUrl: ${raw.mediaUrl}` });
    }

    if ((raw?.origin === 'verified_pyq' || raw?.origin === 'authorized_pyq_resource') && !raw?.sourceTitle && !raw?.sourceUrl && !raw?.pyqYear) {
      summary.missingPyqSources += 1;
      issues.push({ id, code: 'MISSING_PYQ_SOURCE', detail: 'Verified/authorized PYQ lacks source citation or exam year' });
    }

    if (raw?.reviewStatus === 'published' && !raw?.factCheckedAt && raw?.origin === 'unverified_submission') {
      summary.unreviewedPublishedCount += 1;
      issues.push({ id, code: 'UNREVIEWED_PUBLISHED', detail: 'Unverified submission marked published' });
    }

    const check = validateQuestionInput(raw);
    if (!check.ok) {
      issues.push({ id, code: 'SCHEMA_FAILURE', detail: check.errors.join('; ') });
      return;
    }

    const mathRes = verifyDeterministicMath(check.question);
    if (!mathRes.ok) {
      summary.numericalErrors += 1;
      issues.push({ id, code: 'NUMERICAL_MISMATCH', detail: `Expected ${mathRes.expected}, got ${mathRes.actual}` });
      return;
    }

    const fp = computeQuestionFingerprint(check.question);
    let dup = false;
    if (seenIds.has(check.question.id)) {
      summary.duplicateIds += 1;
      issues.push({ id, code: 'DUPLICATE_ID', detail: 'Duplicate question identifier' });
      dup = true;
    }
    if (seenFps.has(fp)) {
      summary.duplicateContent += 1;
      issues.push({ id, code: 'DUPLICATE_CONTENT', detail: 'Duplicate normalized stem + options' });
      dup = true;
    }
    seenIds.add(check.question.id);
    seenFps.add(fp);

    if (!dup) summary.passed += 1;
  });

  return { summary, issues, seenIds, seenFps };
}

export function auditBlueprints(blueprints = [], questionIndexMap = new Map(), examPatternsMap = new Map()) {
  const issues = [];
  let validCount = 0;

  blueprints.forEach((bp) => {
    const slug = bp?.slug || '<missing>';
    const bpIssues = [];
    if (!bp?.slug || !Array.isArray(bp?.sections) || bp.sections.length === 0) {
      bpIssues.push('Missing slug or empty sections array');
    }

    let totalQs = 0;
    const seenInTest = new Set();
    (bp?.sections || []).forEach((sec) => {
      const qIds = Array.isArray(sec.questionIds) ? sec.questionIds : [];
      totalQs += Number(sec.requiredCount || 0);
      if (qIds.length !== Number(sec.requiredCount)) {
        bpIssues.push(`Section ${sec.subjectPool}: mapped ${qIds.length} != quota ${sec.requiredCount}`);
      }
      qIds.forEach((qid) => {
        if (seenInTest.has(qid)) bpIssues.push(`Duplicate question ID inside test: ${qid}`);
        seenInTest.add(qid);
        const q = questionIndexMap.get(qid);
        if (!q) bpIssues.push(`Missing question ID: ${qid}`);
        else if (typeof q.correctIndex !== 'number') bpIssues.push(`Missing answer key on ${qid}`);
      });
    });

    if (bp?.examId && bp?.isFullLength && examPatternsMap.has(bp.examId)) {
      const pat = examPatternsMap.get(bp.examId);
      if (pat.totalQuestions && totalQs !== pat.totalQuestions) {
        bpIssues.push(`Full-length question count ${totalQs} does not match exam pattern (${pat.totalQuestions})`);
      }
    }

    if (bp?.reviewStatus === 'published' && (bp.sections || []).some((s) => (s.questionIds || []).some((id) => {
      const q = questionIndexMap.get(id);
      return q && !['approved', 'published'].includes(q.reviewStatus);
    }))) {
      bpIssues.push('Published blueprint references unapproved question(s)');
    }

    if (bpIssues.length) {
      issues.push({ slug, errors: bpIssues });
    } else {
      validCount += 1;
    }
  });

  return { totalBlueprints: blueprints.length, validBlueprints: validCount, issues };
}

export function auditOriginLabel(origin) {
  return ALLOWED_ORIGINS.includes(origin);
}
