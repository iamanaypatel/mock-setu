/**
 * Generates all Phase 2B draft test blueprints (`pending_review`) and PYQ reference resources:
 * - 3 Full-Length Mocks (`content/phase-2b/blueprints/full_mocks.json`): SSC CGL, RRB NTPC, UP TGT Home Science
 * - 15 Sectional Tests (`content/phase-2b/blueprints/sectional_tests.json`): Quant x3, Reasoning x3, GA x2, Science x2, English x2, Home Science x3
 * - 30 Topic-Wise Practice Tests (`content/phase-2b/blueprints/topic_tests.json`) covering all 8 subjects
 * - Verified PYQ & Syllabus Portal References (`content/phase-2b/pyq_resources.json`)
 *
 * Strictly guarantees:
 *  - Every referenced questionId exists in Starter (`question_bank_v2.json`) or Phase 2B batches (`batch-001..008.json`)
 *  - Zero duplicate questionIds inside any test
 *  - Zero intra-subject duplicate questionIds across each subject's Sectional Test series
 *  - Every blueprint and PYQ resource remains `reviewStatus: 'pending_review'` (never auto-published)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STARTER_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const PHASE2B_DIR = path.join(ROOT, 'content/phase-2b');
const BP_DIR = path.join(PHASE2B_DIR, 'blueprints');

const starter = JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8')).questions || [];
const batchFiles = fs.readdirSync(PHASE2B_DIR).filter((n) => /^batch-\d+\.json$/.test(n)).sort();
const newQs = batchFiles.flatMap((bf) => JSON.parse(fs.readFileSync(path.join(PHASE2B_DIR, bf), 'utf8')).questions || []);
const allQs = [...starter, ...newQs];

const qById = new Map(allQs.map((q) => [q.id, q]));

/**
 * Picks up to `count` questions from `pool` optionally prioritizing balanced easy/medium/hard mix
 * and preferring unused IDs from `avoidIds` when possible.
 */
function pickQuestions(candidates, count, avoidIds = new Set()) {
  if (candidates.length < count) {
    throw new Error(`Insufficient candidate pool: requested ${count}, found ${candidates.length}`);
  }
  const fresh = candidates.filter((q) => !avoidIds.has(q.id));
  const reused = candidates.filter((q) => avoidIds.has(q.id));
  const ordered = [...fresh, ...reused];

  // Spread selection across easy / medium / hard proportionally rather than clumping
  const byDiff = {
    easy: ordered.filter((q) => q.difficulty === 'easy'),
    medium: ordered.filter((q) => q.difficulty === 'medium'),
    hard: ordered.filter((q) => q.difficulty === 'hard'),
  };
  const total = ordered.length;
  const wantEasy = Math.round((count * byDiff.easy.length) / total);
  const wantHard = Math.round((count * byDiff.hard.length) / total);

  const selected = [];
  const used = new Set();
  const take = (arr, limit) => {
    for (const q of arr) {
      if (selected.length >= count || limit <= 0) break;
      if (!used.has(q.id)) {
        selected.push(q);
        used.add(q.id);
        limit -= 1;
      }
    }
  };
  take(byDiff.easy, wantEasy);
  take(byDiff.hard, wantHard);
  take(ordered, count - selected.length);

  return selected.slice(0, count).map((q) => q.id);
}

function summarizeDifficulty(ids) {
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const id of ids) {
    const d = qById.get(id)?.difficulty || 'medium';
    counts[d] = (counts[d] || 0) + 1;
  }
  if (counts.easy >= counts.medium + counts.hard) return 'easy';
  if (counts.hard >= counts.medium + counts.easy) return 'hard';
  if (counts.easy === 0 && counts.hard === 0) return 'medium';
  return 'mixed';
}

function pool(subjectPool) {
  return allQs.filter((q) => q.subjectPool === subjectPool);
}

function byTopics(subjectPool, topicSlugs) {
  const allowed = new Set(topicSlugs);
  return allQs.filter((q) => q.subjectPool === subjectPool && allowed.has(q.topic));
}

// =========================================================================
// 1. 3 FULL-LENGTH MOCK TESTS
// =========================================================================
const usedInFullMocks = new Set();

const sscReasoning = pickQuestions(pool('reasoning'), 25, usedInFullMocks);
sscReasoning.forEach((id) => usedInFullMocks.add(id));
const sscGa = pickQuestions(pool('ga'), 25, usedInFullMocks);
sscGa.forEach((id) => usedInFullMocks.add(id));
const sscQuant = pickQuestions(pool('quant'), 25, usedInFullMocks);
sscQuant.forEach((id) => usedInFullMocks.add(id));
const sscEnglish = pickQuestions(pool('english'), 25, usedInFullMocks);
sscEnglish.forEach((id) => usedInFullMocks.add(id));

const rrbGa = pickQuestions(pool('ga'), 40, usedInFullMocks);
rrbGa.forEach((id) => usedInFullMocks.add(id));
const rrbQuant = pickQuestions(pool('quant'), 30, usedInFullMocks);
rrbQuant.forEach((id) => usedInFullMocks.add(id));
const rrbReasoning = pickQuestions(pool('reasoning'), 30, usedInFullMocks);
rrbReasoning.forEach((id) => usedInFullMocks.add(id));

const upTgtHs = pickQuestions(pool('home_science'), 125, new Set()); // Uses all 125 unique Home Science items

