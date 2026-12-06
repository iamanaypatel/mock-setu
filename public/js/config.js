/**
 * Mock Setu 2.0 (Stage A - Local Demo) configuration and canonical constants.
 */
export const APP_VERSION = '2.0.0-stage-a';
export const SCHEMA_VERSION = 2;

export const STORAGE_KEYS = Object.freeze({
  V1_BANK: 'mock_setu_question_bank_v1',
  V1_BACKUP_PREFIX: 'mock_setu_question_bank_v1_backup_',
  META: 'mock_setu_meta_v2',
  PREFS: 'mock_setu_prefs_v2',
  FALLBACK_DB: 'mock_setu_fallback_store_v2',
  ACTIVE_ATTEMPT_SNAPSHOT: 'mock_setu_active_attempt_snapshot_v2',
  LOCAL_ADMIN_UNLOCK: 'mock_setu_local_admin_enabled',
});

export const DB_CONFIG = Object.freeze({
  NAME: 'mock_setu_v2_db',
  VERSION: 1,
  STORES: {
    QUESTIONS: 'questions',
    BLUEPRINTS: 'blueprints',
    CATALOG: 'catalog',
    ATTEMPTS: 'attempts',
    BOOKMARKS: 'bookmarks',
    ISSUE_REPORTS: 'issue_reports',
    STUDY_RESOURCES: 'study_resources',
    AUDIT_LOGS: 'audit_logs',
  },
});

export const PALETTE_STATES = Object.freeze({
  NOT_VISITED: 'not_visited',
  NOT_ANSWERED: 'not_answered',
  ANSWERED: 'answered',
  MARKED: 'marked',
  ANSWERED_MARKED: 'answered_marked',
});

export const REVIEW_STATUSES = Object.freeze([
  'pending_review',
  'in_review',
  'published',
  'archived',
]);

export const ORIGINS = Object.freeze([
  'original_practice',
  'verified_pyq',
  'legacy_import',
  'local_custom',
]);

export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);

export const DEFAULT_CONFIG = Object.freeze({
  publicProductionMode: false, // Set true to hide public admin links on non-local hosts unless local admin is enabled
  allowPendingReviewInLocalDemo: true, // Stage A local demo previews starter pending_review items with explicit badge
  supportContactLabel: 'Local Demo Feedback Log (configure support email in js/config.js before public launch)',
  supportEmail: '',
});

export function isLocalHostEnvironment(loc = globalThis.location) {
  if (!loc) return true;
  const host = String(loc.hostname || '').toLowerCase();
  return host === '' || host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function isAdminNavVisible(loc = globalThis.location, storage = globalThis.localStorage) {
  if (!DEFAULT_CONFIG.publicProductionMode && isLocalHostEnvironment(loc)) return true;
  try {
    if (storage && storage.getItem(STORAGE_KEYS.LOCAL_ADMIN_UNLOCK) === '1') return true;
  } catch {
    // Ignore storage access errors
  }
  return !DEFAULT_CONFIG.publicProductionMode && isLocalHostEnvironment(loc);
}
