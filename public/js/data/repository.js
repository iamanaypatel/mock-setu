/**
 * Repository interface for Mock Setu 2.0.
 * Primary implementation uses IndexedDB + localStorage metadata/fallback.
 * Designed behind an async interface so a Stage B cloud adapter can replace it cleanly.
 */
import { DB_CONFIG, SCHEMA_VERSION, STORAGE_KEYS } from '../config.js';

function createEmptyStoreSnapshot() {
  return {
    questions: [],
    blueprints: [],
    catalog: null,
    attempts: [],
    bookmarks: [],
    issue_reports: [],
    study_resources: [],
    audit_logs: [],
  };
}

class MemoryAndLocalStorageBackend {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage || null;
    this.data = this._load();
  }

  _load() {
    if (!this.storage) return createEmptyStoreSnapshot();
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.FALLBACK_DB);
      if (!raw) return createEmptyStoreSnapshot();
      const parsed = JSON.parse(raw);
      return { ...createEmptyStoreSnapshot(), ...parsed };
    } catch {
      return createEmptyStoreSnapshot();
    }
  }

  _persist() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEYS.FALLBACK_DB, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  async getAll(storeName) {
    return [...(this.data[storeName] || [])];
  }

  async get(storeName, key) {
    const keyField = storeName === 'blueprints' ? 'slug' : storeName === 'bookmarks' ? 'questionId' : 'id';
    return (this.data[storeName] || []).find((item) => item[keyField] === key) || null;
  }

  async putMany(storeName, items) {
    const keyField = storeName === 'blueprints' ? 'slug' : storeName === 'bookmarks' ? 'questionId' : 'id';
    const map = new Map((this.data[storeName] || []).map((item) => [item[keyField], item]));
    for (const item of items) {
      map.set(item[keyField], item);
    }
    this.data[storeName] = Array.from(map.values());
    this._persist();
  }

  async delete(storeName, key) {
    const keyField = storeName === 'blueprints' ? 'slug' : storeName === 'bookmarks' ? 'questionId' : 'id';
    this.data[storeName] = (this.data[storeName] || []).filter((item) => item[keyField] !== key);
    this._persist();
  }

  async clearStore(storeName) {
    this.data[storeName] = [];
    this._persist();
  }
}

class IndexedDbBackend {
  constructor(db) {
    this.db = db;
  }

