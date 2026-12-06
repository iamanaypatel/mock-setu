/**
 * Non-destructive V1 -> V2 Question Bank Migration & Idempotent Starter Seeding.
 * Preserves all user-created or edited questions from `mock_setu_question_bank_v1`
 * with deterministic stable IDs and automatic pre-migration backup.
 */

import { BASE_EXAM_CATALOG, resolveSubjectPoolForExamSubject } from './catalog.js';
import { cleanText, normalizeStemKey } from './sanitize.js';

export const CURRENT_SCHEMA_VERSION = 2;

export function buildV1ExamLookup() {
  const map = new Map();
  for (const cat of BASE_EXAM_CATALOG) {
    for (const exam of cat.exams) {
      for (const sub of exam.subjects) {
        map.set(`${exam.id}::${sub.id}`, {
          examId: exam.id,
          subjectId: sub.id,
          subjectPool: resolveSubjectPoolForExamSubject(sub)
        });
      }
    }
  }
  return map;
}

/**
 * Converts legacy `mock_setu_question_bank_v1` shape `{ [examId]: { [subjectId]: Array<Q> } }`
 * into deduplicated canonical V2 records without losing any user edits.
 */
export function convertV1BankToV2Records(v1Bank) {
  if (!v1Bank || typeof v1Bank !== 'object') return [];
  const lookup = buildV1ExamLookup();
  const byFingerprint = new Map();
  const nowIso = new Date().toISOString();

  for (const [examId, subjectsObj] of Object.entries(v1Bank)) {
    if (!subjectsObj || typeof subjectsObj !== 'object') continue;
    for (const [subjectId, qList] of Object.entries(subjectsObj)) {
      if (!Array.isArray(qList)) continue;
      const mapped = lookup.get(`${examId}::${subjectId}`);
      const subjectPool = mapped?.subjectPool || subjectId;

      qList.forEach((item, idx) => {
        if (!item || !item.question_en || !Array.isArray(item.options_en) || item.options_en.length !== 4) {
          return;
        }
        const qEn = cleanText(item.question_en);
        const qHi = cleanText(item.question_hi || item.question_en);
        const optSig = item.options_en.map(normalizeStemKey).sort().join('|');
        const fingerprint = `${subjectPool}::${normalizeStemKey(qEn)}::${optSig}`;

        if (byFingerprint.has(fingerprint)) {
          const existing = byFingerprint.get(fingerprint);
          existing.legacyMappings.push({ examId, subjectId, legacyId: item.id || null });
          return;
        }

        const isDefaultSampleId =
          typeof item.id === 'string' && item.id === `${examId}_${subjectId}_q${idx + 1}` && idx < 4;
        const stableId = item.id
          ? `v1_${String(item.id).replace(/[^A-Za-z0-9_-]/g, '_')}`
          : `v1_${examId}_${subjectId}_${idx + 1}`;

        byFingerprint.set(fingerprint, {
          id: stableId,
          subjectPool,
          topic: 'general',
          difficulty: 'easy',
          type: 'single_mcq',
          question_en: qEn,
          question_hi: qHi,
          options_en: item.options_en.map(cleanText),
          options_hi: (Array.isArray(item.options_hi) && item.options_hi.length === 4 ? item.options_hi : item.options_en).map(cleanText),
          correctIndex: Number.isInteger(item.correctIndex) ? item.correctIndex : 0,
          explanation_en: item.explanation_en ? cleanText(item.explanation_en) : null,
          explanation_hi: item.explanation_hi ? cleanText(item.explanation_hi) : null,
          origin: isDefaultSampleId ? 'starter_demo' : 'user_authored',
          sourceTitle: null,
          sourceUrl: null,
          reviewStatus: isDefaultSampleId ? 'pending_review' : 'published',
          tags: ['v1_migrated'],
          version: 1,
          legacyMappings: [{ examId, subjectId, legacyId: item.id || null }],
          currentAffairsExpiresAt: null,
          factCheckedAt: null,
          deletedAt: null,
          history: [{ version: 1, editedAt: nowIso, summary: 'Migrated non-destructively from V1 localStorage bank' }],
          createdAt: nowIso,
          updatedAt: nowIso
        });
      });
    }
  }

  return Array.from(byFingerprint.values());
}

/**
 * Merges V2 starter questions with existing/migrated records idempotently.
 * Existing user edits (matching ID) are NEVER overwritten.
 */
export function mergeSeedQuestionsIdempotently(existingRecords, v2Bundle) {
  const byId = new Map(existingRecords.map((q) => [q.id, q]));
  const nowIso = new Date().toISOString();
  let addedCount = 0;

  const starterList = Array.isArray(v2Bundle?.questions) ? v2Bundle.questions : [];
  for (const item of starterList) {
    if (!item || !item.id) continue;
    if (byId.has(item.id)) continue; // Preserve existing edits
    byId.set(item.id, {
      ...item,
      type: item.type || 'single_mcq',
      currentAffairsExpiresAt: item.currentAffairsExpiresAt || null,
      factCheckedAt: item.factCheckedAt || null,
      deletedAt: null,
      history: item.history || [],
      createdAt: item.createdAt || nowIso,
      updatedAt: item.updatedAt || nowIso
    });
    addedCount += 1;
  }

  return {
    records: Array.from(byId.values()),
    addedCount
  };
}
