/**
 * Canonical Subject Pools & Versioned Exam Catalog for Mock Setu 2.0.
 * Preserves all 8 V1 exam IDs & subject IDs while adding expandable categories,
 * verification metadata, language policies, and exact rational marking configs.
 */

export const SUBJECT_POOLS = {
  quant: {
    id: 'quant',
    name_en: 'Quantitative Aptitude / Mathematics',
    name_hi: 'संख्यात्मक अभिरुचि / गणित'
  },
  reasoning: {
    id: 'reasoning',
    name_en: 'General Intelligence & Reasoning',
    name_hi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति'
  },
  ga: {
    id: 'ga',
    name_en: 'General Awareness / GK',
    name_hi: 'सामान्य जागरूकता / सामान्य ज्ञान'
  },
  english: {
    id: 'english',
    name_en: 'English Language & Comprehension',
    name_hi: 'अंग्रेज़ी भाषा एवं बोध'
  },
  science: {
    id: 'science',
    name_en: 'General Science',
    name_hi: 'सामान्य विज्ञान'
  },
  home_science: {
    id: 'home_science',
    name_en: 'Home Science',
    name_hi: 'गृह विज्ञान'
  },
  hindi_english_gd: {
    id: 'hindi_english_gd',
    name_en: 'Hindi / English (GD Optional)',
    name_hi: 'हिंदी / अंग्रेज़ी (GD वैकल्पिक)'
  }
};

export const V1_POOL_TO_CANONICAL = {
  reasoning_general: 'reasoning',
  reasoning_banking: 'reasoning',
  ga_ssc: 'ga',
  ga_railways: 'ga',
  science_rrb: 'science',
  quant_ssc: 'quant',
  quant_banking: 'quant',
  english_general: 'english',
  hindi_english_gd: 'hindi_english_gd',
  home_science: 'home_science'
};

