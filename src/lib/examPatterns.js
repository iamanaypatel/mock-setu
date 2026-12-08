/**
 * Mock Setu 4.0 — Comprehensive Exam Pattern & Taxonomy Registry
 * Zero fabricated notification PDFs, cycle dates, or fake cutoffs.
 * Unverified cycle specifications remain labeled "needs_reverification" or "practice_draft"
 * until human administrators confirm against the official conducting body URL.
 */

export const EXAM_CATEGORIES = Object.freeze([
  { id: 'ssc', name_en: 'SSC Exams', name_hi: 'SSC परीक्षाएँ', description_en: 'SSC CGL, CHSL, MTS, GD Constable & CPO practice tracks.' },
  { id: 'railways', name_en: 'Railways (RRB)', name_hi: 'रेलवे (RRB)', description_en: 'RRB NTPC Graduate, NTPC Undergraduate, Group D, ALP & Technician CBT.' },
  { id: 'banking', name_en: 'Banking', name_hi: 'बैंकिंग', description_en: 'IBPS PO, IBPS Clerk/CSA, SBI PO & SBI Clerk sectional-timed mocks.' },
  { id: 'teaching', name_en: 'Teaching', name_hi: 'शिक्षण परीक्षाएँ', description_en: 'CTET, UPTET, UP TGT Home Science, UP TGT & UP PGT preparation.' },
  { id: 'state', name_en: 'UP State Exams', name_hi: 'उ.प्र. राज्य परीक्षाएँ', description_en: 'UP Police Constable, UPSSSC PET & UP Lekhpal practice.' },
  { id: 'defence', name_en: 'Defence', name_hi: 'रक्षा परीक्षाएँ', description_en: 'NDA, CDS & AFCAT aptitude practice.' },
  { id: 'engineering_cs', name_en: 'Engineering & Computer', name_hi: 'इंजीनियरिंग एवं कंप्यूटर', description_en: 'GATE CS, Technical Recruitment, Computer Awareness & CCC.' },
]);

export const SUBJECT_TARGETS = Object.freeze([
  { id: 'quant', name_en: 'Quantitative Aptitude', name_hi: 'मात्रात्मक अभिरुचि (गणित)', target: 2000 },
  { id: 'reasoning', name_en: 'Reasoning Ability', name_hi: 'तर्कशक्ति परीक्षण', target: 2000 },
  { id: 'ga', name_en: 'General Knowledge & Current Affairs', name_hi: 'सामान्य ज्ञान एवं समसामयिकी', target: 1500 },
  { id: 'science', name_en: 'General Science', name_hi: 'सामान्य विज्ञान', target: 1000 },
  { id: 'english', name_en: 'English Language', name_hi: 'अंग्रेज़ी भाषा', target: 1000 },
  { id: 'hindi', name_en: 'Hindi Language', name_hi: 'हिन्दी भाषा', target: 750 },
  { id: 'computer', name_en: 'Computer Awareness', name_hi: 'कंप्यूटर जागरूकता', target: 750 },
  { id: 'home_science', name_en: 'Home Science', name_hi: 'गृह विज्ञान', target: 500 },
  { id: 'teaching', name_en: 'Teaching Aptitude', name_hi: 'शिक्षण अभिरुचि / बाल विकास', target: 500 },
]);

