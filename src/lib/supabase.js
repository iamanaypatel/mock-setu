/**
 * Single Shared Supabase Client Wrapper:
 * Enforces PKCE flow, persistent localStorage, consistent storageKey,
 * and automatic URL session detection (`detectSessionInUrl: true`) without duplicate clients.
 * Never falls back to fake local scoring or mock data.
 */
import { createClient } from '@supabase/supabase-js';
import { getPublicConfig } from './config.js';

const GLOBAL_CLIENT_SLOT = '__mockSetuSupabaseSingleton';
const memoryFallbackStorage = new Map();

export function resolveAuthStorageKey(supabaseUrl) {
  try {
    const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
    if (projectRef) return `sb-${projectRef}-auth-token`;
  } catch {
    // Fallback to static app key when URL is malformed or absent
  }
  return 'sb-mock-setu-auth-token';
}

export function getPersistentBrowserStorage() {
  return {
    getItem(key) {
      try {
        if (typeof globalThis.localStorage !== 'undefined') {
          return globalThis.localStorage.getItem(key);
        }
      } catch {
        // Ignore restricted storage access errors and consult memory fallback
      }
      return memoryFallbackStorage.has(key) ? memoryFallbackStorage.get(key) : null;
    },
    setItem(key, value) {
      memoryFallbackStorage.set(key, String(value));
      try {
        if (typeof globalThis.localStorage !== 'undefined') {
          globalThis.localStorage.setItem(key, String(value));
        }
      } catch {
        // Ignore storage quota or sandbox errors cleanly
      }
    },
    removeItem(key) {
      memoryFallbackStorage.delete(key);
      try {
        if (typeof globalThis.localStorage !== 'undefined') {
          globalThis.localStorage.removeItem(key);
        }
      } catch {
        // Ignore restricted storage access errors
      }
    },
  };
}

export function getSupabaseClient() {
  const cfg = getPublicConfig();
  if (!cfg.isConfigured) return null;

  const storageKey = resolveAuthStorageKey(cfg.supabaseUrl);
  const signature = `${cfg.supabaseUrl}|${cfg.supabaseKey}|${storageKey}`;
  const existing = globalThis[GLOBAL_CLIENT_SLOT];
  if (existing && existing.signature === signature && existing.client) {
    return existing.client;
  }

  const client = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey,
      storage: getPersistentBrowserStorage(),
    },
  });

  globalThis[GLOBAL_CLIENT_SLOT] = { signature, client };
  return client;
}

export async function ensureAuthInitialized(clientOverride = null) {
  const client = clientOverride || getSupabaseClient();
  if (!client) return { error: null };
  if (typeof client.auth?.initialize !== 'function') {
    return { error: null };
  }
  try {
    const res = await client.auth.initialize();
    return { error: res?.error || null };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err || 'Auth initialization failed')) };
  }
}

export function requireSupabaseClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('BACKEND_NOT_CONFIGURED: Supabase URL and Publishable Key are required.');
  }
  return client;
}