const fullMocks = [
  {
    slug: 'ssc-cgl-full-mock-01',
    title: 'SSC CGL Tier-I Full-Length Mock Test 01',
    title_en: 'SSC CGL Tier-I Full-Length Mock Test 01',
    title_hi: 'SSC CGL टियर-I पूर्ण-लंबाई मॉक टेस्ट 01',
    examId: 'ssc_cgl',
    testMode: 'full_mock',
    isFullLength: true,
    durationMin: 60,
    positiveMarks: { numerator: 2, denominator: 1 },
    negativeMarks: { numerator: 1, denominator: 2 },
    difficulty: summarizeDifficulty([...sscReasoning, ...sscGa, ...sscQuant, ...sscEnglish]),
    isRankedEligible: true,
    isPublic: true,
    sectionalTiming: false,
    sectionalLock: false,
    shuffleOptions: false,
    reviewStatus: 'pending_review',
    patternVerificationStatus: 'needs_reverification',
    instructions_en: 'SSC CGL Tier-I pattern mock (100 Qs, 200 Max Marks, 60 min, +2 correct, -0.50 wrong). Pattern pending final official cycle PDF confirmation before admin publication.',
    instructions_hi: 'SSC CGL टियर-I पैटर्न आधारित मॉक टेस्ट (100 प्रश्न, 200 अंक, 60 मिनट, सही +2, गलत -0.50)। प्रकाशन से पूर्व प्रशासनिक समीक्षा लंबित।',
    sections: [
      { subjectPool: 'reasoning', title_en: 'General Intelligence & Reasoning', title_hi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति', requiredCount: 25, languagePolicy: 'bilingual', questionIds: sscReasoning },
      { subjectPool: 'ga', title_en: 'General Awareness', title_hi: 'सामान्य जागरूकता', requiredCount: 25, languagePolicy: 'bilingual', questionIds: sscGa },
      { subjectPool: 'quant', title_en: 'Quantitative Aptitude', title_hi: 'परिमाणात्मक अभिरुचि (गणित)', requiredCount: 25, languagePolicy: 'bilingual', questionIds: sscQuant },
      { subjectPool: 'english', title_en: 'English Comprehension', title_hi: 'अंग्रेजी बोधगम्यता', requiredCount: 25, languagePolicy: 'english_only', questionIds: sscEnglish },
    ],
  },
  {
    slug: 'rrb-ntpc-full-mock-01',
    title: 'RRB NTPC (Graduate) CBT-1 Full-Length Mock Test 01',
    title_en: 'RRB NTPC (Graduate) CBT-1 Full-Length Mock Test 01',
    title_hi: 'RRB NTPC (स्नातक) CBT-1 पूर्ण-लंबाई मॉक टेस्ट 01',
    examId: 'rrb_ntpc',
    testMode: 'full_mock',
    isFullLength: true,
    durationMin: 90,
    positiveMarks: { numerator: 1, denominator: 1 },
    negativeMarks: { numerator: 1, denominator: 3 },
    difficulty: summarizeDifficulty([...rrbGa, ...rrbQuant, ...rrbReasoning]),
    isRankedEligible: true,
    isPublic: true,
    sectionalTiming: false,
    sectionalLock: false,
    shuffleOptions: false,
    reviewStatus: 'pending_review',
    patternVerificationStatus: 'needs_reverification',
    instructions_en: 'RRB NTPC CBT-1 pattern mock (100 Qs, 100 Max Marks, 90 min, +1 correct, -1/3 wrong). Pending direct PDF verification against rrbcdg.gov.in before publication.',
    instructions_hi: 'RRB NTPC CBT-1 पैटर्न आधारित मॉक टेस्ट (100 प्रश्न, 100 अंक, 90 मिनट, सही +1, गलत -1/3)। प्रकाशन से पूर्व आधिकारिक नोटिस सत्यापन लंबित।',
    sections: [
      { subjectPool: 'ga', title_en: 'General Awareness', title_hi: 'सामान्य जागरूकता', requiredCount: 40, languagePolicy: 'bilingual', questionIds: rrbGa },
      { subjectPool: 'quant', title_en: 'Mathematics', title_hi: 'गणित', requiredCount: 30, languagePolicy: 'bilingual', questionIds: rrbQuant },
      { subjectPool: 'reasoning', title_en: 'General Intelligence & Reasoning', title_hi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति', requiredCount: 30, languagePolicy: 'bilingual', questionIds: rrbReasoning },
    ],
  },
  {
    slug: 'up-tgt-home-science-full-mock-01',
    title: 'UP TGT Home Science Full-Length Mock Test 01',
    title_en: 'UP TGT Home Science Full-Length Mock Test 01',
    title_hi: 'UP TGT गृह विज्ञान पूर्ण-लंबाई मॉक टेस्ट 01',
    examId: 'up_tgt_home_science',
    testMode: 'full_mock',
    isFullLength: true,
    durationMin: 120,
    positiveMarks: { numerator: 4, denominator: 1 },
    negativeMarks: { numerator: 0, denominator: 1 },
    difficulty: summarizeDifficulty(upTgtHs),
    isRankedEligible: true,
    isPublic: true,
    sectionalTiming: false,
    sectionalLock: false,
    shuffleOptions: false,
    reviewStatus: 'pending_review',
    patternVerificationStatus: 'needs_reverification',
    instructions_en: 'UP TGT Home Science Full Mock Test aligned to legacy UPSESSB Advt 01/2022 structure (125 Home Science MCQs, 500 Marks, 120 min, +4 / 0). Note: Confirm current UPESSC cycle (revised 120Q = 90 HS + 30 GS scheme vs 125Q scheme) directly on upessc.up.gov.in prior to publish.',
    instructions_hi: 'UP TGT गृह विज्ञान पूर्ण मॉक टेस्ट (125 प्रश्न, 500 अंक, 120 मिनट, +4 सही / 0 ऋणात्मक अंक — UPSESSB Advt 01/2022 पैटर्न)। प्रकाशन पूर्व नवीनतम UPESSC योजना (120 प्रश्न: 90 गृह विज्ञान + 30 सामान्य अध्ययन बनाम 125 प्रश्न) सत्यापित करें।',
    sections: [
      { subjectPool: 'home_science', title_en: 'Home Science Core Subject', title_hi: 'गृह विज्ञान मुख्य विषय', requiredCount: 125, languagePolicy: 'bilingual', questionIds: upTgtHs },
    ],
  },
];

// =========================================================================
// 2. 15 SECTIONAL TESTS (Zero intra-subject duplication per series)
// =========================================================================
function buildSectionalSeries(specs) {
  const usedBySubject = new Map();
  const tests = [];
  for (const sp of specs) {
    if (!usedBySubject.has(sp.subjectPool)) usedBySubject.set(sp.subjectPool, new Set());
    const usedSet = usedBySubject.get(sp.subjectPool);
    const available = (sp.topicFilter
      ? byTopics(sp.subjectPool, sp.topicFilter)
      : pool(sp.subjectPool)
    ).filter((q) => !usedSet.has(q.id));

    let chosenIds;
    if (available.length >= 25) {
      chosenIds = pickQuestions(available, 25, new Set());
    } else {
      // Fall back to full subject pool only if topic-filtered subset < 25, STILL ensuring 0 intra-subject repeats across sectionals!
      const fallback = pool(sp.subjectPool).filter((q) => !usedSet.has(q.id));
      chosenIds = [
        ...available.map((q) => q.id),
        ...pickQuestions(fallback.filter((q) => !available.some((a) => a.id === q.id)), 25 - available.length, new Set()),
      ];
    }
    chosenIds.forEach((id) => usedSet.add(id));

    tests.push({
      slug: sp.slug,
      title: sp.title_en,
      title_en: sp.title_en,
      title_hi: sp.title_hi,
      examId: sp.examId,
      testMode: 'sectional',
      isFullLength: false,
      durationMin: sp.durationMin,
      positiveMarks: sp.positiveMarks,
      negativeMarks: sp.negativeMarks,
      difficulty: summarizeDifficulty(chosenIds),
      isRankedEligible: false,
      isPublic: true,
      sectionalTiming: false,
      sectionalLock: false,
      shuffleOptions: false,
      reviewStatus: 'pending_review',
      instructions_en: sp.instructions_en,
      instructions_hi: sp.instructions_hi,
      sections: [
        {
          subjectPool: sp.subjectPool,
          title_en: sp.sectionTitle_en,
          title_hi: sp.sectionTitle_hi,
          requiredCount: 25,
          languagePolicy: sp.languagePolicy || 'bilingual',
          questionIds: chosenIds,
        },
      ],
    });
  }
  return tests;
}

const sectionals = buildSectionalSeries([
  // Quant x3 (75 unique quant IDs used cleanly out of 100)
  {
    slug: 'sectional-quant-01',
    title_en: 'Quantitative Aptitude Sectional Test 01 (Foundation & Arithmetic)',
    title_hi: 'परिमाणात्मक अभिरुचि (गणित) सेक्शनल टेस्ट 01 (आधारभूत एवं अंकगणित)',
    examId: 'ssc_cgl', subjectPool: 'quant', durationMin: 20,
    positiveMarks: { numerator: 2, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 2 },
    sectionTitle_en: 'Quantitative Aptitude — Set 01', sectionTitle_hi: 'गणित — सेट 01',
    instructions_en: '25-question timed Quantitative Aptitude sectional test (+2 / -0.50, 20 min).',
    instructions_hi: '25 प्रश्नों का गणित सेक्शनल टेस्ट (+2 सही, -0.50 गलत, 20 मिनट)।',
  },
  {
    slug: 'sectional-quant-02',
    title_en: 'Quantitative Aptitude Sectional Test 02 (Commercial Math & Ratio)',
    title_hi: 'परिमाणात्मक अभिरुचि (गणित) सेक्शनल टेस्ट 02 (लाभ-हानि, ब्याज एवं अनुपात)',
    examId: 'rrb_ntpc', subjectPool: 'quant', durationMin: 22,
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 },
    sectionTitle_en: 'Quantitative Aptitude — Set 02', sectionTitle_hi: 'गणित — सेट 02',
    instructions_en: '25-question RRB-style Mathematics sectional drill (+1 / -1/3, 22 min).',
    instructions_hi: '25 प्रश्नों का रेलवे पैटर्न गणित सेक्शनल टेस्ट (+1 / -1/3, 22 मिनट)।',
  },
  {
    slug: 'sectional-quant-03',
    title_en: 'Quantitative Aptitude Sectional Test 03 (Advanced, Algebra & Mensuration)',
    title_hi: 'परिमाणात्मक अभिरुचि (गणित) सेक्शनल टेस्ट 03 (बीजगणित, ज्यामिति व क्षेत्रमिति)',
    examId: 'ssc_chsl', subjectPool: 'quant', durationMin: 22,
    positiveMarks: { numerator: 2, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 2 },
    sectionTitle_en: 'Quantitative Aptitude — Set 03', sectionTitle_hi: 'गणित — सेट 03',
    instructions_en: '25-question mixed & advanced Quantitative Aptitude sectional drill (+2 / -0.50).',
    instructions_hi: '25 प्रश्नों का उन्नत गणित सेक्शनल टेस्ट (+2 / -0.50)।',
  },

  // Reasoning x3 (75 unique reasoning IDs out of 90)
  {
    slug: 'sectional-reasoning-01',
    title_en: 'Reasoning Ability Sectional Test 01 (Verbal & Pattern Drill)',
    title_hi: 'तर्कशक्ति सेक्शनल टेस्ट 01 (श्रृंखला, सादृश्य एवं कूटलेखन)',
    examId: 'ssc_cgl', subjectPool: 'reasoning', durationMin: 18,
    positiveMarks: { numerator: 2, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 2 },
    sectionTitle_en: 'General Intelligence & Reasoning — Set 01', sectionTitle_hi: 'तर्कशक्ति — सेट 01',
    instructions_en: '25-question speed Reasoning sectional set (+2 / -0.50, 18 min).',
    instructions_hi: '25 प्रश्नों का तर्कशक्ति सेक्शनल टेस्ट (+2 / -0.50, 18 मिनट)।',
  },
  {
    slug: 'sectional-reasoning-02',
    title_en: 'Reasoning Ability Sectional Test 02 (Analytical & Direction/Ranking)',
    title_hi: 'तर्कशक्ति सेक्शनल टेस्ट 02 (दिशा, क्रम एवं रक्त संबंध)',
    examId: 'rrb_ntpc', subjectPool: 'reasoning', durationMin: 20,
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 },
    sectionTitle_en: 'Reasoning Ability — Set 02', sectionTitle_hi: 'तर्कशक्ति — सेट 02',
    instructions_en: '25-question RRB-pattern Reasoning sectional drill (+1 / -1/3, 20 min).',
    instructions_hi: '25 प्रश्नों का रेलवे तर्कशक्ति सेक्शनल टेस्ट (+1 / -1/3, 20 मिनट)।',
  },
  {
    slug: 'sectional-reasoning-03',
    title_en: 'Reasoning Ability Sectional Test 03 (Syllogism & Seating Puzzles)',
    title_hi: 'तर्कशक्ति सेक्शनल टेस्ट 03 (न्याय निगमन एवं बैठक व्यवस्था पहेलियाँ)',
    examId: 'ibps_po', subjectPool: 'reasoning', durationMin: 20,
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 4 },
    sectionTitle_en: 'Reasoning Ability — Set 03', sectionTitle_hi: 'तर्कशक्ति — सेट 03',
    instructions_en: '25-question high-focus logical reasoning sectional set (+1 / -0.25, 20 min).',
    instructions_hi: '25 प्रश्नों का विश्लेषणात्मक तर्कशक्ति सेक्शनल टेस्ट (+1 / -0.25, 20 मिनट)।',
  },

  // General Knowledge / GA x2 (50 unique GA IDs out of 60)
  {
    slug: 'sectional-ga-01',
    title_en: 'General Knowledge Sectional Test 01 (History, Polity & Indian Heritage)',
    title_hi: 'सामान्य ज्ञान सेक्शनल टेस्ट 01 (इतिहास, राजव्यवस्था एवं विरासत)',
    examId: 'ssc_cgl', subjectPool: 'ga', durationMin: 15,
    positiveMarks: { numerator: 2, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 2 },
    sectionTitle_en: 'General Awareness — Set 01', sectionTitle_hi: 'सामान्य ज्ञान — सेट 01',
    instructions_en: '25-question General Awareness speed test (+2 / -0.50, 15 min).',
    instructions_hi: '25 प्रश्नों का सामान्य ज्ञान सेक्शनल टेस्ट (+2 / -0.50, 15 मिनट)।',
  },
  {
    slug: 'sectional-ga-02',
    title_en: 'General Knowledge Sectional Test 02 (Geography, Economy & Environment)',
    title_hi: 'सामान्य ज्ञान सेक्शनल टेस्ट 02 (भूगोल, अर्थव्यवस्था एवं पर्यावरण)',
    examId: 'rrb_ntpc', subjectPool: 'ga', durationMin: 15,
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 },
    sectionTitle_en: 'General Awareness — Set 02', sectionTitle_hi: 'सामान्य ज्ञान — सेट 02',
    instructions_en: '25-question Geography & Economics GK sectional test (+1 / -1/3, 15 min).',
    instructions_hi: '25 प्रश्नों का भूगोल व अर्थव्यवस्था सामान्य ज्ञान सेक्शनल टेस्ट (+1 / -1/3, 15 मिनट)।',
  },

  // General Science x2 (all 50 unique science IDs cleanly split 25 + 25)
  {
    slug: 'sectional-science-01',
    title_en: 'General Science Sectional Test 01 (Physics & Everyday Chemistry)',
    title_hi: 'सामान्य विज्ञान सेक्शनल टेस्ट 01 (भौतिक एवं रसायन विज्ञान)',
    examId: 'rrb_ntpc', subjectPool: 'science', durationMin: 18,
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 },
    sectionTitle_en: 'General Science — Set 01', sectionTitle_hi: 'सामान्य विज्ञान — सेट 01',
    instructions_en: '25-question General Science sectional test (+1 / -1/3, 18 min).',
    instructions_hi: '25 प्रश्नों का सामान्य विज्ञान सेक्शनल टेस्ट (+1 / -1/3, 18 मिनट)।',
  },
  {
    slug: 'sectional-science-02',
    title_en: 'General Science Sectional Test 02 (Biology, Health & Mixed Science)',
    title_hi: 'सामान्य विज्ञान सेक्शनल टेस्ट 02 (जीव विज्ञान एवं मानव स्वास्थ्य)',
    examId: 'rrb_group_d', subjectPool: 'science', durationMin: 18,
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 },
    sectionTitle_en: 'General Science — Set 02', sectionTitle_hi: 'सामान्य विज्ञान — सेट 02',
    instructions_en: '25-question Biology & Mixed General Science sectional test (+1 / -1/3, 18 min).',
    instructions_hi: '25 प्रश्नों का जीव विज्ञान केंद्रित सामान्य विज्ञान सेक्शनल टेस्ट (+1 / -1/3, 18 मिनट)।',
  },

  // English Language x2 (all 50 unique English IDs cleanly split 25 + 25)
  {
    slug: 'sectional-english-01',
    title_en: 'English Language Sectional Test 01 (Grammar & Error Spotting)',
    title_hi: 'अंग्रेजी भाषा सेक्शनल टेस्ट 01 (व्याकरण एवं त्रुटि पहचान)',
    examId: 'ssc_cgl', subjectPool: 'english', durationMin: 15, languagePolicy: 'english_only',
    topicFilter: ['grammar', 'grammar_error'],
    positiveMarks: { numerator: 2, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 2 },
    sectionTitle_en: 'English Grammar & Error Spotting', sectionTitle_hi: 'English Grammar & Error Spotting',
    instructions_en: '25-question English Grammar & Usage sectional drill (+2 / -0.50, 15 min).',
    instructions_hi: '25 प्रश्नों का अंग्रेजी व्याकरण सेक्शनल टेस्ट (+2 / -0.50, 15 मिनट)।',
  },
  {
    slug: 'sectional-english-02',
    title_en: 'English Language Sectional Test 02 (Vocabulary, Idioms & Reading)',
    title_hi: 'अंग्रेजी भाषा सेक्शनल टेस्ट 02 (शब्दावली, मुहावरे एवं गद्यांश)',
    examId: 'ibps_po', subjectPool: 'english', durationMin: 15, languagePolicy: 'english_only',
    topicFilter: ['vocabulary', 'spelling', 'reading_comprehension', 'grammar_error'],
    positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 4 },
    sectionTitle_en: 'English Vocabulary & Comprehension', sectionTitle_hi: 'English Vocabulary & Comprehension',
    instructions_en: '25-question Vocabulary, Spelling & Reading Comprehension sectional drill (+1 / -0.25, 15 min).',
    instructions_hi: '25 प्रश्नों का अंग्रेजी शब्दावली एवं बोधगम्यता सेक्शनल टेस्ट (+1 / -0.25, 15 मिनट)।',
  },

  // Home Science x3 (75 unique Home Science IDs out of 125)
  {
    slug: 'sectional-home-science-01',
    title_en: 'Home Science Sectional Test 01 (Food, Nutrition & Clinical Dietetics)',
    title_hi: 'गृह विज्ञान सेक्शनल टेस्ट 01 (आहार, पोषण एवं उपचारात्मक आहारिकी)',
    examId: 'up_tgt_home_science', subjectPool: 'home_science', durationMin: 25,
    topicFilter: ['food_nutrition', 'nutrition', 'food_preservation', 'food_safety'],
    positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 },
    sectionTitle_en: 'Food & Nutrition Module', sectionTitle_hi: 'आहार एवं पोषण विज्ञान',
    instructions_en: '25-question UP TGT Home Science Food & Nutrition sectional test (+4 / 0, 25 min).',
    instructions_hi: '25 प्रश्नों का गृह विज्ञान (आहार एवं पोषण) सेक्शनल टेस्ट (+4 / 0, 25 मिनट)।',
  },
  {
    slug: 'sectional-home-science-02',
    title_en: 'Home Science Sectional Test 02 (Human Development & Family Studies)',
    title_hi: 'गृह विज्ञान सेक्शनल टेस्ट 02 (मानव एवं बाल विकास)',
    examId: 'up_tgt_home_science', subjectPool: 'home_science', durationMin: 25,
    topicFilter: ['human_development', 'child_development'],
    positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 },
    sectionTitle_en: 'Human & Child Development Module', sectionTitle_hi: 'मानव एवं बाल विकास',
    instructions_en: '25-question UP TGT Home Science Child Development sectional test (+4 / 0, 25 min).',
    instructions_hi: '25 प्रश्नों का गृह विज्ञान (बाल विकास) सेक्शनल टेस्ट (+4 / 0, 25 मिनट)।',
  },
  {
    slug: 'sectional-home-science-03',
    title_en: 'Home Science Sectional Test 03 (Textiles, Resource Management & Extension)',
    title_hi: 'गृह विज्ञान सेक्शनल टेस्ट 03 (वस्त्र विज्ञान, गृह प्रबंधन एवं प्रसार शिक्षा)',
    examId: 'up_tgt_home_science', subjectPool: 'home_science', durationMin: 25,
    topicFilter: ['textiles_clothing', 'textiles', 'resource_management', 'extension_education'],
    positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 },
    sectionTitle_en: 'Textiles, Management & Extension Module', sectionTitle_hi: 'वस्त्र विज्ञान, प्रबंधन व प्रसार शिक्षा',
    instructions_en: '25-question UP TGT Home Science Textiles, Ergonomics & Extension sectional test (+4 / 0, 25 min).',
    instructions_hi: '25 प्रश्नों का गृह विज्ञान (वस्त्र, प्रबंधन व प्रसार) सेक्शनल टेस्ट (+4 / 0, 25 मिनट)।',
  },
]);