export const EXAM_PATTERNS = Object.freeze([
  // SSC
  {
    id: 'ssc_cgl', slug: 'ssc-cgl', categoryId: 'ssc',
    title_en: 'SSC CGL', title_hi: 'SSC CGL',
    conductingOrg: 'Staff Selection Commission (SSC)', recruitmentCycle: 'SSC CGL Notice of Examination (verify cycle PDF directly on ssc.gov.in)',
    stage: 'Tier-I (Preliminary)', officialPortalUrl: 'https://ssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: '2026-12-08', verificationStatus: 'needs_reverification',
    verificationNotes: 'Verified via search index against ssc.gov.in scheme (100Q / 200M / 60m / +2 / -0.50); direct HTTP fetch to ssc.gov.in returned 502 from workspace proxy, so keep full mocks pending direct PDF verification.',
    totalQuestions: 100, totalMarks: 200, durationMin: 60,
    positiveMarks: '2', negativeMarks: '0.50', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual (EN/HI except English section)', supportedQuestionTypes: ['single_mcq'], priority: true,
    subjectDistribution: [
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 25, marks: 50 },
      { subject_id: 'ga', label: 'General Awareness', questions: 25, marks: 50 },
      { subject_id: 'quant', label: 'Quantitative Aptitude', questions: 25, marks: 50 },
      { subject_id: 'english', label: 'English Comprehension', questions: 25, marks: 50 },
    ],
  },
  {
    id: 'ssc_chsl', slug: 'ssc-chsl', categoryId: 'ssc',
    title_en: 'SSC CHSL', title_hi: 'SSC CHSL',
    conductingOrg: 'Staff Selection Commission (SSC)', recruitmentCycle: 'Cycle verification required',
    stage: 'Tier-I', officialPortalUrl: 'https://ssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 200, durationMin: 60,
    positiveMarks: '2', negativeMarks: '0.50', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual (EN/HI except English section)', supportedQuestionTypes: ['single_mcq'], priority: true,
    subjectDistribution: [
      { subject_id: 'english', label: 'English Language', questions: 25, marks: 50 },
      { subject_id: 'reasoning', label: 'General Intelligence', questions: 25, marks: 50 },
      { subject_id: 'quant', label: 'Quantitative Aptitude', questions: 25, marks: 50 },
      { subject_id: 'ga', label: 'General Awareness', questions: 25, marks: 50 },
    ],
  },
  {
    id: 'ssc_mts', slug: 'ssc-mts', categoryId: 'ssc',
    title_en: 'SSC MTS', title_hi: 'SSC MTS',
    conductingOrg: 'Staff Selection Commission (SSC)', recruitmentCycle: 'Cycle verification required',
    stage: 'Session I + Session II CBE', officialPortalUrl: 'https://ssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 90, totalMarks: 270, durationMin: 90,
    positiveMarks: '3', negativeMarks: '0 (Session I) / 1 (Session II)', sectionalTiming: true, sectionalLock: true,
    languagePolicy: 'bilingual (Session I/II)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'quant', label: 'Numerical & Mathematical Ability', questions: 20, marks: 60 },
      { subject_id: 'reasoning', label: 'Reasoning Ability & Problem Solving', questions: 20, marks: 60 },
      { subject_id: 'ga', label: 'General Awareness', questions: 25, marks: 75 },
      { subject_id: 'english', label: 'English Language & Comprehension', questions: 25, marks: 75 },
    ],
  },
  {
    id: 'ssc_gd', slug: 'ssc-gd', categoryId: 'ssc',
    title_en: 'SSC GD Constable', title_hi: 'SSC GD कॉन्स्टेबल',
    conductingOrg: 'Staff Selection Commission (SSC)', recruitmentCycle: 'Cycle verification required',
    stage: 'CBE', officialPortalUrl: 'https://ssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 80, totalMarks: 160, durationMin: 60,
    positiveMarks: '2', negativeMarks: '0.25', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual (+ English/Hindi option)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 20, marks: 40 },
      { subject_id: 'ga', label: 'General Knowledge & Awareness', questions: 20, marks: 40 },
      { subject_id: 'quant', label: 'Elementary Mathematics', questions: 20, marks: 40 },
      { subject_id: 'hindi', label: 'English / Hindi Choice', questions: 20, marks: 40 },
    ],
  },
  {
    id: 'ssc_cpo', slug: 'ssc-cpo', categoryId: 'ssc',
    title_en: 'SSC CPO', title_hi: 'SSC CPO',
    conductingOrg: 'Staff Selection Commission (SSC)', recruitmentCycle: 'Cycle verification required',
    stage: 'Paper-I', officialPortalUrl: 'https://ssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 200, totalMarks: 200, durationMin: 120,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual (EN/HI)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 50, marks: 50 },
      { subject_id: 'ga', label: 'General Knowledge & Awareness', questions: 50, marks: 50 },
      { subject_id: 'quant', label: 'Quantitative Aptitude', questions: 50, marks: 50 },
      { subject_id: 'english', label: 'English Comprehension', questions: 50, marks: 50 },
    ],
  },
  // Railways (RRB)
  {
    id: 'rrb_ntpc', slug: 'rrb-ntpc', categoryId: 'railways',
    title_en: 'RRB NTPC (Graduate)', title_hi: 'RRB NTPC (स्नातक)',
    conductingOrg: 'Railway Recruitment Boards (RRBs)', recruitmentCycle: 'CEN 05/2024 (Graduate) CBT-1 structure (verify cycle addendum directly on rrbcdg.gov.in)',
    stage: 'CBT-1', officialPortalUrl: 'https://www.rrbcdg.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: '2026-12-08', verificationStatus: 'needs_reverification',
    verificationNotes: 'Verified structure across CEN 05/2024 Graduate & CEN 06/2024 UG summaries (100Q / 100M / 90m / +1 / -1/3); direct HTTP fetch to rrbcdg.gov.in returned 502 from workspace proxy.',
    totalQuestions: 100, totalMarks: 100, durationMin: 90,
    positiveMarks: '1', negativeMarks: '1/3', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'], priority: true,
    subjectDistribution: [
      { subject_id: 'ga', label: 'General Awareness', questions: 40, marks: 40 },
      { subject_id: 'quant', label: 'Mathematics', questions: 30, marks: 30 },
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 30, marks: 30 },
    ],
  },
  {
    id: 'rrb_ntpc_ug', slug: 'rrb-ntpc-ug', categoryId: 'railways',
    title_en: 'RRB NTPC (Undergraduate)', title_hi: 'RRB NTPC (12वीं स्तर)',
    conductingOrg: 'Railway Recruitment Boards (RRBs)', recruitmentCycle: 'Cycle verification required',
    stage: 'CBT-1 (10+2 Level)', officialPortalUrl: 'https://www.rrbcdg.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 90,
    positiveMarks: '1', negativeMarks: '1/3', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'], priority: true,
    subjectDistribution: [
      { subject_id: 'ga', label: 'General Awareness', questions: 40, marks: 40 },
      { subject_id: 'quant', label: 'Mathematics', questions: 30, marks: 30 },
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 30, marks: 30 },
    ],
  },
  {
    id: 'rrb_group_d', slug: 'rrb-group-d', categoryId: 'railways',
    title_en: 'RRB Group D (Level-1)', title_hi: 'RRB ग्रुप D',
    conductingOrg: 'Railway Recruitment Boards (RRBs)', recruitmentCycle: 'Cycle verification required',
    stage: 'Single Stage CBT', officialPortalUrl: 'https://www.rrbcdg.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 90,
    positiveMarks: '1', negativeMarks: '1/3', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'science', label: 'General Science', questions: 25, marks: 25 },
      { subject_id: 'quant', label: 'Mathematics', questions: 25, marks: 25 },
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 30, marks: 30 },
      { subject_id: 'ga', label: 'General Awareness & CA', questions: 20, marks: 20 },
    ],
  },
  {
    id: 'rrb_alp', slug: 'rrb-alp', categoryId: 'railways',
    title_en: 'RRB ALP', title_hi: 'RRB ALP',
    conductingOrg: 'Railway Recruitment Boards (RRBs)', recruitmentCycle: 'Cycle verification required',
    stage: 'CBT-1', officialPortalUrl: 'https://www.rrbcdg.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 75, totalMarks: 75, durationMin: 60,
    positiveMarks: '1', negativeMarks: '1/3', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'quant', label: 'Mathematics', questions: 20, marks: 20 },
      { subject_id: 'reasoning', label: 'Mental Ability', questions: 25, marks: 25 },
      { subject_id: 'science', label: 'General Science', questions: 20, marks: 20 },
      { subject_id: 'ga', label: 'General Awareness', questions: 10, marks: 10 },
    ],
  },
  {
    id: 'rrb_technician', slug: 'rrb-technician', categoryId: 'railways',
    title_en: 'RRB Technician Grade III', title_hi: 'RRB तकनीशियन',
    conductingOrg: 'Railway Recruitment Boards (RRBs)', recruitmentCycle: 'Cycle verification required',
    stage: 'CBT', officialPortalUrl: 'https://www.rrbcdg.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 90,
    positiveMarks: '1', negativeMarks: '1/3', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'quant', label: 'Mathematics', questions: 25, marks: 25 },
      { subject_id: 'reasoning', label: 'General Intelligence & Reasoning', questions: 25, marks: 25 },
      { subject_id: 'science', label: 'General Science', questions: 40, marks: 40 },
      { subject_id: 'ga', label: 'General Awareness', questions: 10, marks: 10 },
    ],
  },
  // Banking
  {
    id: 'ibps_po', slug: 'ibps-po', categoryId: 'banking',
    title_en: 'IBPS PO', title_hi: 'IBPS PO',
    conductingOrg: 'Institute of Banking Personnel Selection (IBPS)', recruitmentCycle: 'Cycle verification required',
    stage: 'Prelims', officialPortalUrl: 'https://www.ibps.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 60,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: true, sectionalLock: true,
    languagePolicy: 'bilingual (except English)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'English Language', questions: 30, marks: 30 },
      { subject_id: 'quant', label: 'Quantitative Aptitude', questions: 35, marks: 35 },
      { subject_id: 'reasoning', label: 'Reasoning Ability', questions: 35, marks: 35 },
    ],
  },
  {
    id: 'ibps_clerk', slug: 'ibps-clerk', categoryId: 'banking',
    title_en: 'IBPS Clerk / CSA', title_hi: 'IBPS क्लर्क / CSA',
    conductingOrg: 'IBPS', recruitmentCycle: 'Cycle verification required',
    stage: 'Prelims', officialPortalUrl: 'https://www.ibps.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 60,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: true, sectionalLock: true,
    languagePolicy: 'bilingual (except English)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'English Language', questions: 30, marks: 30 },
      { subject_id: 'quant', label: 'Numerical Ability', questions: 35, marks: 35 },
      { subject_id: 'reasoning', label: 'Reasoning Ability', questions: 35, marks: 35 },
    ],
  },
  {
    id: 'sbi_po', slug: 'sbi-po', categoryId: 'banking',
    title_en: 'SBI PO', title_hi: 'SBI PO',
    conductingOrg: 'State Bank of India (SBI)', recruitmentCycle: 'Cycle verification required',
    stage: 'Prelims', officialPortalUrl: 'https://sbi.co.in/web/careers',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 60,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: true, sectionalLock: true,
    languagePolicy: 'bilingual (except English)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'English Language', questions: 40, marks: 40 },
      { subject_id: 'quant', label: 'Quantitative Aptitude', questions: 30, marks: 30 },
      { subject_id: 'reasoning', label: 'Reasoning Ability', questions: 30, marks: 30 },
    ],
  },
  {
    id: 'sbi_clerk', slug: 'sbi-clerk', categoryId: 'banking',
    title_en: 'SBI Clerk', title_hi: 'SBI क्लर्क',
    conductingOrg: 'State Bank of India (SBI)', recruitmentCycle: 'Cycle verification required',
    stage: 'Prelims', officialPortalUrl: 'https://sbi.co.in/web/careers',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 60,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: true, sectionalLock: true,
    languagePolicy: 'bilingual (except English)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'English Language', questions: 30, marks: 30 },
      { subject_id: 'quant', label: 'Numerical Ability', questions: 35, marks: 35 },
      { subject_id: 'reasoning', label: 'Reasoning Ability', questions: 35, marks: 35 },
    ],
  },
  // Teaching
  {
    id: 'ctet', slug: 'ctet', categoryId: 'teaching',
    title_en: 'CTET (Paper I & II)', title_hi: 'CTET (पेपर I एवं II)',
    conductingOrg: 'CBSE', recruitmentCycle: 'Cycle verification required',
    stage: 'Paper-I Primary Practice', officialPortalUrl: 'https://ctet.nic.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 150, totalMarks: 150, durationMin: 150,
    positiveMarks: '1', negativeMarks: '0', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'teaching', label: 'Child Development & Pedagogy', questions: 30, marks: 30 },
      { subject_id: 'hindi', label: 'Language I (Hindi)', questions: 30, marks: 30 },
      { subject_id: 'english', label: 'Language II (English)', questions: 30, marks: 30 },
      { subject_id: 'quant', label: 'Mathematics', questions: 30, marks: 30 },
      { subject_id: 'ga', label: 'Environmental Studies / Science & Social', questions: 30, marks: 30 },
    ],
  },
  {
    id: 'uptet', slug: 'uptet', categoryId: 'teaching',
    title_en: 'UPTET', title_hi: 'UPTET',
    conductingOrg: 'UPBEB / UPESSC', recruitmentCycle: 'Cycle verification required',
    stage: 'Paper-I / II', officialPortalUrl: 'https://updeled.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 150, totalMarks: 150, durationMin: 150,
    positiveMarks: '1', negativeMarks: '0', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'teaching', label: 'Child Development & Pedagogy', questions: 30, marks: 30 },
      { subject_id: 'hindi', label: 'Hindi Language', questions: 30, marks: 30 },
      { subject_id: 'english', label: 'Language II', questions: 30, marks: 30 },
      { subject_id: 'quant', label: 'Mathematics', questions: 30, marks: 30 },
      { subject_id: 'ga', label: 'Environmental Studies', questions: 30, marks: 30 },
    ],
  },
  {
    id: 'up_tgt_home_science', slug: 'up-tgt-home-science', categoryId: 'teaching',
    title_en: 'UP TGT Home Science', title_hi: 'UP TGT गृह विज्ञान',
    conductingOrg: 'UPESSC (formerly UPSESSB)', recruitmentCycle: 'UPSESSB Advt 01/2022 legacy 125Q / Revised UPESSC 120Q (90 HS + 30 GS) — verify active cycle notice on upessc.up.gov.in',
    stage: 'Written Examination', officialPortalUrl: 'https://upessc.up.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: '2026-12-08', verificationStatus: 'needs_reverification',
    verificationNotes: 'Legacy UPSESSB Advt 01/2022 pattern: 125 Home Science MCQs / 500M / 120m (+4 / 0). Revised UPESSC scheme reports 120Q (90 Home Science + 30 GS) / 360M / +3 / -1 / 120m. Direct portal HTTP returned 502 from proxy; keep full mock pending admin PDF check.',
    totalQuestions: 125, totalMarks: 500, durationMin: 120,
    positiveMarks: '4', negativeMarks: '0', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'], priority: true,
    subjectDistribution: [
      { subject_id: 'home_science', label: 'Home Science Core Subject', questions: 125, marks: 500 },
    ],
  },
  {
    id: 'up_tgt_general', slug: 'up-tgt-general', categoryId: 'teaching',
    title_en: 'UP TGT Subject Tracks', title_hi: 'UP TGT विषय वर्ग',
    conductingOrg: 'UPESSC', recruitmentCycle: 'Cycle verification required',
    stage: 'Subject Written', officialPortalUrl: 'https://upsessb.pariksha.nic.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'practice_draft',
    totalQuestions: 125, totalMarks: 500, durationMin: 120,
    positiveMarks: '4', negativeMarks: '0', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'teaching', label: 'Teaching & Subject Pedagogy Practice', questions: 125, marks: 500 },
    ],
  },
  {
    id: 'up_pgt', slug: 'up-pgt', categoryId: 'teaching',
    title_en: 'UP PGT', title_hi: 'UP PGT',
    conductingOrg: 'UPESSC', recruitmentCycle: 'Cycle verification required',
    stage: 'Postgraduate Teacher Written', officialPortalUrl: 'https://upsessb.pariksha.nic.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'practice_draft',
    totalQuestions: 125, totalMarks: 425, durationMin: 120,
    positiveMarks: '3.4', negativeMarks: '0', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'teaching', label: 'Subject & Pedagogy Track', questions: 125, marks: 425 },
    ],
  },
  // UP State Exams
  {
    id: 'up_police', slug: 'up-police', categoryId: 'state',
    title_en: 'UP Police Constable', title_hi: 'UP पुलिस कॉन्स्टेबल',
    conductingOrg: 'UPPRPB', recruitmentCycle: 'Cycle verification required',
    stage: 'Written OMR/CBT Practice', officialPortalUrl: 'https://uppbpb.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 150, totalMarks: 300, durationMin: 120,
    positiveMarks: '2', negativeMarks: '0.50', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual (+ Hindi)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'ga', label: 'General Knowledge', questions: 38, marks: 76 },
      { subject_id: 'hindi', label: 'General Hindi', questions: 37, marks: 74 },
      { subject_id: 'quant', label: 'Numerical & Mental Ability', questions: 38, marks: 76 },
      { subject_id: 'reasoning', label: 'Mental Aptitude, IQ & Reasoning', questions: 37, marks: 74 },
    ],
  },
  {
    id: 'upsssc_pet', slug: 'upsssc-pet', categoryId: 'state',
    title_en: 'UPSSSC PET', title_hi: 'UPSSSC PET',
    conductingOrg: 'UPSSSC', recruitmentCycle: 'Cycle verification required',
    stage: 'Preliminary Eligibility Test', officialPortalUrl: 'https://upsssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 120,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'ga', label: 'History, Polity, Geo, Eco & CA', questions: 50, marks: 50 },
      { subject_id: 'science', label: 'General Science', questions: 5, marks: 5 },
      { subject_id: 'quant', label: 'Arithmetic & DI', questions: 25, marks: 25 },
      { subject_id: 'hindi', label: 'General Hindi', questions: 15, marks: 15 },
      { subject_id: 'english', label: 'General English', questions: 5, marks: 5 },
    ],
  },
  {
    id: 'up_lekhpal', slug: 'up-lekhpal', categoryId: 'state',
    title_en: 'UP Lekhpal', title_hi: 'UP लेखपाल',
    conductingOrg: 'UPSSSC', recruitmentCycle: 'Cycle verification required',
    stage: 'Mains Written', officialPortalUrl: 'https://upsssc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 120,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'hindi', label: 'General Hindi', questions: 25, marks: 25 },
      { subject_id: 'quant', label: 'Mathematics', questions: 25, marks: 25 },
      { subject_id: 'ga', label: 'General Knowledge & Rural Dev', questions: 50, marks: 50 },
    ],
  },
  // Defence
  {
    id: 'nda', slug: 'nda', categoryId: 'defence',
    title_en: 'NDA (GAT & Maths Practice)', title_hi: 'NDA अभ्यास',
    conductingOrg: 'UPSC', recruitmentCycle: 'Cycle verification required',
    stage: 'GAT Practice Track', officialPortalUrl: 'https://upsc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 150, totalMarks: 600, durationMin: 150,
    positiveMarks: '4', negativeMarks: '1.33', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual (except English)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'Part A: English', questions: 50, marks: 200 },
      { subject_id: 'science', label: 'Part B: Science & General Studies', questions: 100, marks: 400 },
    ],
  },
  {
    id: 'cds', slug: 'cds', categoryId: 'defence',
    title_en: 'CDS (Combined Defence Services)', title_hi: 'CDS परीक्षा',
    conductingOrg: 'UPSC', recruitmentCycle: 'Cycle verification required',
    stage: 'English / GK / Elementary Maths', officialPortalUrl: 'https://upsc.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 120, totalMarks: 100, durationMin: 120,
    positiveMarks: '0.83', negativeMarks: '1/3 ratio', sectionalTiming: true, sectionalLock: true,
    languagePolicy: 'bilingual (except English paper)', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'English', questions: 120, marks: 100 },
    ],
  },
  {
    id: 'afcat', slug: 'afcat', categoryId: 'defence',
    title_en: 'AFCAT', title_hi: 'AFCAT',
    conductingOrg: 'Indian Air Force / C-DAC', recruitmentCycle: 'Cycle verification required',
    stage: 'Online Exam', officialPortalUrl: 'https://afcat.cdac.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 300, durationMin: 120,
    positiveMarks: '3', negativeMarks: '1', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'english_only', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'english', label: 'Verbal Ability', questions: 30, marks: 90 },
      { subject_id: 'ga', label: 'General Awareness', questions: 25, marks: 75 },
      { subject_id: 'quant', label: 'Numerical Ability', questions: 20, marks: 60 },
      { subject_id: 'reasoning', label: 'Reasoning & Military Aptitude', questions: 25, marks: 75 },
    ],
  },
  // Engineering & Computer Examinations
  {
    id: 'gate_cs', slug: 'gate-cs', categoryId: 'engineering_cs',
    title_en: 'GATE Computer Science (MCQ Track)', title_hi: 'GATE कंप्यूटर विज्ञान',
    conductingOrg: 'IISc / Organizing IIT', recruitmentCycle: 'Cycle verification required',
    stage: 'CS Paper Practice', officialPortalUrl: 'https://gate2026.iitg.ac.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'practice_draft',
    totalQuestions: 65, totalMarks: 100, durationMin: 180,
    positiveMarks: '1 or 2', negativeMarks: '1/3 or 2/3', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'english_only', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'quant', label: 'General & Engineering Aptitude', questions: 15, marks: 25 },
      { subject_id: 'computer', label: 'Core Computer Science (MCQ Practice)', questions: 50, marks: 75 },
    ],
  },
  {
    id: 'technical_recruitment', slug: 'technical-recruitment', categoryId: 'engineering_cs',
    title_en: 'Technical CS & IT Recruitment', title_hi: 'तकनीकी एवं आईटी भर्ती',
    conductingOrg: 'Public Technical Recruiting Bodies', recruitmentCycle: 'Practice blueprint',
    stage: 'Objective CBT', officialPortalUrl: 'https://www.nielit.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'practice_draft',
    totalQuestions: 100, totalMarks: 100, durationMin: 90,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'computer', label: 'CS / Programming / Networks / DBMS', questions: 60, marks: 60 },
      { subject_id: 'reasoning', label: 'Reasoning & Aptitude', questions: 40, marks: 40 },
    ],
  },
  {
    id: 'computer_awareness', slug: 'computer-awareness', categoryId: 'engineering_cs',
    title_en: 'Computer Awareness Mastery', title_hi: 'कंप्यूटर जागरूकता परीक्षा',
    conductingOrg: 'Mock Setu Practice Blueprint', recruitmentCycle: 'Practice blueprint',
    stage: 'Sectional & Fluency Drills', officialPortalUrl: null,
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'practice_draft',
    totalQuestions: 50, totalMarks: 50, durationMin: 40,
    positiveMarks: '1', negativeMarks: '0.25', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'computer', label: 'Fundamentals, OS, Networking, Office & Cyber Security', questions: 50, marks: 50 },
    ],
  },
  {
    id: 'ccc', slug: 'ccc', categoryId: 'engineering_cs',
    title_en: 'NIELIT CCC Practice', title_hi: 'NIELIT CCC अभ्यास',
    conductingOrg: 'NIELIT', recruitmentCycle: 'Cycle verification required',
    stage: 'Course on Computer Concepts', officialPortalUrl: 'https://student.nielit.gov.in/',
    officialNotificationUrl: null, officialSyllabusUrl: null,
    sourcePublishedDate: null, lastVerifiedDate: null, verificationStatus: 'needs_reverification',
    totalQuestions: 100, totalMarks: 100, durationMin: 90,
    positiveMarks: '1', negativeMarks: '0', sectionalTiming: false, sectionalLock: false,
    languagePolicy: 'bilingual', supportedQuestionTypes: ['single_mcq'],
    subjectDistribution: [
      { subject_id: 'computer', label: 'Digital Literacy, LibreOffice, Internet & Financial Tools', questions: 100, marks: 100 },
    ],
  },
]);

