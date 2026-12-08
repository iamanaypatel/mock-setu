/**
 * Client-side schema validation, XSS sanitization checks, deduplication, and CSV/JSON import dry-run.
 */
export const ALLOWED_POOLS = Object.freeze([
  'quant',
  'reasoning',
  'ga',
  'science',
  'english',
  'hindi',
  'computer',
  'home_science',
  'teaching',
]);
export const ALLOWED_DIFFICULTIES = Object.freeze(['foundation', 'easy', 'medium', 'moderate', 'hard', 'advanced']);
export const ALLOWED_ORIGINS = Object.freeze([
  'original_practice',
  'verified_pyq',
  'authorized_pyq_resource',
  'pyq_pattern_original',
  'unverified_submission',
  'user_authored',
  'legacy_migrated',
]);
export const ALLOWED_REVIEW_STATUSES = Object.freeze(['draft', 'pending_review', 'in_review', 'approved', 'published', 'archived']);
const PLACEHOLDER_EXPLANATION_RE = /^\s*(option\s*[a-d0-3]\s*is\s*correct(\s*because\s*it\s*is\s*correct)?\.?|correct\s*answer\.?|tbd|todo|n\/a)\s*$/i;

const EXECUTABLE_MARKUP_RE = /<\s*script\b|<\s*iframe\b|<\s*object\b|<\s*embed\b|(?:^|[\s<"'/])on[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html/i;
const VALID_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,63}$/;

export function hasExecutableMarkup(value) {
  return typeof value === 'string' && EXECUTABLE_MARKUP_RE.test(value);
}

export function sanitizeHttpUrl(url) {
  if (url === null || url === undefined || String(url).trim() === '') return null;
  try {
    const u = new URL(String(url).trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export function computeQuestionFingerprint(q) {
  const pool = String(q.subjectPool || '').toLowerCase();
  const stem = (q.question_en || q.question_hi || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const opts = (Array.isArray(q.options_en) && q.options_en.length === 4 ? q.options_en : q.options_hi || [])
    .map((o) => String(o || '').toLowerCase().replace(/\s+/g, ' ').trim())
    .join('|');
  return `${pool}::${stem}::${opts}`;
}

export function validateQuestionInput(raw, { defaultPool = null, defaultOrigin = 'original_practice' } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Row must be a JSON object'] };
  }
  const errors = [];
  const subjectPool = String(raw.subjectPool || raw.subject || defaultPool || '').trim().toLowerCase();
  if (!ALLOWED_POOLS.includes(subjectPool)) {
    errors.push(`Invalid subjectPool "${subjectPool}"`);
  }

  const question_en = String(raw.question_en ?? raw.question ?? '').trim();
  const question_hi = String(raw.question_hi ?? '').trim();
  if (!question_en && !question_hi) errors.push('question_en or question_hi is required');
  if (hasExecutableMarkup(question_en) || hasExecutableMarkup(question_hi)) {
    errors.push('Executable markup rejected in question text');
  }

  const cleanOpts = (arr, label) => {
    if (!Array.isArray(arr) || arr.length !== 4) {
      errors.push(`options_${label} must have 4 items`);
      return [];
    }
    const trimmed = arr.map((x) => String(x ?? '').trim());
    if (trimmed.some((x) => !x)) errors.push(`options_${label} contains empty option`);
    if (trimmed.some((x) => hasExecutableMarkup(x))) errors.push(`Executable markup rejected in options_${label}`);
    if (new Set(trimmed.map((x) => x.toLowerCase())).size !== 4) errors.push(`options_${label} must have 4 unique items`);
    return trimmed;
  };

  let options_en = Array.isArray(raw.options_en) && raw.options_en.length ? cleanOpts(raw.options_en, 'en') : [];
  let options_hi = Array.isArray(raw.options_hi) && raw.options_hi.length ? cleanOpts(raw.options_hi, 'hi') : [];
  if (options_en.length !== 4 && options_hi.length !== 4) {
    errors.push('At least one complete 4-option array required');
  }
  if (options_en.length !== 4 && options_hi.length === 4) options_en = [...options_hi];
  if (options_hi.length !== 4 && options_en.length === 4) options_hi = [...options_en];

  const correctIndex = raw.correctIndex;
  if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    errors.push(`correctIndex must be integer 0-3 (got ${JSON.stringify(correctIndex)})`);
  }

  const explanation_en = String(raw.explanation_en ?? '').trim();
  const explanation_hi = String(raw.explanation_hi ?? '').trim();
  if (hasExecutableMarkup(explanation_en) || hasExecutableMarkup(explanation_hi)) {
    errors.push('Executable markup rejected in explanations');
  }
  if (PLACEHOLDER_EXPLANATION_RE.test(explanation_en) || PLACEHOLDER_EXPLANATION_RE.test(explanation_hi)) {
    errors.push('Placeholder explanation rejected; provide substantive reasoning');
  }

  const difficulty = String(raw.difficulty || 'medium').trim().toLowerCase();
  if (!ALLOWED_DIFFICULTIES.includes(difficulty)) errors.push(`Invalid difficulty "${difficulty}"`);

  const origin = String(raw.origin || defaultOrigin).trim().toLowerCase();
  if (!ALLOWED_ORIGINS.includes(origin)) errors.push(`Invalid origin "${origin}"`);

  const reviewStatus = String(raw.reviewStatus || 'pending_review').trim().toLowerCase();
  if (!ALLOWED_REVIEW_STATUSES.includes(reviewStatus)) errors.push(`Invalid reviewStatus "${reviewStatus}"`);

  const sourceUrl = raw.sourceUrl ? sanitizeHttpUrl(raw.sourceUrl) : null;
  if (raw.sourceUrl && !sourceUrl) errors.push('Invalid sourceUrl (http/https only)');

  const mediaUrl = raw.mediaUrl ? sanitizeHttpUrl(raw.mediaUrl) : null;
  if (raw.mediaUrl && !mediaUrl) errors.push('Invalid mediaUrl (http/https only)');

  const passage_en = String(raw.passage_en ?? '').trim();
  const passage_hi = String(raw.passage_hi ?? '').trim();
  if (hasExecutableMarkup(passage_en) || hasExecutableMarkup(passage_hi)) {
    errors.push('Executable markup rejected in passage');
  }

  const id = String(raw.id || '').trim();
  if (!id || !VALID_ID_RE.test(id)) errors.push('Valid canonical id required');

  const subtopic = String(raw.subtopic || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (hasExecutableMarkup(subtopic)) errors.push('Executable markup rejected in subtopic');

  if (errors.length) return { ok: false, errors, rawId: id || null };

  return {
    ok: true,
    question: {
      id,
      subjectPool,
      topic: String(raw.topic || 'general').trim().toLowerCase().replace(/\s+/g, '_') || 'general',
      subtopic,
      difficulty,
      question_en: question_en || question_hi,
      question_hi: question_hi || question_en,
      passage_en,
      passage_hi,
      mediaUrl,
      options_en,
      options_hi,
      correctIndex,
      explanation_en,
      explanation_hi,
      origin,
      sourceTitle: raw.sourceTitle ? String(raw.sourceTitle).trim() : null,
      sourceUrl,
      reviewStatus,
      tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      examCompatibility: Array.isArray(raw.examCompatibility) ? raw.examCompatibility.map((e) => String(e).trim()).filter(Boolean) : [],
      pyqExamId: raw.pyqExamId ? String(raw.pyqExamId).trim() : null,
      pyqYear: Number.isInteger(Number(raw.pyqYear)) && Number(raw.pyqYear) > 1990 ? Number(raw.pyqYear) : null,
      pyqStage: raw.pyqStage ? String(raw.pyqStage).trim() : null,
      pyqDate: raw.pyqDate ? String(raw.pyqDate).trim() : null,
      pyqShift: raw.pyqShift ? String(raw.pyqShift).trim() : null,
      usageRights: raw.usageRights ? String(raw.usageRights).trim() : null,
      estimatedTimeSec: Number.isFinite(Number(raw.estimatedTimeSec)) && Number(raw.estimatedTimeSec) > 0 ? Math.round(Number(raw.estimatedTimeSec)) : 60,
      formula_en: raw.formula_en ? String(raw.formula_en).trim() : '',
      formula_hi: raw.formula_hi ? String(raw.formula_hi).trim() : '',
      shortcut_en: raw.shortcut_en ? String(raw.shortcut_en).trim() : '',
      shortcut_hi: raw.shortcut_hi ? String(raw.shortcut_hi).trim() : '',
      alt_solution_en: raw.alt_solution_en ? String(raw.alt_solution_en).trim() : '',
      alt_solution_hi: raw.alt_solution_hi ? String(raw.alt_solution_hi).trim() : '',
      common_mistakes_en: raw.common_mistakes_en ? String(raw.common_mistakes_en).trim() : '',
      common_mistakes_hi: raw.common_mistakes_hi ? String(raw.common_mistakes_hi).trim() : '',
      batchId: raw.batchId ? String(raw.batchId).trim() : null,
    },
  };
}

export function parseCsvRows(csvText) {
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
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((c) => c !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = vals[i] ?? '';
    });
    const idxNum = Number(obj.correctIndex);
    return {
      id: obj.id,
      subjectPool: obj.subjectPool,
      topic: obj.topic,
      subtopic: obj.subtopic || '',
      difficulty: obj.difficulty || 'medium',
      question_en: obj.question_en,
      question_hi: obj.question_hi,
      passage_en: obj.passage_en || '',
      passage_hi: obj.passage_hi || '',
      mediaUrl: obj.mediaUrl || null,
      options_en: [obj.opt_en_0 || obj.en_a || '', obj.opt_en_1 || obj.en_b || '', obj.opt_en_2 || obj.en_c || '', obj.opt_en_3 || obj.en_d || ''],
      options_hi: [obj.opt_hi_0 || obj.hi_a || '', obj.opt_hi_1 || obj.hi_b || '', obj.opt_hi_2 || obj.hi_c || '', obj.opt_hi_3 || obj.hi_d || ''],
      correctIndex: obj.correctIndex?.trim() === '' || Number.isNaN(idxNum) ? obj.correctIndex : idxNum,
      explanation_en: obj.explanation_en || '',
      explanation_hi: obj.explanation_hi || '',
      origin: obj.origin || 'original_practice',
      sourceTitle: obj.sourceTitle || null,
      sourceUrl: obj.sourceUrl || null,
      reviewStatus: 'pending_review',
      tags: (obj.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    };
  });
}

export function extractRawCsvTable(csvText) {
  const text = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((c) => c !== '')) rows.push(row);
  }
  if (rows.length < 2) return { headers: rows[0] || [], records: [] };
  const headers = rows[0].map((h) => String(h ?? '').trim());
  const records = rows.slice(1).map((vals) => {
    const rec = {};
    headers.forEach((h, i) => { rec[h] = vals[i] ?? ''; });
    return rec;
  });
  return { headers, records };
}