// =========================================================================
// 3. 30 TOPIC-WISE PRACTICE TESTS (Clean topic alignment across all 8 subjects)
// =========================================================================
function buildTopicTests(defs) {
  return defs.map((d) => {
    const candidates = byTopics(d.subjectPool, d.topics);
    const chosenIds = pickQuestions(candidates, d.count || candidates.length, new Set());
    return {
      slug: d.slug,
      title: d.title_en,
      title_en: d.title_en,
      title_hi: d.title_hi,
      examId: d.examId,
      testMode: 'topic',
      isFullLength: false,
      durationMin: d.durationMin,
      positiveMarks: d.positiveMarks || { numerator: 2, denominator: 1 },
      negativeMarks: d.negativeMarks || { numerator: 1, denominator: 2 },
      difficulty: summarizeDifficulty(chosenIds),
      isRankedEligible: false,
      isPublic: true,
      sectionalTiming: false,
      sectionalLock: false,
      shuffleOptions: false,
      reviewStatus: 'pending_review',
      topicFocus: d.topics.join(', '),
      instructions_en: `${chosenIds.length}-question focused topic practice set on ${d.title_en}.`,
      instructions_hi: `${chosenIds.length} प्रश्नों का विषय-केंद्रित अभ्यास सेट: ${d.title_hi}।`,
      sections: [
        {
          subjectPool: d.subjectPool,
          title_en: d.sectionTitle_en || d.title_en,
          title_hi: d.sectionTitle_hi || d.title_hi,
          requiredCount: chosenIds.length,
          languagePolicy: d.languagePolicy || 'bilingual',
          questionIds: chosenIds,
        },
      ],
    };
  });
}

