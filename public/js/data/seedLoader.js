/**
 * Loads static catalog configuration and starter manifest idempotently on first boot,
 * and triggers non-destructive V1 -> V2 migration if V1 browser data exists.
 */
import { ExamCatalog } from './catalog.js';
import { runV1MigrationIfNeeded } from './migration.js';

export async function initializeAppData(repo, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch?.bind(globalThis);
  const baseUrl = options.baseUrl || './data';

  let catalogConfig = options.catalogConfig || null;
  let starterManifest = options.starterManifest || null;

  if (!catalogConfig && fetchImpl) {
    const res = await fetchImpl(`${baseUrl}/catalog_config.json`);
    if (res.ok) catalogConfig = await res.json();
  }
  if (!starterManifest && fetchImpl) {
    const res = await fetchImpl(`${baseUrl}/starter_manifest.json`);
    if (res.ok) starterManifest = await res.json();
  }

  // Merge catalog override from local admin edits if present
  const catalogOverride = await repo.getCatalogOverride();
  const effectiveCatalogData = catalogOverride || catalogConfig || { categories: [], subjectPools: {}, exams: [] };
  const catalog = new ExamCatalog(effectiveCatalogData);

  // Seed starter questions & blueprints idempotently (do not overwrite existing edited records)
  const meta = repo.getMeta();
  if (starterManifest && !meta.starterSeededV2) {
    const existingQuestions = await repo.getAllQuestions({ includeArchived: true });
    const existingIds = new Set(existingQuestions.map((q) => q.id));
    const missingQuestions = (starterManifest.questions || []).filter((q) => !existingIds.has(q.id));
    if (missingQuestions.length > 0) {
      await repo.upsertQuestions(missingQuestions, { batchLabel: 'starter_manifest_seed', batchId: 'starter_v2' });
    }
    const existingBlueprints = await repo.getAllBlueprints();
    const existingSlugs = new Set(existingBlueprints.map((b) => b.slug));
    const missingBlueprints = (starterManifest.blueprints || []).filter((b) => !existingSlugs.has(b.slug));
    if (missingBlueprints.length > 0) {
      await repo.upsertBlueprints(missingBlueprints);
    }
    repo.saveMeta({ starterSeededV2: true, starterSeededAt: Date.now() });
  }

  // Run non-destructive V1 -> V2 migration if localStorage holds mock_setu_question_bank_v1
  const migrationResult = await runV1MigrationIfNeeded({ repo, catalog, storage: options.storage });

  // Recover any crashed/refreshed active attempt snapshot if not yet in IDB
  const snap = repo.getActiveAttemptSnapshot();
  if (snap && snap.id && snap.status === 'in_progress') {
    const stored = await repo.getAttempt(snap.id);
    if (!stored || (snap.updatedAtMs || 0) > (stored.updatedAtMs || 0)) {
      await repo.saveAttempt(snap);
    }
  }

  return {
    catalog,
    defaultCatalogConfig: catalogConfig,
    starterManifest,
    migrationResult,
  };
}
