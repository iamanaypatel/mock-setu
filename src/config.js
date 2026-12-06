/**
 * Runtime configuration for Mock Setu 2.0.
 * Distinguishes Stage A (local browser-only demo) from Stage B (Supabase backend).
 */

function readRuntimeOverrides() {
  if (typeof window === 'undefined') return {};
  const globalCfg = window.MOCK_SETU_CONFIG || {};
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  return {
    ...globalCfg,
    ...(modeParam === 'production' ? { isProductionPreview: true, showLocalAdmin: false } : {}),
    ...(modeParam === 'demo' ? { isProductionPreview: false, showLocalAdmin: true } : {})
  };
}

export function getAppConfig() {
  const overrides = readRuntimeOverrides();
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const isLocalHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '' ||
    hostname.endsWith('.local');

  const backendMode = overrides.backendMode || 'local'; // 'local' | 'supabase'
  const isProductionPreview = Boolean(overrides.isProductionPreview);
  const showLocalAdmin =
    typeof overrides.showLocalAdmin === 'boolean'
      ? overrides.showLocalAdmin
      : backendMode === 'local' && !isProductionPreview && isLocalHost;

  return {
    appVersion: '2.0.0',
    backendMode,
    isLocalDemo: backendMode === 'local',
    isProductionPreview,
    showLocalAdmin,
    supabaseUrl: overrides.supabaseUrl || '',
    supabaseAnonKey: overrides.supabaseAnonKey || '',
    supportContact: overrides.supportContact || null,
    localStorageKeys: {
      v1Bank: 'mock_setu_question_bank_v1',
      v1Backup: 'mock_setu_v1_backup',
      migrationMeta: 'mock_setu_migration_meta_v2',
      preferences: 'mock_setu_prefs_v2',
      tabLockPrefix: 'mock_setu_active_tab_',
      fallbackDbPrefix: 'mock_setu_idb_fallback_v2_'
    }
  };
}
