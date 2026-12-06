/**
 * Strict schema validation, duplicate detection, XSS payload rejection, and V2/Legacy/CSV import parsing.
 */
import { DIFFICULTIES, ORIGINS, REVIEW_STATUSES, SCHEMA_VERSION } from '../config.js';

export const ALLOWED_POOLS = Object.freeze([
  'quant',
  'reasoning',
  'ga',
  'english',
  'science',
  'home_science',
]);

const EXECUTABLE_MARKUP_RE = /<\s*script\b|<\s*iframe\b|<\s*object\b|<\s*embed\b|on[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html/i;
const VALID_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,63}$/;

export function hasExecutableMarkup(value) {
  if (typeof value !== 'string') return false;
  return EXECUTABLE_MARKUP_RE.test(value);
}

export function sanitizeHttpUrl(url) {
  if (url === null || url === undefined || String(url).trim() === '') return null;
  const trimmed = String(url).trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function trimClean(val, maxLen = 4000) {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, maxLen);
}

export function stableHashHex(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return combined.toString(16).padStart(12, '0');
}

export function computeQuestionFingerprint(q) {
  const pool = String(q.subjectPool || '').toLowerCase();
  const stem = (q.question_en || q.question_hi || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const opts = (Array.isArray(q.options_en) && q.options_en.length === 4 ? q.options_en : q.options_hi || [])
    .map((o) => String(o || '').toLowerCase().replace(/\s+/g, ' ').trim())
    .join('|');
  return `${pool}::${stem}::${opts}`;
}

function validateOptionsArray(arr, langLabel, rejectExecutable) {
  if (!Array.isArray(arr) || arr.length !== 4) {
    return { ok: false, error: `options_${langLabel} must contain exactly 4 options` };
  }
  const cleaned = arr.map((o) => trimClean(o, 1000));
  if (cleaned.some((o) => o.length === 0)) {
    return { ok: false, error: `options_${langLabel} contains empty option(s)` };
  }
  if (rejectExecutable && cleaned.some((o) => hasExecutableMarkup(o))) {
    return { ok: false, error: `options_${langLabel} contains disallowed executable markup` };
  }
  const unique = new Set(cleaned.map((o) => o.toLowerCase()));
  if (unique.size !== 4) {
    return { ok: false, error: `options_${langLabel} must have 4 unique options` };
  }
  return { ok: true, options: cleaned };
}

/**
 * Validates and normalizes a single question record into canonical V2 shape.
 */
export function validateQuestion(raw, options = {}) {
  const {
    defaultPool = null,
    defaultOrigin = 'original_practice',
    defaultReviewStatus = 'pending_review',
    rejectExecutable = true,
    poolResolver = null,
  } = options;

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Question row must be an object'] };
  }

  const errors = [];

  // Resolve subjectPool
  let subjectPool = trimClean(raw.subjectPool || raw.subject || defaultPool || '', 64).toLowerCase();
  if (poolResolver) {
    subjectPool = poolResolver(subjectPool) || subjectPool;
  }
  if (!subjectPool || !ALLOWED_POOLS.includes(subjectPool)) {
    errors.push(`Invalid or missing subjectPool "${subjectPool || ''}"`);
  }

  // Question stems
  const question_en = trimClean(raw.question_en ?? raw.question ?? '', 4000);
  const question_hi = trimClean(raw.question_hi ?? '', 4000);
  if (!question_en && !question_hi) {
    errors.push('At least one of question_en or question_hi is required');
  }
  if (rejectExecutable && (hasExecutableMarkup(question_en) || hasExecutableMarkup(question_hi))) {
    errors.push('Question text contains disallowed executable script/markup');
  }

  // Options per provided language
  let options_en = [];
  let options_hi = [];
  const hasEnOptions = Array.isArray(raw.options_en) && raw.options_en.length > 0;
  const hasHiOptions = Array.isArray(raw.options_hi) && raw.options_hi.length > 0;
  const hasLegacyOptions = Array.isArray(raw.options) && raw.options.length > 0;

  if (hasEnOptions) {
    const res = validateOptionsArray(raw.options_en, 'en', rejectExecutable);
    if (!res.ok) errors.push(res.error);
    else options_en = res.options;
  } else if (hasLegacyOptions && question_en) {
    const res = validateOptionsArray(raw.options, 'en', rejectExecutable);
    if (!res.ok) errors.push(res.error);
    else options_en = res.options;
  }

  if (hasHiOptions) {
    const res = validateOptionsArray(raw.options_hi, 'hi', rejectExecutable);
    if (!res.ok) errors.push(res.error);
    else options_hi = res.options;
  }

  if (options_en.length !== 4 && options_hi.length !== 4) {
    errors.push('Valid 4-option array required in options_en and/or options_hi');
  }

  // Ensure both stem & options exist if one language is partial fallback
  if (question_en && options_en.length !== 4 && options_hi.length === 4) {
    options_en = [...options_hi];
  }
  if (question_hi && options_hi.length !== 4 && options_en.length === 4) {
    options_hi = [...options_en];
  }

  // Validate integer correctIndex 0..3
  const rawIdx = raw.correctIndex ?? raw.answerIndex ?? raw.answer;
  if (typeof rawIdx !== 'number' || !Number.isInteger(rawIdx) || rawIdx < 0 || rawIdx > 3) {
    errors.push(`correctIndex must be an integer 0-3 (received: ${JSON.stringify(rawIdx)})`);
  }

  // Validate explanations
  const explanation_en = trimClean(raw.explanation_en ?? raw.explanation ?? '', 4000);
  const explanation_hi = trimClean(raw.explanation_hi ?? '', 4000);
  if (rejectExecutable && (hasExecutableMarkup(explanation_en) || hasExecutableMarkup(explanation_hi))) {
    errors.push('Explanation contains disallowed executable script/markup');
  }

  // Metadata enums
  const difficulty = trimClean(raw.difficulty || 'medium', 24).toLowerCase();
  if (!DIFFICULTIES.includes(difficulty)) {
    errors.push(`Invalid difficulty "${difficulty}"`);
  }

  const origin = trimClean(raw.origin || defaultOrigin, 40).toLowerCase();
  if (!ORIGINS.includes(origin)) {
    errors.push(`Invalid origin "${origin}"`);
  }

  const reviewStatus = trimClean(raw.reviewStatus || defaultReviewStatus, 40).toLowerCase();
  if (!REVIEW_STATUSES.includes(reviewStatus)) {
    errors.push(`Invalid reviewStatus "${reviewStatus}"`);
  }

  // Source URL validation if non-empty
  let sourceUrl = null;
  if (raw.sourceUrl !== null && raw.sourceUrl !== undefined && String(raw.sourceUrl).trim() !== '') {
    sourceUrl = sanitizeHttpUrl(raw.sourceUrl);
    if (!sourceUrl) {
      errors.push('sourceUrl must be a valid http:// or https:// URL');
    }
  }

  let attachmentUrl = null;
  if (raw.attachmentUrl !== null && raw.attachmentUrl !== undefined && String(raw.attachmentUrl).trim() !== '') {
    attachmentUrl = sanitizeHttpUrl(raw.attachmentUrl);
    if (!attachmentUrl) {
      errors.push('attachmentUrl must be a valid http:// or https:// URL');
    }
  }

  // Canonical ID
  let id = raw.id !== undefined && raw.id !== null ? trimClean(raw.id, 64) : '';
  if (id && !VALID_ID_RE.test(id)) {
    errors.push(`Invalid ID format "${id}"`);
  }
  if (!id) {
    const fp = `${subjectPool}:${question_en || question_hi}:${(options_en.length ? options_en : options_hi).join('|')}`;
    id = `IMP-${stableHashHex(fp).slice(0, 10).toUpperCase()}`;
  }

  const topic = trimClean(raw.topic || 'general', 80).toLowerCase().replace(/\s+/g, '_') || 'general';
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => trimClean(t, 40)).filter(Boolean).slice(0, 12)
    : typeof raw.tags === 'string'
      ? raw.tags.split(',').map((t) => trimClean(t, 40)).filter(Boolean).slice(0, 12)
      : [topic];

  const version = Number.isInteger(raw.version) && raw.version > 0 ? raw.version : 1;

  if (errors.length > 0) {
    return { ok: false, errors, rawId: id || null };
  }

  const normalized = {
    id,
    subjectPool,
    topic,
    difficulty,
    questionType: 'mcq_single',
    question_en,
    question_hi,
    options_en,
    options_hi,
    correctIndex: rawIdx,
    explanation_en,
    explanation_hi,
    origin,
    sourceTitle: raw.sourceTitle ? trimClean(raw.sourceTitle, 240) : null,
    sourceUrl,
    attachmentUrl,
    currentAffairsExpiresAt: raw.currentAffairsExpiresAt || null,
    factCheckedAt: raw.factCheckedAt || null,
    reviewStatus,
    tags,
    version,
    schemaVersion: SCHEMA_VERSION,
    editHistory: Array.isArray(raw.editHistory) ? raw.editHistory : [],
    updatedAt: raw.updatedAt || Date.now(),
  };

  return { ok: true, question: normalized };
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, embedded commas, and newlines.
 */
