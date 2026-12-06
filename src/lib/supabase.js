/**
 * Singleton Supabase client wrapper. Never falls back to fake local scoring or mock data.
 */
import { createClient } from '@supabase/supabase-js';
import { getPublicConfig } from './config.js';

let cachedClient = null;

export function getSupabaseClient() {
  const cfg = getPublicConfig();
  if (!cfg.isConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

export function requireSupabaseClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('BACKEND_NOT_CONFIGURED: Supabase URL and Publishable Key are required.');
  }
  return client;
}
