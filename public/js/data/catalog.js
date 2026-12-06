/**
 * Exam Catalog & Subject Pool resolver.
 * Preserves the 8 core exam IDs and dynamically merges admin catalog edits.
 */
import { ALLOWED_POOLS } from './validation.js';

export const LEGACY_CORE_EXAM_IDS = Object.freeze([
  'ssc_cgl',
  'ssc_chsl',
  'ssc_gd',
  'ssc_cpo',
  'ibps_po',
  'sbi_clerk',
  'rrb_ntpc',
  'rrb_group_d',
]);

export class ExamCatalog {
  constructor(config = {}) {
    this.categories = Array.isArray(config.categories) ? [...config.categories] : [];
    this.subjectPools = config.subjectPools && typeof config.subjectPools === 'object' ? { ...config.subjectPools } : {};
    this.exams = Array.isArray(config.exams) ? [...config.exams] : [];
  }

  resolveSubjectPool(rawName) {
    if (!rawName) return null;
    const key = String(rawName).trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (ALLOWED_POOLS.includes(key)) return key;
    for (const [poolId, meta] of Object.entries(this.subjectPools)) {
      if (poolId === key) return poolId;
      if (Array.isArray(meta.aliases) && meta.aliases.includes(key)) {
        return poolId;
      }
      if (meta.name_en && meta.name_en.toLowerCase().replace(/[\s-]+/g, '_') === key) {
        return poolId;
      }
    }
    return null;
  }

  getCategories() {
    return this.categories;
  }

  getCategory(categoryId) {
    return this.categories.find((c) => c.id === categoryId) || null;
  }

  getExams(filters = {}) {
    return this.exams.filter((exam) => {
      if (filters.categoryId && exam.categoryId !== filters.categoryId) return false;
      if (filters.verificationStatus && exam.verificationStatus !== filters.verificationStatus) return false;
      if (filters.search) {
        const q = filters.search.trim().toLowerCase();
        const hay = `${exam.id} ${exam.title_en} ${exam.title_hi} ${exam.stage || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getExam(examId) {
    return this.exams.find((e) => e.id === examId) || null;
  }

  getSubjectPoolMeta(poolId) {
    return this.subjectPools[poolId] || { id: poolId, name_en: poolId, name_hi: poolId, aliases: [] };
  }

  getAllSubjectPools() {
    return Object.values(this.subjectPools);
  }

  /**
   * Computes eligible question availability per section of an exam without duplicating records.
   */
  getExamQuotaReport(exam, eligibleQuestions = []) {
    if (!exam) return { examId: null, totalRequired: 0, totalAvailable: 0, canStartFullMock: false, sections: [] };
    const countsByPool = {};
    for (const q of eligibleQuestions) {
      if (q.reviewStatus === 'archived') continue;
      countsByPool[q.subjectPool] = (countsByPool[q.subjectPool] || 0) + 1;
    }

    let totalRequired = 0;
    let totalAvailableForSections = 0;
    let allMet = true;

    const sections = (exam.sections || []).map((sec) => {
      const available = countsByPool[sec.subjectPool] || 0;
      const required = Number(sec.requiredCount) || 0;
      const met = available >= required && required > 0;
      if (!met) allMet = false;
      totalRequired += required;
      totalAvailableForSections += Math.min(available, required);
      return {
        ...sec,
        availableCount: available,
        requiredCount: required,
        met,
        shortfall: Math.max(0, required - available),
      };
    });

    return {
      examId: exam.id,
      totalRequired,
      totalAvailableForSections,
      canStartFullMock: allMet && totalRequired > 0,
      canStartShorterPractice: totalAvailableForSections > 0,
      sections,
    };
  }
}