export const BASE_EXAM_CATALOG = [
  {
    id: 'ssc',
    name: 'SSC',
    name_hi: 'एसएससी (SSC)',
    fullName: 'Staff Selection Commission',
    exams: [
      {
        id: 'ssc_cgl',
        name: 'SSC CGL (Tier 1)',
        stage: 'Tier 1',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 2, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 2 },
        subjects: [
          { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 25, durationMin: 15, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 25, durationMin: 15, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 25, durationMin: 15, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'english', name: 'English Comprehension', totalQuestions: 25, durationMin: 15, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      },
      {
        id: 'ssc_chsl',
        name: 'SSC CHSL (Tier 1)',
        stage: 'Tier 1',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 2, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 2 },
        subjects: [
          { id: 'english', name: 'English Language', totalQuestions: 25, durationMin: 15, subjectPool: 'english', pool: 'english_general', languages: ['en'] },
          { id: 'reasoning', name: 'General Intelligence', totalQuestions: 25, durationMin: 15, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 25, durationMin: 15, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 25, durationMin: 15, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'ssc_gd',
        name: 'SSC GD Constable',
        stage: 'CBT',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 2, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 20, durationMin: 15, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Knowledge & Awareness', totalQuestions: 20, durationMin: 15, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'quant', name: 'Elementary Mathematics', totalQuestions: 20, durationMin: 15, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'hindi_english', name: 'Hindi / English', totalQuestions: 20, durationMin: 15, subjectPool: 'hindi_english_gd', pool: 'hindi_english_gd', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'ssc_cpo',
        name: 'SSC CPO (Paper 1)',
        stage: 'Paper 1',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 50, durationMin: 30, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Knowledge', totalQuestions: 50, durationMin: 30, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 50, durationMin: 30, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'english', name: 'English Comprehension', totalQuestions: 50, durationMin: 30, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      },
      {
        id: 'ssc_mts',
        name: 'SSC MTS (Draft Practice Config)',
        stage: 'Paper 1',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 3, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 1 },
        subjects: [
          { id: 'quant', name: 'Numerical & Mathematical Ability', totalQuestions: 20, durationMin: 22, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 20, durationMin: 23, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 25, durationMin: 22, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'english', name: 'English Language & Comprehension', totalQuestions: 25, durationMin: 23, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      },
      {
        id: 'ssc_selection_post',
        name: 'SSC Selection Post (Draft Practice Config)',
        stage: 'CBT',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 2, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 2 },
        subjects: [
          { id: 'reasoning', name: 'General Intelligence', totalQuestions: 25, durationMin: 15, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 25, durationMin: 15, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 25, durationMin: 15, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'english', name: 'English Language', totalQuestions: 25, durationMin: 15, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      },
      {
        id: 'ssc_stenographer',
        name: 'SSC Stenographer (Draft Practice Config)',
        stage: 'CBT',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 50, durationMin: 35, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 50, durationMin: 25, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'english', name: 'English Language & Comprehension', totalQuestions: 100, durationMin: 60, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      }
    ]
  },
  {
    id: 'banking',
    name: 'Banking',
    name_hi: 'बैंकिंग (IBPS / SBI)',
    fullName: 'IBPS / SBI',
    exams: [
      {
        id: 'ibps_po',
        name: 'IBPS PO (Prelims)',
        stage: 'Prelims',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: true,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'english', name: 'English Language', totalQuestions: 30, durationMin: 20, subjectPool: 'english', pool: 'english_general', languages: ['en'] },
          { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 35, durationMin: 20, subjectPool: 'quant', pool: 'quant_banking', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 35, durationMin: 20, subjectPool: 'reasoning', pool: 'reasoning_banking', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'sbi_clerk',
        name: 'SBI Clerk (Prelims)',
        stage: 'Prelims',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: true,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'english', name: 'English Language', totalQuestions: 30, durationMin: 20, subjectPool: 'english', pool: 'english_general', languages: ['en'] },
          { id: 'numerical', name: 'Numerical Ability', totalQuestions: 35, durationMin: 20, subjectPool: 'quant', pool: 'quant_banking', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 35, durationMin: 20, subjectPool: 'reasoning', pool: 'reasoning_banking', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'ibps_clerk',
        name: 'IBPS Clerk / CSA (Draft Practice Config)',
        stage: 'Prelims',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: true,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'english', name: 'English Language', totalQuestions: 30, durationMin: 20, subjectPool: 'english', pool: 'english_general', languages: ['en'] },
          { id: 'numerical', name: 'Numerical Ability', totalQuestions: 35, durationMin: 20, subjectPool: 'quant', pool: 'quant_banking', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 35, durationMin: 20, subjectPool: 'reasoning', pool: 'reasoning_banking', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'rrb_office_assistant',
        name: 'IBPS RRB Office Assistant (Draft Practice Config)',
        stage: 'Prelims',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'bilingual_all',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'reasoning', name: 'Reasoning', totalQuestions: 40, durationMin: 25, subjectPool: 'reasoning', pool: 'reasoning_banking', languages: ['en', 'hi'] },
          { id: 'numerical', name: 'Numerical Ability', totalQuestions: 40, durationMin: 20, subjectPool: 'quant', pool: 'quant_banking', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'sbi_po',
        name: 'SBI PO (Draft Practice Config)',
        stage: 'Prelims',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: true,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'english', name: 'English Language', totalQuestions: 30, durationMin: 20, subjectPool: 'english', pool: 'english_general', languages: ['en'] },
          { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 35, durationMin: 20, subjectPool: 'quant', pool: 'quant_banking', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 35, durationMin: 20, subjectPool: 'reasoning', pool: 'reasoning_banking', languages: ['en', 'hi'] }
        ]
      }
    ]
  },
  {
    id: 'railways',
    name: 'Railways',
    name_hi: 'रेलवे (RRB)',
    fullName: 'Railway Recruitment Board (RRB)',
    exams: [
      {
        id: 'rrb_ntpc',
        name: 'RRB NTPC (CBT 1)',
        stage: 'CBT 1',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'bilingual_all',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 3 },
        subjects: [
          { id: 'maths', name: 'Mathematics', totalQuestions: 30, durationMin: 30, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 30, durationMin: 30, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 40, durationMin: 30, subjectPool: 'ga', pool: 'ga_railways', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'rrb_group_d',
        name: 'RRB Group D',
        stage: 'CBT',
        version: 1,
        verificationStatus: 'practice_draft',
        isV1Core: true,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'bilingual_all',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 3 },
        subjects: [
          { id: 'science', name: 'General Science', totalQuestions: 25, durationMin: 23, subjectPool: 'science', pool: 'science_rrb', languages: ['en', 'hi'] },
          { id: 'maths', name: 'Mathematics', totalQuestions: 25, durationMin: 22, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 30, durationMin: 27, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 20, durationMin: 18, subjectPool: 'ga', pool: 'ga_railways', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'rrb_alp',
        name: 'RRB ALP (CBT 1 — Draft Config)',
        stage: 'CBT 1',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'bilingual_all',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 3 },
        subjects: [
          { id: 'maths', name: 'Mathematics', totalQuestions: 20, durationMin: 15, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Mental Ability', totalQuestions: 25, durationMin: 20, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'science', name: 'General Science', totalQuestions: 20, durationMin: 15, subjectPool: 'science', pool: 'science_rrb', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Awareness', totalQuestions: 10, durationMin: 10, subjectPool: 'ga', pool: 'ga_railways', languages: ['en', 'hi'] }
        ]
      }
    ]
  },
  {
    id: 'teaching',
    name: 'Teaching',
    name_hi: 'शिक्षण (Teaching)',
    fullName: 'CTET / UPTET / UP TGT-PGT',
    exams: [
      {
        id: 'up_tgt_home_science',
        name: 'UP TGT Home Science (Draft Practice Config)',
        stage: 'Subject Exam',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'bilingual_all',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 4, denominator: 1 },
        negativeMarks: { numerator: 0, denominator: 1 },
        subjects: [
          { id: 'home_science', name: 'Home Science (गृह विज्ञान)', totalQuestions: 125, durationMin: 120, subjectPool: 'home_science', pool: 'home_science', languages: ['en', 'hi'] }
        ]
      },
      {
        id: 'ctet_draft',
        name: 'CTET (Draft Catalog Entry)',
        stage: 'Paper 1 / 2',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'bilingual_all',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 0, denominator: 1 },
        subjects: [
          { id: 'maths', name: 'Mathematics', totalQuestions: 30, durationMin: 30, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'science', name: 'Science / EVS', totalQuestions: 30, durationMin: 30, subjectPool: 'science', pool: 'science_rrb', languages: ['en', 'hi'] }
        ]
      }
    ]
  },
  {
    id: 'state_exams',
    name: 'State Exams',
    name_hi: 'राज्य परीक्षाएँ',
    fullName: 'UPSSSC / State Police',
    exams: [
      {
        id: 'upsssc_pet',
        name: 'UPSSSC PET (Draft Practice Config)',
        stage: 'Written / OMR-style',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 4 },
        subjects: [
          { id: 'ga', name: 'General Awareness & GK', totalQuestions: 50, durationMin: 60, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'quant', name: 'Elementary Arithmetic & DI', totalQuestions: 25, durationMin: 30, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'reasoning', name: 'Logic & Reasoning', totalQuestions: 10, durationMin: 15, subjectPool: 'reasoning', pool: 'reasoning_general', languages: ['en', 'hi'] },
          { id: 'english', name: 'General English', totalQuestions: 5, durationMin: 15, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      }
    ]
  },
  {
    id: 'defence',
    name: 'Defence',
    name_hi: 'रक्षा परीक्षाएँ',
    fullName: 'CDS / Agniveer',
    exams: [
      {
        id: 'defence_practice',
        name: 'Defence General Practice (Draft Config)',
        stage: 'Written / CBT',
        version: 1,
        verificationStatus: 'draft',
        isV1Core: false,
        sourceTitle: null,
        sourceUrl: null,
        noticeDate: null,
        effectiveCycle: null,
        verifiedDate: null,
        languagePolicy: 'section_specific',
        sectionalLock: false,
        answeredMarkedCountsAsAttempted: true,
        positiveMarks: { numerator: 1, denominator: 1 },
        negativeMarks: { numerator: 1, denominator: 3 },
        subjects: [
          { id: 'maths', name: 'Mathematics', totalQuestions: 25, durationMin: 25, subjectPool: 'quant', pool: 'quant_ssc', languages: ['en', 'hi'] },
          { id: 'science', name: 'General Science', totalQuestions: 25, durationMin: 25, subjectPool: 'science', pool: 'science_rrb', languages: ['en', 'hi'] },
          { id: 'ga', name: 'General Knowledge', totalQuestions: 25, durationMin: 20, subjectPool: 'ga', pool: 'ga_ssc', languages: ['en', 'hi'] },
          { id: 'english', name: 'English', totalQuestions: 25, durationMin: 20, subjectPool: 'english', pool: 'english_general', languages: ['en'] }
        ]
      }
    ]
  }
];

export function mergeCatalogWithOverrides(overrides = []) {
  const catalog = structuredClone(BASE_EXAM_CATALOG);
  if (!Array.isArray(overrides) || overrides.length === 0) return catalog;

  for (const ov of overrides) {
    if (!ov || !ov.id) continue;
    let placed = false;
    for (const cat of catalog) {
      const idx = cat.exams.findIndex((e) => e.id === ov.id);
      if (idx !== -1) {
        cat.exams[idx] = { ...cat.exams[idx], ...ov };
        placed = true;
        break;
      }
    }
    if (!placed && ov.categoryId) {
      let targetCat = catalog.find((c) => c.id === ov.categoryId);
      if (!targetCat) {
        targetCat = {
          id: ov.categoryId,
          name: ov.categoryName || ov.categoryId,
          name_hi: ov.categoryName || ov.categoryId,
          fullName: ov.categoryFullName || ov.categoryName || ov.categoryId,
          exams: []
        };
        catalog.push(targetCat);
      }
      targetCat.exams.push(ov);
    }
  }
  return catalog;
}

export function findExamInCatalog(catalog, examId) {
  for (const cat of catalog) {
    const exam = cat.exams.find((e) => e.id === examId);
    if (exam) return { category: cat, exam };
  }
  return null;
}

export function resolveSubjectPoolForExamSubject(examSubject) {
  if (!examSubject) return null;
  if (examSubject.subjectPool && SUBJECT_POOLS[examSubject.subjectPool]) {
    return examSubject.subjectPool;
  }
  if (examSubject.pool && V1_POOL_TO_CANONICAL[examSubject.pool]) {
    return V1_POOL_TO_CANONICAL[examSubject.pool];
  }
  return examSubject.id || null;
}
