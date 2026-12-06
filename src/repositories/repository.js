/**
 * Repository Interface & Factory for Mock Setu 2.0.
 * Decouples CBT engine, Test Builder, Dashboard, and Admin UI from storage mechanism
 * (Stage A: IndexedDB/localStorage; Stage B: Supabase/PostgreSQL + Edge Functions).
 */

import { LocalRepository } from './local-repository.js';
import { SupabaseRepository } from './supabase-repository.js';

export function createRepository(config) {
  if (config.backendMode === 'supabase' && config.supabaseUrl && config.supabaseAnonKey) {
    return new SupabaseRepository(config);
  }
  return new LocalRepository(config);
}