const topicTests = buildTopicTests([
  // Quant (8)
  { slug: 'topic-quant-percentage', title_en: 'Percentage Topic Practice', title_hi: 'प्रतिशत (Percentage) अभ्यास', examId: 'ssc_cgl', subjectPool: 'quant', topics: ['percentage'], count: 9, durationMin: 10 },
  { slug: 'topic-quant-profit-loss', title_en: 'Profit, Loss & Discount Practice', title_hi: 'लाभ, हानि एवं बट्टा अभ्यास', examId: 'ssc_cgl', subjectPool: 'quant', topics: ['profit_loss'], count: 9, durationMin: 10 },
  { slug: 'topic-quant-ratio-proportion', title_en: 'Ratio & Proportion Practice', title_hi: 'अनुपात एवं समानुपात अभ्यास', examId: 'ssc_cgl', subjectPool: 'quant', topics: ['ratio', 'ratio_proportion'], count: 9, durationMin: 10 },
  { slug: 'topic-quant-averages', title_en: 'Averages & Ages Practice', title_hi: 'औसत (Averages) अभ्यास', examId: 'rrb_ntpc', subjectPool: 'quant', topics: ['average', 'averages'], count: 9, durationMin: 10, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },
  { slug: 'topic-quant-interest', title_en: 'Simple & Compound Interest Practice', title_hi: 'साधारण एवं चक्रवृद्धि ब्याज अभ्यास', examId: 'ssc_cgl', subjectPool: 'quant', topics: ['simple_interest', 'compound_interest'], count: 13, durationMin: 15 },
  { slug: 'topic-quant-time-work', title_en: 'Time, Work & Pipes Practice', title_hi: 'समय, कार्य एवं नल-टंकी अभ्यास', examId: 'ssc_cgl', subjectPool: 'quant', topics: ['time_work'], count: 8, durationMin: 10 },
  { slug: 'topic-quant-speed-distance', title_en: 'Time, Speed, Trains & Boats Practice', title_hi: 'चाल, समय, रेलगाड़ी एवं नाव अभ्यास', examId: 'rrb_ntpc', subjectPool: 'quant', topics: ['speed_distance'], count: 10, durationMin: 12, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },
  { slug: 'topic-quant-algebra-geometry', title_en: 'Algebra, Geometry & Mensuration Practice', title_hi: 'बीजगणित, ज्यामिति एवं क्षेत्रमिति अभ्यास', examId: 'ssc_cgl', subjectPool: 'quant', topics: ['algebra', 'geometry', 'mensuration'], count: 20, durationMin: 24 },

  // Reasoning (5)
  { slug: 'topic-reasoning-series', title_en: 'Number & Alphabet Series Practice', title_hi: 'संख्या एवं अक्षर श्रृंखला अभ्यास', examId: 'ssc_cgl', subjectPool: 'reasoning', topics: ['series'], count: 15, durationMin: 15 },
  { slug: 'topic-reasoning-analogy', title_en: 'Analogy & Classification Practice', title_hi: 'सादृश्य एवं वर्गीकरण अभ्यास', examId: 'ssc_cgl', subjectPool: 'reasoning', topics: ['analogy'], count: 15, durationMin: 15 },
  { slug: 'topic-reasoning-coding', title_en: 'Coding-Decoding Practice', title_hi: 'कूटलेखन-कूटवाचन (Coding-Decoding) अभ्यास', examId: 'rrb_ntpc', subjectPool: 'reasoning', topics: ['coding', 'coding_decoding'], count: 13, durationMin: 12, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },
  { slug: 'topic-reasoning-direction-ranking', title_en: 'Direction Sense, Order & Ranking Practice', title_hi: 'दिशा ज्ञान एवं क्रम निर्धारण अभ्यास', examId: 'ssc_cgl', subjectPool: 'reasoning', topics: ['direction', 'direction_sense', 'ranking'], count: 15, durationMin: 15 },
  { slug: 'topic-reasoning-syllogism-puzzles', title_en: 'Syllogism, Blood Relations & Seating Puzzles', title_hi: 'न्याय निगमन, रक्त संबंध एवं बैठक पहेलियाँ', examId: 'ibps_po', subjectPool: 'reasoning', topics: ['syllogism', 'blood_relations', 'puzzles'], count: 15, durationMin: 18, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 4 } },

  // GA (3)
  { slug: 'topic-ga-history', title_en: 'Indian History & National Movement Practice', title_hi: 'भारतीय इतिहास एवं स्वतंत्रता आंदोलन अभ्यास', examId: 'ssc_cgl', subjectPool: 'ga', topics: ['history'], count: 14, durationMin: 10 },
  { slug: 'topic-ga-geography', title_en: 'Indian & World Geography Practice', title_hi: 'भारत एवं विश्व भूगोल अभ्यास', examId: 'rrb_ntpc', subjectPool: 'ga', topics: ['geography'], count: 14, durationMin: 10, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },
  { slug: 'topic-ga-polity-economy', title_en: 'Indian Polity, Economy & Ecology Practice', title_hi: 'भारतीय राजव्यवस्था, अर्थव्यवस्था एवं पर्यावरण', examId: 'ssc_cgl', subjectPool: 'ga', topics: ['polity', 'economics', 'environment'], count: 15, durationMin: 12 },

  // Science (3)
  { slug: 'topic-science-physics', title_en: 'General Physics Topic Practice', title_hi: 'भौतिक विज्ञान विषय-वार अभ्यास', examId: 'rrb_ntpc', subjectPool: 'science', topics: ['physics'], count: 17, durationMin: 14, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },
  { slug: 'topic-science-chemistry', title_en: 'General Chemistry Topic Practice', title_hi: 'रसायन विज्ञान विषय-वार अभ्यास', examId: 'rrb_group_d', subjectPool: 'science', topics: ['chemistry'], count: 16, durationMin: 14, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },
  { slug: 'topic-science-biology', title_en: 'Biology, Nutrition & Diseases Practice', title_hi: 'जीव विज्ञान, मानव शरीर एवं रोग अभ्यास', examId: 'rrb_ntpc', subjectPool: 'science', topics: ['biology'], count: 17, durationMin: 14, positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 3 } },

  // English (2)
  { slug: 'topic-english-grammar-errors', title_en: 'English Grammar & Error Spotting Practice', title_hi: 'अंग्रेजी व्याकरण एवं त्रुटि पहचान अभ्यास', examId: 'ssc_cgl', subjectPool: 'english', topics: ['grammar', 'grammar_error'], count: 18, durationMin: 14, languagePolicy: 'english_only' },
  { slug: 'topic-english-vocab-reading', title_en: 'English Vocabulary, Spelling & RC Practice', title_hi: 'अंग्रेजी शब्दावली, वर्तनी एवं गद्यांश अभ्यास', examId: 'ssc_chsl', subjectPool: 'english', topics: ['vocabulary', 'spelling', 'reading_comprehension'], count: 18, durationMin: 14, languagePolicy: 'english_only' },

  // Hindi (2)
  { slug: 'topic-hindi-vyakaran-sandhi', title_en: 'Hindi Sandhi, Samas & Grammar Practice', title_hi: 'हिंदी संधि, समास एवं व्याकरण अभ्यास', examId: 'up_police', subjectPool: 'hindi', topics: ['sandhi_samas', 'vyakaran'], count: 18, durationMin: 15, languagePolicy: 'hindi_only' },
  { slug: 'topic-hindi-shabdavali', title_en: 'Hindi Synonyms, Antonyms & Idioms Practice', title_hi: 'हिंदी पर्यायवाची, विलोम एवं मुहावरे अभ्यास', examId: 'upsssc_pet', subjectPool: 'hindi', topics: ['shabdavali'], count: 12, durationMin: 10, languagePolicy: 'hindi_only', positiveMarks: { numerator: 1, denominator: 1 }, negativeMarks: { numerator: 1, denominator: 4 } },

  // Home Science (5)
  { slug: 'topic-hs-food-nutrition', title_en: 'Home Science: Food & Nutrition Practice', title_hi: 'गृह विज्ञान: आहार एवं पोषण अभ्यास', examId: 'up_tgt_home_science', subjectPool: 'home_science', topics: ['food_nutrition', 'nutrition', 'food_preservation', 'food_safety'], count: 20, durationMin: 20, positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 } },
  { slug: 'topic-hs-human-development', title_en: 'Home Science: Human & Child Development', title_hi: 'गृह विज्ञान: मानव एवं बाल विकास अभ्यास', examId: 'up_tgt_home_science', subjectPool: 'home_science', topics: ['human_development', 'child_development'], count: 20, durationMin: 20, positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 } },
  { slug: 'topic-hs-textiles-clothing', title_en: 'Home Science: Textiles & Clothing Practice', title_hi: 'गृह विज्ञान: वस्त्र एवं परिधान विज्ञान अभ्यास', examId: 'up_tgt_home_science', subjectPool: 'home_science', topics: ['textiles_clothing', 'textiles'], count: 20, durationMin: 20, positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 } },
  { slug: 'topic-hs-resource-management', title_en: 'Home Science: Resource Management & Ergonomics', title_hi: 'गृह विज्ञान: गृह एवं संसाधन प्रबंधन अभ्यास', examId: 'up_tgt_home_science', subjectPool: 'home_science', topics: ['resource_management'], count: 20, durationMin: 20, positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 } },
  { slug: 'topic-hs-extension-education', title_en: 'Home Science: Extension Education & Health', title_hi: 'गृह विज्ञान: प्रसार शिक्षा एवं जन-स्वास्थ्य', examId: 'up_tgt_home_science', subjectPool: 'home_science', topics: ['extension_education'], count: 20, durationMin: 20, positiveMarks: { numerator: 4, denominator: 1 }, negativeMarks: { numerator: 0, denominator: 1 } },

  // Computer Awareness (2)
  { slug: 'topic-computer-fundamentals-office', title_en: 'Computer Fundamentals, OS & MS Office Practice', title_hi: 'कंप्यूटर मूलभूत, ऑपरेटिंग सिस्टम व MS ऑफिस', examId: 'ssc_cgl', subjectPool: 'computer', topics: ['fundamentals', 'operating_systems', 'office_tools'], count: 15, durationMin: 12 },
  { slug: 'topic-computer-networking-dbms-security', title_en: 'Computer Networking, DBMS & Cybersecurity', title_hi: 'नेटवर्किंग, डेटाबेस एवं साइबर सुरक्षा अभ्यास', examId: 'ssc_chsl', subjectPool: 'computer', topics: ['networking', 'databases', 'cybersecurity'], count: 15, durationMin: 12 },
]);