export function normalizeMappedAnswerIndex(val, oneBased = false) {
  if (typeof val === 'number' && Number.isInteger(val)) {
    if (oneBased && val >= 1 && val <= 4) return val - 1;
    if (!oneBased && val >= 0 && val <= 3) return val;
    return val;
  }
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'A' || s === 'OPTION A') return 0;
  if (s === 'B' || s === 'OPTION B') return 1;
  if (s === 'C' || s === 'OPTION C') return 2;
  if (s === 'D' || s === 'OPTION D') return 3;
  const n = Number(s);
  if (s !== '' && Number.isInteger(n)) {
    return oneBased ? n - 1 : n;
  }
  return val;
}

export function mapTabularRecordToQuestion(rec, fieldMap, { defaultPool = 'quant', defaultTopic = 'general', defaultSubtopic = '', oneBasedAnswer = false } = {}) {
  const get = (key) => {
    const col = fieldMap[key];
    return col ? String(rec[col] ?? '').trim() : '';
  };
  return {
    id: get('id') || undefined,
    subjectPool: get('subjectPool') || defaultPool,
    topic: get('topic') || defaultTopic,
    subtopic: get('subtopic') || defaultSubtopic,
    difficulty: (get('difficulty') || 'medium').toLowerCase(),
    question_en: get('question_en'),
    question_hi: get('question_hi') || get('question_en'),
    passage_en: get('passage_en'),
    passage_hi: get('passage_hi'),
    options_en: [get('opt_en_0'), get('opt_en_1'), get('opt_en_2'), get('opt_en_3')],
    options_hi: [get('opt_hi_0') || get('opt_en_0'), get('opt_hi_1') || get('opt_en_1'), get('opt_hi_2') || get('opt_en_2'), get('opt_hi_3') || get('opt_en_3')],
    correctIndex: normalizeMappedAnswerIndex(rec[fieldMap.correctIndex], oneBasedAnswer),
    explanation_en: get('explanation_en'),
    explanation_hi: get('explanation_hi'),
    origin: get('origin') || 'original_practice',
    sourceTitle: get('sourceTitle') || null,
    sourceUrl: get('sourceUrl') || null,
    reviewStatus: 'pending_review',
    tags: get('tags') ? get('tags').split(',').map((t) => t.trim()).filter(Boolean) : [],
  };
}