const ADDITIONAL_EXAM_SUBJECTS = Object.freeze({
  ssc_cgl: ['science', 'computer'],
  ssc_chsl: ['science', 'computer'],
  ssc_mts: ['science'],
  ssc_gd: ['science'],
  ssc_cpo: ['science'],
  rrb_ntpc: ['science', 'computer'],
  rrb_ntpc_ug: ['science'],
  ctet: ['science'],
  uptet: ['science'],
  up_police: ['science'],
  up_lekhpal: ['science'],
  nda: ['ga'],
  cds: ['ga', 'science', 'quant'],
  afcat: ['science'],
});

export function getSubjectPoolsForExam(examId) {
  const id = String(examId || '').trim().toLowerCase();
  if (!id) return [];
  const pat = EXAM_PATTERNS.find((e) => e.id === id);
  const base = (pat?.subjectDistribution || []).map((d) => d.subject_id).filter(Boolean);
  const extra = ADDITIONAL_EXAM_SUBJECTS[id] || [];
  return Array.from(new Set([...base, ...extra]));
}

export function getCompatibleExamIdsForSubject(subjectPool) {
  const pool = String(subjectPool || '').trim().toLowerCase();
  if (!pool) return [];
  return EXAM_PATTERNS
    .filter((ex) => getSubjectPoolsForExam(ex.id).includes(pool))
    .map((ex) => ex.id);
}

export function getExamsForCategory(categoryId, dbExams = []) {
  const cat = String(categoryId || '').trim().toLowerCase();
  const byId = new Map();
  EXAM_PATTERNS.filter((e) => !cat || e.categoryId === cat).forEach((e) => {
    byId.set(e.id, { ...e, category_id: e.categoryId });
  });
  (dbExams || []).filter((e) => !e.is_archived && (!cat || e.category_id === cat)).forEach((e) => {
    const prev = byId.get(e.id);
    byId.set(e.id, prev ? { ...prev, ...e, category_id: e.category_id, categoryId: e.category_id } : { ...e, categoryId: e.category_id });
  });
  return Array.from(byId.values());
}

export function getSubjectPoolsForCategory(categoryId, dbExams = []) {
  const pools = new Set();
  getExamsForCategory(categoryId, dbExams).forEach((ex) => {
    getSubjectPoolsForExam(ex.id).forEach((s) => pools.add(s));
  });
  return Array.from(pools);
}
