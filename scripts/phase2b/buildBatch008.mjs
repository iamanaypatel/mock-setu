/**
 * Builds and validates `content/phase-2b/batch-008.json` (35 unique Home Science items):
 * - Food & Nutrition (10: MS2B-0336..0345)
 * - Human Development (7: MS2B-0346..0352)
 * - Textiles & Clothing (7: MS2B-0353..0359)
 * - Resource Management (6: MS2B-0360..0365)
 * - Extension Education & Public Health (5: MS2B-0366..0370)
 * Extends Home Science bank from 90 -> 125 (+35 official Advt 01/2022 single-subject mock parity),
 * bringing total validated bank to 535 questions (165 starter + 370 Phase 2B new).
 * Target difficulty mix: 11 easy, 17 medium, 7 hard -> cumulative 535 = 161 easy, 267 medium, 107 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-008.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ subjectPool: 'home_science', batchId: 'batch-008', ...spec }));

// 1. Food & Nutrition (10: 336..345)
{
  push({
    seq: 336, topic: 'food_nutrition', subtopic: 'deficiency_diseases', difficulty: 'easy',
    question_en: 'Chalky, foamy triangular patches ("Bitot’s spots") appearing on the bulbar conjunctiva of a child’s eye are a classic clinical sign of:',
    question_hi: 'बच्चे की आँख के श्वेत पटल (Conjunctiva) पर दिखने वाले त्रिकोणीय झागदार धब्बे जिन्हें "बिटोट स्पॉट्स" (Bitot’s spots) कहा जाता है, किस विटामिन की कमी का प्रमुख लक्षण हैं?',
    correctEn: 'Vitamin A deficiency (Xerophthalmia)', correctHi: 'विटामिन A की कमी (जीरोफ्थैल्मिया)',
    distractorsEn: ['Vitamin C deficiency (Scurvy)', 'Vitamin B1 deficiency (Beriberi)', 'Vitamin K deficiency'],
    distractorsHi: ['विटामिन C की कमी (स्कर्वी)', 'विटामिन B1 की कमी (बेरी-बेरी)', 'विटामिन K की कमी'],
    explanation_en: 'Ocular manifestations of Vitamin A deficiency follow WHO progression: XN Night blindness → X1A Conjunctival xerosis → X1B Bitot’s spots (keratinized foamy epithelial plaques) → Corneal xerosis → Keratomalacia (blindness risk).',
    explanation_hi: 'विटामिन A की कमी से नेत्र रोग (Xerophthalmia) के चरणों में रतौंधी के बाद कॉंजंक्टिवा सूखता है और बिटोट स्पॉट्स (सफेद झागदार त्रिकोणीय धब्बे) दिखाई देते हैं।',
    formula_en: 'WHO Xerophthalmia: Night Blindness → Bitot’s Spots → Keratomalacia (Vitamin A)', formula_hi: 'बिटोट स्पॉट्स व रतौंधी = विटामिन A की कमी',
    shortcut_en: 'Bitot’s eye spots = Vitamin A (Retinol).', shortcut_hi: 'आँखों में बिटोट स्पॉट्स = विटामिन A।',
    common_mistakes_en: 'Confusing Vitamin A eye plaques with Vitamin B2 cheilosis/angular stomatitis.', common_mistakes_hi: 'राइबोफ्लेविन (B2) या विटामिन C से भ्रमित होना।',
  });

  push({
    seq: 337, topic: 'food_nutrition', subtopic: 'food_preservation', difficulty: 'medium',
    question_en: 'To achieve a firm, crystal-clear set in commercial or home-prepared Fruit Jelly, which essential biochemical triad must be balanced together properly?',
    question_hi: 'फलों की जैली (Fruit Jelly) को सुदृढ़, पारदर्शी रूप में जमाने के लिए किन तीन अनिवार्य घटकों का सही संतुलन आवश्यक होता है?',
    correctEn: 'Pectin + Sugar (~65–68% TSS) + Acid (pH ~3.0–3.2)',
    correctHi: 'पेक्टिन + शर्करा (~65–68% घुलनशील ठोस) + अम्ल (pH ~3.0–3.2)',
    distractorsEn: [
      'Cornstarch + Table Salt + Baking Soda',
      'Casein Protein + Rennet + Vinegar exclusively',
      'Gelatin + Sodium Benzoate + Neutral pH 7.5',
    ],
    distractorsHi: [
      'कॉर्नस्टार्च + नमक + बेकिंग सोडा',
      'केसीन + रेनेट + केवल सिरका',
      'जिलेटिन + उदासीन pH 7.5',
    ],
    explanation_en: 'Fruit pectin carries negatively charged carboxyl groups kept hydrated by water. Sugar dehydrates pectin strands, while food acid (citric/malic, pH ~3.0–3.2) neutralizes repulsive negative charges—allowing hydrogen bonds to build a clear 3D gel mesh.',
    explanation_hi: 'पेक्टिन के रेशों का जाल तब बनता है जब शर्करा (लगभग 65–68%) पानी सोखती है और अम्ल (pH 3.0–3.2) पेक्टिन के ऋणावेश को उदासीन करके उसे जमने में मदद करता है।',
    formula_en: 'True Fruit Jelly Gel = Pectin (0.5–1.0%) + Sugar (~65%) + Acid (pH 3.0–3.2)', formula_hi: 'जैली निर्माण त्रयी = पेक्टिन + चीनी (~65%) + अम्ल (pH ~3.1)',
    shortcut_en: 'P–S–A triad: Pectin + Sugar + Acid.', shortcut_hi: 'पेक्टिन + शर्करा + अम्ल = सही जैली।',
    common_mistakes_en: 'Omitting acid or pectin (high-pectin sour apples/guavas set far better than low-pectin sweet fruits without added citric acid).', common_mistakes_hi: 'अम्ल या पेक्टिन की आवश्यकता को नजरअंदाज करना।',
  });

  push({
    seq: 338, topic: 'food_nutrition', subtopic: 'food_safety', difficulty: 'medium',
    question_en: 'Consuming Mustard Oil deliberately or accidentally adulterated with *Argemone mexicana* (Mexican prickly poppy) seed oil triggers which serious toxic condition?',
    question_hi: 'सरसों के तेल में "आर्जीमोन मैक्सिकाना" (सत्यानाशी के बीज) के तेल की मिलावट से मानव शरीर में कौन-सा गंभीर विषाक्त रोग उत्पन्न होता है?',
    correctEn: 'Epidemic Dropsy (caused by Sanguinarine alkaloid causing severe leg oedema and heart failure)',
    correctHi: 'एपिडेमिक ड्रॉप्सी (सैंगुइनारिन विष से पैरों में सूजन व हृदय विफलता)',
    distractorsEn: [
      'Neurolathyrism (caused by Lathyrus sativus BOAA)',
      'Ergotism (caused by Claviceps fungus on bajra/rye)',
      'Skeletal Fluorosis (excess groundwater fluoride)',
    ],
    distractorsHi: [
      'लैथायरिज्म (खेसारी दाल से)',
      'एर्गोटिज्म (कवक संक्रमित अनाज से)',
      'फ्लोरोसिस (अधिक फ्लोराइड जल से)',
    ],
    explanation_en: 'Argemone oil contains toxic alkaloids Sanguinarine and Dihydrosanguinarine that damage capillary permeability, precipitating Epidemic Dropsy (painful pitting oedema, diarrhoea, glaucoma, cardiac failure). Lab test: Nitric Acid test turns orange-red.',
    explanation_hi: 'सत्यानाशी (Argemone) के बीज सरसों जैसे दिखते हैं; इसमें मौजूद "सैंगुइनारिन" रसायन रक्त केशिकाओं को क्षति पहुँचाकर एपिडेमिक ड्रॉप्सी (जलोदर/सूजन) उत्पन्न करता है।',
    formula_en: 'Argemone oil (Sanguinarine) in Mustard Oil → Epidemic Dropsy (Nitric Acid test: orange-red)', formula_hi: 'सरसों तेल में आर्जीमोन = एपिडेमिक ड्रॉप्सी',
    shortcut_en: 'Argemone + Mustard = Epidemic Dropsy; Kesari dal = Lathyrism.', shortcut_hi: 'आर्जीमोन (सत्यानाशी) = एपिडेमिक ड्रॉप्सी।',
    common_mistakes_en: 'Confusing Epidemic Dropsy (Argemone/Sanguinarine) with Lathyrism (BOAA from Kesari dal) or Aflatoxicosis (Aspergillus in peanuts).', common_mistakes_hi: 'लैथायरिज्म (खेसारी दाल) से मिला देना।',
  });

  push({
    seq: 339, topic: 'food_nutrition', subtopic: 'therapeutic_nutrition', difficulty: 'medium',
    question_en: 'Which medical nutrition therapy pattern (rich in fresh fruits, vegetables, low-fat dairy, potassium, magnesium, and sodium restricted below 2,300 mg/day) is globally prescribed for Essential Hypertension?',
    question_hi: 'उच्च रक्तचाप (Hypertension) के प्रबंधन के लिए निर्धारित कौन-सी चिकित्सीय आहार योजना फलों, सब्जियों, कम वसा वाले डेयरी, पोटैशियम/मैग्नीशियम से भरपूर तथा सोडियम में सीमित होती है?',
    correctEn: 'DASH Diet (Dietary Approaches to Stop Hypertension)',
    correctHi: 'डैश आहार (DASH Diet — उच्च रक्तचाप नियंत्रण हेतु)',
    distractorsEn: [
      'High-Purine Red Meat Ketogenic Diet',
      'Ultra-High-Sodium Brine Diet',
      'Strict Gluten-Containing Wheat Bran Only Diet',
    ],
    distractorsHi: [
      'उच्च-प्यूरीन लाल मांस आहार',
      'अति-उच्च सोडियम युक्त आहार',
      'केवल उच्च वसा व नमक युक्त आहार',
    ],
    explanation_en: 'The DASH (Dietary Approaches to Stop Hypertension) diet clinically lowers systolic and diastolic BP by pairing sodium restriction (< 1.5–2.3 g Na/day) with vasodilating minerals K⁺, Ca²⁺, Mg²⁺ and soluble fibre from whole produce and pulses.',
    explanation_hi: 'DASH आहार में सोडियम (नमक) कम रखकर पोटैशियम, कैल्शियम, मैग्नीशियम और रेशे की मात्रा बढ़ाई जाती है जिससे रक्तचाप सुरक्षित रूप से कम होता है।',
    formula_en: 'DASH = ↓ Sodium + ↑ Potassium, Magnesium, Calcium, Fibre → Lower BP', formula_hi: 'DASH आहार = कम सोडियम + अधिक पोटैशियम/फाइबर',
    shortcut_en: 'D-A-S-H literally stands for Dietary Approaches to Stop Hypertension.', shortcut_hi: 'DASH = उच्च रक्तचाप नियंत्रण आहार।',
    common_mistakes_en: 'Recommending high-purine (risk for gout) or excess sodium diets.', common_mistakes_hi: 'हाई-प्यूरीन या उच्च नमक विकल्प चुन लेना।',
  });

  push({
    seq: 340, topic: 'food_nutrition', subtopic: 'therapeutic_nutrition', difficulty: 'medium',
    question_en: 'In non-complicated Acute Infective Hepatitis (Jaundice), what macronutrient ratio helps preserve liver glycogen reserves and avoid steatorrhea without overloading bile secretion?',
    question_hi: 'सामान्य तीव्र पीलिया / हेपेटाइटिस (Infective Hepatitis) के रोगी की यकृत कोशिकाओं के पुनर्निर्माण और पित्त पर भार कम करने के लिए आहार में पोषक तत्वों का आदर्श स्वरूप क्या होता है?',
    correctEn: 'High Carbohydrate, Moderate-to-Adequate Protein, and Low Fat (avoiding fried/heavy oils)',
    correctHi: 'उच्च कार्बोहाइड्रेट, मध्यम/पर्याप्त प्रोटीन तथा अल्प वसा (तले-भुने खाद्य पदार्थ वर्जित)',
    distractorsEn: [
      'Very High Saturated Butter & Ghee Fat with Zero Carbohydrates',
      'Complete Total Fasting for 14 days without glucose drinks',
      'Excessive Spicy Chillies + Fried Snacks + Alcohol',
    ],
    distractorsHi: [
      'अत्यधिक घी/मक्खन (उच्च वसा) व शून्य कार्बोहाइड्रेट',
      '14 दिनों तक पूर्ण उपवास बिना ग्लूकोज पेय के',
      'अत्यधिक मसालेदार व तला हुआ भोजन',
    ],
    explanation_en: 'In uncomplicated viral hepatitis, bile flow is impaired so heavy dietary fat causes nausea/steatorrhea; therefore Low Fat + High Simple/Complex Carbohydrate (protecting liver glycogen & preventing protein catabolism) + Adequate high-BV Protein supports liver cell repair.',
    explanation_hi: 'पीलिया में पित्त स्राव बाधित होने से वसा का पाचन कठिन होता है, अतः तली वसा कम रखी जाती है; पर्याप्त ग्लूकोज/कार्बोहाइड्रेट यकृत को तुरंत ऊर्जा देता है और प्रोटीन ऊतक मरम्मत करता है।',
    formula_en: 'Hepatitis/Jaundice Diet: High Carb + Adequate Protein + Low Fat (unless hepatic encephalopathy)', formula_hi: 'पीलिया आहार = उच्च कार्बोहाइड्रेट + पर्याप्त प्रोटीन + कम वसा',
    shortcut_en: 'Impaired bile → Cut Fat, Boost Carbs for liver protection.', shortcut_hi: 'पीलिया = कम वसा और उच्च कार्बोहाइड्रेट।',
    common_mistakes_en: 'Prescribing zero protein in mild jaundice (protein restriction is reserved strictly for severe hepatic encephalopathy/coma!).', common_mistakes_hi: 'सामान्य पीलिया में उच्च वसा या पूर्ण उपवास चुन लेना।',
  });

  push({
    seq: 341, topic: 'food_nutrition', subtopic: 'maternal_nutrition', difficulty: 'medium',
    question_en: 'During human lactation, which two pituitary hormones govern respectively the synthesis of breast milk in mammary alveoli and the "let-down" ejection of milk upon infant suckling?',
    question_hi: 'स्तनपान (Lactation) के दौरान पिट्यूटरी ग्रंथि के कौन-से दो हार्मोन क्रमशः दूध के निर्माण (Synthesis) तथा शिशु द्वारा चूसने पर दूध के स्राव / लेट-डाउन प्रतिवर्त (Ejection) को नियंत्रित करते हैं?',
    correctEn: 'Prolactin (milk synthesis) and Oxytocin (milk ejection / let-down reflex)',
    correctHi: 'प्रोलैक्टिन (दूध निर्माण) और ऑक्सीटोसिन (दूध स्राव / लेट-डाउन प्रतिवर्त)',
    distractorsEn: [
      'Insulin (milk synthesis) and Glucagon (ejection)',
      'Thyroxine (milk synthesis) and Melatonin (ejection)',
      'Adrenaline (milk production) and Cortisol (ejection)',
    ],
    distractorsHi: [
      'इंसुलिन और ग्लूकागॉन',
      'थायरॉक्सिन और मेलाटोनिन',
      'एड्रेनालिन और कोर्टिसोल',
    ],
    explanation_en: 'Anterior pituitary secretes Prolactin ("milk-producing hormone") stimulated by frequent suckling/emptying. Posterior pituitary releases Oxytocin ("love/let-down hormone") contracting myoepithelial cells around alveoli to push milk down the ducts—inhibited by severe maternal stress/anxiety.',
    explanation_hi: 'अग्र पिट्यूटरी से स्रावित प्रोलैक्टिन दूध का संश्लेषण करता है, जबकि पश्च पिट्यूटरी से स्रावित ऑक्सीटोसिन मायोएपिथीलियल कोशिकाओं को सिकोड़कर दूध को बाहर प्रवाहित (लेट-डाउन) करता है।',
    formula_en: 'Milk Synthesis = Prolactin (Anterior Pituitary) | Milk Let-Down = Oxytocin (Posterior Pituitary)', formula_hi: 'निर्माण = प्रोलैक्टिन; प्रवाह (Let-down) = ऑक्सीटोसिन',
    shortcut_en: 'PROduce = Prolactin; Outflow = Oxytocin.', shortcut_hi: 'बनाना = प्रोलैक्टिन; निकलना = ऑक्सीटोसिन।',
    common_mistakes_en: 'Swapping Prolactin (synthesis) and Oxytocin (ejection).', common_mistakes_hi: 'दोनों हार्मोनों के कार्यों को उल्टा कर देना।',
  });

  push({
    seq: 342, topic: 'food_nutrition', subtopic: 'mineral_bioavailability', difficulty: 'medium',
    question_en: 'Why are Indian patients suffering from Iron-Deficiency Anaemia advised NOT to drink strong black tea or coffee immediately with iron-rich meals or iron tablets?',
    question_hi: 'लौह-तत्व की कमी (एनीमिया) से पीड़ित व्यक्तियों को आयरन-युक्त भोजन या आयरन की गोली के तुरंत साथ चाय या कॉफी न पीने की सलाह क्यों दी जाती है?',
    correctEn: 'Polyphenols (tannins) and phytates bind non-heme dietary iron into insoluble complexes, sharply lowering intestinal absorption',
    correctHi: 'चाय-कॉफी में मौजूद पॉलीफेनॉल (टैनिन) आयरन से जुड़कर अघुलनशील जटिल यौगिक बना लेते हैं, जिससे आंत में आयरन का अवशोषण घट जाता है',
    distractorsEn: [
      'Because tea instantly converts all iron into lethal metallic mercury',
      'Because caffeine permanently destroys red bone marrow stem cells in minutes',
      'Because polyphenols enhance gastric Vitamin C synthesis uncontrollably',
    ],
    distractorsHi: [
      'क्योंकि चाय आयरन को पारे में बदल देती है',
      'क्योंकि कैफीन तुरंत अस्थि मज्जा को नष्ट कर देता है',
      'क्योंकि टैनिन विटामिन C को बढ़ा देता है',
    ],
    explanation_en: 'Non-heme iron absorption from plant foods and supplements drops by 50–70% when taken with tea/coffee polyphenols (tannins) or calcium-rich dairy; conversely, taking meals with Vitamin C (amla, lemon juice) converts ferric Fe³⁺ to absorbable ferrous Fe²⁺.',
    explanation_hi: 'चाय में उपस्थित टैनिन (पॉलीफेनॉल) वनस्पति आयरन के अवशोषण में अवरोधक (Inhibitor) का कार्य करते हैं; इसके विपरीत नींबू/आँवला (विटामिन C) अवशोषण को बढ़ाता है।',
    formula_en: 'Iron Inhibitors = Tea Tannins/Polyphenols, Bran Phytates, High Ca | Enhancer = Ascorbic Acid', formula_hi: 'चाय के टैनिन व फाइटेट्स आयरन अवशोषण घटाते हैं',
    shortcut_en: 'Tea tannins chelate iron; drink tea 1–2 hrs apart from meals/IFA tabs.', shortcut_hi: 'टैनिन आयरन से चिपककर अवशोषण रोकता है।',
    common_mistakes_en: 'Confusing iron enhancers (organic acids/Vit C) with inhibitors (tannins/oxalates/phytates).', common_mistakes_hi: 'टैनिन के बजाय विटामिन C को अवरोधक समझ लेना।',
  });

  push({
    seq: 343, topic: 'food_nutrition', subtopic: 'infant_nutrition', difficulty: 'easy',
    question_en: 'What is "Colostrum"—the thick, yellowish breast fluid secreted during the first 2–4 days after childbirth—especially prized for in neonatal nutrition?',
    question_hi: 'प्रसव के प्रथम 2–4 दिनों में माता के स्तन से स्रावित गाढ़ा, पीला प्रथम दूध "कोलस्ट्रम / खीस" (Colostrum) नवजात के लिए अत्यंत अमूल्य क्यों माना जाता है?',
    correctEn: 'It is densely concentrated with secretory IgA antibodies, leukocytes, lactoferrin, and vitamin A, conferring vital passive immunity',
    correctHi: 'यह स्रावी IgA प्रतिरक्षियों (Antibodies), श्वेत रक्त कणिकाओं, लैक्टोफेरिन और विटामिन A से भरपूर होता है, जो नवजात को जीवनरक्षक रोग-प्रतिरोधक क्षमता प्रदान करता है',
    distractorsEn: [
      'It is mostly harmful sour waste water that must always be discarded before feeding',
      'It contains excessive sucrose sugar strictly replacing water',
      'It lacks all immunoglobulins and consists solely of cow ghee droplets',
    ],
    distractorsHi: [
      'यह अशुद्ध अपशिष्ट होता है जिसे निकालकर फेंक देना चाहिए',
      'इसमें केवल सुक्रोज शर्करा होती है',
      'इसमें कोई प्रतिरक्षी नहीं होते',
    ],
    explanation_en: 'Colostrum acts as the newborn’s "first immunization": rich in secretory IgA (coating infant gut mucosa against pathogens), lactoferrin, oligosaccharides, and beta-carotene (yellow tint), plus gently promoting meconium passage.',
    explanation_hi: 'कोलस्ट्रम (खीस) शिशु का "प्रथम टीका" कहलाता है; इसमें भरपूर IgA एंटीबॉडी, विटामिन A और प्रोटीन होते हैं जो संक्रमण से बचाते हैं—इसे कभी फेंकना नहीं चाहिए।',
    formula_en: 'Colostrum (Day 1–4) = High IgA + Lactoferrin + Vitamin A ("First Natural Vaccine")', formula_hi: 'कोलस्ट्रम = IgA एंटीबॉडी व विटामिन A युक्त "प्रथम प्रतिरक्षा टीका"',
    shortcut_en: 'Discard colostrum = Myth! Feed within 1 hour of birth.', shortcut_hi: 'कोलस्ट्रम नवजात की प्रथम प्राकृतिक प्रतिरक्षा है।',
    common_mistakes_en: 'Falling for cultural misconceptions about discarding first yellowish milk.', common_mistakes_hi: 'प्रथम पीले दूध को व्यर्थ या अशुद्ध मान लेना।',
  });

  push({
    seq: 344, topic: 'food_nutrition', subtopic: 'food_chemistry', difficulty: 'hard',
    question_en: 'Why does toasted bread develop a golden-brown savoury crust or simmering milk–khoya turn warm caramel-tan during cooking even without melting pure sugar crystals?',
    question_hi: 'बिना शुद्ध चीनी पिघलाए भी, ब्रेड सेकने पर सुनहरी परत बनना या दूध से खोया बनाते समय हल्का भूरा व सुगंधित रंग आना किस रासायनिक अभिक्रिया के कारण होता है?',
    correctEn: 'Maillard Reaction (non-enzymatic reaction between reducing sugars and protein amino acids under dry/concentrated heat)',
    correctHi: 'मेलार्ड अभिक्रिया (Maillard Reaction — ऊष्मा की उपस्थिति में अपचायक शर्करा व अमीनो अम्ल के बीच गैर-एंजाइमी भूरापन)',
    distractorsEn: [
      'Enzymatic Polyphenol Oxidase bruising at 0°C',
      'Saponification of glycerides with lye',
      'Alcoholic yeast fermentation at room temperature',
    ],
    distractorsHi: [
      'ठंडे तापमान पर पॉलीफेनॉल ऑक्सीडेज द्वारा एंजाइमी भूरापन',
      'साबुनीकरण अभिक्रिया',
      'यीस्ट द्वारा किण्वन',
    ],
    explanation_en: 'Maillard browning occurs when a carbonyl group of a reducing sugar (glucose, lactose) reacts with the amino group of amino acids/proteins during baking, roasting, or khoya reduction (~140°C or concentrated prolonged simmer), creating melanoidin pigments and roasted aromas. Caramelization pyrolyzes sugars ALONE (>160°C) without protein.',
    explanation_hi: 'मेलार्ड अभिक्रिया में अपचायक शर्करा (जैसे लैक्टोज या ग्लूकोज) प्रोटीन के अमीनो समूह से गर्म करने पर क्रिया कर भूरे रंग (Melanoidins) और भुनी सुगंध बनाती है। केवल शुद्ध चीनी के गर्म होने से कैरामलाइजेशन होता है।',
    formula_en: 'Maillard = Reducing Sugar + Amino Acid + Heat | Caramelization = Pure Sugar + High Heat (>160°C)', formula_hi: 'मेलार्ड = अपचायक शर्करा + अमीनो अम्ल + ताप',
    shortcut_en: 'Sugar + Protein browning = Maillard; Pure sugar only = Caramelization.', shortcut_hi: 'शर्करा + प्रोटीन = मेलार्ड अभिक्रिया।',
    common_mistakes_en: 'Confusing Maillard (requires amino + sugar) with Enzymatic browning (cut apples, catalyzed by PPO enzyme) or pure Caramelization.', common_mistakes_hi: 'मेलार्ड को एंजाइमी भूरेपन या शुद्ध कैरामलाइजेशन से मिला देना।',
  });

  push({
    seq: 345, topic: 'food_nutrition', subtopic: 'glycemic_index', difficulty: 'hard',
    question_en: 'For a person managing Type-2 Diabetes Mellitus, why does replacing polished white rice/maida snacks with whole Rajma, Oats, or Bajra help blunt sharp post-meal blood sugar spikes?',
    question_hi: 'टाइप-2 मधुमेह (Diabetes) रोगियों में पॉलिश किए सफेद चावल या मैदे के स्थान पर साबुत राजमा, ओट्स या बाजरा लेने से भोजन के बाद रक्त शर्करा में अचानक उछाल क्यों कम रहता है?',
    correctEn: 'They possess a Low Glycemic Index (GI ≤ 55) due to viscous soluble fibre, intact bran, and protein slowing gastric emptying and starch hydrolysis',
    correctHi: 'इनका ग्लाइसेमिक इंडेक्स कम (Low GI ≤ 55) होता है क्योंकि घुलनशील रेशा, चोकर और प्रोटीन पाचन व ग्लूकोज अवशोषण को धीमा करते हैं',
    distractorsEn: [
      'Because legumes contain strictly zero digestible carbohydrates',
      'Because fibre directly destroys pancreatic insulin molecules in the blood',
      'Because polished white bread has a lower GI (~15) than whole chickpeas',
    ],
    distractorsHi: [
      'क्योंकि दालों में बिल्कुल शून्य कार्बोहाइड्रेट होता है',
      'क्योंकि रेशा इंसुलिन हार्मोन को नष्ट करता है',
      'क्योंकि सफेद ब्रेड का GI काबुली चने से काफी कम होता है',
    ],
    explanation_en: 'Glycemic Index (0–100 scale relative to pure glucose=100) classifies foods: Low GI ≤ 55 (most legumes, barley, oats, apples), Medium 56–69, High GI ≥ 70 (glucose, white bread, cornflakes, polished jasmine rice). Viscous soluble fibre and resistant starch temper post-prandial glycaemic excursions.',
    explanation_hi: 'कम GI (≤ 55) वाले खाद्य (राजमा, चना, ओट्स, साबुत अनाज) घुलनशील फाइबर के कारण धीरे पचते हैं और रक्त ग्लूकोज को धीरे-धीरे बढ़ाते हैं, जबकि सफेद ब्रेड/ग्लूकोज (GI ≥ 70) तेजी से शुगर बढ़ाते हैं।',
    formula_en: 'Low GI ≤ 55 (Slow steady glucose) | Medium 56–69 | High GI ≥ 70 (Rapid spike)', formula_hi: 'निम्न GI (≤ 55) = धीमा ग्लूकोज अवशोषण',
    shortcut_en: 'Low GI ≤ 55 + Soluble Fibre = Flat smoother sugar curve.', shortcut_hi: 'रेशेदार साबुत अनाज/दालें = कम ग्लाइसेमिक इंडेक्स (≤ 55)।',
    common_mistakes_en: 'Thinking legumes contain zero carbs (legumes have ~55–60% complex low-GI carbs + ~22% protein!).', common_mistakes_hi: 'दालों को शून्य-कार्ब समझ लेना।',
  });
}

// 2. Human Development (7: 346..352)
{
  push({
    seq: 346, topic: 'human_development', subtopic: 'neonatal_care', difficulty: 'easy',
    question_en: 'What clinical screening index scored immediately at 1 minute and 5 minutes after birth evaluates a newborn’s Appearance, Pulse, Grimace, Activity, and Respiration (maximum 10)?',
    question_hi: 'जन्म के तुरंत बाद 1 मिनट और 5 मिनट पर नवजात शिशु के रंग (Appearance), नाड़ी (Pulse), प्रतिवर्त (Grimace), सक्रियता (Activity) और श्वसन (Respiration) को जाँचने वाला अधिकतम 10 अंकों का मानक परीक्षण क्या कहलाता है?',
    correctEn: 'Apgar Score (developed by Dr. Virginia Apgar)', correctHi: 'अपगार स्कोर (Apgar Score)',
    distractorsEn: ['Stanford–Binet IQ Ratio', 'Edinburgh Adult Depression Index', 'Snellen Visual Chart'],
    distractorsHi: ['स्टैनफोर्ड-बिने बुद्धिलब्धि (IQ)', 'स्नेलेन दृष्टि चार्ट', 'ग्लासगो एडल्ट कॉमा (प्रौढ़ परीक्षण)'],
    explanation_en: 'Dr. Virginia Apgar (1952) introduced the 5-parameter neonatal vitality score (0–2 pts each; max 10): Appearance (skin colour), Pulse (heart rate), Grimace (reflex irritability), Activity (muscle tone), Respiration (breathing effort). Score ≥ 7 indicates vigorous adjustment.',
    explanation_hi: 'अपगार स्कोर में 5 संकेतों (प्रत्येक 0–2 अंक, कुल 10) द्वारा जन्म के 1 व 5 मिनट में शिशु की स्थिति आँकी जाती है: Appearance, Pulse, Grimace, Activity, Respiration। 7–10 अंक सामान्य स्वस्थ स्थिति दर्शाते हैं।',
    formula_en: 'APGAR = Appearance + Pulse + Grimace + Activity + Respiration (Max 10; 7–10 Healthy)', formula_hi: 'APGAR = 5 संकेत × 2 अंक = अधिकतम 10',
    shortcut_en: '1- & 5-minute newborn vitality = APGAR.', shortcut_hi: 'जन्म के 1 व 5 मिनट बाद जाँच = अपगार स्कोर।',
    common_mistakes_en: 'Confusing Apgar newborn scoring with intelligence tests.', common_mistakes_hi: 'बुद्धि परीक्षण चार्ट चुन लेना।',
  });

  push({
    seq: 347, topic: 'human_development', subtopic: 'principles_of_development', difficulty: 'medium',
    question_en: 'How does human "Growth" fundamentally differ from human "Development" in life-span psychology?',
    question_hi: 'जीवन-पर्यंत मानव विकास मनोविज्ञान में "वृद्धि" (Growth) और "विकास" (Development) के बीच मूलभूत अंतर क्या है?',
    correctEn: 'Growth denotes quantitative measurable physical increases (height, weight) that plateau after maturity, whereas Development denotes qualitative, continuous progressive integration of cognitive, motor, and social skills across the lifespan',
    correctHi: 'वृद्धि परिमाणात्मक व मापने योग्य शारीरिक बढ़ोतरी (कद, वजन) है जो परिपक्वता पर रुक जाती है, जबकि विकास गुणात्मक एवं निरंतर होने वाला कार्यात्मक, मानसिक व सामाजिक सुधार है जो जीवन-पर्यंत चलता है',
    distractorsEn: [
      'Development halts completely at age 18 while cellular height growth rises till age 80',
      'Growth is purely emotional whereas Development refers solely to bone length in centimetres',
      'Both terms are strictly identical with zero qualitative functional difference',
    ],
    distractorsHi: [
      'विकास 18 वर्ष पर समाप्त हो जाता है जबकि ऊँचाई 80 वर्ष तक बढ़ती है',
      'वृद्धि केवल भावनात्मक होती है और विकास केवल हड्डियों की लंबाई है',
      'दोनों पूर्णतः समानार्थी हैं और उनमें कोई अंतर नहीं है',
    ],
    explanation_en: 'Hurlock highlights: Growth = quantitative structural/size enlargement (cm/kg) visible up to physiological maturity; Development = overall qualitative+quantitative sequence of functional maturation and progressive behavioural competence continuing womb-to-tomb.',
    explanation_hi: 'वृद्धि (Growth) केवल शारीरिक आकार व भार में मात्रात्मक वृद्धि है (परिपक्वता पर रुक जाती है), जबकि विकास (Development) शारीरिक, मानसिक, संवेगात्मक व सामाजिक क्षमताओं का जीवन-पर्यंत क्रमिक गुणात्मक परिवर्तन है।',
    formula_en: 'Growth = Quantitative structural size (stops at maturity) | Development = Qualitative functional progression (womb-to-tomb)', formula_hi: 'वृद्धि = मात्रात्मक शारीरिक बढ़ोतरी; विकास = गुणात्मक व आजीवन प्रक्रिया',
    shortcut_en: 'Growth stops (height/cm); Development continues lifelong.', shortcut_hi: 'वृद्धि सीमित व मापनीय; विकास आजीवन व गुणात्मक।',
    common_mistakes_en: 'Reversing Growth and Development or assuming development ends in adolescence.', common_mistakes_hi: 'विकास को भी किशोरावस्था में रुक जाने वाला मान लेना।',
  });

  push({
    seq: 348, topic: 'human_development', subtopic: 'neonatal_care', difficulty: 'easy',
    question_en: 'What evidence-based low-cost intervention known as "Kangaroo Mother Care (KMC)" significantly boosts survival among preterm or low-birth-weight (< 2,500 g) infants?',
    question_hi: 'समय-पूर्व जन्मे या कम जन्म-भार (< 2,500 ग्राम) वाले शिशुओं के जीवित रहने की दर बढ़ाने हेतु अपनाई जाने वाली "कंगारू मदर केयर" (KMC) तकनीक में मुख्य क्या किया जाता है?',
    correctEn: 'Prolonged upright skin-to-skin contact on the mother’s/caregiver’s bare chest alongside exclusive breastfeeding',
    correctHi: 'शिशु को माँ/परिजन की खुली छाती से सीधे त्वचा-से-त्वचा (Skin-to-skin) चिपकाकर गरमाहट देना और केवल स्तनपान कराना',
    distractorsEn: [
      'Bathing preterm newborns twice hourly in cold mountain stream water',
      'Separating neonates permanently from maternal touch for 6 months',
      'Substituting cow ghee and honey immediately instead of breast milk',
    ],
    distractorsHi: [
      'शिशु को हर घंटे ठंडे पानी से नहलाना',
      'छह महीने तक शिशु को माँ के स्पर्श से अलग रखना',
      'स्तनपान के स्थान पर तुरंत शहद व घी पिलाना',
    ],
    explanation_en: 'WHO recommends KMC for stable LBW (<2.5 kg) babies: continuous upright skin-to-skin chest contact regulates body temperature (preventing hypothermia), stabilizes heart/breathing rhythm, deepens maternal bonding, and supports exclusive breastfeeding.',
    explanation_hi: 'कंगारू मदर केयर (KMC) में शिशु को माँ की छाती पर सीधे त्वचा के संपर्क में रखकर प्राकृतिक ऊष्मा दी जाती है—यह हाइपोथर्मिया से बचाता है, वजन बढ़ाता है व स्तनपान को प्रोत्साहित करता है।',
    formula_en: 'KMC = Skin-to-Skin Warmth + Exclusive Breastfeeding + Early Discharge Support', formula_hi: 'KMC = त्वचा-से-त्वचा संपर्क + केवल स्तनपान',
    shortcut_en: 'Pouch-like chest holding = Kangaroo Mother Care.', shortcut_hi: 'माँ की छाती से सटाकर गरमाहट देना = KMC।',
    common_mistakes_en: 'Selecting isolation or prelacteal honey/ghee feeds (explicitly discouraged by WHO/IAP!).', common_mistakes_hi: 'जन्म के बाद शहद/घी चटाने या अलग रखने को सही मान लेना।',
  });

  push({
    seq: 349, topic: 'human_development', subtopic: 'neonatal_reflexes', difficulty: 'medium',
    question_en: 'When startled by a sudden loud sound or brief sensation of falling, a newborn symmetrically flings both arms wide open, spreads fingers, and pulls arms inward ("embrace"). This reflex is:',
    question_hi: 'अचानक तेज आवाज या सिर के सहारे के हल्के गिरने के आभास पर नवजात शिशु दोनों बाँहों को फैलाकर उंगलियाँ खोलता है और फिर छाती की ओर समेटता है। यह कौन-सा नवजात प्रतिवर्त (Reflex) है?',
    correctEn: 'Moro Reflex (Startle reflex)', correctHi: 'मोरो प्रतिवर्त / चौंकने का प्रतिवर्त (Moro Reflex)',
    distractorsEn: ['Babinski Reflex (fanning toes on sole stroke)', 'Rooting Reflex (cheek turning)', 'Palmar Grasp Reflex'],
    distractorsHi: ['बैबिंस्की प्रतिवर्त (तलवे सहलाने पर अंगूठे फैलना)', 'रूटिंग प्रतिवर्त (गाल छूने पर सिर घुमाना)', 'पामार ग्रैस्प प्रतिवर्त'],
    explanation_en: 'The Moro reflex assesses intact central nervous system symmetry at birth (fades around 4–6 months as cortical inhibition matures). Babinski fans toes on sole stroke; Rooting turns mouth toward cheek touch.',
    explanation_hi: 'मोरो (Startle) प्रतिवर्त अचानक शोर या गिरने के आभास पर हाथ फैलाकर पुनः समेटने की प्रतिक्रिया है जो ~4–6 माह तक स्वतः समाप्त हो जाती है (इसका न होना तंत्रिका तंत्र विकार का संकेत है)।',
    formula_en: 'Sudden drop/loud noise → Arm fling + inward embrace = Moro Reflex (fades 4–6 m)', formula_hi: 'तेज आवाज/झटके पर बाँहें फैलाकर समेटना = मोरो प्रतिवर्त',
    shortcut_en: 'Dramatic arm-spread embrace startle = Moro Reflex.', shortcut_hi: 'चौंकने पर बाँहों का आलिंगन जैसा विस्तार = मोरो रिफ्लेक्स।',
    common_mistakes_en: 'Mixing Moro (full arm embrace) with Babinski (foot sole toe fanning) or Rooting (mouth search).', common_mistakes_hi: 'मोरो को बैबिंस्की या रूटिंग प्रतिवर्त मान लेना।',
  });

  push({
    seq: 350, topic: 'human_development', subtopic: 'cognitive_development', difficulty: 'medium',
    question_en: 'In Jean Piaget’s Sensorimotor Stage (0–2 years), when a 9-month-old infant actively lifts a cloth blanket to find a rattle hidden beneath it moments earlier, the baby demonstrates:',
    question_hi: 'जीन पियाजे के संवेदी-गामक चरण (0–2 वर्ष) में जब 9 माह का शिशु कपड़े के नीचे छिपाए गए झुनझुने को कपड़ा हटाकर खोज लेता है, तो वह किस संज्ञानात्मक उपलब्धि को दर्शाता है?',
    correctEn: 'Object Permanence', correctHi: 'वस्तु स्थायित्व (Object Permanence)',
    distractorsEn: ['Mass Volume Conservation (Concrete Operational)', 'Abstract Hypothetical-Deductive Logic (Formal Operational)', 'Adolescent Imaginary Audience'],
    distractorsHi: ['संरक्षण का सिद्धांत (मूर्त संक्रियात्मक)', 'अमूर्त परिकल्पनात्मक चिंतन', 'काल्पनिक श्रोता'],
    explanation_en: 'Prior to ~8 months, "out of sight is out of mind" for infants. Achieving Object Permanence (Sensorimotor Substages 4–6) shows mental representation that people and objects continue existing even when unseen.',
    explanation_hi: '"वस्तु स्थायित्व" (Object Permanence) संवेदी-गामक अवस्था (~8–12 माह) का प्रमुख मील का पत्थर है—बच्चे को समझ आ जाता है कि आँखों से ओझल होने पर भी वस्तु अस्तित्व में रहती है।',
    formula_en: 'Sensorimotor Milestone (~8–12m): Hidden object still exists = Object Permanence', formula_hi: 'छिपी वस्तु की खोज = वस्तु स्थायित्व (संवेदी-गामक चरण)',
    shortcut_en: 'Peek-a-boo / lifting cloth for hidden toy = Object Permanence.', shortcut_hi: 'छिपे खिलौने को खोजना = वस्तु स्थायित्व।',
    common_mistakes_en: 'Confusing Sensorimotor Object Permanence with Concrete-Operational Conservation.', common_mistakes_hi: 'संवेदी वस्तु स्थायित्व को मूर्त अवस्था के संरक्षण (Conservation) से मिला देना।',
  });

  push({
    seq: 351, topic: 'human_development', subtopic: 'welfare_programmes', difficulty: 'hard',
    question_en: 'Launched across India on 2 October 1975 and delivered via village Anganwadi Centres (AWCs), which flagship scheme integrates Nutrition, Immunization, Pre-School Non-Formal Education, and Health Check-ups for 0–6y children and pregnant/lactating mothers?',
    question_hi: '2 अक्टूबर 1975 को प्रारंभ की गई वह प्रमुख भारतीय कल्याण योजना कौन-सी है जो आँगनवाड़ी केंद्रों के माध्यम से 0–6 वर्ष के बच्चों तथा गर्भवती/स्तनपान कराने वाली माताओं को पूरक पोषण, टीकाकरण व पूर्व-विद्यालयी शिक्षा का समेकित पैकेज देती है?',
    correctEn: 'ICDS (Integrated Child Development Services — now Poshan 2.0 / Saksham Anganwadi)',
    correctHi: 'समेकित बाल विकास सेवाएँ (ICDS — अब सक्षम आँगनवाड़ी एवं पोषण 2.0)',
    distractorsEn: [
      'MGNREGA (100-day Rural Wage Employment Guarantee)',
      'Ayushman Bharat Tertiary Hospital Cashless Claims alone',
      'Kisan Credit Card Crop Loan Scheme',
    ],
    distractorsHi: [
      'मनरेगा (ग्रामीण रोजगार गारंटी)',
      'आयुष्मान भारत केवल अस्पताल बीमा',
      'किसान क्रेडिट कार्ड फसल ऋण',
    ],
    explanation_en: 'ICDS (launched Oct 2, 1975 across 33 blocks initially, now nationwide under Mission Saksham Anganwadi & Poshan 2.0) provides 6 integrated services: Supplementary Nutrition, Immunization, Health Check-up, Referral Services, Pre-School Non-Formal Education (3–6y), and Nutrition & Health Education.',
    explanation_hi: '2 अक्टूबर 1975 को शुरू हुई ICDS योजना आँगनवाड़ी कार्यकर्ताओं के जरिए 6 सेवाएँ (पूरक पोषण, टीकाकरण, स्वास्थ्य जाँच, रेफरल, पूर्व-प्राथमिक शिक्षा, व पोषण शिक्षा) एक ही मंच से प्रदान करती है।',
    formula_en: 'ICDS (2 Oct 1975, Anganwadi) → 6 Services for 0–6 yrs & Mothers (0–6y + Pregnant/Lactating)', formula_hi: 'ICDS (2 अक्टूबर 1975) = आँगनवाड़ी द्वारा 6 समेकित सेवाएँ',
    shortcut_en: 'Oct 2, 1975 + Anganwadi 6-service bundle = ICDS.', shortcut_hi: '1975 + आँगनवाड़ी = ICDS।',
    common_mistakes_en: 'Confusing ICDS (0–6y AWC package) with Mid-Day Meal / PM POSHAN (school classes I–VIII).', common_mistakes_hi: 'आँगनवाड़ी ICDS को विद्यालयी मध्याह्न भोजन से मिला लेना।',
  });

  push({
    seq: 352, topic: 'human_development', subtopic: 'intelligence_theories', difficulty: 'hard',
    question_en: 'In Howard Gardner’s Theory of Multiple Intelligences, a skilled classical dancer, surgeon, or gymnast demonstrating extraordinary whole-body precision and motor coordination displays elevated:',
    question_hi: 'हावर्ड गार्डनर के बहु-बुद्धि सिद्धांत (Multiple Intelligences) के अनुसार एक कुशल शास्त्रीय नर्तक, शल्य-चिकित्सक या जिम्नास्ट में किस प्रकार की बुद्धि प्रबल होती है?',
    correctEn: 'Bodily–Kinesthetic Intelligence', correctHi: 'शारीरिक-गतिक बुद्धि (Bodily–Kinesthetic Intelligence)',
    distractorsEn: ['Intrapersonal Self-Reflective Intelligence', 'Linguistic–Verbal Intelligence', 'Naturalistic Flora/Fauna Intelligence'],
    distractorsHi: ['अंतःवैयक्तिक (स्व-चिंतन) बुद्धि', 'भाषिक-शाब्दिक बुद्धि', 'प्रकृतिवादी बुद्धि'],
    explanation_en: 'Gardner challenged unitary `g`-factor IQ by proposing 8 distinct intelligences: Linguistic, Logical–Mathematical, Spatial, Bodily–Kinesthetic (physical coordination/dexterity), Musical, Interpersonal (understanding others), Intrapersonal (self-awareness), and Naturalistic.',
    explanation_hi: 'गार्डनर ने एकल IQ के स्थान पर 8 स्वतंत्र बुद्धियाँ बताईं: नर्तक, खिलाड़ी, मूर्तिकार और सर्जन में शरीर व अंगों पर सटीक नियंत्रण करने की "शारीरिक-गतिक बुद्धि" उच्च होती है।',
    formula_en: 'Gardner 8 Intelligences: Athlete/Dancer/Surgeon = Bodily-Kinesthetic | Poet = Linguistic | Empathetic Leader = Interpersonal', formula_hi: 'गार्डनर बहु-बुद्धि: नर्तक/सर्जरी/खेल = शारीरिक-गतिक बुद्धि',
    shortcut_en: 'Body motion + skilled hand precision = Bodily–Kinesthetic.', shortcut_hi: 'शारीरिक संतुलन व हस्त कौशल = शारीरिक-गतिक बुद्धि।',
    common_mistakes_en: 'Confusing Interpersonal (reading other people) with Intrapersonal (understanding oneself) or Spatial.', common_mistakes_hi: 'अंतर्वैयक्तिक व अंतःवैयक्तिक से भ्रमित होना।',
  });
}

// 3. Textiles & Clothing (7: 353..359)
{
  push({
    seq: 353, topic: 'textiles_clothing', subtopic: 'fibre_classification', difficulty: 'easy',
    question_en: 'Linen fabric—prized in hot summers for rapid moisture wicking, crisp strength, and cool touch—is a cellulose "Bast Fibre" extracted from the stem of which plant?',
    question_hi: 'गर्मियों के वस्त्रों में शीतलता, मजबूती व नमी सोखने की क्षमता के लिए प्रसिद्ध "लिनन" (Linen) वस्त्र किस पौधे के तने (Bast) से प्राप्त होने वाला प्राकृतिक रेशा है?',
    correctEn: 'Flax plant (*Linum usitatissimum*)', correctHi: 'सन / अलसी (Flax) का पौधा (*Linum usitatissimum*)',
    distractorsEn: ['Cotton seed boll hair (*Gossypium*)', 'Mulberry Silkworm cocoon', 'Kapok hollow seed pod floss'],
    distractorsHi: ['कपास के बीज के रेशे', 'रेशमकीट कोया', 'कपोक बीज आवरण'],
    explanation_en: 'Vegetable fibres categorize botanically by plant part: Seed hairs (Cotton, Kapok), Stem/Bast fibres separated via retting (Flax → Linen, Jute, Hemp, Ramie), Leaf fibres (Sisal, Abaca), and Fruit husk (Coir). Linen conducts heat efficiently, feeling noticeably cool on skin.',
    explanation_hi: 'लिनन का रेशा अलसी/सन (Flax) के पौधे के तने से "रेटिंग" (Retting) प्रक्रिया द्वारा निकाला जाता है, इसलिए यह एक बास्ट रेशा है। (कपास बीज रेशा है।)',
    formula_en: 'Seed = Cotton | Bast/Stem = Flax (Linen), Jute, Ramie | Husk = Coir | Leaf = Sisal', formula_hi: 'तना (बास्ट रेशा) = फ्लैक्स (लिनन), जूट; बीज रेशा = कपास',
    shortcut_en: 'Linen = Flax stem bast fibre.', shortcut_hi: 'लिनन = अलसी/फ्लैक्स के तने से।',
    common_mistakes_en: 'Confusing stem Bast fibres (Linen/Jute) with seed-hair fibres (Cotton).', common_mistakes_hi: 'लिनन को कपास के बीज या जूट के पत्ते का रेशा मान लेना।',
  });

  push({
    seq: 354, topic: 'textiles_clothing', subtopic: 'traditional_indian_textiles', difficulty: 'easy',
    question_en: 'Famous Patan "Patola" silk sarees of Gujarat stand apart globally among resist-dyed textiles because they are woven using the laborious:',
    question_hi: 'गुजरात की विश्वप्रसिद्ध पाटन "पटोला" रेशमी साड़ियाँ वस्त्र-निर्माण की किस जटिल रंगाई-बुनाई तकनीक के कारण विशिष्ट पहचान रखती हैं?',
    correctEn: 'Double Ikat technique (both warp and weft yarns are resist-tied and dyed separately before weaving so patterns align identically on both sides)',
    correctHi: 'डबल इकत (Double Ikat) तकनीक, जिसमें बुनाई से पहले ताने और बाने दोनों के धागों को अलग-अलग बाँधकर रंगा जाता है जिससे दोनों ओर एकसमान डिज़ाइन बनता है',
    distractorsEn: [
      'Roller machine pigment screen printing after plain white fabric weaving',
      'Heavy golden metal wire Zari brocade without tie-dyeing',
      'Woollen Kani twill tapestry in Kashmir shawls',
    ],
    distractorsHi: [
      'सादे कपड़े पर बुनाई के बाद मशीनी स्क्रीन प्रिंटिंग',
      'केवल भारी सोने की जरी ब्रोकेड बुनाई',
      'कश्मीरी ऊन की कानी बुनाई',
    ],
    explanation_en: 'Patan Patola employs true Double Ikat (Bandhani tie-resist on yarn level BEFORE loom weaving): both warp and weft yarns are meticulously bound, dyed in multiple baths, and aligned with fractional precision during weaving, yielding reversible twin-sided motifs.',
    explanation_hi: 'पाटन पटोला "डबल इकत" का उत्कृष्ट उदाहरण है: इसमें कपड़ा बुनने से पहले ही ताने और बाने दोनों के सूत पर अवरोधक गाँठें बाँधकर रंगाई की जाती है—परिणामस्वरूप साड़ी दोनों तरफ एक जैसी दिखती है।',
    formula_en: 'Patan Patola (Gujarat) = Double Ikat (Both Warp + Weft Resist-Dyed Pre-Weave)', formula_hi: 'पाटन पटोला = डबल इकत (ताना-बाना दोनों की पूर्व-रंगाई)',
    shortcut_en: 'Patan Patola = Double Ikat (Warp + Weft tie-dyed before weaving).', shortcut_hi: 'पाटन पटोला = डबल इकत।',
    common_mistakes_en: 'Confusing Double Ikat yarn resist (Patola) with Bandhani fabric tie-dye (dyed AFTER weaving).', common_mistakes_hi: 'पटोला को बुने हुए कपड़े पर बांधनी या बनारसी जरी मान लेना।',
  });

  push({
    seq: 355, topic: 'textiles_clothing', subtopic: 'textile_finishes', difficulty: 'medium',
    question_en: 'John Mercer discovered "Mercerization"—treating cotton yarns or fabric under tension in cold concentrated Caustic Soda (NaOH). What physical & functional improvements result?',
    question_hi: 'कपास के धागे या वस्त्र को तनाव में रखकर ठंडे सांद्र कास्टिक सोडा (NaOH) से उपचारित करने की "मर्सराइजेशन" (Mercerization) परिसज्जा से वस्त्र में क्या सुधार होते हैं?',
    correctEn: 'Ribbon-like fibres swell into smooth cylindrical rods, boosting silky lustre, tensile strength (~20%), and dye affinity',
    correctHi: 'चपटे कपास रेशे फूलकर गोल-बेलनाकार हो जाते हैं, जिससे रेशमी चमक, तनन शक्ति (~20%) और रंग ग्रहण करने की क्षमता बढ़ जाती है',
    distractorsEn: [
      'Cellulose polymer dissolves completely into transparent brittle ash',
      'Fibres become tightly waterproof silicone membranes repelling all water dyes',
      'Silk outer sericin gum melts cleanly without cotton swelling',
    ],
    distractorsHi: [
      'कपास पूरी तरह जलकर राख में बदल जाता है',
      'रेशा पूर्णतः जलरोधी होकर कोई रंग नहीं सोखता',
      'रेशम की बाहरी सेरिसिन गोंद पिघलती है',
    ],
    explanation_en: 'Raw cotton has a flat, twisted bean-shaped cross-section scattering light dullness. Under NaOH tension (Mercerization), cellulose chains swell and round out, creating smoother specular lustre, higher dye uptake, and greater strength.',
    explanation_hi: 'मर्सराइजेशन से कपास की प्राकृतिक चपटी ऐंठी आकृति गोल चमकदार छड़ में बदल जाती है; इससे सूती कपड़ा मजबूत, चमकदार और गहरे पक्के रंग लेने योग्य बन जाता है।',
    formula_en: 'Cotton + Cold NaOH under Tension = Mercerization (↑ Lustre + ↑ Strength + ↑ Dye Uptake)', formula_hi: 'तनावयुक्त कपास + NaOH = मर्सराइजेशन (चमक + शक्ति + रंग अवशोषण)',
    shortcut_en: 'Mercerization = Cold NaOH tension treatment on Cotton.', shortcut_hi: 'मर्सराइजेशन = सूती वस्त्र पर चमक व मजबूती बढ़ाने की क्षार परिसज्जा।',
    common_mistakes_en: 'Applying Mercerization to wool/silk (NaOH dissolves protein fibres!).', common_mistakes_hi: 'मर्सराइजेशन को ऊन या रेशम की परिसज्जा मान लेना।',
  });

  push({
    seq: 356, topic: 'textiles_clothing', subtopic: 'textile_finishes', difficulty: 'medium',
    question_en: 'If a cotton garment label guarantees "Sanforized (Pre-Shrunk)", what mechanical finish was applied so residual washing shrinkage stays within ≤ 1%?',
    question_hi: 'यदि किसी सूती परिधान के लेबल पर "सैनफोराइज्ड" (Sanforized) अंकित है, तो इसका अर्थ है कि उसमें धुलाई से सिकुड़न को ≤ 1% तक रोकने हेतु कौन-सी प्रक्रिया की गई है?',
    correctEn: 'Controlled compressive mechanical pre-shrinkage over steam and heated rubber blankets',
    correctHi: 'भाप व गर्म रबर बेल्ट द्वारा नियंत्रित संपीडन पूर्व-सिकुड़न (Controlled Compressive Shrinkage)',
    distractorsEn: [
      'Chemical halogen fire-retardant glazing',
      'Permanent wax waterproofing impregnation',
      'Radioactive gamma moth-proofing sterilization',
    ],
    distractorsHi: [
      'रासायनिक अग्निरोधक परिसज्जा',
      'मोम द्वारा जलरोधी परत',
      'कीट-प्रतिरोधी विकिरण उपचार',
    ],
    explanation_en: 'Standard weaving stretches warp yarns tight; first wash relaxes tension and shrinks garments. Invented by Sanford Cluett, Sanforization mechanically compresses wet cotton lengthwise against thick steam-heated rubber felt blankets, guaranteeing <1% residual dimensional shrinkage.',
    explanation_hi: 'सैनफर्ड क्लुएट द्वारा विकसित "सैनफोराइजेशन" में सूती कपड़े को भाप और रबर बेल्ट के बीच संपीडित कर पहले ही सिकोड़ दिया जाता है, जिससे बाद में धुलाई पर ≤ 1% से अधिक सिकुड़न न हो।',
    formula_en: 'Sanforization = Mechanical Compressive Pre-Shrinkage → Residual Shrinkage ≤ 1%', formula_hi: 'सैनफोराइजेशन = सिकुड़न-रोधी यांत्रिक परिसज्जा (≤ 1%)',
    shortcut_en: 'Sanforized = Zero-surprise Pre-shrunk guarantee.', shortcut_hi: 'सैनफोराइज्ड = सिकुड़न-मुक्त (Pre-shrunk) गारंटी।',
    common_mistakes_en: 'Thinking Sanforization means stainproof or flameproof.', common_mistakes_hi: 'सैनफोराइजेशन को दाग-रोधी या अग्निरोधी मान लेना।',
  });

  push({
    seq: 357, topic: 'textiles_clothing', subtopic: 'stain_removal_laundry', difficulty: 'medium',
    question_en: 'When removing a fresh Blood stain from a washable white cotton uniform, why MUST cold water (not boiling water) always be used initially?',
    question_hi: 'धुले जा सकने वाले सफेद सूती कपड़े पर लगे ताजे खून (Blood) के दाग को छुड़ाने के लिए प्रारंभ में उबलते गर्म पानी के बजाय सदैव ठंडे पानी का उपयोग क्यों करना चाहिए?',
    correctEn: 'Because hot water thermally coagulates albumin and haemoglobin proteins inside blood, setting the dark stain permanently into cotton fibres',
    correctHi: 'क्योंकि गर्म पानी रक्त में मौजूद एल्ब्यूमिन और हीमोग्लोबिन प्रोटीन को जमा (Coagulate) देता है, जिससे दाग रेशों में स्थायी रूप से पक्का हो जाता है',
    distractorsEn: [
      'Because cold water instantaneously oxidizes cotton cellulose into silk',
      'Because haemoglobin proteins evaporate into steam only at 5°C',
      'Because acidic lemon-bleach boils away cotton buttons cleanly',
    ],
    distractorsHi: [
      'क्योंकि ठंडा पानी कपास को तुरंत रेशम में बदल देता है',
      'क्योंकि रक्त प्रोटीन केवल 5°C पर भाप बनते हैं',
      'क्योंकि गर्म पानी बिना किसी कारण रंग को गायब करता है',
    ],
    explanation_en: 'Protein stains (blood, egg, milk) coagulate and cross-link onto textile fibres at elevated temperatures (>60°C), becoming nearly impossible to lift later. Soak/flush immediately in cold water (plus mild salt/ammonia/protease enzyme detergent) before rinsing.',
    explanation_hi: 'रक्त, अंडा व दूध जैसे प्रोटीन धब्बों पर शुरू में गर्म पानी डालने से प्रोटीन जम जाता है और धब्बा पक्का हो जाता है; अतः पहले ठंडे पानी (या नमक/अमोनिया/एंजाइम घोल) से धोना चाहिए।',
    formula_en: 'Protein Stains (Blood/Egg/Milk) → Cold Water First! (Heat = Permanent Protein Coagulation)', formula_hi: 'प्रोटीन धब्बे (रक्त/अंडा) = सदैव पहले ठंडा पानी',
    shortcut_en: 'Blood = Protein → Never Heat First!', shortcut_hi: 'रक्त धब्बा = प्रोटीन → गर्म पानी वर्जित।',
    common_mistakes_en: 'Recommending boiling hot water wash first (which ruins protein-stained fabrics permanently).', common_mistakes_hi: 'ताजे खून के दाग पर उबलता पानी डालने का विकल्प चुन लेना।',
  });

  push({
    seq: 358, topic: 'textiles_clothing', subtopic: 'weaving_terminology', difficulty: 'easy',
    question_en: 'On a weaving loom, what are the lengthwise yarns stretched tightly parallel to the fabric’s finished side edges (Selvedges) called, and how are they contrasted with crosswise filling yarns?',
    question_hi: 'करघे (Loom) पर वस्त्र बुनते समय किनारे (Selvedge) के समानांतर लंबाई में तने हुए मजबूत धागों और उनके आर-पार चलने वाले धागों को क्रमशः क्या कहा जाता है?',
    correctEn: 'Lengthwise = Warp (Taana); Crosswise = Weft / Filling (Baana)',
    correctHi: 'लंबाई वाले = ताना (Warp); आड़े/चौड़ाई वाले = बाना (Weft / Filling)',
    distractorsEn: [
      'Lengthwise = Weft (Baana); Crosswise = Warp (Taana)',
      'Both directions exclusively form knotted lace Bobbins',
      'Lengthwise = Shuttle Pick; Crosswise = Warp Beam alone',
    ],
    distractorsHi: [
      'लंबाई वाले = बाना; चौड़ाई वाले = ताना',
      'दोनों दिशाएँ केवल फीता गाँठ कहलाती हैं',
      'लंबाई वाले = पिक; चौड़ाई वाले = बीम',
    ],
    explanation_en: 'Warp (End / Taana) yarns run lengthwise along the selvedge grain and carry high tensile twist & starch sizing to endure loom tension; Weft (Pick / Filling / Baana) yarns shuttle horizontally across width from edge to edge.',
    explanation_hi: 'कपड़े की किनारी (Selvedge) के समानांतर लंबाई में चलने वाले मजबूत धागे "ताना (Warp / Ends)" होते हैं, और शटल द्वारा चौड़ाई में एक किनारे से दूसरे किनारे बुने जाने वाले धागे "बाना (Weft / Picks)" कहलाते हैं।',
    formula_en: 'Parallel to Selvedge (Lengthwise) = Warp (Ends) | Across Width = Weft (Picks/Filling)', formula_hi: 'लंबाई = ताना (Warp/Ends); आड़ा = बाना (Weft/Picks)',
    shortcut_en: 'Weft goes Left-to-Right (Width); Warp runs Vertical along selvedge.', shortcut_hi: 'ताना = लंबाई; बाना = चौड़ाई (Left-Right → Weft)।',
    common_mistakes_en: 'Swapping Warp and Weft orientation.', common_mistakes_hi: 'ताने और बाने की दिशा उल्टी कर देना।',
  });

  push({
    seq: 359, topic: 'textiles_clothing', subtopic: 'fibre_morphology', difficulty: 'hard',
    question_en: 'Why does washing an untreated pure Woollen sweater in hot alkaline soap water with vigorous machine agitation cause irreversible shrinkage and dense "Felting"?',
    question_hi: 'बिना उपचारित शुद्ध ऊनी स्वेटर को गर्म क्षारीय साबुन पानी में रगड़कर धोने या मशीन में तेजी से घुमाने पर वह स्थायी रूप से क्यों सिकुड़कर कड़ा (Felting) हो जाता है?',
    correctEn: 'Moisture, heat, and alkali swell wool while directional overlapping surface Cuticle Scales interlock irreversibly under agitation (ratchet effect)',
    correctHi: 'गर्मी, नमी व क्षार से ऊन फूलता है और रगड़ खाने पर ऊन की सतह पर मौजूद एकदिशीय शल्क (Cuticle Scales) आपस में स्थायी रूप से फँस जाते हैं',
    distractorsEn: [
      'Because woollen keratin fibres melt completely into rubber above 30°C',
      'Because wool consists of smooth hydrophobic glass rods lacking scales',
      'Because cold water removes internal lanolin permanently within seconds',
    ],
    distractorsHi: [
      'क्योंकि ऊन 30°C पर पिघलकर रबर बन जाता है',
      'क्योंकि ऊन काँच के चिकने तंतुओं से बना होता है जिनमें शल्क नहीं होते',
      'क्योंकि ठंडा पानी तुरंत केराटिन प्रोटीन को गला देता है',
    ],
    explanation_en: 'Microscopically, sheep wool displays shingled overlapping outer epidermal scales ("Cuticle Scales") pointing toward the tip. Heat + moisture + alkali open the scales, and mechanical agitation drives adjacent fibres in one direction like ratchets—interlocking tightly into shrunken felt.',
    explanation_hi: 'ऊन के रेशे पर मछली जैसे एकदिशीय शल्क (Cuticle Scales) होते हैं। गर्म पानी व तेज क्षारीय साबुन से ये खुल जाते हैं तथा मथने/रगड़ने से आपस में उलझकर स्थायी सिकुड़न (फेल्टिंग) पैदा करते हैं। इसलिए ऊनी कपड़े हल्के गुनगुने/ठंडे पानी में न्यूट्रल डिटर्जेंट से हल्के हाथ से धोकर समतल सुखाए जाते हैं।',
    formula_en: 'Heat + Alkali + Moisture + Agitation → Directional Wool Cuticle Scales Interlock = Felting Shrinkage', formula_hi: 'ऊनी शल्क (Cuticle Scales) + ताप/रगड़ = फेल्टिंग सिकुड़न',
    shortcut_en: 'Overlapping Wool Scales + Heat/Agitation = Felting.', shortcut_hi: 'ऊनी रेशे के बाहरी शल्कों का उलझना = फेल्टिंग।',
    common_mistakes_en: 'Thinking wool shrinks like cotton (cotton relaxes weave twist) rather than scale interlocking.', common_mistakes_hi: 'ऊन की सिकुड़न को बुनाई तनाव खुलने जैसा मान लेना।',
  });
}

// 4. Resource Management (6: 360..365)
{
  push({
    seq: 360, topic: 'resource_management', subtopic: 'management_motivating_factors', difficulty: 'easy',
    question_en: 'In Gross & Crandall’s Family Management conceptual triad (Values, Goals, Standards), which deep inner motivating element acts as the underlying compass shaping both family goals and quality standards?',
    question_hi: 'ग्रॉस एवं क्रैंडल के पारिवारिक प्रबंधन सिद्धांत में "मूल्य, लक्ष्य एवं स्तर" (Values, Goals, Standards) की त्रयी में कौन-सा आंतरिक प्रेरक तत्व लक्ष्य और गुणवत्ता स्तर दोनों का मार्गदर्शन करता है?',
    correctEn: 'Values (core beliefs of worthwhileness such as health, honesty, education)',
    correctHi: 'मूल्य (Values — स्वास्थ्य, शिक्षा, ईमानदारी जैसी गहन आंतरिक मान्यताएँ)',
    distractorsEn: [
      'Monthly Electricity Meter Bill solely',
      'Arbitrary Grocery Discount Coupons',
      'Temporary Furniture Polishing Wax',
    ],
    distractorsHi: [
      'केवल मासिक बिजली बिल',
      'केवल अस्थायी बाजार छूट कूपन',
      'फर्नीचर पॉलिश सामग्री',
    ],
    explanation_en: 'Values are enduring deep beliefs about what is important/desirable (health, security, aesthetics, comfort). Values motivate Goals (specific objectives sought) and define Standards (acceptable quantitative/qualitative levels reached).',
    explanation_hi: 'पारिवारिक मूल्य (Values) मनुष्य की स्थायी आस्थाएँ हैं जो तय करती हैं कि क्या महत्वपूर्ण है; इन्हीं मूल्यों से ठोस "लक्ष्य" (Goals) तथा उनकी गुणवत्ता मापने वाले "स्तर" (Standards) निर्धारित होते हैं।',
    formula_en: 'Motivating Triad: Core VALUES → Concrete GOALS + Acceptable STANDARDS', formula_hi: 'मूल्य (क्यों) → लक्ष्य (क्या) + स्तर (कितना उत्तम)',
    shortcut_en: 'Inner compass driving everything = Values.', shortcut_hi: 'लक्ष्य व स्तर का मूल मार्गदर्शक आधार = मूल्य (Values)।',
    common_mistakes_en: 'Confusing Values (broad deep principles) with concrete Goals (passing an exam).', common_mistakes_hi: 'मूल्य और ठोस तात्कालिक लक्ष्य में भ्रम।',
  });

  push({
    seq: 361, topic: 'resource_management', subtopic: 'interior_design_colour', difficulty: 'easy',
    question_en: 'On the 12-part Prang Colour Wheel, pairing Red with Green, Yellow with Violet, or Blue with Orange illustrates which vivid high-contrast colour scheme?',
    question_hi: 'प्रैंग रंग चक्र (Prang Colour Wheel) पर लाल के साथ हरा, पीले के साथ बैंगनी या नीले के साथ नारंगी का उपयोग किस प्रकार की उच्च-विपरीत रंग योजना (Colour Scheme) का उदाहरण है?',
    correctEn: 'Complementary Colour Scheme (directly opposite hues on the colour wheel)',
    correctHi: 'पूरक रंग योजना (Complementary Colour Scheme — चक्र पर ठीक आमने-सामने के रंग)',
    distractorsEn: [
      'Monochromatic Colour Scheme (tints & shades of one hue)',
      'Analogous Colour Scheme (3 neighbouring side-by-side hues)',
      'Achromatic Neutral Scheme (strictly black, white, grey)',
    ],
    distractorsHi: [
      'एकरंगी योजना (एक ही रंग के हल्के-गहरे शेड)',
      'अनुरूप / समीपवर्ती रंग योजना (पास-पास के 3 रंग)',
      'अवर्णक योजना (केवल काला, सफेद, भूरा)',
    ],
    explanation_en: 'Colour harmonies: Monochromatic = 1 hue variations; Analogous = 2–3 adjacent hues (e.g., yellow, yellow-green, green); Complementary = 2 hues directly 180° opposite on the wheel (Red–Green, Blue–Orange, Yellow–Violet), mutually intensifying brightness.',
    explanation_hi: 'रंग चक्र में 180° आमने-सामने स्थित दो रंग (लाल-हरा, पीला-बैंगनी, नीला-नारंगी) "पूरक रंग" (Complementary) कहलाते हैं, जो साथ रखने पर अधिकतम चमक व जीवंतता देते हैं।',
    formula_en: 'Complementary (180° opposite): R↔G | Y↔V | B↔O ;; Analogous: Neighbours ;; Monochromatic: 1 Hue', formula_hi: '180° विपरीत (लाल-हरा, नीला-नारंगी) = पूरक रंग योजना',
    shortcut_en: 'Opposite across wheel = Complementary contrast.', shortcut_hi: 'चक्र पर ठीक सामने = पूरक (Complementary)।',
    common_mistakes_en: 'Confusing Complementary (opposite 180°) with Analogous (neighbouring).', common_mistakes_hi: 'समीपवर्ती (Analogous) और विपरीत पूरक (Complementary) में भ्रम।',
  });

  push({
    seq: 362, topic: 'resource_management', subtopic: 'resource_classification', difficulty: 'medium',
    question_en: 'Under Nickell and Dorsey’s classification of Family Resources, which group consists strictly of "Human Resources" inherent within household members?',
    question_hi: 'निकेल एवं डॉर्सी (Nickell & Dorsey) के पारिवारिक संसाधन वर्गीकरण के अनुसार इनमें से कौन-सा समूह पूर्णतः परिवार के सदस्यों के भीतर निहित "मानवीय संसाधनों" (Human Resources) का है?',
    correctEn: 'Time, Energy, Knowledge, Skills, Attitudes, and Health',
    correctHi: 'समय, ऊर्जा, ज्ञान, कौशल, अभिवृत्ति और स्वास्थ्य',
    distractorsEn: [
      'Monthly Salary Cash, Agricultural Land, Refrigerator, and Public Parks',
      'Gold Jewellery, Bank Fixed Deposits, and Motor Car',
      'Municipal Water Supply, School Building, and Library Books',
    ],
    distractorsHi: [
      'नकद वेतन, कृषि भूमि, फ्रिज और सार्वजनिक पार्क',
      'सोने के गहने, बैंक एफडी और कार',
      'नगर निगम जलापूर्ति, विद्यालय भवन और पुस्तकालय',
    ],
    explanation_en: 'Nickell & Dorsey divide resources into Human (internal qualities/capacities of people: skills, knowledge, abilities, energy, attitudes, time*) and Non-Human / Material (tangible external assets: money, goods, house, property, community facilities). *Note: Gross & Crandall view time neutrally, whereas Nickell & Dorsey list Time under Human Resources.',
    explanation_hi: 'मानवीय संसाधन व्यक्ति के भीतर निहित होते हैं जिन्हें अलग नहीं किया जा सकता (ज्ञान, कौशल, ऊर्जा, स्वास्थ्य, दृष्टिकोण, समय); जबकि धन, जमीन, उपकरण व सामुदायिक पार्क अमानवीय/भौतिक संसाधन हैं।',
    formula_en: 'Human Resources = Skills, Knowledge, Energy, Health, Attitude | Non-Human = Money, Property, Goods, Parks', formula_hi: 'आंतरिक व्यक्तिगत गुण = मानवीय; भौतिक वस्तु/धन = अमानवीय संसाधन',
    shortcut_en: 'Cannot be given away or traded physically → Human Resource.', shortcut_hi: 'व्यक्ति में निहित क्षमता = मानवीय संसाधन।',
    common_mistakes_en: 'Placing Money or Fridge (tangible Non-Human assets) inside Human Resources.', common_mistakes_hi: 'धन या घरेलू उपकरण को मानवीय संसाधन मान लेना।',
  });

  push({
    seq: 363, topic: 'resource_management', subtopic: 'home_safety', difficulty: 'medium',
    question_en: 'If cooking oil in a deep frying pan (Class K/B grease fire) catches flame on a gas stove, why should you NEVER pour a bucket of water onto it?',
    question_hi: 'यदि गैस चूल्हे पर कड़ाही के गर्म तेल में आग लग जाए, तो उस पर कभी भी बाल्टी भर पानी क्यों नहीं डालना चाहिए?',
    correctEn: 'Water sinks beneath lighter burning oil, instantly flashes into steam, and violently sprays flaming oil droplets across the kitchen',
    correctHi: 'पानी भारी होने से जलते तेल के नीचे जाकर तुरंत भाप बनता है और भयंकर विस्फोट के साथ जलता हुआ तेल पूरी रसोई में फैल जाता है',
    distractorsEn: [
      'Because water makes stainless steel instantly melt at 100°C',
      'Because water turns cooking oil into harmless edible curd slowly',
      'Because baking soda causes electrical thunder sparks on aluminium pans',
    ],
    distractorsHi: [
      'क्योंकि पानी स्टील कड़ाही को 100°C पर पिघला देता है',
      'क्योंकि पानी तेल को दही बना देता है',
      'क्योंकि केवल ढक्कन ढकने से आग बढ़ती है',
    ],
    explanation_en: 'Water is denser than vegetable oil (`~1.0 vs ~0.92 g/cm³`). Dropping water into >200°C flaming oil flashes explosively into 1,600× volume steam, ejecting burning fireball droplets everywhere. Safe response: switch off gas regulator/knob, slide a tight metal lid over the pan to smother oxygen (or use baking soda / Class-K/ABC dry extinguisher).',
    explanation_hi: 'तेल पानी से हल्का होता है; जलते तेल में पानी डालने पर पानी नीचे जाकर भाप में बदलता है और आग की लपटों को चारों ओर छिटका देता है। सुरक्षित उपाय: गैस बंद कर कड़ाही को मजबूत धातु के ढक्कन से ढक दें ताकि ऑक्सीजन कट जाए।',
    formula_en: 'Grease Fire Safe Rule: Turn Off Heat + Metal Lid Smother (or Baking Soda/ABC) — NEVER Water!', formula_hi: 'तेल की आग: गैस बंद + धातु ढक्कन (पानी बिल्कुल नहीं)',
    shortcut_en: 'Water + Burning Oil = Steam Boilover Fireball! Smother with metal lid instead.', shortcut_hi: 'तेल की आग पर पानी डालने से लपटें भड़कती हैं—ढक्कन से ऑक्सीजन रोकें।',
    common_mistakes_en: 'Applying the Class-A (wood/paper) water-dousing reflex to oil or live electrical fires.', common_mistakes_hi: 'लकड़ी/कागज की आग वाला पानी उपाय तेल की आग में मान लेना।',
  });

  push({
    seq: 364, topic: 'resource_management', subtopic: 'consumer_education', difficulty: 'medium',
    question_en: 'Which pair of Indian government quality certification marks correctly matches Agricultural Commodities (spices, ghee, honey, pulses) versus Electrical/Mechanical Consumer Goods (pressure cookers, LPG stoves, electric irons)?',
    question_hi: 'भारत में उपभोक्ता गुणवत्ता मानकों के अंतर्गत कृषि उत्पादों (मसाले, शुद्ध घी, शहद, दालें) तथा घरेलू विद्युत/यांत्रिक उपकरणों (प्रेशर कुकर, गैस चूल्हा, प्रेस) पर क्रमशः कौन-से प्रमाणन चिह्न होते हैं?',
    correctEn: 'AGMARK (Agricultural grading) and BIS ISI Mark (Industrial/Household safety standards)',
    correctHi: 'एगमार्क (AGMARK — कृषि उत्पाद) तथा बीआईएस आईएसआई मार्क (BIS ISI — औद्योगिक व घरेलू उपकरण)',
    distractorsEn: [
      'Hallmark (for spices) and Woolmark (for pressure cookers)',
      'Ecomark (for pure cow ghee solely) and FPO (for electric irons)',
      'AGMARK (for 22K gold jewellery) and ISI (strictly for milk powder only)',
    ],
    distractorsHi: [
      'हॉलमार्क (मसाले) व वूलमार्क (प्रेशर कुकर)',
      'इकोमार्क (घी) व एफपीओ (इलेक्ट्रिक प्रेस)',
      'एगमार्क (सोने के आभूषण) व आईएसआई (केवल दूध)',
    ],
    explanation_en: 'Key Indian quality certifications: AGMARK (DMI — agricultural products like ghee, spices, pulses, oils), BIS ISI Mark (industrial/electrical appliances, LPG stoves, cement, bottled water), FPO / FSSAI (fruit products & food safety), BIS Hallmark (gold/silver purity), Silk Mark / Woolmark (textiles).',
    explanation_hi: 'भारत के प्रमुख गुणवत्ता चिह्न: AGMARK (कृषि उत्पाद—घी, मसाले, शहद), BIS ISI (विद्युत उपकरण, प्रेशर कुकर, बोतलबंद पानी), BIS हॉलमार्क (सोना-चाँदी), FSSAI (प्रसंस्कृत खाद्य सुरक्षा)।',
    formula_en: 'Agro Food Commodities = AGMARK | Appliances/Safety = BIS ISI | Gold = BIS Hallmark', formula_hi: 'कृषि उत्पाद = AGMARK; घरेलू उपकरण = BIS ISI',
    shortcut_en: 'AGriculture = AGMARK; Industrial Safety = ISI.', shortcut_hi: 'कृषि (Agri) = AGMARK; उपकरण = ISI।',
    common_mistakes_en: 'Confusing BIS Hallmark (precious metals), FPO (fruit jams/squashes), and AGMARK.', common_mistakes_hi: 'हॉलमार्क, एफपीओ और एगमार्क में भ्रमित होना।',
  });

  push({
    seq: 365, topic: 'resource_management', subtopic: 'decision_making', difficulty: 'hard',
    question_en: 'In Gross & Crandall’s Home Management Decision-Making sequence, what MUST immediately precede selecting the best course of action among family options?',
    question_hi: 'गृह प्रबंधन में निर्णय लेने (Decision-Making) की चरणबद्ध प्रक्रिया में सर्वोत्तम विकल्प का अंतिम चयन करने से ठीक पहले कौन-सा आवश्यक चरण किया जाता है?',
    correctEn: 'Identifying feasible alternatives and systematically evaluating/weighing consequences of each alternative against family values and resources',
    correctHi: 'संभावित विकल्पों की खोज कर पारिवारिक मूल्यों व संसाधनों के आधार पर प्रत्येक विकल्प के परिणामों का तुलनात्मक मूल्यांकन करना',
    distractorsEn: [
      'Randomly choosing an option first and inventing reasons afterward without weighing trade-offs',
      'Avoiding problem definition permanently to reduce family discussion',
      'Evaluating outcomes ten years before identifying what decision is needed',
    ],
    distractorsHi: [
      'बिना सोचे-समझे कोई भी निर्णय लेकर बाद में कारण खोजना',
      'समस्या की पहचान किए बिना ही समाधान लागू कर देना',
      'विकल्पों की पहचान से पहले ही जिम्मेदारी स्वीकार करना',
    ],
    explanation_en: 'Dewey / Gross & Crandall’s rational 5-step decision model follows: (1) Recognizing & defining the problem → (2) Seeking possible alternatives → (3) Thinking through / evaluating consequences of each alternative → (4) Choosing the best alternative → (5) Accepting responsibility for consequences.',
    explanation_hi: 'तर्कसंगत निर्णय प्रक्रिया के 5 क्रमबद्ध चरण: (1) समस्या को पहचानना → (2) संभावित विकल्प खोजना → (3) प्रत्येक विकल्प के लाभ-हानि व परिणामों का विश्लेषण करना → (4) सर्वोत्तम विकल्प का चयन → (5) परिणाम की जिम्मेदारी स्वीकार करना।',
    formula_en: 'Define Problem → List Alternatives → Weigh Consequences → Choose Best → Accept Responsibility', formula_hi: 'समस्या → विकल्प → परिणामों का मूल्यांकन → अंतिम चयन → उत्तरदायित्व',
    shortcut_en: 'Identify options + Weigh trade-offs comes right before Choosing.', shortcut_hi: 'चयन से ठीक पहले = सभी विकल्पों के परिणामों का मूल्यांकन।',
    common_mistakes_en: 'Skipping evaluation of alternatives before selecting.', common_mistakes_hi: 'विश्लेषण के बिना सीधे चुनाव मान लेना।',
  });
}

// 5. Extension Education & Public Health (5: 366..370)
{
  push({
    seq: 366, topic: 'extension_education', subtopic: 'extension_principles', difficulty: 'easy',
    question_en: 'Why is Home Science / Agricultural Extension Education universally characterized as "Non-Formal Education"?',
    question_hi: 'गृह विज्ञान / कृषि प्रसार शिक्षा (Extension Education) को सार्वभौमिक रूप से "अनौपचारिक / गैर-औपचारिक शिक्षा" (Non-Formal Education) क्यों कहा जाता है?',
    correctEn: 'It functions outside rigid classroom walls, fixed curricula, and graded exams—voluntarily serving practical day-to-day rural & family problems',
    correctHi: 'क्योंकि यह विद्यालय की चारदीवारी, कठोर पाठ्यक्रम व परीक्षा प्रणाली से मुक्त होकर स्वैच्छिक रूप से ग्रामीण व पारिवारिक व्यावहारिक समस्याएँ सुलझाती है',
    distractorsEn: [
      'Because it forbids anyone above age 14 from ever learning nutritional hygiene',
      'Because it focuses exclusively on written Latin grammar memorization without tools',
      'Because every participant receives a mandatory college university degree within 3 days',
    ],
    distractorsHi: [
      'क्योंकि इसमें 14 वर्ष से अधिक उम्र के व्यक्ति भाग नहीं ले सकते',
      'क्योंकि इसमें केवल किताबी व्याकरण रटाया जाता है',
      'क्योंकि यह अनिवार्य तीन दिवसीय विश्वविद्यालय डिग्री पाठ्यक्रम है',
    ],
    explanation_en: 'Formal school education follows strict entry age, attendance rules, fixed syllabus, and degrees. Extension is Non-Formal / Out-of-School flexible education driven by learners’ felt needs, teaching practical improved home/farm practices ("Learning by Doing" & "Helping people help themselves").',
    explanation_hi: 'औपचारिक शिक्षा में कक्षा, आयु, पाठ्यक्रम व डिग्री की कठोर शर्तें होती हैं। इसके विपरीत प्रसार शिक्षा खेत, घर और समुदाय में आवश्यकतानुसार लचीली व स्वैच्छिक गैर-औपचारिक शिक्षा है।',
    formula_en: 'Extension = Out-of-School + Voluntary + Felt-Needs-Based + Horizontal Communication', formula_hi: 'प्रसार शिक्षा = स्वैच्छिक, लचीली, गैर-औपचारिक शिक्षा',
    shortcut_en: 'No fixed syllabus/exams; driven by real family problems = Non-Formal Extension.', shortcut_hi: 'कक्षा व परीक्षा-मुक्त व्यावहारिक शिक्षा = गैर-औपचारिक प्रसार।',
    common_mistakes_en: 'Treating extension as formal university classroom schooling.', common_mistakes_hi: 'प्रसार शिक्षा को औपचारिक स्कूली शिक्षा समझ लेना।',
  });

  push({
    seq: 367, topic: 'extension_education', subtopic: 'public_health', difficulty: 'easy',
    question_en: 'What does the "Cold Chain" system preserve from vaccine factory down to a rural Primary Health Centre immunisation session?',
    question_hi: 'टीकाकरण कार्यक्रमों में कारखाने से लेकर ग्रामीण स्वास्थ्य केंद्र तक प्रयुक्त "शीत शृंखला" (Cold Chain) प्रणाली का मुख्य उद्देश्य क्या है?',
    correctEn: 'Maintaining continuous recommended low temperatures (typically +2°C to +8°C) so heat-sensitive vaccines retain full potency',
    correctHi: 'ताप-संवेदनशील टीकों को निरंतर निर्धारित निम्न तापमान (सामान्यतः +2°C से +8°C) में रखकर उनकी प्रभावशीलता (Potency) सुरक्षित रखना',
    distractorsEn: [
      'Boiling glass vaccine vials at 100°C right before infant injection',
      'Exposing Oral Polio vials to direct midday sunlight to energize antibodies',
      'Storing oral vaccines dry inside kitchen grain jars at 42°C',
    ],
    distractorsHi: [
      'इंजेक्शन से पहले टीके की शीशी को 100°C पर उबालना',
      'पोलियो की शीशी को तेज धूप में रखना',
      'टीकों को 42°C रसोई के डिब्बे में रखना',
    ],
    explanation_en: 'Vaccines (especially OPV, measles, BCG, DPT) rapidly lose potency if exposed to excess heat (or freezing for aluminium-adjuvanted vaccines like Pentavalent/TT/HepB!). ILRs (Ice-Lined Refrigerators), cold boxes, vaccine carriers, and Vaccine Vial Monitors (VVMs) guard potency.',
    explanation_hi: 'शीत शृंखला (Cold Chain) निर्माण से शिशु को टीका लगने तक +2°C से +8°C का सुरक्षित तापमान बनाए रखती है। यदि OPV या खसरा टीके गर्म हो जाएँ या पेंटावैलेंट/TT जम जाएँ तो वे निष्क्रिय हो जाते हैं।',
    formula_en: 'Routine UIP Cold Chain (ILR / Vaccine Carrier) = +2°C to +8°C | VVM checks heat exposure', formula_hi: 'शीत शृंखला (Cold Chain) = +2°C से +8°C पर टीका क्षमता संरक्षण',
    shortcut_en: 'Protect vaccine potency via +2°C–+8°C unbroken cold storage = Cold Chain.', shortcut_hi: 'टीकों की क्षमता बचाए रखने हेतु +2°C से +8°C = कोल्ड चेन।',
    common_mistakes_en: 'Thinking all vaccines can simply be frozen solid below -20°C (Pentavalent/DPT/HepB/TT lose effectiveness if frozen!).', common_mistakes_hi: 'टीकों को उबालने या अनियंत्रित रूप से रखने का विकल्प चुन लेना।',
  });

  push({
    seq: 368, topic: 'extension_education', subtopic: 'extension_communication', difficulty: 'medium',
    question_en: 'In designing effective extension messages and rural social-marketing demonstrations, what sequence do the five letters "A–I–D–A–S" represent?',
    question_hi: 'प्रसार शिक्षण एवं सामाजिक अभियानों में किसी नए विचार को अपनाने हेतु प्रेरित करने वाले प्रसिद्ध "A–I–D–A–S" सूत्र के पाँच चरण क्रमशः क्या हैं?',
    correctEn: 'Attention — Interest — Desire — Action — Satisfaction',
    correctHi: 'ध्यान (Attention) — रुचि (Interest) — इच्छा (Desire) — क्रिया/अपनाना (Action) — संतुष्टि (Satisfaction)',
    distractorsEn: [
      'Analysis — Investment — Debate — Audit — Shutdown',
      'Agriculture — Irrigation — Drainage — Agronomy — Seed',
      'Arrest — Interrogation — Decree — Appeal — Verdict',
    ],
    distractorsHi: [
      'विश्लेषण — निवेश — बहस — अंकेक्षण — समापन',
      'कृषि — सिंचाई — निकासी — शस्य विज्ञान — बीज',
      'आदेश — दंड — निर्णय — अपील — समापन',
    ],
    explanation_en: 'Leagan’s / Extension teaching follows AIDAS psychological persuasion: catch (A)ttention (striking poster/flashcard), spark (I)nterest, arouse personal (D)esire for benefit, guide (A)ction (adoption), and ensure sustained (S)atisfaction so adopters become repeat advocates.',
    explanation_hi: 'प्रसार शिक्षा का AIDAS मॉडल: सर्वप्रथम श्रोता का ध्यान (Attention) खींचें → लाभ बताकर रुचि (Interest) जगाएँ → उपयोग की इच्छा (Desire) उत्पन्न करें → व्यवहारिक क्रिया (Action) कराएँ → परिणाम से संतुष्टि (Satisfaction) सुनिश्चित करें।',
    formula_en: 'AIDAS = Attention → Interest → Desire → Action → Satisfaction', formula_hi: 'AIDAS = ध्यान → रुचि → इच्छा → क्रिया → संतुष्टि',
    shortcut_en: 'Don’t forget the final "S" = Satisfaction (keeps behaviour permanent!).', shortcut_hi: 'अंतिम S = संतुष्टि (Satisfaction) व्यवहार को स्थायी बनाती है।',
    common_mistakes_en: 'Stopping at Action (AIDA) without Satisfaction or inventing unrelated words.', common_mistakes_hi: 'कृषि शब्दों वाले गलत विकल्प से भ्रमित होना।',
  });

  push({
    seq: 369, topic: 'extension_education', subtopic: 'public_health', difficulty: 'medium',
    question_en: 'Unlike daytime-biting *Aedes aegypti* (dengue), Malaria’s protozoan parasite (*Plasmodium*) is transmitted predominantly between dusk and dawn by the female:',
    question_hi: 'दिन में काटने वाले डेंगू मच्छर (*एडीज*) के विपरीत, मलेरिया का प्रोटोजोआ परजीवी (*प्लाज्मोडियम*) मुख्यतः शाम से भोर के बीच किस मादा मच्छर के काटने से फैलता है?',
    correctEn: '*Anopheles* mosquito', correctHi: 'मादा एनोफिलीज (*Anopheles*) मच्छर',
    distractorsEn: ['*Culex* mosquito (Filariasis/JE primary vector)', 'Tsetse fly (Sleeping sickness)', 'Housefly (*Musca domestica*)'],
    distractorsHi: ['क्यूलेक्स (*Culex*) मच्छर (फाइलेरिया का प्रमुख वाहक)', 'सी-सी मक्खी', 'घरेलू मक्खी'],
    explanation_en: 'Public health vector distinction: Female *Anopheles* transmits *Plasmodium* (Malaria — bites mainly dusk–dawn, rests at 45° angle on walls); *Aedes aegypti* transmits Dengue, Chikungunya, Zika (day-biter, striped legs); *Culex* transmits Lymphatic Filariasis / Japanese Encephalitis.',
    explanation_hi: 'मलेरिया = मादा एनोफिलीज मच्छर (प्लाज्मोडियम परजीवी); डेंगू/चिकनगुनिया = एडीज ईजिप्टी (दिन में काटता है); फाइलेरिया/जापानी इंसेफेलाइटिस = क्यूलेक्स मच्छर।',
    formula_en: 'Malaria = Female Anopheles | Dengue = Aedes aegypti | Filariasis = Culex', formula_hi: 'मलेरिया = मादा एनोफिलीज; डेंगू = एडीज; फाइलेरिया = क्यूलेक्स',
    shortcut_en: 'Anopheles carries Malaria; Aedes carries Dengue.', shortcut_hi: 'मलेरिया = एनोफिलीज; डेंगू = एडीज।',
    common_mistakes_en: 'Mixing up Culex (Filariasis/JE), Aedes (Dengue), and Anopheles (Malaria).', common_mistakes_hi: 'एडीज (डेंगू) और क्यूलेक्स (फाइलेरिया) को मलेरिया वाहक समझ लेना।',
  });

  push({
    seq: 370, topic: 'extension_education', subtopic: 'folk_extension_media', difficulty: 'hard',
    question_en: 'Why do rural nutrition & sanitation extension campaigns across India still achieve remarkably high behaviour recall using Puppetry (Kathputli) and Street Theatre (Nukkad Natak) alongside digital videos?',
    question_hi: 'भारत में ग्रामीण पोषण व स्वच्छता प्रसार अभियानों में आधुनिक डिजिटल वीडियो के साथ भी "कठपुतली" (Puppetry) और "नुक्कड़ नाटक" जैसी पारंपरिक लोक कलाएँ अत्यंत प्रभावी क्यों मानी जाती हैं?',
    correctEn: 'They transcend print illiteracy barriers using familiar regional idiom, lively emotional storytelling, and direct two-way audience rapport',
    correctHi: 'ये निरक्षरता की बाधा को पार कर स्थानीय बोली, रोचक कथा-वाचन और प्रत्यक्ष दो-तरफा मानवीय संवाद से ग्रामीण दर्शकों के मन पर गहरा प्रभाव छोड़ती हैं',
    distractorsEn: [
      'Because puppets demand uninterrupted high-speed 5G internet broadband in every hut',
      'Because street theatre excludes all women and elderly village residents systematically',
      'Because rigid academic technical textbooks work faster than storytelling for non-readers',
    ],
    distractorsHi: [
      'क्योंकि कठपुतली के लिए हर झोपड़ी में हाई-स्पीड 5G इंटरनेट आवश्यक है',
      'क्योंकि नुक्कड़ नाटक में स्थानीय बोली का बिल्कुल प्रयोग नहीं होता',
      'क्योंकि गैर-पढ़े दर्शकों पर केवल अंग्रेजी तकनीकी किताबें अधिक असरदार होती हैं',
    ],
    explanation_en: 'Traditional folk media (Kathputli puppetry, Nukkad Natak, Nautanki, folk songs) hold deep cultural credibility, operate anywhere without power/connectivity, bridge reading/writing gaps naturally through relatable characters, and stimulate immediate group Q&A after performance.',
    explanation_hi: 'पारंपरिक लोक माध्यम (कठपुतली, नुक्कड़ नाटक, लोकगीत) बिना बिजली या साक्षरता की अनिवार्यता के अपनी ही बोली और सांस्कृतिक प्रतीकों में कठिन स्वास्थ्य संदेश (जैसे ORS, स्वच्छता, टीकाकरण) सहजता से हृदय तक पहुँचाते हैं।',
    formula_en: 'Folk Media (Kathputli/Natak) = Local Dialect + Cultural Trust + Zero Literacy Barrier + Live Interaction', formula_hi: 'लोक माध्यम = स्थानीय बोली + सांस्कृतिक जुड़ाव + दो-तरफा संवाद',
    shortcut_en: 'Low tech, zero literacy barrier, deep cultural warmth = Folk Media.', shortcut_hi: 'साक्षरता-निरपेक्ष व स्थानीय बोली आधारित संवादात्मक माध्यम।',
    common_mistakes_en: 'Dismissing traditional folk media as inferior or assuming internet dependency.', common_mistakes_hi: 'लोक कलाओं में इंटरनेट की आवश्यकता वाला गलत विकल्प चुन लेना।',
  });
}

if (items.length !== 35) throw new Error(`Expected 35 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
if (diffCounts.easy !== 11 || diffCounts.medium !== 17 || diffCounts.hard !== 7) {
  throw new Error(`Expected 11 easy / 17 medium / 7 hard, got ${JSON.stringify(diffCounts)}`);
}
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-008', subject: 'home_science', count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-008.json:', items.length, diffCounts);