export function parseCsvText(csvText) {
  const text = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    const parseOpts = (prefix) => [
      obj[`${prefix}_a`] ?? obj[`option_a_${prefix}`] ?? '',
      obj[`${prefix}_b`] ?? obj[`option_b_${prefix}`] ?? '',
      obj[`${prefix}_c`] ?? obj[`option_c_${prefix}`] ?? '',
      obj[`${prefix}_d`] ?? obj[`option_d_${prefix}`] ?? '',
    ];
    const parsedCorrect = Number(obj.correctIndex);
    return {
      id: obj.id || undefined,
      subjectPool: obj.subjectPool || undefined,
      topic: obj.topic || 'general',
      difficulty: obj.difficulty || 'medium',
      question_en: obj.question_en || '',
      question_hi: obj.question_hi || '',
      options_en: parseOpts('en').some(Boolean) ? parseOpts('en') : undefined,
      options_hi: parseOpts('hi').some(Boolean) ? parseOpts('hi') : undefined,
      correctIndex: Number.isNaN(parsedCorrect) || obj.correctIndex.trim() === '' ? obj.correctIndex : parsedCorrect,
      explanation_en: obj.explanation_en || '',
      explanation_hi: obj.explanation_hi || '',
      origin: obj.origin || 'original_practice',
      reviewStatus: obj.reviewStatus || 'pending_review',
      sourceTitle: obj.sourceTitle || null,
      sourceUrl: obj.sourceUrl || null,
      tags: obj.tags || '',
    };
  });
}

