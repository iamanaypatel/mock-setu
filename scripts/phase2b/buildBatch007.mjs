/**
 * Builds and validates `content/phase-2b/batch-007.json` (35 unique Home Science items):
 * - Child Development (9: MS2B-0301..0309)
 * - Textiles & Clothing (10: MS2B-0310..0319)
 * - Extension Education (8: MS2B-0320..0327)
 * - Resource Management (8: MS2B-0328..0335)
 * Completes the exact 500-question core target (`335` new + `165` starter = 500)!
 * Target difficulty mix: 0 easy, 21 medium, 14 hard -> cumulative 500 = 150 easy (30%), 250 medium (50%), 100 hard (20%).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-007.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ subjectPool: 'home_science', batchId: 'batch-007', ...spec }));

// Child Development (9: 301..309) -> topic 'human_development', subtopic 'child_development'
{
  push({
    seq: 301, topic: 'human_development', subtopic: 'child_development', difficulty: 'medium',
    question_en: 'In Lev Vygotsky’s sociocultural theory, what is the pedagogical role of "Scaffolding" within a child’s Zone of Proximal Development (ZPD)?',
    question_hi: 'लेव वायगोत्स्की के सामाजिक-सांस्कृतिक सिद्धांत में बालक के समीपस्थ विकास क्षेत्र (ZPD) के भीतर "स्कैफोल्डिंग / पाड़" (Scaffolding) की शैक्षिक भूमिका क्या होती है?',
    correctEn: 'Providing temporary, calibrated guidance tailored to current skill level and gradually tapering support as competence grows',
    correctHi: 'बच्चे के वर्तमान स्तर के अनुसार अस्थायी व क्रमिक सहायता देना और दक्षता बढ़ने पर धीरे-धीरे सहायता कम करते जाना',
    distractorsEn: [
      'Waiting passively for biological maturation without social interaction before introducing tasks',
      'Performing the complete assignment permanently on behalf of the child',
      'Using fixed standardized multiple-choice drills identical for every learner age',
    ],
    distractorsHi: [
      'बिना सामाजिक संवाद के केवल जैविक परिपक्वता की निष्क्रिय प्रतीक्षा करना',
      'बच्चे के बदले पूरा कार्य हमेशा स्वयं कर देना',
      'सभी बच्चों को बिना किसी मार्गदर्शन के कठिन परीक्षा देना',
    ],
    explanation_en: 'Scaffolding adjusts adult/more-knowledgeable-other (MKO) prompts, cues, or step-breakdowns dynamically to keep the task inside the child’s ZPD and fades away once the child achieves independent mastery.',
    explanation_hi: 'स्कैफोल्डिंग में शिक्षक या अधिक जानकार व्यक्ति बच्चे की आवश्यकतानुसार संकेत या चरणबद्ध मदद देते हैं और बच्चे के आत्मनिर्भर होने पर सहायता धीरे-धीरे हटा लेते हैं।',
    formula_en: 'ZPD (Gap between independent & guided mastery) + Adaptive Fading Support = Scaffolding', formula_hi: 'ZPD में अस्थायी, घटती हुई सहायता = स्कैफोल्डिंग',
    shortcut_en: 'Scaffold = Temporary adjustable support.', shortcut_hi: 'आवश्यकतानुसार अस्थायी सहयोग = स्कैफोल्डिंग।',
    common_mistakes_en: 'Assuming Vygotsky favoured completely unassisted discovery or permanent hand-holding.', common_mistakes_hi: 'सहायता को स्थायी समझ लेना या जैविक परिपक्वता पर निर्भर मानना।',
  });

  push({
    seq: 302, topic: 'human_development', subtopic: 'child_development', difficulty: 'medium',
    question_en: 'According to Mildred Parten’s social play stages, what characterizes "Associative Play" (typically emerging around age 3.5–4.5 years)?',
    question_hi: 'मिल्ड्रेड पार्टेन के सामाजिक खेल चरणों के अनुसार लगभग 3.5–4.5 वर्ष की आयु में दिखने वाले "साहचर्य खेल" (Associative Play) की प्रमुख विशेषता क्या है?',
    correctEn: 'Children share play materials and interact casually on similar activities without a strict common rulebook or formal division of roles',
    correctHi: 'बच्चे खिलौने व सामग्री साझा करते हैं और आपस में बातचीत करते हुए एक जैसी गतिविधि करते हैं, किंतु कोई कठोर नियम या औपचारिक भूमिका विभाजन नहीं होता',
    distractorsEn: [
      'Children sit side-by-side using separate blocks with zero interaction or sharing',
      'Children elect team captains, assign specialized roles, and enforce competitive winning rules',
      'One infant watches older children from afar without touching toys',
    ],
    distractorsHi: [
      'बच्चे पास-पास बैठकर बिना किसी बातचीत या सामग्री साझा किए अलग-अलग खेलते हैं (Parallel)',
      'बच्चे टीम कप्तान चुनकर कड़े नियमों और लक्ष्य के साथ संगठित खेल खेलते हैं (Cooperative)',
      'शिशु दूर से अन्य बच्चों को खेलते देखता है (Onlooker)',
    ],
    explanation_en: 'Parten’s 6 stages progress: Unoccupied → Solitary → Onlooker → Parallel (side-by-side, no interaction) → Associative (borrowing materials & chatting around similar theme, no organized goal) → Cooperative (organized shared rules & divided roles).',
    explanation_hi: 'पार्टेन क्रम: एकाकी → दर्शक → समानांतर (पास-पास बिना संवाद) → साहचर्य (साझा व संवाद बिना संगठित नियम) → सहकारी (संगठित लक्ष्य व भूमिकाएँ)।',
    formula_en: 'Parallel (no sharing) → Associative (sharing & chatting, loose rules) → Cooperative (organized goal/roles)', formula_hi: 'समानांतर → साहचर्य (साझा करना) → सहकारी (नियमबद्ध)',
    shortcut_en: 'Sharing + interaction WITHOUT formal team organization = Associative Play.', shortcut_hi: 'औपचारिक नियम बिना साझा खेल = साहचर्य (Associative)।',
    common_mistakes_en: 'Confusing Associative with Parallel (no interaction) or Cooperative (formal division of labour).', common_mistakes_hi: 'साहचर्य को समानांतर या सहकारी खेल से मिला देना।',
  });

  push({
    seq: 303, topic: 'human_development', subtopic: 'child_development', difficulty: 'hard',
    question_en: 'In Diana Baumrind’s parenting typology, which style combines high warmth/responsiveness with clear, reasoned rules ("firm yet warm boundaries"), yielding the highest psychosocial competence in children?',
    question_hi: 'डायना बॉमरिंड के पालन-पोषण (Parenting) वर्गीकरण में कौन-सी शैली उच्च स्नेह/संवेदनशीलता के साथ स्पष्ट व तर्कसंगत अनुशासन का संतुलन रखती है, जिससे बच्चों में सर्वाधिक आत्मविश्वास और सामाजिक दक्षता आती है?',
    correctEn: 'Authoritative Parenting', correctHi: 'आधिकारिक / लोकतांत्रिक (Authoritative) पालन-पोषण',
    distractorsEn: ['Authoritarian Parenting', 'Permissive / Indulgent Parenting', 'Uninvolved / Neglectful Parenting'],
    distractorsHi: ['सत्तावादी / कठोर (Authoritarian)', 'अनुमेय / अति-लाड़ (Permissive)', 'उपेक्षित / असंबद्ध (Uninvolved)'],
    explanation_en: 'Baumrind’s 4 dimensions cross Demand/Control and Warmth/Responsiveness: Authoritative (High Warmth + High Reasoned Control), Authoritarian (Low Warmth + Strict Arbitrary Control), Permissive (High Warmth + Low Control), Neglectful (Low Warmth + Low Control). Authoritative consistently predicts strong self-regulation and academic competence.',
    explanation_hi: 'आधिकारिक (Authoritative) शैली में उच्च स्नेह व संवाद के साथ तर्कसंगत नियम होते हैं। सत्तावादी (Authoritarian) में स्नेह कम व कठोर दंडात्मक आदेश होते हैं।',
    formula_en: 'Authoritative = High Warmth + High Demandingness | Authoritarian = Low Warmth + High Control', formula_hi: 'Authoritative = स्नेह + तर्कसंगत नियम (सर्वश्रेष्ठ)',
    shortcut_en: 'Authoritative = Democratic warmth + limits (NOT harsh Authoritarian!).', shortcut_hi: 'स्नेह व तर्कपूर्ण सीमाएँ = आधिकारिक (Authoritative)।',
    common_mistakes_en: 'Confusing look-alike English terms "Authoritative" (optimal balanced) with "Authoritarian" (harsh punitive).', common_mistakes_hi: 'Authoritative व Authoritarian के शब्दों में भ्रमित होना।',
  });

  push({
    seq: 304, topic: 'human_development', subtopic: 'child_development', difficulty: 'hard',
    question_en: 'Which stage in Lawrence Kohlberg’s moral development corresponds to the "Good Boy–Good Girl" orientation where a child judges actions by pleasing peers and elders?',
    question_hi: 'लॉरेंस कोहलबर्ग के नैतिक विकास सिद्धांत में "अच्छा लड़का-अच्छी लड़की अभिविन्यास" (Good Boy–Good Girl Orientation), जहाँ बच्चा दूसरों की प्रशंसा व स्वीकृति पाने हेतु सही आचरण करता है, किस स्तर के अंतर्गत आता है?',
    correctEn: 'Conventional Level (Stage 3: Interpersonal Accord & Conformity)',
    correctHi: 'पारंपरिक स्तर (Conventional Level — चरण 3)',
    distractorsEn: [
      'Pre-conventional Level (Stage 1: Obedience & Punishment)',
      'Post-conventional Level (Stage 5: Social Contract)',
      'Post-conventional Level (Stage 6: Universal Ethical Principles)',
    ],
    distractorsHi: [
      'पूर्व-पारंपरिक स्तर (चरण 1: दंड व आज्ञाकारिता)',
      'उत्तर-पारंपरिक स्तर (चरण 5: सामाजिक अनुबंध)',
      'उत्तर-पारंपरिक स्तर (चरण 6: सार्वभौमिक नैतिक सिद्धांत)',
    ],
    explanation_en: 'Kohlberg: Level I Pre-conventional (1 Punishment/Obedience, 2 Self-interest); Level II Conventional (3 Good-boy/girl peer approval, 4 Law and Order); Level III Post-conventional (5 Social Contract, 6 Universal Ethical Principles).',
    explanation_hi: 'पारंपरिक स्तर (Conventional Level) के चरण 3 में बच्चा परिवार व समाज से "अच्छा" कहलाने व प्रशंसा पाने के लिए नियमों का पालन करता है (चरण 4 कानून-व्यवस्था पर आधारित है)।',
    formula_en: 'Level I Pre-conv (1–2) → Level II Conventional (3 Approval, 4 Law-Order) → Level III Post-conv (5–6)', formula_hi: 'अच्छा लड़का-अच्छी लड़की = पारंपरिक स्तर (चरण 3)',
    shortcut_en: 'Social praise / conformity = Conventional Level Stage 3.', shortcut_hi: 'सामाजिक स्वीकृति व प्रशंसा = पारंपरिक स्तर (Stage 3)।',
    common_mistakes_en: 'Placing Stage 3 approval inside Pre-conventional level.', common_mistakes_hi: 'चरण 3 को पूर्व-पारंपरिक स्तर में मान लेना।',
  });

  push({
    seq: 305, topic: 'human_development', subtopic: 'child_development', difficulty: 'hard',
    question_en: 'When screening school-age children for Specific Learning Disabilities, persistent difficulty in phoneme decoding, fluent word recognition, and spelling—despite normal vision and intelligence—specifically characterizes:',
    question_hi: 'विद्यालयी आयु के बच्चों में सामान्य दृष्टि व सामान्य बुद्धिमत्ता होने के बावजूद अक्षर-ध्वनि संयोजन, धाराप्रवाह पठन और वर्तनी में निरंतर कठिनाई किस विशिष्ट अधिगम अक्षमता को दर्शाती है?',
    correctEn: 'Dyslexia (Reading & Phonological Processing Disorder)',
    correctHi: 'डिस्लेक्सिया (Dyslexia — पठन विकार)',
    distractorsEn: [
      'Dyscalculia (Arithmetic computation disorder)',
      'Dyspraxia (Motor coordination disorder)',
      'Aphasia (Acquired loss of spoken/written comprehension due to brain injury)',
    ],
    distractorsHi: [
      'डिस्कैलकुलिया (गणितीय गणना विकार)',
      'डिस्प्रैक्सिया (गामक समन्वय विकार)',
      'अफ़ेज़िया (मस्तिष्क आघात जनित वाक् विकार)',
    ],
    explanation_en: 'Dyslexia impairs phonological reading/spelling; Dysgraphia affects handwriting/written expression; Dyscalculia affects number sense/math; Dyspraxia impacts motor coordination.',
    explanation_hi: 'पठन एवं ध्वनि-प्रतीक मिलान कठिनाई = डिस्लेक्सिया; लेखन = डिस्ग्राफिया; गणितीय गणना = डिस्कैलकुलिया; शारीरिक गति समन्वय = डिस्प्रैक्सिया।',
    formula_en: 'Dyslexia = Reading | Dysgraphia = Writing | Dyscalculia = Math | Dyspraxia = Motor', formula_hi: 'पठन = डिस्लेक्सिया; लेखन = डिस्ग्राफिया; गणित = डिस्कैलकुलिया',
    shortcut_en: '"Lex" (words/reading) → Dyslexia.', shortcut_hi: 'पठन अक्षमता = डिस्लेक्सिया।',
    common_mistakes_en: 'Mixing Dyslexia (reading) with Dysgraphia (handwriting mechanics) or Dyscalculia (numbers).', common_mistakes_hi: 'डिस्लेक्सिया और डिस्ग्राफिया या अफ़ेज़िया को मिला देना।',
  });

  push({
    seq: 306, topic: 'human_development', subtopic: 'child_development', difficulty: 'medium',
    question_en: 'Under India’s National Education Policy (NEP 2020) 5+3+3+4 curricular structure, the 3-year pre-primary Foundational phase ("Balvatika / Anganwadi preschool") explicitly caters to children aged:',
    question_hi: 'भारत की राष्ट्रीय शिक्षा नीति (NEP 2020) के 5+3+3+4 ढाँचे के अंतर्गत 3-वर्षीय पूर्व-प्राथमिक आधारभूत चरण ("बालवाटिका / आँगनवाड़ी") किस आयु वर्ग के बच्चों के लिए है?',
    correctEn: '3 to 6 years (followed by Classes 1–2 at ages 6–8)',
    correctHi: '3 से 6 वर्ष (जिसके बाद 6–8 वर्ष में कक्षा 1 व 2 आते हैं)',
    distractorsEn: [
      '6 to 9 years exclusively',
      '0 to 3 years before formal sensory play',
      '8 to 11 years (Preparatory Stage)',
    ],
    distractorsHi: [
      'केवल 6 से 9 वर्ष',
      '0 से 3 वर्ष',
      '8 से 11 वर्ष (प्रारंभिक चरण)',
    ],
    explanation_en: 'NEP 2020 Foundational Stage spans 5 years (ages 3–8): 3 years of ECCE/Balvatika/Anganwadi (ages 3–6) + Grades 1 & 2 (ages 6–8), emphasizing play-based and activity-based learning.',
    explanation_hi: 'NEP 2020 की 5-वर्षीय आधारभूत अवस्था (3–8 वर्ष) में प्रथम 3 वर्ष (आयु 3–6 वर्ष) आँगनवाड़ी/बालवाटिका पूर्व-प्राथमिक शिक्षा और अगले 2 वर्ष कक्षा 1 व 2 के लिए निर्धारित हैं।',
    formula_en: 'NEP Foundational (5 yrs) = 3–6y ECCE/Balvatika (3 yrs) + 6–8y Class 1–2 (2 yrs)', formula_hi: 'बालवाटिका (ECCE) = 3 से 6 वर्ष',
    shortcut_en: 'Ages 3–6 preschool + 6–8 Grades 1–2 = 5-yr Foundational.', shortcut_hi: '3–6 वर्ष पूर्व-प्राथमिक बालवाटिका चरण।',
    common_mistakes_en: 'Giving total Foundational span 3–8 years instead of the 3-year pre-primary slice (3–6 years).', common_mistakes_hi: 'पूरे 3–8 वर्ष के खंड को पूर्व-प्राथमिक मान लेना।',
  });

  push({
    seq: 307, topic: 'human_development', subtopic: 'child_development', difficulty: 'medium',
    question_en: 'Which adolescent eating disorder is characterized by severe deliberate food restriction, intense fear of weight gain, and distorted body-weight perception leading to dangerously low BMI?',
    question_hi: 'किशोरावस्था में पाया जाने वाला कौन-सा भोजन विकार (Eating Disorder) वजन बढ़ने के तीव्र भय, भोजन के अत्यधिक स्वैच्छिक त्याग और विकृत शारीरिक छवि के कारण खतरनाक रूप से कम वजन उत्पन्न करता है?',
    correctEn: 'Anorexia nervosa', correctHi: 'एनोरेक्सिया नर्वोसा (Anorexia nervosa)',
    distractorsEn: ['Bulimia nervosa', 'Pica', 'Kwashiorkor'], distractorsHi: ['बुलिमिया नर्वोसा (Bulimia nervosa)', 'पाइका (Pica)', 'क्वाशिओरकोर'],
    explanation_en: 'Anorexia nervosa manifests as extreme self-starvation and dangerously low body weight due to body image distortion. Bulimia nervosa shows recurrent binge eating followed by compensatory purging (often normal body weight); Pica involves eating non-food substances (chalk/soil).',
    explanation_hi: 'एनोरेक्सिया नर्वोसा में व्यक्ति मोटे होने के अत्यधिक भय से भोजन करना लगभग बंद कर अत्यंत दुबला हो जाता है। बुलिमिया में अधिक खाने (Binge) के बाद वमन द्वारा निकालने की प्रवृत्ति होती है।',
    formula_en: 'Anorexia = Starvation/Underweight | Bulimia = Binge-Purge cycle | Pica = Non-food craving', formula_hi: 'एनोरेक्सिया = अत्यधिक उपवास; बुलिमिया = अतिभोजन व वमन; पाइका = अखाद्य पदार्थ खाना',
    shortcut_en: 'Self-starvation + severe low weight = Anorexia nervosa.', shortcut_hi: 'भोजन त्याग व कम वजन = एनोरेक्सिया।',
    common_mistakes_en: 'Confusing Anorexia (starvation) with Bulimia (binge–purge) or Pica (eating clay/soil).', common_mistakes_hi: 'एनोरेक्सिया और बुलिमिया नर्वोसा में भ्रम होना।',
  });

  push({
    seq: 308, topic: 'human_development', subtopic: 'child_development', difficulty: 'hard',
    question_en: 'Why are preschool play-groups (ages 2–5) encouraged to introduce positive social reinforcement ("catching children sharing") alongside distraction rather than harsh physical punishment for sibling rivalry?',
    question_hi: 'पूर्व-विद्यालयी आयु (2–5 वर्ष) में भाई-बहनों की ईर्ष्या/प्रतिद्वंद्विता कम करने के लिए कठोर शारीरिक दंड के बजाय सकारात्मक पुनर्बलन (साझा करने की प्रशंसा) और ध्यान मोड़ने की सलाह क्यों दी जाती है?',
    correctEn: 'Punishment models aggression and heightens anxiety, whereas positive reinforcement strengthens cooperative pro-social habits',
    correctHi: 'कठोर दंड से आक्रामकता और असुरक्षा बढ़ती है, जबकि सकारात्मक पुनर्बलन वांछनीय सहयोगी व्यवहार को स्थायी बनाता है',
    distractorsEn: [
      'Because preschoolers lack all auditory memory before age six',
      'Because ignoring aggressive hitting always promotes emotional resilience instantly',
      'Because sibling jealousy stems solely from hereditary calcium deficiency',
    ],
    distractorsHi: [
      'क्योंकि 6 वर्ष से पहले बच्चों में कोई श्रवण स्मृति नहीं होती',
      'क्योंकि मारपीट को पूरी तरह अनदेखा करने से तुरंत लचीलापन आता है',
      'क्योंकि भाई-बहन की ईर्ष्या केवल कैल्शियम की कमी से होती है',
    ],
    explanation_en: 'Bandura’s Social Learning and Skinner’s Operant Conditioning demonstrate that corporal punishment models aggressive coping and triggers defensive resentment, whereas praising prosocial sharing and allocating dedicated individual parent time reduces rivalry sustainably.',
    explanation_hi: 'बंडुरा के सामाजिक अधिगम व स्किनर के पुनर्बलन सिद्धांत से स्पष्ट है कि दंड आक्रामकता का मॉडल सिखाता है व असुरक्षा बढ़ाता है; सकारात्मक प्रशंसा और माता-पिता का व्यक्तिगत समय प्रतिद्वंद्विता घटाते हैं।',
    formula_en: 'Social Learning + Positive Reinforcement > Corporal Punishment', formula_hi: 'सकारात्मक पुनर्बलन > दंडात्मक व्यवहार',
    shortcut_en: 'Model empathy & praise cooperation instead of physical aggression.', shortcut_hi: 'सकारात्मक प्रशंसा से सहयोगी आदत मजबूत होती है।',
    common_mistakes_en: 'Thinking ignoring physical aggression entirely works better than gentle redirection + reinforcement.', common_mistakes_hi: 'दंड या पूर्ण उपेक्षा वाले विकल्प को सही मान लेना।',
  });

  push({
    seq: 309, topic: 'human_development', subtopic: 'child_development', difficulty: 'medium',
    question_en: 'In early childhood motor assessment, when does a typically developing infant achieve independent unsupported sitting and transition toward pincer grasp (thumb–index fingertip)?',
    question_hi: 'प्रारंभिक बाल विकास माइलस्टोन में एक सामान्य रूप से विकसित होता शिशु प्रायः किस आयु के आसपास बिना सहारे के स्वतंत्र रूप से बैठने लगता है और उंगली-अंगूठे से पिनसर पकड़ (Pincer Grasp) शुरू करता है?',
    correctEn: 'Around 6 to 9 months (sitting ~6–8 m; fine pincer grasp ~9–10 m)',
    correctHi: 'लगभग 6 से 9 माह (बिना सहारे बैठना ~6–8 माह; पिनसर पकड़ ~9–10 माह)',
    distractorsEn: [
      'Around 2 to 3 months right after social smiling',
      'Around 18 to 24 months after climbing stairs unaided',
      'At birth as a permanent spinal reflex',
    ],
    distractorsHi: [
      '2 से 3 माह की आयु में',
      '18 से 24 माह में सीढ़ियाँ चढ़ने के बाद',
      'जन्म के समय ही सहज प्रतिवर्त के रूप में',
    ],
    explanation_en: 'Normative infant motor milestones: Social smile (~2m), Roll over (~4–5m), Sit without support (~6–8m), Pincer grasp (~9–10m), First independent steps (~12m), Two-word phrases (~18–24m).',
    explanation_hi: 'सामान्य विकासात्मक माइलस्टोन: सामाजिक मुस्कान (~2 माह) → करवट पलटना (~4–5 माह) → बिना सहारे बैठना (6–8 माह) → पिनसर ग्रैस्प (9–10 माह) → स्वतंत्र चलना (~12 माह)।',
    formula_en: '2m Smile → 4–5m Roll → 6–8m Independent Sit → 9–10m Pincer Grasp → 12m Walk', formula_hi: 'बैठना = 6–8 माह; पिनसर पकड़ = 9–10 माह',
    shortcut_en: 'Middle of Year 1 (6–9 months) = Sit + Pincer Grasp.', shortcut_hi: '6–9 माह (प्रथम वर्ष का मध्य) = स्वतंत्र बैठना व पिनसर ग्रैस्प।',
    common_mistakes_en: 'Confusing 2–3 month head control/smile or 18-month toddler walking with sitting/pincer emergence.', common_mistakes_hi: '2–3 माह या 18–24 माह के चरण चुन लेना।',
  });
}

// Textiles & Clothing (10: 310..319)
{
  push({
    seq: 310, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'medium',
    question_en: 'Raw silk spun by Bombyx mori contains two proteins: an inner structural filament surrounded by an outer gummy coating removed during "Degumming". Identify them correctly:',
    question_hi: 'बॉम्बिक्स मोरी रेशमकीट से प्राप्त कच्चे रेशम में दो प्रोटीन होते हैं—एक आंतरिक मुख्य रेशा और एक बाहरी गोंद जैसा आवरण जिसे डीगमिंग (Degumming) में हटाया जाता है। वे क्रमशः क्या हैं?',
    correctEn: 'Fibroin (inner structural protein) and Sericin (outer gum)',
    correctHi: 'फाइब्रोइन (आंतरिक मुख्य प्रोटीन) तथा सेरिसिन (बाहरी गोंद)',
    distractorsEn: [
      'Keratin (inner core) and Lanolin (outer grease)',
      'Cellulose (inner core) and Pectin (outer wax)',
      'Collagen (inner fibre) and Gluten (outer gum)',
    ],
    distractorsHi: [
      'केराटिन और लैनोलिन',
      'सेल्यूलोज़ और पेक्टिन',
      'कोलेजन और ग्लूटेन',
    ],
    explanation_en: 'Raw silk consists of dual Fibroin filaments (~75–80%) cemented together by outer Sericin gum (~20–25%). Warm soapy degumming dissolves sericin, revealing silk’s characteristic soft lustre and drape. (Wool consists of Keratin coated with Lanolin wax.)',
    explanation_hi: 'रेशम में आंतरिक रेशा "फाइब्रोइन" प्रोटीन का तथा बाहरी चिपचिपा गोंद "सेरिसिन" प्रोटीन का होता है। साबुन के गर्म घोल से सेरिसिन हटाने पर रेशम में चमक व कोमलता आती है। (ऊन केराटिन प्रोटीन का होता है।)',
    formula_en: 'Silk = Fibroin core + Sericin gum | Wool = Keratin protein + Lanolin grease', formula_hi: 'रेशम = फाइब्रोइन + सेरिसिन गोंद; ऊन = केराटिन',
    shortcut_en: 'Silk ↔ Sericin gum + Fibroin core.', shortcut_hi: 'S से Silk = Sericin गोंद; आंतरिक = Fibroin।',
    common_mistakes_en: 'Confusing Keratin/Lanolin (Wool) with Fibroin/Sericin (Silk).', common_mistakes_hi: 'ऊन के केराटिन व लैनोलिन को रेशम का प्रोटीन मान लेना।',
  });

  push({
    seq: 311, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'medium',
    question_en: 'Why is Viscose Rayon classified strictly as a "Regenerated Cellulosic (Man-Made)" fibre rather than a pure synthetic petrochemical polymer like Nylon or Polyester?',
    question_hi: 'विस्कोस रेयॉन को नायलॉन या पॉलिएस्टर जैसे पूर्णतः सिंथेटिक पेट्रोरसायन रेशे के बजाय "पुनर्जनित सेल्यूलोज़ मानव-निर्मित रेशा" (Regenerated Cellulosic Fibre) क्यों कहा जाता है?',
    correctEn: 'Because it originates from natural plant wood-pulp / cotton-linter cellulose dissolved chemically and re-extruded via a spinneret',
    correctHi: 'क्योंकि यह प्राकृतिक लकड़ी की लुगदी/कपास के सेल्यूलोज़ को रासायनिक रूप से घोलकर स्पिनरेट से पुनः निर्मित किया जाता है',
    distractorsEn: [
      'Because it is extruded directly from melted crude petroleum nylon-6,6 chips',
      'Because silkworms digest bamboo cellulose naturally before spinning it',
      'Because it is composed strictly of non-biodegradable mineral glass filaments',
    ],
    distractorsHi: [
      'क्योंकि इसे सीधे कच्चे पेट्रोलियम के नायलॉन चिप्स से बनाया जाता है',
      'क्योंकि इसे रेशम के कीड़े प्राकृतिक रूप से बनाते हैं',
      'क्योंकि यह खनिज काँच के तंतुओं से बनता है',
    ],
    explanation_en: 'Rayon starts from natural cellulose (wood pulp or cotton linters), dissolved with NaOH and CS₂ (viscose solution), then extruded into an acid bath via spinneret to regenerate pure cellulose filaments—hence semi-synthetic / regenerated cellulosic.',
    explanation_hi: 'रेयॉन ("कृत्रिम रेशम") में आधार सामग्री प्राकृतिक पौधे की सेल्यूलोज़ (लकड़ी की लुगदी) होती है जिसे रसायन से घोलकर स्पिनरेट से फिर से रेशे के रूप में ढाला जाता है।',
    formula_en: 'Wood Pulp Cellulose + NaOH/CS₂ → Spinneret + Acid Bath → Regenerated Rayon', formula_hi: 'प्राकृतिक सेल्यूलोज़ का रासायनिक पुनर्जनन = रेयॉन',
    shortcut_en: 'Natural wood-pulp cellulose origin → Regenerated Rayon.', shortcut_hi: 'लकड़ी लुगदी सेल्यूलोज़ = पुनर्जनित रेयॉन।',
    common_mistakes_en: 'Grouping Rayon with true petro-synthetics (Nylon, Polyester, Acrylic).', common_mistakes_hi: 'रेयॉन को पूर्णतः पेट्रोकेमिकल सिंथेटिक मान लेना।',
  });

  push({
    seq: 312, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'medium',
    question_en: 'Which textile weave allows long warp yarns to pass floating smoothly over 4 to 7 weft yarns before interlacing, yielding high specular surface lustre and drape (as in bridal gowns)?',
    question_hi: 'कौन-सी वस्त्र बुनाई (Weave) ताने के धागों को अंतर-बुनाई से पहले 4 से 7 बाने के धागों के ऊपर लंबे तैरते हुए (Floats) छोड़कर वस्त्र को अत्यधिक चमकदार व चिकना बनाती है?',
    correctEn: 'Satin weave', correctHi: 'साटिन बुनाई (Satin Weave)',
    distractorsEn: ['Plain weave (1-up, 1-down)', 'Twill weave (diagonal wales)', 'Basket weave'],
    distractorsHi: ['सादी बुनाई (Plain Weave)', 'ट्विल बुनाई (तिरछी धारी)', 'बास्केट बुनाई'],
    explanation_en: 'Satin weave creates long uninterrupted warp floats across the face of the fabric (e.g., 4/1 or 7/1), producing high smooth lustre (Sateen uses weft floats). Plain weave alternates 1-over-1 for max abrasion strength; Twill builds diagonal ribs as in denim/gabardine.',
    explanation_hi: 'साटिन बुनाई में ताने के धागों के लंबे फ्लोट्स (Floats) सतह पर रहते हैं जिससे प्रकाश का परावर्तन बढ़ता है व कपड़ा अत्यंत चमकीला व मुलायम हो जाता है। ट्विल में तिरछी रेखाएँ (डेनिम) बनती हैं।',
    formula_en: 'Plain = 1-over-1 strength | Twill = Diagonal wale (Denim) | Satin = Long surface floats (Lustre)', formula_hi: 'लंबे फ्लोट्स व उच्च चमक = साटिन बुनाई',
    shortcut_en: 'Long floats + smooth glossy shine = Satin weave.', shortcut_hi: 'लंबे फ्लोट्स और चमक = साटिन बुनाई।',
    common_mistakes_en: 'Confusing Satin (lustre, lower snag durability) with Twill (diagonal denim abrasion resistance).', common_mistakes_hi: 'चमक वाली साटिन को तिरछी रेखा वाले ट्विल से मिला देना।',
  });

  push({
    seq: 313, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'hard',
    question_en: 'In finishing cotton grey goods before dyeing, what is the primary purpose of "Scouring" (Kier boiling with dilute NaOH)?',
    question_hi: 'रंगाई से पहले कच्चे सूती ग्रे कपड़े की परिसज्जा में "स्काउरिंग" (Scouring — तनु कास्टिक सोडा के साथ उबालना) का मुख्य उद्देश्य क्या है?',
    correctEn: 'Removing natural waxes, pectins, oils, and seed impurities so the fabric becomes uniformly absorbent for dyes',
    correctHi: 'कपास से प्राकृतिक मोम, पेक्टिन, तेल और अशुद्धियों को हटाकर रंगाई हेतु एकसमान जल-अवशोषकता उत्पन्न करना',
    distractorsEn: [
      'Applying thick temporary cornstarch sizing to stiffen warp threads before weaving',
      'Mechanical shrinkage compression using hot rubber belts',
      'Permanent flameproofing with borax-boric acid salts',
    ],
    distractorsHi: [
      'बुनाई से पहले ताने पर मांड (Sizing) लगाकर कड़ा करना',
      'रबर बेल्ट द्वारा सिकुड़न-रोधी सैनफोराइजेशन करना',
      'स्थायी अग्निरोधक परिसज्जा लगाना',
    ],
    explanation_en: 'Raw cotton fibres contain hydrophobic surface waxes, pectins, and sizing starches. Scouring (boiling in alkaline soap/NaOH solution) saponifies waxes and boosts hydrophilicity so dyes and bleaches penetrate evenly.',
    explanation_hi: 'कच्चे कपास में प्राकृतिक मोम व पेक्टिन होते हैं जो पानी/रंग को रोकते हैं। स्काउरिंग (क्षारीय धुलाई) इन्हें हटाकर कपड़े को स्वच्छ और रंग सोखने योग्य बनाती है।',
    formula_en: 'Grey fabric processing: Singeing → Desizing → Scouring (wax removal) → Bleaching → Mercerizing', formula_hi: 'स्काउरिंग = प्राकृतिक मोम/तेल हटाकर अवशोषकता बढ़ाना',
    shortcut_en: 'Scour = Scrub away natural cotton wax/grease.', shortcut_hi: 'स्काउरिंग = मोम व अशुद्धियों की सफाई।',
    common_mistakes_en: 'Confusing Scouring (cleaning natural impurities) with Mercerization (caustic tension treatment for lustre) or Sizing (starch coating).', common_mistakes_hi: 'स्काउरिंग को मांड लगाने (Sizing) या मर्सराइजेशन मान लेना।',
  });

  push({
    seq: 314, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'medium',
    question_en: 'Which chlorine-free oxidizing agent is recommended safely for bleaching delicate protein fibres like Wool and Silk without yellowing or fibre damage?',
    question_hi: 'ऊन और रेशम जैसे संवेदनशील प्रोटीन रेशों को नुकसान या पीलेपन से बचाते हुए सुरक्षित विरंजन (Bleaching) के लिए कौन-सा क्लोरीन-मुक्त ऑक्सीकारक उपयोग किया जाता है?',
    correctEn: 'Hydrogen Peroxide (H₂O₂)', correctHi: 'हाइड्रोजन पेरोक्साइड (H₂O₂)',
    distractorsEn: ['Concentrated Sodium Hypochlorite (Chlorine bleach)', 'Boiling Caustic Soda (NaOH)', 'Calcium Oxychloride (Bleaching powder)'],
    distractorsHi: ['सोडियम हाइपोक्लोराइट (क्लोरीन ब्लीच)', 'उबलता कास्टिक सोडा (NaOH)', 'विरंजक चूर्ण (CaOCl₂)'],
    explanation_en: 'Chlorine bleaches (NaOCl, CaOCl₂) and strong alkalis (NaOH) attack peptide bonds in animal protein fibres (wool/silk), yellowing and dissolving them. Mild alkaline/neutral Hydrogen Peroxide (H₂O₂) safely bleaches both cellulosic and protein textiles.',
    explanation_hi: 'क्लोरीन ब्लीच और तेज क्षार ऊन/रेशम के प्रोटीन को पीला कर नष्ट कर देते हैं; अतः हल्का हाइड्रोजन पेरोक्साइड (H₂O₂) प्रोटीन रेशों के लिए सुरक्षित सार्वभौमिक विरंजक है।',
    formula_en: 'Protein fibres (Wool/Silk): Safe = H₂O₂; Damaged by = NaOCl chlorine & strong NaOH alkali', formula_hi: 'प्रोटीन रेशे (ऊन/रेशम) सुरक्षित विरंजक = H₂O₂',
    shortcut_en: 'No Chlorine on Wool/Silk → H₂O₂.', shortcut_hi: 'प्रोटीन वस्त्रों हेतु क्लोरीन-रहित H₂O₂।',
    common_mistakes_en: 'Recommending household hypochlorite chlorine bleach (safe only on white cotton/linen, ruins silk/wool).', common_mistakes_hi: 'सूती हेतु प्रयुक्त क्लोरीन ब्लीच को ऊन/रेशम पर सही मान लेना।',
  });

  push({
    seq: 315, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'medium',
    question_en: 'Which traditional Indian embroidery craft—originally from Bengal—recycles layered old saris/dhotis quilted together using intricate ripple-textured running stitches?',
    question_hi: 'मूल रूप से बंगाल की कौन-सी पारंपरिक भारतीय कढ़ाई कला पुरानी सूती साड़ियों/धोतियों की परतों को महीन कच्चे टाँकों (Running Stitch) से रजाई/चादर की तरह सुंदर आकृतियों में सिलकर बनाई जाती है?',
    correctEn: 'Kantha', correctHi: 'कांथा (Kantha)',
    distractorsEn: ['Phulkari (Punjab silk darning stitch)', 'Chikankari (Lucknow muslin shadow work)', 'Kasuti (Karnataka geometric counted thread)'],
    distractorsHi: ['फुलकारी (पंजाब)', 'चिकनकारी (लखनऊ)', 'कसूती (कर्नाटक)'],
    explanation_en: 'Kantha from Bengal uses running stitch quilting across upcycled cotton layers; Phulkari uses dense darning stitch on khaddar in Punjab; Chikankari specializes in delicate white-on-white work in Lucknow; Kasuti features temple/chariot motifs from Karnataka.',
    explanation_hi: 'बंगाल की "कांथा" कला में पुरानी साड़ियों की परतों को महीन रनिंग स्टिच से जोड़ा व सजाया जाता है। फुलकारी पंजाब की, चिकनकारी लखनऊ की तथा कसूती कर्नाटक की कढ़ाई है।',
    formula_en: 'Bengal = Kantha (Running stitch quilting); Punjab = Phulkari; UP Lucknow = Chikankari; Karnataka = Kasuti', formula_hi: 'बंगाल का रनिंग-स्टिच क्विल्टिंग शिल्प = कांथा',
    shortcut_en: 'Bengal recycled layered quilting = Kantha.', shortcut_hi: 'बंगाल + पुरानी साड़ियों की परत + रनिंग स्टिच = कांथा।',
    common_mistakes_en: 'Mixing Kantha (Bengal) with Sujani (Bihar) or Phulkari (Punjab).', common_mistakes_hi: 'फुलकारी या कसूती चुन लेना।',
  });

  push({
    seq: 316, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'medium',
    question_en: 'In garment pattern drafting and apparel construction, why are flared skirts or neckband bindings frequently cut along the "True Bias" grain (at 45° to warp and weft)?',
    question_hi: 'वस्त्र निर्माण एवं पैटर्न कटिंग में घेरदार स्कर्ट या गले की पाइपिंग (Binding) को ताने और बाने के 45° कोण अर्थात् "ट्रू बायस" (True Bias) पर क्यों काटा जाता है?',
    correctEn: 'Because 45° diagonal grain gives maximum natural elasticity/stretch and graceful fluid drape over body curves',
    correctHi: 'क्योंकि 45° तिरछी दिशा में वस्त्र में सर्वाधिक लचीलापन (खिंचाव) और शरीर के घुमावों पर सुंदर फॉल/ड्रेप प्राप्त होता है',
    distractorsEn: [
      'Because bias cuts eliminate all seam stretching completely under heavy tension',
      'Because warp threads are completely parallel to the hem for rigid stiffness',
      'Because diagonal cuts require zero hemming finishing on raw edges',
    ],
    distractorsHi: [
      'क्योंकि बायस कट में तनाव पड़ने पर भी कोई खिंचाव नहीं होता',
      'क्योंकि इससे कपड़ा अत्यंत सख्त व कड़ा खड़ा रहता है',
      'क्योंकि किनारों को मोड़ने या हेमिंग की आवश्यकता नहीं रहती',
    ],
    explanation_en: 'Woven cloth stretches least along Lengthwise (Warp grain) and moderately Crosswise (Weft), whereas True Bias (45° diagonal) allows warp and weft yarns to scissor smoothly—giving stretch around curved necklines/armholes and fluid flared drape.',
    explanation_hi: 'कपड़े की लंबाई (ताना) में खिंचाव न्यूनतम होता है, जबकि 45° के ट्रू बायस (तिर्यक कटाव) पर धागों में अधिकतम लचक व गोलाईदार किनारों पर सहज बैठाव मिलता है।',
    formula_en: 'Lengthwise (Warp) = Stable; Crosswise (Weft) = Moderate give; True Bias (45°) = Maximum stretch & drape', formula_hi: '45° ट्रू बायस = सर्वाधिक लचक और सुंदर ड्रेप',
    shortcut_en: '45° Bias = Maximum stretch + curve-fitting drape.', shortcut_hi: '45° कोण = अधिकतम खिंचाव व गोलाई में सहज मुड़ाव।',
    common_mistakes_en: 'Stating bias has zero stretch (when warp is stiffest and bias has most stretch!).', common_mistakes_hi: 'बायस को सबसे कम खिंचाव वाला मान लेना।',
  });

  push({
    seq: 317, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'hard',
    question_en: 'Which synthetic acrylic polymer fibre is commonly engineered as an inexpensive, moth-resistant, lightweight substitute for wool in knitted sweaters and shawls?',
    question_hi: 'बुने हुए स्वेटरों व शॉल में सस्ते, कीट-प्रतिरोधी (Moth-resistant) और हल्के "कृत्रिम ऊन" के विकल्प के रूप में सामान्यतः किस सिंथेटिक रेशे का उपयोग होता है?',
    correctEn: 'Acrylic (Polyacrylonitrile — e.g., Cashmilon/Orlon)', correctHi: 'ऐक्रेलिक (पॉलीऐक्रिलोनाइट्राइल — जैसे कैश्मिलॉन)',
    distractorsEn: ['Spandex / Elastane', 'Viscose Rayon', 'Acetate cellulose'], distractorsHi: ['स्पैन्डेक्स / इलास्टेन', 'विस्कोस रेयॉन', 'एसीटेट'],
    explanation_en: 'Acrylic fibres (≥85% acrylonitrile polymer) can be texturized as bulky crimped staples mimicking natural wool’s warmth while resisting moth attack and shrinking. Spandex provides elastic recovery (Lycra); Nylon leads abrasion strength.',
    explanation_hi: 'ऐक्रेलिक (पॉलीऐक्रिलोनाइट्राइल) को घुंघराले हल्के स्टेपल रेशों के रूप में ऊन के समान गर्माहट देने वाले स्वेटरों व कंबलों में प्रयुक्त किया जाता है, और इसमें कीड़ा नहीं लगता।',
    formula_en: 'Acrylic = "Synthetic wool" substitute; Spandex = Stretch elastic; Rayon = Artificial silk-like cellulosic', formula_hi: 'ऐक्रेलिक = ऊन का सिंथेटिक विकल्प',
    shortcut_en: 'Sweaters/shawls synthetic wool = Acrylic.', shortcut_hi: 'कृत्रिम ऊन = ऐक्रेलिक।',
    common_mistakes_en: 'Confusing Acrylic (wool-like warmth) with Nylon (hosiery/ropes) or Spandex (stretch).', common_mistakes_hi: 'नायलॉन या स्पैन्डेक्स को ऊन का विकल्प मान लेना।',
  });

  push({
    seq: 318, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'hard',
    question_en: 'Hydrophobic Polyester fabrics cannot readily absorb water-based dyes; therefore, at high temperature/pressure or with chemical carriers, which dye class is primarily applied?',
    question_hi: 'जल-विरोधी (Hydrophobic) पॉलिएस्टर वस्त्र जल-घुलनशील रंजकों को आसानी से नहीं सोखते; अतः उच्च ताप/दाब पर पॉलिएस्टर की रंगाई में मुख्यतः किस श्रेणी के रंजकों का उपयोग होता है?',
    correctEn: 'Disperse dyes', correctHi: 'डिस्पर्स रंजक (Disperse Dyes)',
    distractorsEn: ['Acid dyes', 'Direct substantive cotton dyes', 'Reactive cellulosic dyes'],
    distractorsHi: ['एसिड रंजक', 'डायरेक्ट रंजक', 'रिएक्टिव रंजक'],
    explanation_en: 'Disperse dyes are finely milled, virtually water-insoluble non-ionic dyes that diffuse directly into hydrophobic thermoplastic Polyester, Nylon, and Acetate fibres under high temperature (HTHP ~130°C) or carrier assistance.',
    explanation_hi: 'डिस्पर्स डाई सूक्ष्म गैर-आयनी व जल में अल्प-घुलनशील रंजक होते हैं जो उच्च तापमान व दाब पर पॉलिएस्टर व एसीटेट जैसे जल-विरोधी रेशों के भीतर विसरित होकर रंग चढ़ाते हैं।',
    formula_en: 'Polyester = Disperse dyes | Wool/Silk = Acid dyes | Cotton = Reactive, Vat, Direct dyes', formula_hi: 'पॉलिएस्टर = डिस्पर्स रंजक; ऊन/रेशम = एसिड रंजक',
    shortcut_en: 'Hydrophobic Polyester needs Disperse dyes.', shortcut_hi: 'पॉलिएस्टर की रंगाई = डिस्पर्स डाई।',
    common_mistakes_en: 'Picking Acid dyes (used for protein wool/silk & nylon) or Reactive dyes (cotton cellulose).', common_mistakes_hi: 'कपास वाले रिएक्टिव या ऊन वाले एसिड रंजक चुन लेना।',
  });

  push({
    seq: 319, topic: 'textiles_clothing', subtopic: 'textiles_clothing', difficulty: 'hard',
    question_en: 'What is the distinguishing structural property of the "Indirect" yarn numbering system (such as English Cotton Count `Ne`) compared to the "Direct" system (`Tex` / `Denier`)?',
    question_hi: 'यार्न गिनती की "प्रत्यक्ष प्रणाली" (`Tex` / `Denier`) की तुलना में "अप्रत्यक्ष प्रणाली" (जैसे इंग्लिश कॉटन काउंट `Ne`) की मुख्य विशेषता क्या है?',
    correctEn: 'In indirect systems (`Ne`), fixed weight is used so a HIGHER number means a FINER/THINNER yarn, whereas in `Tex`/`Denier` a higher number means a THICKER/COARSER yarn',
    correctHi: 'अप्रत्यक्ष प्रणाली (`Ne`) में निश्चित भार पर लंबाई मापी जाती है अतः बड़ी संख्या पतले/महीन धागे को दर्शाती है, जबकि `Tex` में बड़ी संख्या मोटे धागे को दर्शाती है',
    distractorsEn: [
      'In both systems, a higher numeric count always denotes a heavier, thicker rope yarn',
      'Direct `Tex` counts hanks of 840 yards weighing 1 pound precisely',
      'Denier measures weight in grams per 1,000 metres while Tex uses 9,000 metres',
    ],
    distractorsHi: [
      'दोनों प्रणालियों में बड़ी संख्या सदैव मोटे धागे को दर्शाती है',
      '`Tex` में 1 पाउंड में 840 गज के लच्छों की संख्या गिनी जाती है',
      'डेनियर 1,000 मीटर का वजन तथा टेक्स 9,000 मीटर का वजन दर्शाता है',
    ],
    explanation_en: 'Direct system (weight per fixed length: `Tex` = g per 1,000 m; `Denier` = g per 9,000 m) → Higher number = Coarser/heavier yarn. Indirect system (length per fixed weight: `Ne` = 840-yard hanks per 1 lb) → Higher number (e.g., 80s vs 20s cotton) = Finer yarn.',
    explanation_hi: 'प्रत्यक्ष प्रणाली (`Tex`=1000 मी का ग्राम भार, `Denier`=9000 मी का भार) में अधिक संख्या मोटा धागा बताती है। अप्रत्यक्ष (`Ne`=1 पाउंड में 840-गज हँक) में बड़ी संख्या (जैसे 80s) अधिक महीन धागे की सूचक है।',
    formula_en: 'Direct (Tex=g/1km, Denier=g/9km): High # = Thick | Indirect (Ne=hanks/lb): High # = Fine', formula_hi: 'प्रत्यक्ष (`Tex`): अधिक संख्या = मोटा; अप्रत्यक्ष (`Ne`): अधिक संख्या = महीन',
    shortcut_en: '80s cotton is super fine (Indirect); 150D polyester is thicker than 40D (Direct).', shortcut_hi: '80s सूती पतला (Ne अप्रत्यक्ष); 150 डेनियर मोटा (प्रत्यक्ष)।',
    common_mistakes_en: 'Mixing 1,000m (Tex) with 9,000m (Denier) or reversing thickness meaning.', common_mistakes_hi: '1000 मी (टेक्स) और 9000 मी (डेनियर) या मोटाई के क्रम को उल्टा समझ लेना।',
  });
}

// Extension Education (8: 320..327)
{
  push({
    seq: 320, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'medium',
    question_en: 'In Edgar Dale’s "Cone of Experience", which learning experiences form the widest bottom base offering maximum concrete retention and active mastery?',
    question_hi: 'एडगर डेल के "अनुभव शंकु" (Cone of Experience) में सबसे निचला और चौड़ा आधार कौन-सा अधिगम अनुभव बनाता है, जो सर्वाधिक प्रत्यक्ष और स्थायी सीख देता है?',
    correctEn: 'Direct Purposeful Experiences (learning by actually doing real tasks)',
    correctHi: 'प्रत्यक्ष सप्रयोजन अनुभव (Direct Purposeful Experiences — स्वयं वास्तविक कार्य करके सीखना)',
    distractorsEn: [
      'Verbal Symbols (written lectures and abstract text alone)',
      'Visual Symbols (chalkboard line diagrams only)',
      'Audio radio broadcasts without any visual demonstration',
    ],
    distractorsHi: [
      'शाब्दिक प्रतीक (केवल व्याख्यान और पाठ्यपुस्तक पढ़ना)',
      'दृश्य प्रतीक (केवल श्यामपट्ट आरेख)',
      'केवल रेडियो श्रवण प्रसारण',
    ],
    explanation_en: 'Dale’s Cone progresses from most concrete (base = Direct Purposeful Experiences, Contrived Experiences, Dramatized/Demonstrations) upward to most abstract (apex = Visual Symbols and Verbal Symbols). Hands-on doing yields deeper engagement than passive reading alone.',
    explanation_hi: 'एडगर डेल के शंकु में सबसे नीचे मूर्त "प्रत्यक्ष सप्रयोजन अनुभव" (करके सीखना) और शीर्ष पर सबसे अमूर्त "शाब्दिक व दृश्य प्रतीक" स्थित होते हैं।',
    formula_en: 'Base (Most Concrete) = Direct Purposeful Doing → Apex (Most Abstract) = Verbal Symbols', formula_hi: 'आधार (मूर्त) = प्रत्यक्ष अनुभव → शीर्ष (अमूर्त) = शाब्दिक प्रतीक',
    shortcut_en: 'Bottom base of Cone = Direct hands-on purposeful doing.', shortcut_hi: 'शंकु का निचला आधार = प्रत्यक्ष सप्रयोजन कार्य।',
    common_mistakes_en: 'Placing Verbal Symbols (reading/lecture) at the base instead of the apex.', common_mistakes_hi: 'शीर्ष वाले शाब्दिक प्रतीकों को आधार मान लेना।',
  });

  push({
    seq: 321, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'hard',
    question_en: 'Under Everett Rogers’ Innovation Diffusion adopter classification (normal bell distribution), what exact percentage share corresponds respectively to Innovators and Early Adopters combined?',
    question_hi: 'एवरेट रोजर्स के नवाचार प्रसार (Diffusion of Innovations) ग्रहणकर्ता वक्र में "नवप्रवर्तक" (Innovators) और "प्रारंभिक अंगीकारक" (Early Adopters) का संयुक्त प्रतिशत योगदान कितना होता है?',
    correctEn: '16% (2.5% Innovators + 13.5% Early Adopters)',
    correctHi: '16% (2.5% नवप्रवर्तक + 13.5% प्रारंभिक अंगीकारक)',
    distractorsEn: [
      '34% (16% Innovators + 18% Early Adopters)',
      '50% (10% Innovators + 40% Early Adopters)',
      '2.5% total combined across both early groups',
    ],
    distractorsHi: [
      '34% (16% + 18%)',
      '50% (10% + 40%)',
      'दोनों को मिलाकर कुल 2.5%',
    ],
    explanation_en: 'Rogers’ standard adopter bell curve divides neatly using SD boundaries: Innovators = 2.5%, Early Adopters = 13.5% (key opinion leaders!), Early Majority = 34%, Late Majority = 34%, Laggards = 16%. Combined Innovators + Early Adopters = 2.5 + 13.5 = 16%.',
    explanation_hi: 'रोजर्स के मानक घंटी वक्र विभाजन के अनुसार: Innovators (2.5%), Early Adopters (13.5%), Early Majority (34%), Late Majority (34%), Laggards (16%)। प्रथम दो श्रेणियों का योग = 16%।',
    formula_en: '2.5% + 13.5% + 34% + 34% + 16% = 100%', formula_hi: '2.5% (नवप्रवर्तक) + 13.5% (प्रारंभिक) = 16%',
    shortcut_en: 'Symmetric tails: (2.5 + 13.5)% = 16% on left mirrors 16% Laggards on right.', shortcut_hi: 'बायाँ सिरा (2.5 + 13.5 = 16%) और दायाँ लगर (16%) सममित हैं।',
    common_mistakes_en: 'Confusing 34% (Early Majority alone) with the early adopter tiers.', common_mistakes_hi: 'प्रारंभिक बहुसंख्यक के 34% आँकड़े को चुन लेना।',
  });

  push({
    seq: 322, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'medium',
    question_en: 'An extension officer visits a farm family individually to diagnose a stubborn backyard poultry disease and advise sanitation. How are Farm & Home Visits classified among extension methods?',
    question_hi: 'एक प्रसार कार्यकर्ता मुर्गीपालन रोग की जाँच व स्वच्छता सलाह देने हेतु व्यक्तिगत रूप से एक परिवार के घर जाता है। यह विधि किस प्रसार शिक्षण श्रेणी में आती है?',
    correctEn: 'Individual Contact Method', correctHi: 'व्यक्तिगत संपर्क विधि (Individual Contact Method)',
    distractorsEn: ['Mass Contact Method', 'Projected Group Exhibition', 'Non-projected Mass Campaign'],
    distractorsHi: ['जन-संपर्क विधि (Mass Contact)', 'प्रक्षेपित समूह प्रदर्शनी', 'जन-अभियान'],
    explanation_en: 'Extension teaching methods group by reach: Individual Contact (Farm & Home Visits, personal letters, telephone counselling — high trust/cost per head), Group Contact (Method/Result demonstrations, group discussions, field trips), Mass Contact (Radio, TV, leaflets, exhibitions).',
    explanation_hi: 'प्रसार विधियाँ तीन प्रकार की होती हैं: व्यक्तिगत संपर्क (फार्म एवं गृह भेंट), समूह संपर्क (प्रदर्शन, समूह चर्चा), तथा जन-संपर्क (रेडियो, टीवी, पत्रिका, मेला)।',
    formula_en: 'Farm & Home Visits = Individual Contact (highest credibility, highest per-person cost)', formula_hi: 'फार्म व गृह भेंट = व्यक्तिगत संपर्क विधि',
    shortcut_en: '1-to-1 family/farm interaction = Individual Contact.', shortcut_hi: 'एक परिवार के घर भेंट = व्यक्तिगत संपर्क।',
    common_mistakes_en: 'Placing home visits under Group Contact.', common_mistakes_hi: 'गृह भेंट को समूह संपर्क मान लेना।',
  });

  push({
    seq: 323, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'hard',
    question_en: 'Which key distinction sets a "Result Demonstration" apart from a "Method Demonstration" in rural extension education?',
    question_hi: 'ग्रामीण प्रसार शिक्षा में "परिणाम प्रदर्शन" (Result Demonstration) को "विधि प्रदर्शन" (Method Demonstration) से कौन-सा मुख्य अंतर अलग करता है?',
    correctEn: 'Result Demonstration proves WHY a practice works by showing field outcomes side-by-side over time; Method Demonstration teaches HOW to perform a skill step-by-step right away',
    correctHi: 'परिणाम प्रदर्शन समय के साथ वास्तविक तुलना से "क्यों लाभकारी है" सिद्ध करता है, जबकि विधि प्रदर्शन तुरंत चरणबद्ध तरीके से "कैसे करें" कौशल सिखाता है',
    distractorsEn: [
      'Result Demonstration finishes within 20 minutes indoors without any local farmer plots',
      'Method Demonstration relies exclusively on print newspaper flyers without physical tools',
      'Result Demonstration hides old traditional control plots to prevent comparison',
    ],
    distractorsHi: [
      'परिणाम प्रदर्शन बिना खेत के 20 मिनट में पूरा हो जाता है',
      'विधि प्रदर्शन केवल समाचार-पत्र के पर्चों द्वारा किया जाता है',
      'परिणाम प्रदर्शन में पुरानी विधि से तुलना नहीं की जाती',
    ],
    explanation_en: 'Method Demonstration = short skill training showing step-by-step technique ("Seeing & doing" — e.g., preparing ORS or soil sampling). Result Demonstration = longer multi-week field comparison between local practice (control) and improved practice on a farmer’s plot establishing observable proof ("Seeing is believing").',
    explanation_hi: 'विधि प्रदर्शन (20–60 मिनट) में कोई नया कौशल जैसे पोषक दलिया बनाना चरणबद्ध सिखाया जाता है। परिणाम प्रदर्शन पूरे मौसम/हफ्तों तक पुरानी व नई विधि की प्रत्यक्ष तुलना कर लाभ प्रमाणित करता है।',
    formula_en: 'Method Demo = "HOW to do" (short skill); Result Demo = "WHY/WORTH doing" (long proof)', formula_hi: 'विधि = "कैसे करें"; परिणाम = "क्यों अपनाएँ (प्रत्यक्ष तुलना)"',
    shortcut_en: 'Skill "How" → Method; Side-by-side yield proof "Why" → Result.', shortcut_hi: 'कौशल = विधि; तुलनात्मक प्रमाण = परिणाम प्रदर्शन।',
    common_mistakes_en: 'Swapping "How" (Method) and "Why/Proof" (Result).', common_mistakes_hi: 'दोनों प्रदर्शनों के उद्देश्यों को उल्टा समझ लेना।',
  });

  push({
    seq: 324, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'medium',
    question_en: 'What core architectural components comprise David Berlo’s linear S–M–C–R model of extension communication?',
    question_hi: 'डेविड बर्लो के संचार मॉडल (S–M–C–R) के चार मूलभूत घटक क्रमशः क्या हैं?',
    correctEn: 'Source — Message — Channel — Receiver', correctHi: 'स्रोत (Source) — संदेश (Message) — माध्यम (Channel) — प्राप्तकर्ता (Receiver)',
    distractorsEn: [
      'Sender — Media — Feedback Loop — Result',
      'Speaker — Noise Amplifier — Code — Evaluation',
      'Stimulus — Motivation — Command — Response',
    ],
    distractorsHi: [
      'प्रेषक — मीडिया — फीडबैक — परिणाम',
      'वक्ता — शोर — कूट — मूल्यांकन',
      'उद्दीपन — अभिप्रेरणा — आदेश — अनुक्रिया',
    ],
    explanation_en: 'David Berlo (1960) formulated the S–M–C–R model: Source (communication skills, attitude, knowledge, social system, culture), Message (content, elements, treatment, structure, code), Channel (5 sensory modes: hearing, seeing, touching, smelling, tasting), and Receiver.',
    explanation_hi: 'बर्लो के S–M–C–R मॉडल में S = Source (स्रोत), M = Message (संदेश), C = Channel (पाँचों इंद्रिय माध्यम), और R = Receiver (प्राप्तकर्ता) होते हैं।',
    formula_en: 'Berlo (1960): S (Source) → M (Message) → C (Channel) → R (Receiver)', formula_hi: 'S=Source, M=Message, C=Channel, R=Receiver',
    shortcut_en: 'S-M-C-R literally expands to Source–Message–Channel–Receiver.', shortcut_hi: 'S-M-C-R = स्रोत-संदेश-माध्यम-प्राप्तकर्ता।',
    common_mistakes_en: 'Inventing Feedback or Noise letters not in Berlo’s 4 acronyms (Noise came from Shannon–Weaver).', common_mistakes_hi: 'शैनन-वीवर के "Noise" या "Stimulus" से भ्रमित होना।',
  });

  push({
    seq: 325, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'hard',
    question_en: 'Which Participatory Rural Appraisal (PRA) method actively engages village women and farmers to draw local natural resources, water wells, and houses directly on the ground using chalk/sticks?',
    question_hi: 'सहभागी ग्रामीण मूल्यांकन (PRA) की किस तकनीक में ग्रामीण महिलाएँ व किसान स्वयं जमीन पर चॉक, रंगोली या लकड़ी से गाँव के घरों, कुओं और प्राकृतिक संसाधनों का मानचित्र बनाते हैं?',
    correctEn: 'Social Mapping & Resource Mapping', correctHi: 'सामाजिक मानचित्रण एवं संसाधन मानचित्रण (Social & Resource Mapping)',
    distractorsEn: [
      'Rigid top-down questionnaire household survey alone',
      'Closed laboratory ANOVA statistical test',
      'Automated satellite remote sensing without village contact',
    ],
    distractorsHi: [
      'केवल कठोर बंद प्रश्नावली सर्वेक्षण',
      'प्रयोगशाला सांख्यिकीय परीक्षण',
      'बिना ग्रामीण सहभागिता के सैटेलाइट स्कैनिंग',
    ],
    explanation_en: 'Pioneered by Robert Chambers, Participatory Rural Appraisal (PRA) empowers local residents as analysts using visual tools like Social/Resource Mapping, Transect Walks, Seasonal Calendars, and Venn/Chapati institutional diagrams.',
    explanation_hi: 'रॉबर्ट चैंबर्स द्वारा लोकप्रिय PRA पद्धति में ग्रामीण समुदाय स्वयं सामाजिक-संसाधन मानचित्रण, ट्रांजेक्ट वॉक व मौसमी कैलेंडर बनाकर अपनी आवश्यकताओं का विश्लेषण करते हैं।',
    formula_en: 'PRA Toolkit (Chambers) = Social/Resource Maps + Transect Walk + Seasonal Calendar + Venn (Chapati) Diagram', formula_hi: 'PRA सहभागिता उपकरण = सामाजिक व संसाधन मानचित्रण',
    shortcut_en: 'Villagers mapping wells/homes collaboratively = PRA Mapping.', shortcut_hi: 'समुदाय द्वारा जमीन पर चित्र-मानचित्रण = PRA मैपिंग।',
    common_mistakes_en: 'Selecting rigid researcher-dominated questionnaires (characteristic of traditional RRA, not participatory PRA).', common_mistakes_hi: 'पारंपरिक बंद प्रश्नावली को PRA मान लेना।',
  });

  push({
    seq: 326, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'medium',
    question_en: 'Under the 73rd Constitutional Amendment Act (1992) strengthening local rural governance, what minimum fraction of total seats (and chairperson offices) in Panchayati Raj Institutions is reserved for women?',
    question_hi: 'ग्रामीण स्थानीय स्वशासन को सशक्त बनाने वाले 73वें संविधान संशोधन अधिनियम (1992) के अंतर्गत पंचायती राज संस्थाओं में कुल सीटों और अध्यक्ष पदों का कम से कम कितना भाग महिलाओं के लिए आरक्षित है?',
    correctEn: 'Not less than one-third (33.3%)', correctHi: 'कम से कम एक-तिहाई (1/3 अर्थात् 33.3%)',
    distractorsEn: ['Not less than one-tenth (10%)', 'Exactly one-fifth (20%)', 'At most one-fourth (25%)'],
    distractorsHi: ['कम से कम दसवाँ भाग (10%)', 'ठीक पाँचवाँ भाग (20%)', 'अधिकतम चौथाई (25%)'],
    explanation_en: 'Article 243D (inserted by 73rd Amendment Act, 1992) mandates that NOT LESS than one-third (1/3) of total direct-election seats and chairperson posts across all three tiers (Gram, Block, Zila) be reserved for women (several states have since expanded to 50% by state law).',
    explanation_hi: 'अनुच्छेद 243D (73वाँ संशोधन) के तहत तीनों स्तरों पर कुल सीटों व अध्यक्ष पदों में महिलाओं के लिए न्यूनतम 1/3 (एक-तिहाई) आरक्षण अनिवार्य है (कई राज्यों में इसे बढ़ाकर 50% कर दिया गया है)।',
    formula_en: 'Art. 243D Mandatory Floor = ≥ 1/3rd seats & chairpersons reserved for women', formula_hi: 'अनुच्छेद 243D = महिलाओं हेतु न्यूनतम 1/3 आरक्षण',
    shortcut_en: 'Constitutional minimum = 1/3 (33.3%).', shortcut_hi: 'संवैधानिक न्यूनतम सीमा = एक-तिहाई (1/3)।',
    common_mistakes_en: 'Selecting 25% or 10% instead of Constitutional 1/3rd.', common_mistakes_hi: '25% या 20% चुन लेना।',
  });

  push({
    seq: 327, topic: 'extension_education', subtopic: 'extension_education', difficulty: 'medium',
    question_en: 'In Extension Programme Planning, why is an "Overhead Projector (OHP)" categorized as a Projected Visual Aid, whereas a "Flannel Graph" belongs to Non-Projected Visual Aids?',
    question_hi: 'प्रसार शिक्षण सामग्री में "ओवरहेड प्रोजेक्टर (OHP)" को प्रक्षेपित (Projected) और "फ्लैनल ग्राफ" को अप्रक्षेपित (Non-Projected) दृश्य सामग्री किस आधार पर कहा जाता है?',
    correctEn: 'OHP uses an optical light-lens projection system onto a screen requiring electricity, while a Flannel Graph displays felt-backed cutouts directly without electricity or optics',
    correctHi: 'OHP विद्युत व प्रकाश-लेंस द्वारा पर्दे पर चित्र प्रक्षेपित करता है, जबकि फ्लैनल ग्राफ बिना बिजली व प्रोजेक्टर के सीधे फलालैन बोर्ड पर कार्ड दिखाता है',
    distractorsEn: [
      'OHP transmits solely live audio radio broadcasts without any images',
      'Flannel Graph requires dark cinema projection booths for rural use',
      'Both tools rely on dual-channel internet satellite receivers',
    ],
    distractorsHi: [
      'OHP बिना चित्रों के केवल रेडियो ध्वनि प्रसारित करता है',
      'फ्लैनल ग्राफ के लिए अंधेरे सिनेमा हॉल की आवश्यकता होती है',
      'दोनों के लिए इंटरनेट सैटेलाइट आवश्यक है',
    ],
    explanation_en: 'Projected visual aids (OHP transparencies, LCD/DLP projectors, slide projectors, filmstrips) project magnified light images onto screens using power/optics. Non-projected aids (charts, posters, flash cards, flannel/khaddar graphs, models) display directly—making them ideal where rural power is erratic.',
    explanation_hi: 'प्रक्षेपित सामग्री (OHP, स्लाइड प्रोजेक्टर, LCD) बिजली और लेंस से पर्दे पर बड़ा प्रतिबिंब बनाती है; अप्रक्षेपित सामग्री (फ्लैनल ग्राफ, फ्लैश कार्ड, चार्ट) बिना बिजली के सीधे प्रयुक्त होती है।',
    formula_en: 'Projected (Optics+Power → Screen): OHP, Slides, Filmstrip | Non-Projected: Flannel graph, Flash cards, Charts', formula_hi: 'प्रक्षेपित = बिजली व लेंस आधारित (OHP); अप्रक्षेपित = सीधे बोर्ड/कार्ड (फ्लैनल ग्राफ)',
    shortcut_en: 'Screen + Lamp = Projected; Direct Board/Cloth = Non-Projected.', shortcut_hi: 'लेंस-पर्दा = प्रक्षेपित; प्रत्यक्ष फलालैन बोर्ड = अप्रक्षेपित।',
    common_mistakes_en: 'Classifying Flannel graph as projected or OHP as audio-only.', common_mistakes_hi: 'फ्लैनल ग्राफ को प्रक्षेपित सामग्री समझ लेना।',
  });
}

// Resource Management Part 2 (8: 328..335)
{
  push({
    seq: 328, topic: 'resource_management', subtopic: 'home_management', difficulty: 'hard',
    question_en: 'In Ergonomics and Time–Energy Management, how does "Psychological Fatigue (Boredom Fatigue)" differ fundamentally from "Physiological Fatigue"?',
    question_hi: 'श्रम-दक्षताशास्त्र (Ergonomics) तथा समय-ऊर्जा प्रबंधन में "मनोवैज्ञानिक थकान / ऊब" (Psychological Fatigue) और "शारीरिक थकान" (Physiological Fatigue) के बीच मुख्य अंतर क्या है?',
    correctEn: 'Physiological fatigue reflects actual muscular energy depletion and lactic acid buildup recovered by physical rest; Psychological fatigue stems from monotony/frustration despite intact physical energy and improves with task variety or motivation',
    correctHi: 'शारीरिक थकान वास्तविक मांसपेशीय ऊर्जा क्षय व लैक्टिक अम्ल जमाव से होती है (आराम से मिटती है), जबकि मनोवैज्ञानिक थकान ऊर्जा शेष रहते हुए भी एकरसता व निराशा से होती है और रुचि/विविधता से दूर होती है',
    distractorsEn: [
      'Psychological fatigue occurs strictly from sleeping >9 hours daily',
      'Physiological fatigue cannot ever be measured or relieved by rest breaks',
      'Psychological fatigue causes immediate muscle glycogen exhaustion only',
    ],
    distractorsHi: [
      'मनोवैज्ञानिक थकान केवल 9 घंटे से अधिक सोने से होती है',
      'शारीरिक थकान आराम करने से कभी दूर नहीं होती',
      'मनोवैज्ञानिक थकान से केवल मांसपेशीय ग्लाइकोजन समाप्त होता है',
    ],
    explanation_en: 'Physiological fatigue involves real metabolic energy depletion / muscle lactate accumulation during heavy exertion (relieved by rest pauses). Psychological fatigue arises from tedious repetition, lack of clear goals, or resentment—meaning energy remains available, and interest/variety or praise rapidly restores output.',
    explanation_hi: 'शारीरिक थकान वास्तविक परिश्रम व ऊर्जा कमी से होती है। मनोवैज्ञानिक थकान (ऊब या कुंठा) पर्याप्त ऊर्जा रहते हुए भी नीरस काम या प्रेरणा की कमी से होती है, जो कार्य में विविधता व प्रोत्साहन से दूर होती है।',
    formula_en: 'Physiological = Metabolic depletion (needs rest); Psychological = Boredom/Frustration (needs motivation/variety)', formula_hi: 'शारीरिक = ऊर्जा क्षय (विश्राम); मनोवैज्ञानिक = एकरसता/कुंठा (प्रेरणा व विविधता)',
    shortcut_en: 'Energy still intact + lack of interest = Psychological/Boredom fatigue.', shortcut_hi: 'एकरसता व नीरसता से उत्पन्न थकान = मनोवैज्ञानिक थकान।',
    common_mistakes_en: 'Thinking boredom fatigue implies complete ATP muscular exhaustion.', common_mistakes_hi: 'ऊब (मनोवैज्ञानिक थकान) को ऊर्जा समाप्ति समझ लेना।',
  });

  push({
    seq: 329, topic: 'resource_management', subtopic: 'home_management', difficulty: 'medium',
    question_en: 'In residential kitchen design, what is the "Kitchen Work Triangle" and what recommended combined perimeter helps minimize walking fatigue cleanly?',
    question_hi: 'आधुनिक रसोई डिजाइन में "किचन वर्क ट्रायंगल" (Kitchen Work Triangle) किन तीन केंद्रों को जोड़ता है और थकान कम करने हेतु इसकी आदर्श कुल परिधि कितनी मानी जाती है?',
    correctEn: 'Stove (Cooking) — Sink (Cleaning/Prep) — Refrigerator (Cold Storage), with total perimeter ideally ~12 to 22 feet (3.6 to 6.7 m)',
    correctHi: 'चूल्हा (Cooking) — सिंक (धोना) — रेफ्रिजरेटर (भंडारण), जिसकी आदर्श कुल परिधि लगभग 12 से 22 फीट (3.6 से 6.7 मी) होनी चाहिए',
    distractorsEn: [
      'Dining Table — Balcony Door — Washing Machine, ideally 40–60 feet',
      'Microwave — Spice Rack — Pantry Cupboard alone, strictly under 3 feet',
      'Gas Cylinder — Dining Chair — Exhaust Fan, at least 50 feet perimeter',
    ],
    distractorsHi: [
      'डाइनिंग टेबल — बालकनी — वॉशिंग मशीन (40–60 फीट)',
      'माइक्रोवेव — मसाला रैक — अलमारी (3 फीट से कम)',
      'गैस सिलेंडर — कुर्सी — एग्जॉस्ट फैन (50 फीट)',
    ],
    explanation_en: 'The Kitchen Work Triangle links the 3 highest-traffic stations: Refrigerator (food storage), Sink (prep & washing), and Range/Stove (cooking). An unobstructed total perimeter of ~12–22 ft (each leg ~4–9 ft) prevents cramped crowding and excessive walking.',
    explanation_hi: 'रसोई कार्य त्रिभुज तीन सर्वाधिक प्रयुक्त केंद्रों—फ्रिज (भंडारण), सिंक (तैयारी/सफाई) और चूल्हा/गैस (पकाना)—को जोड़ता है, जिसकी आदर्श कुल दूरी 12–22 फीट (3.6–6.7 मी) मानी जाती है।',
    formula_en: 'Kitchen Work Triangle = Refrigerator ↔ Sink ↔ Stove (Perimeter ≈ 12–22 ft)', formula_hi: 'किचन वर्क ट्रायंगल = फ्रिज ↔ सिंक ↔ चूल्हा (12–22 फीट)',
    shortcut_en: 'Storage (Fridge) + Prep/Wash (Sink) + Cook (Stove) = Work Triangle.', shortcut_hi: 'फ्रिज + सिंक + चूल्हा = कार्य त्रिभुज।',
    common_mistakes_en: 'Omitting Sink/Fridge or selecting 50+ feet huge distances.', common_mistakes_hi: 'डाइनिंग टेबल या 50 फीट जैसी अत्यधिक दूरी चुन लेना।',
  });

  push({
    seq: 330, topic: 'resource_management', subtopic: 'home_management', difficulty: 'medium',
    question_en: 'According to home ergonomics, what should be the comfortable working counter height for an adult standing to chop vegetables without neck/lumbar backache?',
    question_hi: 'एर्गोनोमिक्स (श्रम-दक्षताशास्त्र) के अनुसार खड़े होकर सब्जियाँ काटने व भोजन तैयार करने हेतु रसोई के काउंटर की आदर्श ऊँचाई कितनी होनी चाहिए ताकि कमर व गर्दन में दर्द न हो?',
    correctEn: 'Approximately 7.5 to 10 cm (3 to 4 inches) below the worker’s relaxed bent elbow height',
    correctHi: 'कार्यकर्ता की मुड़ी हुई कोहनी (Elbow height) से लगभग 7.5 से 10 सेमी (3 से 4 इंच) नीचे',
    distractorsEn: [
      'Directly level with the worker’s shoulders to keep arms elevated',
      'About 35 cm above shoulder height for overhead visibility',
      'At knee height (~45 cm off floor) regardless of worker stature',
    ],
    distractorsHi: [
      'सीधे कंधों के बराबर ऊँचाई पर ताकि भुजाएँ उठी रहें',
      'कंधों से लगभग 35 सेमी ऊपर',
      'व्यक्ति की लंबाई की परवाह किए बिना घुटनों के स्तर पर (~45 सेमी)',
    ],
    explanation_en: 'Setting kitchen prep counters 3–4 inches (7.5–10 cm) below relaxed elbow level permits natural forearm leverage without stooping forward (if too low) or shrugging shoulders/raising elbows (if too high).',
    explanation_hi: 'मुड़ी हुई कोहनी से 3–4 इंच (7.5–10 सेमी) नीचे काउंटर होने से बिना आगे झुके और बिना कंधे उचकाए सहजता से कार्य होता है, जिससे रीढ़ की थकान न्यूनतम रहती है।',
    formula_en: 'Standing Prep Counter Height = Elbow Height − 7.5 to 10 cm (3–4 in)', formula_hi: 'आदर्श काउंटर ऊँचाई = कोहनी स्तर − 3 से 4 इंच',
    shortcut_en: 'Just below bent elbow (3–4 inches) = Ergonomic sweet spot.', shortcut_hi: 'कोहनी से 3–4 इंच नीचे = आदर्श ऊँचाई।',
    common_mistakes_en: 'Choosing shoulder-level (causes severe shoulder fatigue) or universal knee height.', common_mistakes_hi: 'कंधे या घुटने का स्तर चुन लेना।',
  });

  push({
    seq: 331, topic: 'resource_management', subtopic: 'home_management', difficulty: 'medium',
    question_en: 'In family resource management, why is cultivating kitchen garden vegetables, stitching household curtains at home, and using a public library classified as "Real Direct Income"?',
    question_hi: 'पारिवारिक संसाधन प्रबंधन में किचन गार्डन से सब्जियाँ उगाना, घर पर पर्दे सिलना और सार्वजनिक पुस्तकालय का उपयोग करना किस प्रकार की आय (Income) में गिना जाता है?',
    correctEn: 'Real Income (flow of goods and services available over time without spending money directly)',
    correctHi: 'वास्तविक आय (Real Income — बिना प्रत्यक्ष नकद व्यय के प्राप्त वस्तुएँ और सेवाएँ)',
    distractorsEn: [
      'Money Income (cash wage/dividend stream solely)',
      'Unrealized Capital Debt Liability',
      'Fixed Recurring Cash Deficit',
    ],
    distractorsHi: [
      'केवल मौद्रिक आय (नकद वेतन)',
      'अप्राप्त पूँजीगत ऋण देयता',
      'स्थायी नकद घाटा',
    ],
    explanation_en: 'Family income has 3 dimensions: Money Income (rupees/salary), Real Income (direct non-cash goods/services produced via family skills/gardens + public amenities, plus indirect goods bought with money), and Psychic Income (intangible emotional satisfaction).',
    explanation_hi: 'मौद्रिक आय नकद रूप में होती है; वास्तविक प्रत्यक्ष आय में बिना पैसा खर्च किए परिवार के श्रम, बगीचे व सामुदायिक सुविधाओं से प्राप्त वस्तुएँ व सेवाएँ आती हैं।',
    formula_en: 'Money Income = Cash; Real Direct Income = Non-cash goods/services; Psychic Income = Subjective satisfaction', formula_hi: 'बिना नकद खर्च प्राप्त वस्तुएँ/सेवाएँ = वास्तविक प्रत्यक्ष आय',
    shortcut_en: 'Non-cash self-produced goods & community services = Real Direct Income.', shortcut_hi: 'स्व-उत्पादित व निशुल्क प्राप्त सेवाएँ = वास्तविक आय।',
    common_mistakes_en: 'Confusing Real Direct Income with Money Income (cash salary) or Psychic Income (happiness alone).', common_mistakes_hi: 'वास्तविक आय को मानसिक आय या मौद्रिक आय मान लेना।',
  });

  push({
    seq: 332, topic: 'resource_management', subtopic: 'home_management', difficulty: 'medium',
    question_en: 'During peak morning rush (7:00 AM–9:00 AM) when breakfast cooking, child school prep, and laundry overlap simultaneously, which time-management adjustment is most effective?',
    question_hi: 'सुबह 7:00 से 9:00 बजे के अत्यधिक व्यस्त समय (Peak Load) में नाश्ता बनाना, बच्चों को स्कूल तैयार करना और कपड़े धोने जैसे कार्यों का दबाव कम करने की सबसे प्रभावी समय-प्रबंधन तकनीक क्या है?',
    correctEn: 'Pre-preparation/dovetailing compatible steps plus redistributing flexible tasks (like laundry) to non-peak hours',
    correctHi: 'रात में पूर्व-तैयारी, दो संगत कार्यों को साथ करना (Dovetailing) तथा लचीले कार्यों (जैसे कपड़े धोना) को कम व्यस्त समय पर स्थानांतरित करना',
    distractorsEn: [
      'Eliminating all short rest breaks permanently across the entire day',
      'Attempting every heavy cleaning task strictly during 7:00–9:00 AM daily',
      'Avoiding all written time-plans so work happens unpredictably',
    ],
    distractorsHi: [
      'पूरे दिन के सभी छोटे विश्राम विराम समाप्त कर देना',
      'सभी भारी सफाई कार्य भी सुबह 7 से 9 बजे के बीच ही रखना',
      'किसी भी समय-योजना से पूर्णतः बचना',
    ],
    explanation_en: 'Peak Load reduction shifts flexible non-time-critical tasks out of crowded rush windows, pairs light complementary tasks via Dovetailing (e.g., running washing machine while boiling milk), and stages prep ahead.',
    explanation_hi: 'पीक लोड प्रबंधन में अनावश्यक भारी कार्यों को भीड़ वाले समय से हटाकर खाली समय में रखा जाता है और डवटेलिंग (संगत कार्यों को एक साथ करने) व पूर्व-तैयारी का सहारा लिया जाता है।',
    formula_en: 'Peak Load Management = Shift flexible tasks off-peak + Pre-prep + Dovetail', formula_hi: 'पीक लोड नियंत्रण = कार्य स्थानांतरण + डवटेलिंग + पूर्व-तैयारी',
    shortcut_en: 'Move non-urgent tasks (laundry) out of morning peak.', shortcut_hi: 'लचीले कार्य को कम व्यस्त समय पर ले जाना।',
    common_mistakes_en: 'Suggesting cutting essential rest periods (which increases fatigue curve later).', common_mistakes_hi: 'विश्राम हटाने या व्यस्त समय में और कार्य जोड़ने का विकल्प चुनना।',
  });

  push({
    seq: 333, topic: 'resource_management', subtopic: 'home_management', difficulty: 'medium',
    question_en: 'In residential interior lighting design, what are the three primary lighting layers used together for functional comfort and visual warmth in a home study or living room?',
    question_hi: 'आवासीय आंतरिक प्रकाश व्यवस्था में कार्यात्मक सुविधा और दृश्य सौंदर्य के लिए सामान्यतः किन तीन प्रमुख प्रकाश परतों (Lighting Layers) का संयोजन किया जाता है?',
    correctEn: 'Ambient (General illumination), Task (Focused work light), and Accent (Decorative highlight)',
    correctHi: 'परिवेश/सामान्य प्रकाश (Ambient), कार्य प्रकाश (Task), और एक्सेंट/सजावटी प्रकाश (Accent)',
    distractorsEn: [
      'Ultraviolet germicidal, Infrared heat lamps, and Strobe flashes exclusively',
      'Direct unshielded glare spotlights at eye level alone',
      'Complete darkness punctuated strictly by decorative candles',
    ],
    distractorsHi: [
      'केवल पराबैंगनी, अवरक्त व स्ट्रोब लाइट',
      'केवल आँखों के स्तर पर तेज चमक वाली सीधी लाइट',
      'केवल सजावटी मोमबत्तियाँ',
    ],
    explanation_en: 'Interior ergonomics combines: Ambient/General lighting (overall even room visibility), Task lighting (focused desk lamp / under-cabinet counter light preventing eye strain), and Accent lighting (highlighting artwork or architectural niches).',
    explanation_hi: 'उत्तम प्रकाश योजना में तीनों परतें होती हैं: एम्बिएंट (पूरे कमरे में समान रोशनी), टास्क (पढ़ने की मेज या रसोई स्लैब पर केंद्रित प्रकाश), तथा एक्सेंट (चित्र/सजावट को उभारने हेतु)।',
    formula_en: 'Home Lighting Triad = Ambient (Overall) + Task (Focused work) + Accent (Focal beauty)', formula_hi: 'गृह प्रकाश त्रयी = एम्बिएंट + टास्क + एक्सेंट',
    shortcut_en: 'A-T-A: Ambient, Task, Accent.', shortcut_hi: 'सामान्य (Ambient), कार्य (Task) व सजावटी (Accent) प्रकाश।',
    common_mistakes_en: 'Relying solely on harsh glare ceiling light without Task lighting at study/prep areas.', common_mistakes_hi: 'असंबंधित चिकित्सा/औद्योगिक किरणों को गृह प्रकाश परत मान लेना।',
  });

  push({
    seq: 334, topic: 'resource_management', subtopic: 'home_management', difficulty: 'hard',
    question_en: 'Under India’s Consumer Protection Act (2019), how has pecuniary jurisdiction been updated for District, State, and National Consumer Disputes Redressal Commissions (based on value of goods/services *paid as consideration* under current rules)?',
    question_hi: 'भारत के उपभोक्ता संरक्षण अधिनियम 2019 (अद्यतन नियमों के तहत भुगतान किए गए प्रतिफल के मूल्य के आधार पर) जिला, राज्य और राष्ट्रीय उपभोक्ता आयोगों के वर्तमान आर्थिक क्षेत्राधिकार (Pecuniary Jurisdiction) की क्रमशः सीमा क्या है?',
    correctEn: 'District: up to Rs. 50 lakh; State: above Rs. 50 lakh to Rs. 2 crore; National (NCDRC): above Rs. 2 crore',
    correctHi: 'जिला: ₹50 लाख तक; राज्य: ₹50 लाख से ₹2 करोड़ तक; राष्ट्रीय (NCDRC): ₹2 करोड़ से अधिक',
    distractorsEn: [
      'District: up to Rs. 20 lakh; State: Rs. 20 lakh–1 crore; National: above Rs. 1 crore (old 1986 limits)',
      'District: up to Rs. 10 crore; State: Rs. 10–50 crore; National: above Rs. 50 crore',
      'District: up to Rs. 5 lakh; State: Rs. 5–25 lakh; National: above Rs. 25 lakh',
    ],
    distractorsHi: [
      'जिला: ₹20 लाख तक; राज्य: ₹20 लाख–1 करोड़; राष्ट्रीय: ₹1 करोड़ से ऊपर (पुराना 1986 नियम)',
      'जिला: ₹10 करोड़ तक; राज्य: ₹10–50 करोड़; राष्ट्रीय: ₹50 करोड़ से अधिक',
      'जिला: ₹5 लाख तक; राज्य: ₹5–25 लाख; राष्ट्रीय: ₹25 लाख से ऊपर',
    ],
    explanation_en: 'Under CPA 2019 revised Consumer Disputes Redressal Rules (Dec 2021 notification adjusting the 2019 Act limits), Jurisdiction (on consideration paid) is: District Commission ≤ Rs. 50 lakh, State Commission > Rs. 50 lakh to Rs. 2 crore, and NCDRC > Rs. 2 crore. (1986 limits were 20L / 1Cr; initial 2019 text before Dec 2021 revision had 1Cr / 10Cr.)',
    explanation_hi: 'संशोधित उपभोक्ता संरक्षण नियम (दिसंबर 2021 अधिसूचना) के अनुसार भुगतान मूल्य के आधार पर क्षेत्राधिकार: जिला आयोग ₹50 लाख तक, राज्य आयोग ₹50 लाख से ₹2 करोड़ तक, तथा राष्ट्रीय आयोग ₹2 करोड़ से अधिक है।',
    formula_en: 'Revised CPA 2019 Rules: District ≤ ₹50L | State ₹50L–₹2Cr | NCDRC > ₹2Cr', formula_hi: 'जिला ≤ ₹50 लाख | राज्य ₹50 लाख–₹2 करोड़ | राष्ट्रीय > ₹2 करोड़',
    shortcut_en: 'Check options carefully: 1986 was 20L/1Cr; current revised CPA 2019 is 50L / 2Cr.', shortcut_hi: 'संशोधित सीमा: ₹50 लाख व ₹2 करोड़।',
    common_mistakes_en: 'Recalling the repealed 1986 Act limits (up to Rs. 20 lakh / Rs. 1 crore).', common_mistakes_hi: 'पुराने 1986 अधिनियम की ₹20 लाख / ₹1 करोड़ वाली सीमा चुन लेना।',
  });

  push({
    seq: 335, topic: 'resource_management', subtopic: 'home_management', difficulty: 'hard',
    question_en: 'When designing a disciplined household financial safety plan before chasing high-risk equities, why do financial planners prioritize an Emergency Liquid Reserve plus pure Term Life & Health Insurance?',
    question_hi: 'उच्च-जोखिम वाले शेयर निवेश से पहले एक अनुशासित घरेलू वित्तीय योजना बनाते समय, वित्तीय नियोजक आपातकालीन तरल निधि (Emergency Fund) के साथ शुद्ध टर्म जीवन बीमा और स्वास्थ्य बीमा को प्राथमिकता क्यों देते हैं?',
    correctEn: 'They protect the household from forced debt or distress asset liquidation during unexpected medical emergencies or income loss',
    correctHi: 'ये आकस्मिक चिकित्सा व्यय या आय हानि के समय परिवार को महँगे कर्ज लेने या संपत्ति को घाटे में बेचने से बचाते हैं',
    distractorsEn: [
      'Because Term Life policies guarantee 25% annual compounded cash dividends to living policyholders',
      'Because Health Insurance eliminates all household food and utility monthly costs automatically',
      'Because Emergency Liquid funds must remain locked rigidly for 15 years without withdrawal',
    ],
    distractorsHi: [
      'क्योंकि शुद्ध टर्म बीमा जीवित रहने पर 25% वार्षिक नकद लाभांश देता है',
      'क्योंकि स्वास्थ्य बीमा मासिक बिजली व भोजन खर्च समाप्त कर देता है',
      'क्योंकि आपातकालीन निधि 15 वर्षों तक निकाली नहीं जा सकती (PPF नियम)',
    ],
    explanation_en: 'Risk management (3–6 months liquid emergency savings + health insurance + term life cover for breadwinners) forms the protective base of a household financial plan, preventing catastrophic debt traps before long-term wealth investing.',
    explanation_hi: '3–6 माह का तरल आपातकालीन कोष, स्वास्थ्य बीमा और कमाने वाले सदस्य का शुद्ध टर्म जीवन बीमा परिवार को संकट के समय कर्ज-जाल व निवेश को असमय तोड़ने से बचाते हैं।',
    formula_en: 'Financial Pyramid Base = Liquid Emergency Fund (3–6 mo expenses) + Health/Term Risk Cover', formula_hi: 'वित्तीय आधार = आपातकालीन तरल कोष + स्वास्थ्य व टर्म बीमा',
    shortcut_en: 'Insurance transfers catastrophic risk; Emergency cash covers sudden shocks.', shortcut_hi: 'आपातकालीन रक्षा कवच: तरल निधि व बीमा।',
    common_mistakes_en: 'Confusing PPF (15-year lock-in savings) with liquid emergency reserves, or expecting investment returns from pure Term cover.', common_mistakes_hi: 'टर्म बीमा में लाभांश या 15-वर्षीय लॉक-इन का भ्रम होना।',
  });
}

if (items.length !== 35) throw new Error(`Expected 35 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-007', subject: 'home_science', count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-007.json:', items.length, diffCounts);
