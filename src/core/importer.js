/**
 * Strict Question Validator & Importer (V2 bundle JSON, Legacy flat JSON, CSV).
 * - Rejects fractional correctIndex, blank/duplicate options, unsafe URLs
 * - Detects duplicate IDs and duplicate question stems
 * - Keeps idempotency on repeated imports and supports preview + per-row errors
 */

import { cleanText, containsUnsafeMarkup, isSafeHttpUrl, normalizeStemKey } from './sanitize.js';
import { SUBJECT_POOLS } from './catalog.js';

export const ALLOWED_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
export const ALLOWED_REVIEW_STATUSES = new Set(['draft', 'pending_review', 'published', 'archived']);
export const ALLOWED_ORIGINS = new Set(['original_practice', 'starter_demo', 'user_authored', 'verified_pyq']);
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;

export function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  const text = String(csvText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);

  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one data row.');
  }

  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] !== undefined ? cols[idx] : '';
    });
    // Normalize flat CSV option columns if provided
    if (!obj.options_en && (obj.opt_en_0 || obj.option_en_a || obj.opt_en_1)) {
      obj.options_en = [
        obj.opt_en_0 ?? obj.option_en_a ?? obj.opt_en_1 ?? '',
        obj.opt_en_1 ?? obj.option_en_b ?? obj.opt_en_2 ?? '',
        obj.opt_en_2 ?? obj.option_en_c ?? obj.opt_en_3 ?? '',
        obj.opt_en_3 ?? obj.option_en_d ?? obj.opt_en_4 ?? ''
      ];
    }
    if (!obj.options_hi && (obj.opt_hi_0 || obj.option_hi_a || obj.opt_hi_1)) {
      obj.options_hi = [
        obj.opt_hi_0 ?? obj.option_hi_a ?? obj.opt_hi_1 ?? '',
        obj.opt_hi_1 ?? obj.option_hi_b ?? obj.opt_hi_2 ?? '',
        obj.opt_hi_2 ?? obj.option_hi_c ?? obj.opt_hi_3 ?? '',
        obj.opt_hi_3 ?? obj.option_hi_d ?? obj.opt_hi_4 ?? ''
      ];
    }
    if (typeof obj.correctIndex === 'string' && obj.correctIndex.trim() !== '') {
      const n = Number(obj.correctIndex);
      obj.correctIndex = Number.isNaN(n) ? obj.correctIndex : n;
    }
    if (typeof obj.tags === 'string') {
      obj.tags = obj.tags.split('|').map((t) => t.trim()).filter(Boolean);
    }
    return obj;
  });
}

