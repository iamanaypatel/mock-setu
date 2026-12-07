#!/usr/bin/env node
/**
 * Mock Setu 4.0 — Phase 2 Exam Series & Blueprint Generator
 * Reuses existing validated unique questions via ID references (zero DB row duplication)
 * to configure:
 *   - 100+ Full-Length Mock Test Blueprints (`mock_test_blueprints.json`)
 *   - 200+ Sectional Test Blueprints (`sectional_test_blueprints.json`) across ALL 9 subjects
 *   - 500+ Topic-Wise Practice Test Blueprints (`topic_test_blueprints.json`)
 *
 * Every blueprint stays strictly in `reviewStatus: 'pending_review'` for editorial review in `/admin`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { EXAM_PATTERNS } from '../src/lib/examPatterns.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const QB_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BATCHES_DIR = path.join(ROOT, 'content/private-imports/batches');
const OUT_DIR = path.join(ROOT, 'content/private-imports');

function loadAllQuestions() {
  const starter = JSON.parse(fs.readFileSync(QB_PATH, 'utf8')).questions || [];
  const all = [...starter];
  const files = fs.existsSync(BATCHES_DIR)
    ? fs.readdirSync(BATCHES_DIR).filter((f) => /^batch-\d+\.json$/.test(f)).sort()
    : [];
  for (const f of files) {
    const parsed = JSON.parse(fs.readFileSync(path.join(BATCHES_DIR, f), 'utf8'));
    all.push(...(Array.isArray(parsed) ? parsed : parsed.questions || []));
  }
  return all;
}

function parseMarksRatio(str) {
  const s = String(str || '1').trim();
  if (s === '1/3' || s.includes('1/3 ratio')) return { numerator: 1, denominator: 3 };
  if (s === '2') return { numerator: 2, denominator: 1 };
  if (s === '3') return { numerator: 3, denominator: 1 };
  if (s === '4') return { numerator: 4, denominator: 1 };
  if (s === '0.50') return { numerator: 1, denominator: 2 };
  if (s === '0.25') return { numerator: 1, denominator: 4 };
  if (s === '0') return { numerator: 0, denominator: 1 };
  if (s === '1') return { numerator: 1, denominator: 1 };
  if (s.includes('0 (Session')) return { numerator: 1, denominator: 3 };
  if (s.includes('1.33')) return { numerator: 4, denominator: 3 };
  return { numerator: 1, denominator: 4 };
}

function main() {
  const allQs = loadAllQuestions();
  const byPool = new Map();
  const byTopic = new Map();

  for (const q of allQs) {
    if (!byPool.has(q.subjectPool)) byPool.set(q.subjectPool, []);
    byPool.get(q.subjectPool).push(q.id);

    const tKey = `${q.subjectPool}::${q.topic}`;
    if (!byTopic.has(tKey)) byTopic.set(tKey, []);
    byTopic.get(tKey).push(q.id);
  }

  const cursors = new Map();
  function takeFromPool(poolId, count, usedSet) {
    const pool = byPool.get(poolId) || [];
    if (!pool.length) return [];
    let cur = cursors.get(poolId) || 0;
    const picked = [];
    let guard = 0;
    while (picked.length < count && guard < pool.length * 2) {
      const qid = pool[cur % pool.length];
      cur += 1;
      guard += 1;
      if (!usedSet.has(qid)) {
        usedSet.add(qid);
        picked.push(qid);
      }
    }
    cursors.set(poolId, cur);
    return picked;
  }

  // 1. Generate 105 Full-Length Mock Tests across supported Exams (following exact pattern counts & durations)
  const eligibleFullExams = EXAM_PATTERNS.filter((ep) =>
    (ep.subjectDistribution || []).every((sd) => (byPool.get(sd.subject_id) || []).length >= sd.questions)
  );

  const fullMocks = [];
  const TARGET_FULL = 105;
  for (let i = 0; i < TARGET_FULL; i += 1) {
    const exam = eligibleFullExams[i % eligibleFullExams.length];
    const seriesNum = Math.floor(i / eligibleFullExams.length) + 1;
    const slug = `${exam.slug}-full-mock-${String(seriesNum).padStart(2, '0')}`;
    const usedSet = new Set();
    const sections = exam.subjectDistribution.map((sd) => {
      const questionIds = takeFromPool(sd.subject_id, sd.questions, usedSet);
      return {
        subjectPool: sd.subject_id,
        title_en: sd.label,
        requiredCount: sd.questions,
        questionIds,
      };
    });

    fullMocks.push({
      slug,
      examId: exam.id,
      title: `${exam.title_en} (${exam.stage}) Full Mock ${String(seriesNum).padStart(2, '0')}`,
      description: `Complete ${exam.totalQuestions}-question bilingual CBT practice set following ${exam.title_en} ${exam.stage} structure.`,
      testMode: 'full_mock',
      isFullLength: true,
      isRankedEligible: true,
      durationMin: exam.durationMin,
      positiveMarks: parseMarksRatio(exam.positiveMarks),
      negativeMarks: parseMarksRatio(exam.negativeMarks),
      sectionalTiming: exam.sectionalTiming,
      sectionalLock: exam.sectionalLock,
      verificationStatus: exam.verificationStatus,
      reviewStatus: 'pending_review',
      sections,
    });
  }

  // 2. Generate 216 Sectional Tests across ALL 9 subject pools (24 tests per subject!)
  const sectionals = [];
  const POOL_LABELS = {
    quant: 'Quantitative Aptitude',
    reasoning: 'Reasoning Ability',
    ga: 'General Knowledge & Current Affairs',
    science: 'General Science',
    english: 'English Language',
    hindi: 'Hindi Language',
    computer: 'Computer Awareness',
    home_science: 'Home Science',
    teaching: 'Teaching Aptitude & Pedagogy',
  };
  const SECS_PER_POOL = 24;
  for (const [poolId, poolName] of Object.entries(POOL_LABELS)) {
    for (let k = 1; k <= SECS_PER_POOL; k += 1) {
      const qCount = 25;
      const usedSet = new Set();
      const questionIds = takeFromPool(poolId, qCount, usedSet);
      sectionals.push({
        slug: `sectional-${poolId.replace('_', '-')}-set-${String(k).padStart(2, '0')}`,
        title: `${poolName} Sectional Speed Test #${k}`,
        testMode: 'sectional',
        durationMin: 20,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        reviewStatus: 'pending_review',
        sections: [{ subjectPool: poolId, title_en: poolName, requiredCount: qCount, questionIds }],
      });
    }
  }

  // 3. Generate 520 Topic-Wise Practice Drills across all subjects/topics
  const topicDrills = [];
  const topicEntries = [...byTopic.entries()].filter(([, list]) => list.length >= 10);
  const TARGET_TOPICS = 520;
  for (let idx = 0; idx < TARGET_TOPICS; idx += 1) {
    const [tKey, list] = topicEntries[idx % topicEntries.length];
    const [poolId, topicSlug] = tKey.split('::');
    const drillNum = Math.floor(idx / topicEntries.length) + 1;
    const qCount = 10;
    const startOff = ((drillNum - 1) * qCount) % list.length;
    const picked = [];
    const seen = new Set();
    let ptr = startOff;
    let guard = 0;
    while (picked.length < qCount && guard < list.length * 2) {
      const qid = list[ptr % list.length];
      ptr += 1;
      guard += 1;
      if (!seen.has(qid)) {
        seen.add(qid);
        picked.push(qid);
      }
    }
    topicDrills.push({
      slug: `topic-${poolId.replace('_', '-')}-${topicSlug.replace(/[^a-z0-9]+/gi, '-')}-drill-${String(drillNum).padStart(2, '0')}`,
      title: `${POOL_LABELS[poolId]}: ${topicSlug.replace(/_/g, ' ')} Drill #${drillNum}`,
      testMode: 'topic',
      durationMin: 10,
      positiveMarks: { numerator: 1, denominator: 1 },
      negativeMarks: { numerator: 1, denominator: 3 },
      reviewStatus: 'pending_review',
      sections: [{ subjectPool: poolId, title_en: topicSlug.replace(/_/g, ' '), requiredCount: picked.length, questionIds: picked }],
    });
  }

  fs.writeFileSync(path.join(OUT_DIR, 'mock_test_blueprints.json'), JSON.stringify({ schemaVersion: 2, notice: 'Pending editorial review before publication', tests: fullMocks }, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'sectional_test_blueprints.json'), JSON.stringify({ schemaVersion: 2, notice: 'Pending editorial review before publication', tests: sectionals }, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'topic_test_blueprints.json'), JSON.stringify({ schemaVersion: 2, notice: 'Pending editorial review before publication', tests: topicDrills }, null, 2));

  console.log(JSON.stringify({
    ok: true,
    fullMocks: fullMocks.length,
    sectionalTests: sectionals.length,
    topicTests: topicDrills.length,
    totalDraftBlueprints: fullMocks.length + sectionals.length + topicDrills.length,
    uniqueSourceQuestionsUsed: allQs.length,
  }, null, 2));
}

main();
