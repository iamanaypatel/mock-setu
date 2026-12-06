/**
 * Stage A Local Repository (IndexedDB primary + automatic localStorage fallback).
 * Implements non-destructive V1 -> V2 migration, idempotent V2 seeding,
 * frozen attempt snapshots, bookmarks, study goals, issue reports, and import rollback.
 */

import { QUESTION_BANK_V2_BUNDLE, PRACTICE_BLUEPRINTS_BUNDLE } from '../data/seed-v2.js';
import {
  CURRENT_SCHEMA_VERSION,
  convertV1BankToV2Records,
  mergeSeedQuestionsIdempotently
} from '../core/migration.js';
import { mergeCatalogWithOverrides } from '../core/catalog.js';

const DB_NAME = 'mock_setu_db_v2';
const DB_VERSION = 1;
const STORES = [
  'questions',
  'blueprints',
  'catalog_overrides',
  'attempts',
  'active_sessions',
  'bookmarks',
  'issue_reports',
  'resources',
  'study_goals',
  'audit_logs',
  'import_snapshots'
];

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}

export class LocalRepository {
  constructor(config, { indexedDBImpl = null, storageImpl = null } = {}) {
    this.config = config;
    this.idbImpl = indexedDBImpl ?? (typeof indexedDB !== 'undefined' ? indexedDB : null);
    this.storage = storageImpl ?? (typeof localStorage !== 'undefined' ? localStorage : new MemoryStorage());
    this.db = null;
    this.useFallback = !this.idbImpl;
    this.initialized = false;
  }