export function validateQuestionRecord(raw, { defaultSubjectPool = null, rowIndex = 0, existingTimestamp = null } = {}) {
  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: [`Row ${rowIndex + 1}: Record must be an object.`], warnings: [], record: null };
  }

  const questionEn = cleanText(raw.question_en);
  const questionHi = cleanText(raw.question_hi);
  if (!questionEn) errors.push('question_en must be a non-empty string.');
  if (!questionHi) errors.push('question_hi must be a non-empty string.');

  if (!Array.isArray(raw.options_en) || raw.options_en.length !== 4) {
    errors.push('options_en must be an array of exactly 4 strings.');
  }
  if (!Array.isArray(raw.options_hi) || raw.options_hi.length !== 4) {
    errors.push('options_hi must be an array of exactly 4 strings.');
  }

  const optionsEn = Array.isArray(raw.options_en) ? raw.options_en.map(cleanText) : [];
  const optionsHi = Array.isArray(raw.options_hi) ? raw.options_hi.map(cleanText) : [];

  if (optionsEn.length === 4) {
    if (optionsEn.some((o) => !o)) errors.push('options_en contains blank options.');
    if (new Set(optionsEn.map((o) => o.toLowerCase())).size !== 4) {
      errors.push('options_en must contain 4 unique options.');
    }
  }
  if (optionsHi.length === 4) {
    if (optionsHi.some((o) => !o)) errors.push('options_hi contains blank options.');
    if (new Set(optionsHi.map((o) => o.toLowerCase())).size !== 4) {
      errors.push('options_hi must contain 4 unique options.');
    }
  }

  // Strictly integer 0..3 (reject floats like 1.5, strings, NaN, out-of-range)
  if (typeof raw.correctIndex !== 'number' || !Number.isInteger(raw.correctIndex) || raw.correctIndex < 0 || raw.correctIndex > 3) {
    errors.push('correctIndex must be an integer between 0 and 3.');
  }

  const subjectPool = cleanText(raw.subjectPool || defaultSubjectPool);
  if (!subjectPool || !SUBJECT_POOLS[subjectPool]) {
    errors.push(`Invalid or missing subjectPool ("${subjectPool}"). Allowed: ${Object.keys(SUBJECT_POOLS).join(', ')}.`);
  }

  const difficulty = raw.difficulty ? cleanText(raw.difficulty) : 'medium';
  if (!ALLOWED_DIFFICULTIES.has(difficulty)) {
    errors.push(`Invalid difficulty "${difficulty}".`);
  }

  const reviewStatus = raw.reviewStatus ? cleanText(raw.reviewStatus) : 'pending_review';
  if (!ALLOWED_REVIEW_STATUSES.has(reviewStatus)) {
    errors.push(`Invalid reviewStatus "${reviewStatus}".`);
  }

  const origin = raw.origin ? cleanText(raw.origin) : 'original_practice';
  if (!ALLOWED_ORIGINS.has(origin)) {
    errors.push(`Invalid origin "${origin}".`);
  }

  if (raw.sourceUrl !== undefined && raw.sourceUrl !== null && raw.sourceUrl !== '' && !isSafeHttpUrl(raw.sourceUrl)) {
    errors.push('sourceUrl must use http:// or https://.');
  }

  if (raw.id !== undefined && raw.id !== null) {
    const idStr = cleanText(raw.id);
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(idStr)) {
      errors.push('id must be 2–80 alphanumeric, underscore, or hyphen characters.');
    }
  }

  // Flag potentially dangerous HTML/script payloads cleanly as safe plain-text warning
  const textFields = [questionEn, questionHi, ...optionsEn, ...optionsHi, raw.explanation_en, raw.explanation_hi];
  if (textFields.some(containsUnsafeMarkup)) {
    warnings.push('Markup-like syntax detected; will be rendered strictly as escaped plain text.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, record: null };
  }

  const nowIso = existingTimestamp || new Date().toISOString();
  const id = raw.id ? cleanText(raw.id) : `MS-IMP-${normalizeStemKey(questionEn).slice(0, 16).replace(/\s+/g, '_')}-${rowIndex + 1}`;

  const record = {
    id,
    subjectPool,
    topic: cleanText(raw.topic) || 'general',
    difficulty,
    type: 'single_mcq',
    question_en: questionEn,
    question_hi: questionHi,
    options_en: optionsEn,
    options_hi: optionsHi,
    correctIndex: raw.correctIndex,
    explanation_en: raw.explanation_en ? cleanText(raw.explanation_en) : null,
    explanation_hi: raw.explanation_hi ? cleanText(raw.explanation_hi) : null,
    origin,
    sourceTitle: raw.sourceTitle ? cleanText(raw.sourceTitle) : null,
    sourceUrl: raw.sourceUrl ? cleanText(raw.sourceUrl) : null,
    reviewStatus,
    tags: Array.isArray(raw.tags) ? raw.tags.map(cleanText).filter(Boolean) : [],
    version: Number.isInteger(raw.version) && raw.version >= 1 ? raw.version : 1,
    currentAffairsExpiresAt: raw.currentAffairsExpiresAt || null,
    factCheckedAt: raw.factCheckedAt || null,
    deletedAt: null,
    history: Array.isArray(raw.history) ? raw.history : [],
    createdAt: raw.createdAt || nowIso,
    updatedAt: nowIso
  };

  return { valid: true, errors: [], warnings, record };
}

/**
 * Analyzes an import payload (V2 bundle object, legacy flat array, or CSV string)
 * against the existing repository questions without mutating anything yet.
 */
