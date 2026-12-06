/**
 * Non-destructive V1 (mock_setu_question_bank_v1) backup, validation, and migration to V2.
 * Never deletes or clears existing V1 user edits.
 */
import { SCHEMA_VERSION, STORAGE_KEYS } from '../config.js';
import { computeQuestionFingerprint, stableHashHex, validateQuestion } from './validation.js';

function flattenV1Structure(parsed, catalog) {
  const extracted = [];
  if (!parsed) return extracted;

  if (Array.isArray(parsed)) {
    for (const item of parsed) extracted.push({ raw: item, poolHint: item?.subjectPool || item?.subject || null });
    return extracted;
  }

  if (typeof parsed === 'object') {
    if (Array.isArray(parsed.questions)) {
      for (const item of parsed.questions) extracted.push({ raw: item, poolHint: item?.subjectPool || item?.subject || null });
      return extracted;
    }
    // Nested V1 map: { examId: { subjectId: [questions] } } or { subjectId: [questions] }
    for (const [k1, v1] of Object.entries(parsed)) {
      if (Array.isArray(v1)) {
        const poolHint = catalog?.resolveSubjectPool(k1) || null;
        for (const item of v1) extracted.push({ raw: item, poolHint });
      } else if (v1 && typeof v1 === 'object') {
        for (const [k2, v2] of Object.entries(v1)) {
          if (Array.isArray(v2)) {
            const poolHint = catalog?.resolveSubjectPool(k2) || catalog?.resolveSubjectPool(k1) || null;
            for (const item of v2) extracted.push({ raw: item, poolHint, legacyExam: k1, legacySubject: k2 });
          }
        }
      }
    }
  }
  return extracted;
}

export function inspectV1Bank(storage = globalThis.localStorage) {
  if (!storage) return { exists: false, raw: null, meta: null };
  try {
    const raw = storage.getItem(STORAGE_KEYS.V1_BANK);
    const metaRaw = storage.getItem(STORAGE_KEYS.META);
    const meta = metaRaw ? JSON.parse(metaRaw) : null;
    return {
      exists: Boolean(raw && raw.trim() !== ''),
      raw,
      meta,
    };
  } catch {
    return { exists: false, raw: null, meta: null };
  }
}

export async function runV1MigrationIfNeeded({ storage = globalThis.localStorage, repo, catalog }) {
  const status = inspectV1Bank(storage);
  if (!status.exists) {
    return { migrated: false, reason: 'no_v1_data', importedCount: 0, skippedCount: 0, errorCount: 0, backupKey: null };
  }

  const v1Checksum = stableHashHex(status.raw);
  if (status.meta?.v1MigratedChecksum === v1Checksum && status.meta?.schemaVersion === SCHEMA_VERSION) {
    return {
      migrated: false,
      alreadyMigrated: true,
      reason: 'already_migrated',
      importedCount: 0,
      previousImportedCount: status.meta.v1ImportedCount || 0,
      skippedCount: status.meta.v1SkippedCount || 0,
      errorCount: status.meta.v1ErrorCount || 0,
      backupKey: status.meta.v1BackupKey || null,
    };
  }

  // Always create a non-destructive backup before migrating
  const backupKey = `${STORAGE_KEYS.V1_BACKUP_PREFIX}${Date.now()}`;
  try {
    storage.setItem(backupKey, status.raw);
  } catch {
    // Continue safely even if quota tight; never clear STORAGE_KEYS.V1_BANK
  }

  let parsed;
  try {
    parsed = JSON.parse(status.raw);
  } catch (err) {
    return {
      migrated: false,
      reason: 'invalid_v1_json',
      error: err.message,
      backupKey,
      importedCount: 0,
      skippedCount: 0,
      errorCount: 1,
    };
  }

  const candidates = flattenV1Structure(parsed, catalog);
  const existing = await repo.getAllQuestions({ includeArchived: true });
  const existingIds = new Set(existing.map((q) => q.id));
  const existingFps = new Set(existing.map((q) => computeQuestionFingerprint(q)));

  const toImport = [];
  let skippedCount = 0;
  let errorCount = 0;
  const migrationErrors = [];

  candidates.forEach((entry, idx) => {
    const rawItem = { ...entry.raw };
    if (!rawItem.id) {
      const stem = rawItem.question_en || rawItem.question || rawItem.question_hi || String(idx);
      const pool = entry.poolHint || 'unknown';
      rawItem.id = `V1-${stableHashHex(`${pool}:${stem}`).slice(0, 10).toUpperCase()}`;
    }
    const res = validateQuestion(rawItem, {
      defaultPool: entry.poolHint,
      defaultOrigin: 'legacy_import',
      defaultReviewStatus: 'published', // Preserve user's existing V1 items as usable
      rejectExecutable: false, // Renderer escapes via textContent; preserve record safely
      poolResolver: (p) => catalog?.resolveSubjectPool(p),
    });

    if (!res.ok) {
      errorCount += 1;
      migrationErrors.push({ index: idx, reasons: res.errors });
      return;
    }

    const q = res.question;
    const fp = computeQuestionFingerprint(q);
    if (existingIds.has(q.id) || existingFps.has(fp)) {
      skippedCount += 1;
      return;
    }
    existingIds.add(q.id);
    existingFps.add(fp);
    toImport.push(q);
  });

  if (toImport.length > 0) {
    await repo.upsertQuestions(toImport, { batchLabel: 'v1_migration' });
  }

  const nextMeta = {
    ...(status.meta || {}),
    schemaVersion: SCHEMA_VERSION,
    v1MigratedChecksum: v1Checksum,
    v1MigratedAt: Date.now(),
    v1BackupKey: backupKey,
    v1ImportedCount: toImport.length,
    v1SkippedCount: skippedCount,
    v1ErrorCount: errorCount,
  };
  try {
    storage.setItem(STORAGE_KEYS.META, JSON.stringify(nextMeta));
  } catch {
    // Ignore meta storage error
  }

  return {
    migrated: true,
    reason: 'migrated',
    backupKey,
    importedCount: toImport.length,
    skippedCount,
    errorCount,
    migrationErrors,
  };
}