/**
 * Dry-run parses and validates V2 bundles, legacy subject arrays, or CSV rows against existing bank.
 */
export function previewImportBatch(rawPayload, existingQuestions = [], importContext = {}) {
  const {
    targetPool = null,
    formatHint = 'auto', // 'auto' | 'v2_bundle' | 'legacy_array' | 'csv'
    poolResolver = null,
    defaultReviewStatus = 'pending_review',
    maxRows = 2000,
  } = importContext;

  let rows = [];
  let formatDetected = formatHint;
  let blueprints = [];

  if (typeof rawPayload === 'string') {
    const trimmed = rawPayload.trim();
    if (!trimmed) {
      return { ok: false, fatalError: 'Empty import input', validQuestions: [], duplicates: [], errors: [], blueprints: [] };
    }
    if (formatHint === 'csv' || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
      formatDetected = 'csv';
      rows = parseCsvText(trimmed);
    } else {
      try {
        rawPayload = JSON.parse(trimmed);
      } catch (err) {
        return { ok: false, fatalError: `Invalid JSON: ${err.message}`, validQuestions: [], duplicates: [], errors: [], blueprints: [] };
      }
    }
  }

  if (typeof rawPayload === 'object' && rawPayload !== null) {
    if (Array.isArray(rawPayload)) {
      const looksLegacy = rawPayload.length > 0 && !rawPayload[0].subjectPool && !rawPayload[0].id;
      formatDetected = looksLegacy ? 'legacy_array' : 'v2_array';
      rows = rawPayload;
    } else if (Array.isArray(rawPayload.questions)) {
      formatDetected = 'v2_bundle';
      rows = rawPayload.questions;
      if (Array.isArray(rawPayload.blueprints)) blueprints = rawPayload.blueprints;
      if (Array.isArray(rawPayload.tests)) blueprints = rawPayload.tests;
    } else if (Array.isArray(rawPayload.tests)) {
      formatDetected = 'blueprints_only';
      blueprints = rawPayload.tests;
    } else {
      return { ok: false, fatalError: 'Unrecognized import structure. Expected V2 bundle, question array, or CSV.', validQuestions: [], duplicates: [], errors: [], blueprints: [] };
    }
  }

  if (rows.length > maxRows) {
    return { ok: false, fatalError: `Import exceeds max batch limit of ${maxRows} rows`, validQuestions: [], duplicates: [], errors: [], blueprints: [] };
  }

  const existingIds = new Set(existingQuestions.map((q) => q.id));
  const existingFps = new Set(existingQuestions.map((q) => computeQuestionFingerprint(q)));
  const batchIds = new Set();
  const batchFps = new Set();

  const validQuestions = [];
  const duplicates = [];
  const errors = [];

  rows.forEach((row, index) => {
    const rowNum = index + 1;
    const isLegacy = formatDetected === 'legacy_array' || (!row.subjectPool && targetPool);
    const res = validateQuestion(row, {
      defaultPool: targetPool,
      defaultOrigin: isLegacy ? 'legacy_import' : 'original_practice',
      defaultReviewStatus,
      rejectExecutable: true,
      poolResolver,
    });

    if (!res.ok) {
      errors.push({ row: rowNum, id: res.rawId || null, reasons: res.errors });
      return;
    }

    const q = res.question;
    const fp = computeQuestionFingerprint(q);
    if (existingIds.has(q.id) || batchIds.has(q.id)) {
      duplicates.push({ row: rowNum, id: q.id, reason: `Duplicate ID "${q.id}"` });
      return;
    }
    if (existingFps.has(fp) || batchFps.has(fp)) {
      duplicates.push({ row: rowNum, id: q.id, reason: 'Duplicate question stem & options' });
      return;
    }

    batchIds.add(q.id);
    batchFps.add(fp);
    validQuestions.push(q);
  });

  return {
    ok: true,
    formatDetected,
    totalRows: rows.length,
    validQuestions,
    duplicates,
    errors,
    blueprints,
  };
}