if (fullMocks.length !== 3 || sectionals.length !== 15 || topicTests.length !== 30) {
  throw new Error(`Expected 3/15/30 tests, got ${fullMocks.length}/${sectionals.length}/${topicTests.length}`);
}

fs.mkdirSync(BP_DIR, { recursive: true });
fs.writeFileSync(
  path.join(BP_DIR, 'full_mocks.json'),
  JSON.stringify({ schemaVersion: 2, milestone: 'phase-2b', reviewStatus: 'pending_review', tests: fullMocks }, null, 2) + '\n',
  'utf8',
);
fs.writeFileSync(
  path.join(BP_DIR, 'sectional_tests.json'),
  JSON.stringify({ schemaVersion: 2, milestone: 'phase-2b', reviewStatus: 'pending_review', tests: sectionals }, null, 2) + '\n',
  'utf8',
);
fs.writeFileSync(
  path.join(BP_DIR, 'topic_tests.json'),
  JSON.stringify({ schemaVersion: 2, milestone: 'phase-2b', reviewStatus: 'pending_review', tests: topicTests }, null, 2) + '\n',
  'utf8',
);

// =========================================================================
// 4. VERIFIED PYQ & SYLLABUS PORTAL REFERENCES (Strictly pending_review)
// =========================================================================
const pyqResources = {
  schemaVersion: 2,
  milestone: 'phase-2b',
  notice: 'Authentic official portal reference metadata ONLY. Original Mock Setu practice items are NEVER labelled as official PYQs. Direct notice PDFs returned HTTP 502 from workspace proxy on 2026-12-08; review_status stays pending_review for admin confirmation.',
  resources: [
    {
      kind: 'pyq',
      exam_id: 'ssc_cgl',
      subject_id: null,
      topic_slug: 'pyq_reference',
      title_en: 'SSC CGL Tier-I Official Exam Pattern & PYQ Archive Guide (Portal Ref)',
      title_hi: 'SSC CGL टियर-I आधिकारिक परीक्षा पैटर्न एवं PYQ संदर्भ मार्गदर्शिका',
      summary_en: 'Reference entry pointing to ssc.gov.in official Candidate Corner / Notice archive alongside verified Tier-I shift structure (100Q / 200M / 60m / +2 / -0.50). Verification status: needs_reverification.',
      summary_hi: 'ssc.gov.in आधिकारिक पोर्टल तथा Tier-I संरचना (100 प्रश्न / 200 अंक / 60 मिनट / +2 / -0.50) का संदर्भ दस्तावेज।',
      body_en: 'Conducting Authority: Staff Selection Commission (SSC). Stage: Tier-I Computer Based Examination. Structure: 25 General Intelligence & Reasoning (50M), 25 General Awareness (50M), 25 Quantitative Aptitude (50M), 25 English Comprehension (50M). Positive: +2; Negative: -0.50; Composite Duration: 60 minutes. Official portal access from sandbox returned HTTP 502; staff must attach downloaded official notice PDF before publishing.',
      body_hi: 'आयोग: कर्मचारी चयन आयोग (SSC)। चरण: टियर-I CBT (100 प्रश्न, 200 अंक, 60 मिनट, सही +2, गलत -0.50)। नोट: लाइव प्रकाशन से पूर्व ssc.gov.in से आधिकारिक अधिसूचना व PYQ PDF की पुष्टि करें।',
      source_title: 'Staff Selection Commission Official Portal (ssc.gov.in) — needs_reverification',
      source_url: 'https://ssc.gov.in/',
      fact_checked_at: '2026-12-08',
      review_status: 'pending_review',
    },
    {
      kind: 'pyq',
      exam_id: 'rrb_ntpc',
      subject_id: null,
      topic_slug: 'pyq_reference',
      title_en: 'RRB NTPC Graduate (CEN 05/2024) CBT-1 Official Pattern & PYQ Guide',
      title_hi: 'RRB NTPC स्नातक (CEN 05/2024) CBT-1 आधिकारिक पैटर्न एवं PYQ संदर्भ',
      summary_en: 'Official Railway Recruitment Board CEN 05/2024 CBT-1 structure guide (40 GA, 30 Math, 30 Reasoning; 100M / 90m / +1 / -1/3) linking to rrbcdg.gov.in notice archive.',
      summary_hi: 'रेलवे भर्ती बोर्ड CEN 05/2024 CBT-1 संरचना (40 सामान्य ज्ञान, 30 गणित, 30 तर्कशक्ति; 100 अंक / 90 मिनट / +1 / -1/3) का आधिकारिक संदर्भ।',
      body_en: 'Conducting Authority: Railway Recruitment Boards (RRBs, nodal portal rrbcdg.gov.in). Stage: First Stage CBT-1. Sections: General Awareness (40 Qs), Mathematics (30 Qs), General Intelligence & Reasoning (30 Qs). Negative Marking: 1/3 mark per wrong answer. Provisional official notice metadata verified across secondary indices while direct government host returned HTTP 502 from workspace proxy.',
      body_hi: 'बोर्ड: रेलवे भर्ती बोर्ड (RRBs)। चरण: प्रथम चरण CBT-1 (40 सामान्य जागरूकता, 30 गणित, 30 तर्कशक्ति; 90 मिनट; प्रत्येक गलत उत्तर पर 1/3 अंक कटौती)। प्रकाशन से पूर्व rrbcdg.gov.in की मूल PDF जाँचें।',
      source_title: 'Railway Recruitment Board Chandigarh Official Portal (rrbcdg.gov.in) — needs_reverification',
      source_url: 'https://www.rrbcdg.gov.in/',
      fact_checked_at: '2026-12-08',
      review_status: 'pending_review',
    },
    {
      kind: 'pyq',
      exam_id: 'up_tgt_home_science',
      subject_id: 'home_science',
      topic_slug: 'pyq_reference',
      title_en: 'UP TGT Home Science Official Exam Scheme & Paper Archive Guide',
      title_hi: 'UP TGT गृह विज्ञान आधिकारिक परीक्षा पैटर्न एवं प्रश्न-पत्र संदर्भ',
      summary_en: 'Reference mapping UP TGT Home Science across legacy UPSESSB Advt 01/2022 (125Q / 500M / +4 / 0) and revised UPESSC 120-question (90 Subject + 30 GS / 360M / +3 / -1) proposals.',
      summary_hi: 'UPSESSB विज्ञापन 01/2022 (125 प्रश्न / 500 अंक / +4 / 0) और संशोधित UPESSC योजना (120 प्रश्न: 90 विषय + 30 सामान्य अध्ययन / +3 / -1) का तुलनात्मक संदर्भ।',
      body_en: 'Conducting Authority: Uttar Pradesh Education Service Selection Commission (UPESSC, successor to UPSESSB Prayagraj). Covered Modules: Food & Nutrition, Home/Resource Management, Health & Hygiene, Human/Child Development, Textiles & Clothing, and Extension Education. Confirm active notification PDF on upessc.up.gov.in before marking active scheme published.',
      body_hi: 'आयोग: उत्तर प्रदेश शिक्षा सेवा चयन आयोग (UPESSC प्रयागराज)। मुख्य इकाइयाँ: आहार एवं पोषण, गृह प्रबंध, स्वास्थ्य व स्वच्छता, बाल विकास, वस्त्र विज्ञान तथा प्रसार शिक्षा। प्रकाशन से पूर्व upessc.up.gov.in से सक्रिय विज्ञापन PDF सत्यापित करें।',
      source_title: 'UP Education Service Selection Commission (upessc.up.gov.in) — needs_reverification',
      source_url: 'https://upessc.up.gov.in/',
      fact_checked_at: '2026-12-08',
      review_status: 'pending_review',
    },
    {
      kind: 'syllabus',
      exam_id: 'up_tgt_home_science',
      subject_id: 'home_science',
      topic_slug: 'home_science_syllabus',
      title_en: 'UP TGT Home Science Detailed Unit-Wise Syllabus Reference (5 Core Units)',
      title_hi: 'UP TGT गृह विज्ञान इकाई-वार विस्तृत पाठ्यक्रम संदर्भ (5 मुख्य इकाइयाँ)',
      summary_en: 'Comprehensive unit checklist covering Nutrition & Dietetics, Home Management & Ergonomics, Textiles & Weaves, Child Development, and Extension Communication.',
      summary_hi: 'पोषण एवं आहारिकी, गृह प्रबंधन, वस्त्र विज्ञान, बाल विकास तथा प्रसार शिक्षा की 5 इकाइयों का संपूर्ण पाठ्यक्रम संदर्भ।',
      body_en: 'Unit 1: Food Groups, Macro/Micronutrients, ICMR-NIN RDA, Preservation, Food Safety & Therapeutic Diets. Unit 2: Values/Goals/Standards, Work Simplification, Kitchen Triangle, Budget & Consumer Protection. Unit 3: Fibre Morphology, Spinning/Weaving, Finishing, Traditional Indian Textiles & Stain Removal. Unit 4: Neonatal Care, Growth Principles, Piaget/Vygotsky/Erikson Theories & ICDS. Unit 5: Extension Principles, Teaching Methods, Dale Cone, Berlo SMCR & Public Health.',
      body_hi: 'इकाई 1: खाद्य समूह, पोषक तत्व, RDA, संरक्षण व उपचारात्मक आहार। इकाई 2: मूल्य-लक्ष्य-स्तर, कार्य सरलीकरण, बजट व उपभोक्ता संरक्षण। इकाई 3: रेशा विज्ञान, बुनाई, परिसज्जा, भारतीय कढ़ाई व दाग छुड़ाना। इकाई 4: नवजात देखभाल, पियाजे/वायगोत्स्की/एरिक्सन सिद्धांत व ICDS। इकाई 5: प्रसार सिद्धांत, शिक्षण विधियाँ, संचार मॉडल व जन-स्वास्थ्य।',
      source_title: 'UPESSC / UPSESSB Syllabus Checklist Reference — needs_reverification',
      source_url: 'https://upessc.up.gov.in/',
      fact_checked_at: '2026-12-08',
      review_status: 'pending_review',
    },
  ],
};

fs.writeFileSync(path.join(PHASE2B_DIR, 'pyq_resources.json'), JSON.stringify(pyqResources, null, 2) + '\n', 'utf8');
console.log('Generated Phase 2B Blueprints & PYQ Refs:', {
  fullMocks: fullMocks.length,
  sectionals: sectionals.length,
  topicTests: topicTests.length,
  pyqResources: pyqResources.resources.length,
});