  async openDb() {
    if (this.useFallback || this.db) return this.db;
    try {
      this.db = await new Promise((resolve, reject) => {
        const req = this.idbImpl.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const db = event.target.result;
          for (const storeName of STORES) {
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName, { keyPath: 'id' });
            }
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      });
    } catch (err) {
      console.warn('IndexedDB unavailable, using localStorage fallback:', err);
      this.useFallback = true;
      this.db = null;
    }
    return this.db;
  }

  fallbackKey(storeName) {
    return `${this.config.localStorageKeys.fallbackDbPrefix}${storeName}`;
  }

  async getAll(storeName) {
    await this.openDb();
    if (this.useFallback) {
      try {
        const raw = this.storage.getItem(this.fallbackKey(storeName));
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch {
        return [];
      }
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async getById(storeName, id) {
    await this.openDb();
    if (this.useFallback) {
      const list = await this.getAll(storeName);
      return list.find((item) => item.id === id) || null;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async putItem(storeName, item) {
    await this.openDb();
    if (this.useFallback) {
      const list = await this.getAll(storeName);
      const idx = list.findIndex((entry) => entry.id === item.id);
      if (idx === -1) list.push(item);
      else list[idx] = item;
      this.storage.setItem(this.fallbackKey(storeName), JSON.stringify(list));
      return item;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve(item);
      tx.onerror = () => reject(tx.error);
    });
  }

  async putMany(storeName, items) {
    if (!items || items.length === 0) return;
    await this.openDb();
    if (this.useFallback) {
      const list = await this.getAll(storeName);
      const map = new Map(list.map((entry) => [entry.id, entry]));
      for (const item of items) {
        map.set(item.id, item);
      }
      this.storage.setItem(this.fallbackKey(storeName), JSON.stringify(Array.from(map.values())));
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteItem(storeName, id) {
    await this.openDb();
    if (this.useFallback) {
      const list = await this.getAll(storeName);
      const filtered = list.filter((entry) => entry.id !== id);
      this.storage.setItem(this.fallbackKey(storeName), JSON.stringify(filtered));
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearStore(storeName) {
    await this.openDb();
    if (this.useFallback) {
      this.storage.removeItem(this.fallbackKey(storeName));
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async init() {
    if (this.initialized) return;
    await this.openDb();

    const metaKey = this.config.localStorageKeys.migrationMeta;
    const v1Key = this.config.localStorageKeys.v1Bank;
    const v1BackupKey = this.config.localStorageKeys.v1Backup;

    let existingQuestions = await this.getAll('questions');
    let v1MigratedCount = 0;
    let v1Detected = false;

    const rawV1 = this.storage.getItem(v1Key);
    const prevMetaRaw = this.storage.getItem(metaKey);
    const prevMeta = prevMetaRaw ? JSON.parse(prevMetaRaw) : null;

    if (rawV1 && (!prevMeta || !prevMeta.v1Migrated)) {
      try {
        // Backup V1 bank safely before migrating; never delete mock_setu_question_bank_v1
        if (!this.storage.getItem(v1BackupKey)) {
          this.storage.setItem(v1BackupKey, rawV1);
        }
        const parsedV1 = JSON.parse(rawV1);
        const migratedRecords = convertV1BankToV2Records(parsedV1);
        v1Detected = true;
        const mergedV1 = mergeSeedQuestionsIdempotently(existingQuestions, {
          questions: migratedRecords
        });
        existingQuestions = mergedV1.records;
        v1MigratedCount = mergedV1.addedCount;
      } catch (err) {
        console.warn('V1 migration skipped due to malformed V1 data:', err);
      }
    }

    // Seed V2 starter questions idempotently (existing IDs are never overwritten)
    const mergedV2 = mergeSeedQuestionsIdempotently(existingQuestions, QUESTION_BANK_V2_BUNDLE);
    if (v1MigratedCount > 0 || mergedV2.addedCount > 0) {
      await this.putMany('questions', mergedV2.records);
    }

    // Seed practice blueprints idempotently
    const existingBlueprints = await this.getAll('blueprints');
    const bpBySlug = new Map(existingBlueprints.map((b) => [b.id || b.slug, b]));
    const newBps = [];
    for (const bp of PRACTICE_BLUEPRINTS_BUNDLE.tests) {
      const id = bp.slug;
      if (!bpBySlug.has(id)) {
        newBps.push({ ...bp, id });
      }
    }
    if (newBps.length > 0) {
      await this.putMany('blueprints', newBps);
    }

    this.storage.setItem(
      metaKey,
      JSON.stringify({
        schemaVersion: CURRENT_SCHEMA_VERSION,
        v1Detected: v1Detected || Boolean(prevMeta?.v1Detected),
        v1Migrated: true,
        v1MigratedCount: (prevMeta?.v1MigratedCount || 0) + v1MigratedCount,
        lastInitAt: new Date().toISOString()
      })
    );

    this.initialized = true;
  }

  getMigrationMeta() {
    try {
      const raw = this.storage.getItem(this.config.localStorageKeys.migrationMeta);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  getPreferences() {
    try {
      const raw = this.storage.getItem(this.config.localStorageKeys.preferences);
      return raw ? JSON.parse(raw) : { lang: 'en', textSize: 'md', includePendingReviewDemo: true };
    } catch {
      return { lang: 'en', textSize: 'md', includePendingReviewDemo: true };
    }
  }

  savePreferences(prefs) {
    this.storage.setItem(this.config.localStorageKeys.preferences, JSON.stringify(prefs));
  }

  // ==================== CATALOG & BLUEPRINTS ====================
  async getCatalog() {
    const overrides = await this.getAll('catalog_overrides');
    return mergeCatalogWithOverrides(overrides);
  }

  async saveExamOverride(exam) {
    return this.putItem('catalog_overrides', exam);
  }

  async getBlueprints() {
    return this.getAll('blueprints');
  }

  async getBlueprintBySlug(slug) {
    return this.getById('blueprints', slug);
  }

  async saveBlueprint(bp) {
    const record = { ...bp, id: bp.slug || bp.id };
    return this.putItem('blueprints', record);
  }

  // ==================== QUESTIONS ====================
  async getAllQuestions({ includeDeleted = false } = {}) {
    const list = await this.getAll('questions');
    return includeDeleted ? list : list.filter((q) => !q.deletedAt);
  }

  async getQuestionById(id) {
    return this.getById('questions', id);
  }

  async saveQuestion(question) {
    const existing = question.id ? await this.getQuestionById(question.id) : null;
    const nowIso = new Date().toISOString();
    let record;

    if (existing) {
      const nextVer = (existing.version || 1) + 1;
      const history = [
        ...(existing.history || []),
        {
          version: existing.version || 1,
          editedAt: nowIso,
          summary: `Edited question (v${existing.version || 1} -> v${nextVer})`
        }
      ].slice(-25);
      record = {
        ...existing,
        ...question,
        version: nextVer,
        history,
        updatedAt: nowIso
      };
    } else {
      record = {
        ...question,
        version: question.version || 1,
        history: [{ version: 1, editedAt: nowIso, summary: 'Created' }],
        deletedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
    }

    await this.putItem('questions', record);
    await this.logAudit('save_question', 'question', record.id, { version: record.version });
    return record;
  }

  async softDeleteQuestion(id) {
    const existing = await this.getQuestionById(id);
    if (!existing) return null;
    const updated = { ...existing, deletedAt: new Date().toISOString() };
    await this.putItem('questions', updated);
    await this.logAudit('soft_delete_question', 'question', id, {});
    return updated;
  }

  async restoreQuestion(id) {
    const existing = await this.getQuestionById(id);
    if (!existing) return null;
    const updated = { ...existing, deletedAt: null, updatedAt: new Date().toISOString() };
    await this.putItem('questions', updated);
    await this.logAudit('restore_question', 'question', id, {});
    return updated;
  }

  async importQuestionsWithSnapshot(records) {
    const prevQuestions = await this.getAll('questions');
    const snapshot = {
      id: `snap_${Date.now()}`,
      createdAt: new Date().toISOString(),
      addedIds: records.map((r) => r.id),
      previousCount: prevQuestions.length
    };
    await this.putItem('import_snapshots', snapshot);
    await this.putMany('questions', records);
    await this.logAudit('bulk_import', 'question_batch', snapshot.id, { addedCount: records.length });
    return snapshot;
  }

  async getLastImportSnapshot() {
    const snaps = await this.getAll('import_snapshots');
    if (snaps.length === 0) return null;
    snaps.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return snaps[0];
  }

  async rollbackLastImport() {
    const snap = await this.getLastImportSnapshot();
    if (!snap) return { ok: false, removedCount: 0 };
    for (const qid of snap.addedIds) {
      await this.deleteItem('questions', qid);
    }
    await this.deleteItem('import_snapshots', snap.id);
    await this.logAudit('rollback_import', 'question_batch', snap.id, { removedCount: snap.addedIds.length });
    return { ok: true, removedCount: snap.addedIds.length };
  }

  // ==================== ACTIVE CBT SESSIONS & ATTEMPTS ====================
  async saveActiveSession(session) {
    const record = { ...session, id: session.attemptId || 'current_session' };
    await this.putItem('active_sessions', record);
    return record;
  }

  async getActiveSession() {
    const all = await this.getAll('active_sessions');
    const active = all.filter((s) => s.status === 'in_progress');
    if (active.length === 0) return null;
    active.sort((a, b) => Number(b.updatedAtMs || 0) - Number(a.updatedAtMs || 0));
    return active[0];
  }

  async clearActiveSession(attemptId) {
    if (!attemptId) {
      await this.clearStore('active_sessions');
      return;
    }
    await this.deleteItem('active_sessions', attemptId);
  }

  async saveCompletedAttempt(attemptRecord) {
    const frozen = structuredClone(attemptRecord);
    frozen.id = attemptRecord.attemptId;
    await this.putItem('attempts', frozen);
    await this.clearActiveSession(attemptRecord.attemptId);
    return frozen;
  }

  async getAttempts() {
    const list = await this.getAll('attempts');
    list.sort((a, b) => Number(b.submittedAtMs || 0) - Number(a.submittedAtMs || 0));
    return list;
  }

  async getAttemptById(id) {
    return this.getById('attempts', id);
  }

  // ==================== BOOKMARKS, GOALS, REPORTS, RESOURCES ====================
  async getBookmarks() {
    return this.getAll('bookmarks');
  }

  async toggleBookmark(questionId, meta = {}) {
    const existing = await this.getById('bookmarks', questionId);
    if (existing) {
      await this.deleteItem('bookmarks', questionId);
      return false;
    }
    await this.putItem('bookmarks', {
      id: questionId,
      questionId,
      subjectPool: meta.subjectPool || null,
      topic: meta.topic || null,
      createdAt: new Date().toISOString()
    });
    return true;
  }

  async getStudyGoals() {
    const rec = await this.getById('study_goals', 'default');
    return rec || { id: 'default', dailyQuestionsTarget: 25, targetAccuracyPct: 75, notes: '' };
  }

  async saveStudyGoals(goals) {
    return this.putItem('study_goals', { ...goals, id: 'default', updatedAt: new Date().toISOString() });
  }

  async saveIssueReport(report) {
    const record = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'open',
      createdAt: new Date().toISOString(),
      ...report
    };
    await this.putItem('issue_reports', record);
    return record;
  }

  async getIssueReports() {
    const list = await this.getAll('issue_reports');
    list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return list;
  }

  async updateIssueReportStatus(id, status) {
    const existing = await this.getById('issue_reports', id);
    if (!existing) return null;
    return this.putItem('issue_reports', { ...existing, status, updatedAt: new Date().toISOString() });
  }

  async getResources() {
    return this.getAll('resources');
  }

  async saveResource(res) {
    const record = { id: res.id || `res_${Date.now()}`, createdAt: new Date().toISOString(), ...res };
    return this.putItem('resources', record);
  }

  async logAudit(action, entityType, entityId, payload) {
    await this.putItem('audit_logs', {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action,
      entityType,
      entityId,
      payload,
      createdAt: new Date().toISOString()
    });
  }

  async exportFullBackup() {
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      questions: await this.getAll('questions'),
      blueprints: await this.getAll('blueprints'),
      catalog_overrides: await this.getAll('catalog_overrides'),
      attempts: await this.getAll('attempts'),
      bookmarks: await this.getAll('bookmarks'),
      study_goals: await this.getAll('study_goals'),
      issue_reports: await this.getAll('issue_reports'),
      resources: await this.getAll('resources')
    };
  }

  async clearPersonalData() {
    await this.clearStore('attempts');
    await this.clearStore('active_sessions');
    await this.clearStore('bookmarks');
    await this.clearStore('study_goals');
    await this.clearStore('issue_reports');
  }
}