export function previewQuestionImport({
  rawText,
  format = 'auto', // 'auto' | 'json' | 'csv'
  defaultSubjectPool = null,
  existingQuestions = []
}) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    throw new Error('Import input is empty.');
  }
  if (rawText.length > MAX_IMPORT_BYTES) {
    throw new Error(`Import payload exceeds ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB limit.`);
  }

  let detectedFormat = format;
  if (detectedFormat === 'auto') {
    const trimmed = rawText.trim();
    detectedFormat = trimmed.startsWith('{') || trimmed.startsWith('[') ? 'json' : 'csv';
  }

  let rawItems = [];
  let sourceKind = detectedFormat;
  let schemaVersion = 1;

  if (detectedFormat === 'json') {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      throw new Error(`Invalid JSON syntax: ${err.message}`);
    }

    if (Array.isArray(parsed)) {
      rawItems = parsed;
      sourceKind = 'legacy_array';
    } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.questions)) {
      if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== 2) {
        throw new Error(`Unsupported schemaVersion: ${parsed.schemaVersion}`);
      }
      schemaVersion = parsed.schemaVersion || 2;
      rawItems = parsed.questions;
      sourceKind = 'v2_bundle';
    } else {
      throw new Error('JSON must be either an array of questions or a V2 bundle object with a "questions" array.');
    }
  } else {
    rawItems = parseCsvRows(rawText);
    sourceKind = 'csv';
    schemaVersion = 2;
  }

  if (rawItems.length === 0) {
    throw new Error('Import file contains zero questions.');
  }
  if (rawItems.length > MAX_IMPORT_ROWS) {
    throw new Error(`Import exceeds maximum ${MAX_IMPORT_ROWS} rows per batch.`);
  }

  const existingById = new Map(existingQuestions.map((q) => [q.id, q]));
  const fingerprintOf = (q) =>
    `${q.subjectPool}::${normalizeStemKey(q.question_en)}::${(q.options_en || []).map(normalizeStemKey).sort().join('|')}`;

  const existingStemMap = new Map(
    existingQuestions.map((q) => [fingerprintOf(q), q.id])
  );
  const batchIds = new Set();
  const batchStems = new Set();

  const validRecords = [];
  const skippedDuplicates = [];
  const rowErrors = [];
  const warnings = [];

  if (sourceKind === 'legacy_array' && defaultSubjectPool === 'hindi_english_gd') {
    warnings.push('Caution: SSC GD Hindi/English section requires separately reviewed bilingual/language-specific items; do not import general English sets blindly.');
  }

  rawItems.forEach((item, idx) => {
    const res = validateQuestionRecord(item, {
      defaultSubjectPool,
      rowIndex: idx
    });

    if (!res.valid) {
      rowErrors.push({ row: idx + 1, errors: res.errors });
      return;
    }

    if (res.warnings.length > 0) {
      warnings.push(`Row ${idx + 1} (${res.record.id}): ${res.warnings.join(' ')}`);
    }

    const rec = res.record;
    const stemKey = fingerprintOf(rec);

    // Idempotent duplicate check (existing ID, existing stem in same pool, or duplicate within batch)
    if (existingById.has(rec.id)) {
      skippedDuplicates.push({ row: idx + 1, id: rec.id, reason: 'Already exists with same canonical ID (idempotent skip)' });
      return;
    }
    if (existingStemMap.has(stemKey)) {
      skippedDuplicates.push({
        row: idx + 1,
        id: rec.id,
        existingId: existingStemMap.get(stemKey),
        reason: 'Matches an existing question stem in the same subject pool'
      });
      return;
    }
    if (batchIds.has(rec.id) || batchStems.has(stemKey)) {
      skippedDuplicates.push({ row: idx + 1, id: rec.id, reason: 'Duplicate within uploaded batch' });
      return;
    }

    batchIds.add(rec.id);
    batchStems.add(stemKey);
    validRecords.push(rec);
  });

  return {
    sourceKind,
    schemaVersion,
    totalRows: rawItems.length,
    validRecords,
    skippedDuplicates,
    rowErrors,
    warnings
  };
}
