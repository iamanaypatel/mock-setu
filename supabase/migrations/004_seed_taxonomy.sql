-- Mock Setu 3.0 — Migration 004: Safe Taxonomy Seed (Categories, Subjects & Core Candidate Exams)
-- Contains ZERO fabricated official dates, ZERO cutoffs, ZERO PYQs, and ZERO published placeholder tests.
-- Exams remain private (is_public = false) until actual approved content is reviewed and published.

INSERT INTO public.categories(id, slug, name_en, name_hi, description_en, description_hi, sort_order, is_public) VALUES
  ('ssc', 'ssc', 'SSC Exams', 'SSC परीक्षाएँ', 'Combined Graduate, Higher Secondary, Constable & Selection practice tracks.', 'सीजीएल, सीएचएसएल, जीडी और चयन परीक्षा अभ्यास।', 1, true),
  ('banking', 'banking', 'Banking', 'बैंकिंग', 'Section-timed clerical & officer practice tracks.', 'अनुभागीय समयबद्ध बैंकिंग अभ्यास।', 2, true),
  ('railways', 'railways', 'Railways (RRB)', 'रेलवे (RRB)', 'NTPC, Group D, ALP & Technician practice tracks.', 'रेलवे CBT अभ्यास।', 3, true),
  ('teaching', 'teaching', 'Teaching', 'शिक्षण परीक्षाएँ', 'CTET, UPTET & UP TGT/PGT subject tracks including Home Science.', 'शिक्षण एवं गृह विज्ञान अभ्यास।', 4, true),
  ('state', 'state', 'State Exams', 'राज्य परीक्षाएँ', 'State-level preliminary & recruitment practice.', 'राज्य स्तरीय परीक्षा अभ्यास।', 5, true),
  ('defence', 'defence', 'Defence', 'रक्षा परीक्षाएँ', 'Defence aptitude practice tracks.', 'रक्षा परीक्षा अभ्यास।', 6, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.subjects(id, name_en, name_hi, aliases) VALUES
  ('quant', 'Quantitative Aptitude', 'मात्रात्मक अभिरुचि (गणित)', ARRAY['quantitative_aptitude','mathematics','numerical_ability','math','maths','quant_ssc']),
  ('reasoning', 'General Intelligence & Reasoning', 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति', ARRAY['reasoning_ability','general_intelligence','logical_reasoning']),
  ('ga', 'General Awareness', 'सामान्य जागरूकता / ज्ञान', ARRAY['general_awareness','general_knowledge','gk','gs']),
  ('english', 'English Language', 'अंग्रेज़ी भाषा', ARRAY['english_language','english_comprehension','english_grammar']),
  ('science', 'General Science', 'सामान्य विज्ञान', ARRAY['general_science']),
  ('home_science', 'Home Science', 'गृह विज्ञान', ARRAY['home_science_tgt','up_tgt_home_science'])
ON CONFLICT (id) DO NOTHING;

-- Core 8 preserved exam IDs + candidate taxonomy entries (private by default until published tests exist)
INSERT INTO public.exams(id, slug, category_id, title_en, title_hi, stage, is_legacy_core, is_public) VALUES
  ('ssc_cgl', 'ssc-cgl', 'ssc', 'SSC CGL', 'SSC CGL', 'Tier-I', true, false),
  ('ssc_chsl', 'ssc-chsl', 'ssc', 'SSC CHSL', 'SSC CHSL', 'Tier-I', true, false),
  ('ssc_gd', 'ssc-gd', 'ssc', 'SSC GD Constable', 'SSC GD कॉन्स्टेबल', 'CBE', true, false),
  ('ssc_cpo', 'ssc-cpo', 'ssc', 'SSC CPO', 'SSC CPO', 'Paper-I', true, false),
  ('ibps_po', 'ibps-po', 'banking', 'IBPS PO', 'IBPS PO', 'Prelims', true, false),
  ('sbi_clerk', 'sbi-clerk', 'banking', 'SBI Clerk', 'SBI क्लर्क', 'Prelims', true, false),
  ('rrb_ntpc', 'rrb-ntpc', 'railways', 'RRB NTPC', 'RRB NTPC', 'CBT-1', true, false),
  ('rrb_group_d', 'rrb-group-d', 'railways', 'RRB Group D', 'RRB ग्रुप D', 'CBT', true, false),
  ('up_tgt_home_science', 'up-tgt-home-science', 'teaching', 'UP TGT Home Science', 'UP TGT गृह विज्ञान', 'Written', false, false),
  ('ssc_mts', 'ssc-mts', 'ssc', 'SSC MTS', 'SSC MTS', 'CBE', false, false),
  ('ssc_stenographer', 'ssc-stenographer', 'ssc', 'SSC Stenographer', 'SSC स्टेनोग्राफर', 'CBE', false, false),
  ('ibps_clerk', 'ibps-clerk', 'banking', 'IBPS Clerk / CSA', 'IBPS क्लर्क / CSA', 'Prelims', false, false),
  ('sbi_po', 'sbi-po', 'banking', 'SBI PO', 'SBI PO', 'Prelims', false, false),
  ('rrb_alp', 'rrb-alp', 'railways', 'RRB ALP', 'RRB ALP', 'CBT-1', false, false),
  ('ctet', 'ctet', 'teaching', 'CTET', 'CTET', 'Paper-I / II', false, false),
  ('uptet', 'uptet', 'teaching', 'UPTET', 'UPTET', 'Paper-I / II', false, false),
  ('upsssc_pet', 'upsssc-pet', 'state', 'UPSSSC PET', 'UPSSSC PET', 'Preliminary', false, false),
  ('up_police', 'up-police', 'state', 'UP Police Constable', 'UP पुलिस कॉन्स्टेबल', 'Written', false, false)
ON CONFLICT (id) DO NOTHING;
