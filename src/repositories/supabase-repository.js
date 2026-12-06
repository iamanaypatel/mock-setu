/**
 * Stage B Repository Adapter (Supabase + Edge Functions).
 * Implements the same public interface as LocalRepository so CBT & UI code
 * work identically against PostgreSQL/RLS and server-validated test scoring.
 */

export class SupabaseRepository {
  constructor(config) {
    this.config = config;
    this.baseUrl = String(config.supabaseUrl || '').replace(/\/+$/, '');
    this.anonKey = config.supabaseAnonKey || '';
    this.accessToken = null;
  }

  setAccessToken(token) {
    this.accessToken = token || null;
  }

  headers(extra = {}) {
    return {
      'Content-Type': 'application/json',
      apikey: this.anonKey,
      Authorization: `Bearer ${this.accessToken || this.anonKey}`,
      ...extra
    };
  }

  async init() {
    // Stage B relies on server migrations & auth session check.
  }

  async callFunction(fnName, body) {
    const res = await fetch(`${this.baseUrl}/functions/v1/${fnName}`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Stage B function ${fnName} failed (${res.status})`);
    }
    return data;
  }

  async getCatalog() {
    const res = await fetch(`${this.baseUrl}/rest/v1/exams?select=*,exam_versions(*,subjects(*))`, {
      headers: this.headers()
    });
    if (!res.ok) throw new Error('Failed to load catalog from Supabase');
    return res.json();
  }

  async getBlueprints() {
    const res = await fetch(`${this.baseUrl}/rest/v1/tests?status=eq.published&select=*,test_sections(*)`, {
      headers: this.headers()
    });
    if (!res.ok) throw new Error('Failed to load published tests');
    return res.json();
  }

  async startServerAttempt({ testSlug, guestToken }) {
    return this.callFunction('start-attempt', { testSlug, guestToken });
  }

  async submitServerAttempt({ attemptId, responses, guestToken }) {
    return this.callFunction('submit-attempt', { attemptId, responses, guestToken });
  }

  async importQuestionsBatch({ bundle }) {
    return this.callFunction('admin-import', { bundle });
  }
}