export function dryRunImport(rawPayload, existingIds = new Set(), existingFps = new Set(), { targetPool = null } = {}) {
  let rows = [];
  let parsed = rawPayload;
  if (typeof rawPayload === 'string') {
    const t = rawPayload.trim();
    if (!t) return { ok: false, fatalError: 'Empty input', valid: [], duplicates: [], errors: [] };
    if (t.startsWith('{') || t.startsWith('[')) {
      try {
        parsed = JSON.parse(t);
      } catch (err) {
        return { ok: false, fatalError: `Invalid JSON: ${err.message}`, valid: [], duplicates: [], errors: [] };
      }
    } else {
      rows = parseCsvRows(t);
    }
  }
  if (parsed && typeof parsed === 'object') {
    rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.questions) ? parsed.questions : [];
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, fatalError: 'No importable rows detected', valid: [], duplicates: [], errors: [] };
  }

  const valid = [];
  const duplicates = [];
  const errors = [];
  const seenIds = new Set(existingIds);
  const seenFps = new Set(existingFps);

  rows.forEach((r, i) => {
    const rowCopy = { ...r };
    if (!rowCopy.id) rowCopy.id = `IMP-${Date.now().toString(36).toUpperCase()}-${i + 1}`;
    const check = validateQuestionInput(rowCopy, { defaultPool: targetPool });
    if (!check.ok) {
      errors.push({ row: i + 1, id: check.rawId, reasons: check.errors });
      return;
    }
    const q = check.question;
    // Always enforce pending_review on bulk import so unreviewed content cannot auto-publish
    q.reviewStatus = 'pending_review';
    const fp = computeQuestionFingerprint(q);
    if (seenIds.has(q.id) || seenFps.has(fp)) {
      duplicates.push({ row: i + 1, id: q.id, reason: 'Duplicate ID or normalized stem+options' });
      return;
    }
    seenIds.add(q.id);
    seenFps.add(fp);
    valid.push(q);
  });

  return { ok: true, totalRows: rows.length, valid, duplicates, errors };
}