  static open() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_CONFIG.NAME, DB_CONFIG.VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        const S = DB_CONFIG.STORES;
        if (!db.objectStoreNames.contains(S.QUESTIONS)) db.createObjectStore(S.QUESTIONS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(S.BLUEPRINTS)) db.createObjectStore(S.BLUEPRINTS, { keyPath: 'slug' });
        if (!db.objectStoreNames.contains(S.CATALOG)) db.createObjectStore(S.CATALOG, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(S.ATTEMPTS)) db.createObjectStore(S.ATTEMPTS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(S.BOOKMARKS)) db.createObjectStore(S.BOOKMARKS, { keyPath: 'questionId' });
        if (!db.objectStoreNames.contains(S.ISSUE_REPORTS)) db.createObjectStore(S.ISSUE_REPORTS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(S.STUDY_RESOURCES)) db.createObjectStore(S.STUDY_RESOURCES, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(S.AUDIT_LOGS)) db.createObjectStore(S.AUDIT_LOGS, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(new IndexedDbBackend(req.result));
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    });
  }

  getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  get(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  putMany(storeName, items) {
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

  delete(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  clearStore(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export class LocalRepository {
  constructor(backend, storage = globalThis.localStorage) {
    this.backend = backend;
    this.storage = storage || null;
    this.storageType = backend instanceof IndexedDbBackend ? 'indexeddb' : 'localstorage_memory';
  }

  static async create(options = {}) {
    const storage = options.storage !== undefined ? options.storage : globalThis.localStorage;
    if (options.forceMemory) {
      return new LocalRepository(new MemoryAndLocalStorageBackend(storage), storage);
    }
    try {
      const idb = await IndexedDbBackend.open();
      return new LocalRepository(idb, storage);
    } catch {
      return new LocalRepository(new MemoryAndLocalStorageBackend(storage), storage);
    }
  }

  getPreferences() {
    const defaults = {
      lang: 'en',
      textSize: 'md', // sm | md | lg
      candidateName: 'Guest Learner',
      includePendingReviewStarter: true,
      dailyGoalQuestions: 25,
      weeklyGoalTests: 4,
    };
    if (!this.storage) return defaults;
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.PREFS);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  }

  savePreferences(partial) {
    const next = { ...this.getPreferences(), ...partial };
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    return next;
  }

  getMeta() {
    if (!this.storage) return { schemaVersion: SCHEMA_VERSION };
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.META);
      return raw ? JSON.parse(raw) : { schemaVersion: SCHEMA_VERSION };
    } catch {
      return { schemaVersion: SCHEMA_VERSION };
    }
  }

  saveMeta(partial) {
    const next = { ...this.getMeta(), ...partial, schemaVersion: SCHEMA_VERSION };
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEYS.META, JSON.stringify(next));
      } catch {
        // Ignore
      }
    }
    return next;
  }

  // --- Questions ---
  async getAllQuestions(filters = {}) {
    const all = await this.backend.getAll(DB_CONFIG.STORES.QUESTIONS);
    return all.filter((q) => {
      if (!filters.includeArchived && q.reviewStatus === 'archived') return false;
      if (filters.subjectPool && q.subjectPool !== filters.subjectPool) return false;
      if (filters.topic && q.topic !== filters.topic) return false;
      if (filters.difficulty && q.difficulty !== filters.difficulty) return false;
      if (filters.reviewStatus && q.reviewStatus !== filters.reviewStatus) return false;
      if (filters.origin && q.origin !== filters.origin) return false;
      if (filters.search) {
        const s = filters.search.trim().toLowerCase();
        const hay = `${q.id} ${q.topic} ${q.question_en} ${q.question_hi} ${(q.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }

  async getQuestionById(id) {
    return this.backend.get(DB_CONFIG.STORES.QUESTIONS, id);
  }

  async saveQuestion(question, actor = 'local_admin') {
    const prev = await this.getQuestionById(question.id);
    const now = Date.now();
    const editEntry = {
      at: now,
      actor,
      action: prev ? 'updated' : 'created',
      previousVersion: prev ? prev.version : null,
      reviewStatus: question.reviewStatus,
    };
    const next = {
      ...question,
      version: prev ? (prev.version || 1) + 1 : question.version || 1,
      updatedAt: now,
      editHistory: [...(prev?.editHistory || question.editHistory || []), editEntry].slice(-25),
    };
    await this.backend.putMany(DB_CONFIG.STORES.QUESTIONS, [next]);
    await this.logAudit({ action: prev ? 'question_update' : 'question_create', targetId: next.id, detail: next.reviewStatus });
    return next;
  }

  async upsertQuestions(questions, meta = {}) {
    if (!questions.length) return { count: 0, batchId: null };
    const batchId = `batch_${Date.now()}`;
    const stamped = questions.map((q) => ({
      ...q,
      importBatchId: meta.batchId || batchId,
      updatedAt: q.updatedAt || Date.now(),
    }));
    await this.backend.putMany(DB_CONFIG.STORES.QUESTIONS, stamped);
    await this.logAudit({
      action: 'question_batch_import',
      targetId: batchId,
      detail: `${stamped.length} items (${meta.batchLabel || 'manual'})`,
      importedIds: stamped.map((q) => q.id),
    });
    if (meta.recordUndo) {
      this.saveMeta({
        lastImportBatch: {
          batchId,
          at: Date.now(),
          count: stamped.length,
          ids: stamped.map((q) => q.id),
        },
      });
    }
    return { count: stamped.length, batchId };
  }

  async rollbackLastImport() {
    const meta = this.getMeta();
    const batch = meta.lastImportBatch;
    if (!batch || !Array.isArray(batch.ids) || batch.ids.length === 0) {
      return { rolledBack: 0 };
    }
    for (const id of batch.ids) {
      await this.backend.delete(DB_CONFIG.STORES.QUESTIONS, id);
    }
    this.saveMeta({ lastImportBatch: null });
    await this.logAudit({ action: 'import_rollback', targetId: batch.batchId, detail: `Removed ${batch.ids.length} imported questions` });
    return { rolledBack: batch.ids.length, batchId: batch.batchId };
  }

  // --- Blueprints ---
  async getAllBlueprints() {
    return this.backend.getAll(DB_CONFIG.STORES.BLUEPRINTS);
  }

  async getBlueprint(slug) {
    return this.backend.get(DB_CONFIG.STORES.BLUEPRINTS, slug);
  }

  async upsertBlueprints(blueprints) {
    if (!blueprints.length) return;
    await this.backend.putMany(DB_CONFIG.STORES.BLUEPRINTS, blueprints);
  }

  // --- Catalog Override ---
  async getCatalogOverride() {
    return this.backend.get(DB_CONFIG.STORES.CATALOG, 'active_catalog');
  }

  async saveCatalogOverride(catalogData) {
    const doc = { id: 'active_catalog', ...catalogData, updatedAt: Date.now() };
    await this.backend.putMany(DB_CONFIG.STORES.CATALOG, [doc]);
    await this.logAudit({ action: 'catalog_update', targetId: 'active_catalog', detail: `${(doc.exams || []).length} exams` });
    return doc;
  }

  // --- Attempts ---
  async getAllAttempts() {
    const list = await this.backend.getAll(DB_CONFIG.STORES.ATTEMPTS);
    return list.sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
  }

  async getAttempt(id) {
    return this.backend.get(DB_CONFIG.STORES.ATTEMPTS, id);
  }

  async saveAttempt(attempt) {
    await this.backend.putMany(DB_CONFIG.STORES.ATTEMPTS, [attempt]);
    // Keep fast synchronous snapshot for active attempt recovery across abrupt refresh
    if (this.storage) {
      try {
        if (attempt.status === 'in_progress') {
          this.storage.setItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT, JSON.stringify(attempt));
        } else {
          const curRaw = this.storage.getItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT);
          if (curRaw) {
            const cur = JSON.parse(curRaw);
            if (cur?.id === attempt.id) {
              this.storage.removeItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT);
            }
          }
        }
      } catch {
        // Ignore snapshot storage limit
      }
    }
    return attempt;
  }

  getActiveAttemptSnapshot() {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async deleteAttempt(id) {
    await this.backend.delete(DB_CONFIG.STORES.ATTEMPTS, id);
    if (this.storage) {
      try {
        const curRaw = this.storage.getItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT);
        if (curRaw && JSON.parse(curRaw)?.id === id) {
          this.storage.removeItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT);
        }
      } catch {
        // Ignore
      }
    }
  }

  async clearPersonalHistory() {
    await this.backend.clearStore(DB_CONFIG.STORES.ATTEMPTS);
    await this.backend.clearStore(DB_CONFIG.STORES.BOOKMARKS);
    if (this.storage) {
      try {
        this.storage.removeItem(STORAGE_KEYS.ACTIVE_ATTEMPT_SNAPSHOT);
      } catch {
        // Ignore
      }
    }
  }

  // --- Bookmarks ---
  async getBookmarks() {
    return this.backend.getAll(DB_CONFIG.STORES.BOOKMARKS);
  }

  async toggleBookmark(questionSnapshot) {
    const existing = await this.backend.get(DB_CONFIG.STORES.BOOKMARKS, questionSnapshot.id);
    if (existing) {
      await this.backend.delete(DB_CONFIG.STORES.BOOKMARKS, questionSnapshot.id);
      return false;
    }
    await this.backend.putMany(DB_CONFIG.STORES.BOOKMARKS, [
      {
        questionId: questionSnapshot.id,
        createdAt: Date.now(),
        snapshot: questionSnapshot,
      },
    ]);
    return true;
  }

  // --- Issue Reports ---
  async getIssueReports() {
    const list = await this.backend.getAll(DB_CONFIG.STORES.ISSUE_REPORTS);
    return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async saveIssueReport(report) {
    const doc = {
      id: report.id || `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: report.status || 'open',
      createdAt: report.createdAt || Date.now(),
      ...report,
    };
    await this.backend.putMany(DB_CONFIG.STORES.ISSUE_REPORTS, [doc]);
    return doc;
  }

  // --- Study Resources ---
  async getStudyResources() {
    return this.backend.getAll(DB_CONFIG.STORES.STUDY_RESOURCES);
  }

  async saveStudyResource(res) {
    const doc = { id: res.id || `res_${Date.now()}`, createdAt: Date.now(), ...res };
    await this.backend.putMany(DB_CONFIG.STORES.STUDY_RESOURCES, [doc]);
    return doc;
  }

  async deleteStudyResource(id) {
    await this.backend.delete(DB_CONFIG.STORES.STUDY_RESOURCES, id);
  }

  // --- Audit Logs ---
  async getAuditLogs() {
    const list = await this.backend.getAll(DB_CONFIG.STORES.AUDIT_LOGS);
    return list.sort((a, b) => (b.at || 0) - (a.at || 0));
  }

  async logAudit(entry) {
    const doc = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      at: Date.now(),
      ...entry,
    };
    await this.backend.putMany(DB_CONFIG.STORES.AUDIT_LOGS, [doc]);
    return doc;
  }

  // --- Full Backup Export / Personal Export ---
  async exportFullBackup() {
    const [questions, blueprints, catalog, attempts, bookmarks, issueReports, studyResources, auditLogs] = await Promise.all([
      this.getAllQuestions({ includeArchived: true }),
      this.getAllBlueprints(),
      this.getCatalogOverride(),
      this.getAllAttempts(),
      this.getBookmarks(),
      this.getIssueReports(),
      this.getStudyResources(),
      this.getAuditLogs(),
    ]);
    return {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      preferences: this.getPreferences(),
      meta: this.getMeta(),
      questions,
      blueprints,
      catalog,
      attempts,
      bookmarks,
      issueReports,
      studyResources,
      auditLogs,
    };
  }
}
