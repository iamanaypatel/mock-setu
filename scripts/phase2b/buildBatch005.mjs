/**
 * Builds and validates `content/phase-2b/batch-005.json` (50 unique items):
 * - English Language Part 2 (5: MS2B-0201..0205): Synonyms (1), Antonyms (1), Reading Comprehension (3)
 * - Hindi Language (30: MS2B-0206..0235): संधि (4), समास (4), पर्यायवाची (4), विलोम (4), उपसर्ग/प्रत्यय (4), मुहावरे (4), वाक्य शुद्धि (3), व्याकरण (3)
 * - Computer Awareness Part 1 (15: MS2B-0236..0250): Fundamentals (4), Hardware & Software (4), Operating Systems (4), MS Office (3)
 * Target difficulty mix: 2 easy, 32 medium, 16 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-005.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ batchId: 'batch-005', ...spec }));

// ================= ENGLISH LANGUAGE PART 2 (5: MS2B-0201..0205) =================
{
  push({
    seq: 201, subjectPool: 'english', topic: 'vocabulary', subtopic: 'synonyms', difficulty: 'medium',
    question_en: 'Choose the word closest in meaning (synonym) to METICULOUS:',
    question_hi: 'दिए गए अंग्रेज़ी शब्द METICULOUS का सर्वाधिक उपयुक्त समानार्थी (Synonym) चुनिए:',
    correctEn: 'Scrupulous', correctHi: 'Scrupulous',
    distractorsEn: ['Negligent', 'Cursory', 'Haphazard'], distractorsHi: ['Negligent', 'Cursory', 'Haphazard'],
    explanation_en: 'Meticulous means showing extreme care and precision about minute details—synonymous with scrupulous / painstaking. Negligent (careless), cursory (hasty/superficial), and haphazard (unplanned) are antonyms.',
    explanation_hi: 'Meticulous का अर्थ सूक्ष्म विवरणों के प्रति अत्यंत सावधान एवं सटीक होना है, जिसका समानार्थी "Scrupulous" है (अन्य तीन इसके विलोम हैं)।',
    formula_en: 'meticulous ≈ scrupulous ≈ painstaking ≠ cursory/haphazard', formula_hi: 'समानार्थी पहचान हेतु पहले धनात्मक-ऋणात्मक भाव अलग करें।',
    shortcut_en: 'All 3 distractors share carelessness; only Scrupulous conveys precision.', shortcut_hi: 'तीन विकल्प लापरवाही दर्शाते हैं; केवल Scrupulous सकारात्मक है।',
    common_mistakes_en: 'Confusing "cursory" (brief/superficial) with careful.', common_mistakes_hi: '"Cursory" का अर्थ सटीक समझ लेना (जबकि यह सरसरी/जल्दबाजी होता है)।',
  });

  push({
    seq: 202, subjectPool: 'english', topic: 'vocabulary', subtopic: 'antonyms', difficulty: 'medium',
    question_en: 'Choose the word most nearly opposite in meaning (antonym) to ALTRUISTIC:',
    question_hi: 'दिए गए अंग्रेज़ी शब्द ALTRUISTIC का सर्वाधिक उपयुक्त विलोम (Antonym) चुनिए:',
    correctEn: 'Self-serving', correctHi: 'Self-serving',
    distractorsEn: ['Philanthropic', 'Benevolent', 'Magnanimous'], distractorsHi: ['Philanthropic', 'Benevolent', 'Magnanimous'],
    explanation_en: 'Altruistic means unselfishly concerned for the welfare of others (like philanthropic, benevolent, magnanimous). Its clear opposite is Self-serving (concerned solely with personal advantage).',
    explanation_hi: 'Altruistic का अर्थ परोपकारी/निःस्वार्थ होता है (अन्य तीन विकल्प इसके समानार्थी हैं), अतः इसका सटीक विलोम "Self-serving" (स्वार्थी) है।',
    formula_en: 'altruistic (selfless) ↔ self-serving / egoistic', formula_hi: 'परोपकारी ↔ स्वार्थी',
    shortcut_en: 'Three synonyms (benevolent, philanthropic, magnanimous) leave Self-serving.', shortcut_hi: 'तीन समानार्थी विकल्पों के विपरीत "Self-serving" उत्तर है।',
    common_mistakes_en: 'Picking one of the synonyms ("Benevolent") by forgetting the question asks for an antonym.', common_mistakes_hi: 'विलोम के स्थान पर समानार्थी विकल्प चुन लेना।',
  });

  const rcPassage = 'Rapid urban expansion has replaced permeable soil and wetlands with concrete roads and rooftops, turning moderate seasonal downpours into flash floods. To counter this, several hydrologists advocate transforming cities into "sponge cities" by integrating permeable pavements, sunken bioswales, restored floodplains, and rooftop retention gardens. Rather than rushing rainwater immediately into overwhelmed storm drains, sponge infrastructure captures runoff at the source, filters heavy pollutants through soil layers, and gradually recharges depleted urban aquifers. Crucially, planners note that such nature-based measures work best when paired with upgraded subterranean drainage rather than as a stand-alone replacement.';

  push({
    seq: 203, subjectPool: 'english', topic: 'reading_comprehension', subtopic: 'passage_inference', difficulty: 'medium',
    passage_en: rcPassage, passage_hi: rcPassage,
    question_en: 'According to the passage, what is the primary hydraulic goal of "sponge city" infrastructure during rainfall?',
    question_hi: 'ऊपर दिए गए गद्यांश के अनुसार, वर्षा के दौरान "sponge city" संरचना का मुख्य उद्देश्य क्या है?',
    correctEn: 'Capturing, filtering, and absorbing rainwater locally to recharge aquifers instead of instantly overloading drains',
    correctHi: 'Capturing, filtering, and absorbing rainwater locally to recharge aquifers instead of instantly overloading drains',
    distractorsEn: [
      'Routing surface rainwater into sealed concrete highways as quickly as possible',
      'Completely dismantling all underground storm drainage networks in older districts',
      'Replacing every residential building with open agricultural wetlands',
    ],
    distractorsHi: [
      'Routing surface rainwater into sealed concrete highways as quickly as possible',
      'Completely dismantling all underground storm drainage networks in older districts',
      'Replacing every residential building with open agricultural wetlands',
    ],
    explanation_en: 'The passage explicitly states sponge infrastructure captures runoff at the source rather than rushing it into drains, filters pollutants, and recharges urban aquifers—working alongside upgraded drains (not dismantling them).',
    explanation_hi: 'गद्यांश स्पष्ट बताता है कि स्पंज सिटी तकनीक नालों में अचानक पानी भरने के बजाय स्रोत पर जल रोककर, छानकर भूजल स्तर रिचार्ज करती है।',
    formula_en: 'Verify answer strictly against passage claims; avoid extreme distortions.', formula_hi: 'उत्तर की पुष्टि सीधे गद्यांश के तथ्यों से करें।',
    shortcut_en: 'Look at sentence 3: "captures runoff at the source... recharges urban aquifers".', shortcut_hi: 'वाक्य 3 में मुख्य उद्देश्य स्पष्ट है।',
    common_mistakes_en: 'Choosing complete removal of underground drains (explicitly contradicted in the last sentence).', common_mistakes_hi: 'अंतिम वाक्य के विरुद्ध जाकर भूमिगत नालों को हटाने वाला विकल्प चुनना।',
  });

  push({
    seq: 204, subjectPool: 'english', topic: 'reading_comprehension', subtopic: 'passage_inference', difficulty: 'medium',
    passage_en: rcPassage, passage_hi: rcPassage,
    question_en: 'In the context of the passage, the word PERMEABLE most closely describes a surface that:',
    question_hi: 'गद्यांश के संदर्भ में शब्द PERMEABLE ऐसी सतह को दर्शाता है जो:',
    correctEn: 'Allows water or liquids to pass through its pores into the ground below',
    correctHi: 'Allows water or liquids to pass through its pores into the ground below',
    distractorsEn: [
      'Completely blocks moisture to prevent structural erosion',
      'Reflects solar radiation back into the atmosphere',
      'Solidifies permanently when exposed to monsoon storms',
    ],
    distractorsHi: [
      'Completely blocks moisture to prevent structural erosion',
      'Reflects solar radiation back into the atmosphere',
      'Solidifies permanently when exposed to monsoon storms',
    ],
    explanation_en: 'Concrete roads replaced permeable soil and caused flash floods; "permeable pavements" absorb and filter rainwater downward—confirming permeable means allowing water to pass/seep through.',
    explanation_hi: 'कंक्रीट सड़कों की तुलना में "permeable" मिट्टी व फुटपाथ पानी को नीचे सोखने और गुजरने देते हैं।',
    formula_en: 'Context-clue contrast: concrete (impermeable → floods) vs permeable soil/pavements (absorbs).', formula_hi: 'संदर्भ-विरोध से शब्द का अर्थ निकालें।',
    shortcut_en: 'Permeate = penetrate/pass through.', shortcut_hi: 'Permeable = पारगम्य (जल सोखने योग्य)।',
    common_mistakes_en: 'Confusing "permeable" with "impervious/waterproof".', common_mistakes_hi: 'Permeable को जलरोधी (Impermeable) समझ लेना।',
  });

  push({
    seq: 205, subjectPool: 'english', topic: 'reading_comprehension', subtopic: 'passage_inference', difficulty: 'hard',
    passage_en: rcPassage, passage_hi: rcPassage,
    question_en: 'What stance do urban planners in the final sentence take toward sponge infrastructure and underground drains?',
    question_hi: 'गद्यांश के अंतिम वाक्य में योजनाकार स्पंज सिटी और भूमिगत नालों के संबंध में क्या दृष्टिकोण रखते हैं?',
    correctEn: 'A hybrid strategy combining nature-based retention with strengthened underground drainage is most effective',
    correctHi: 'A hybrid strategy combining nature-based retention with strengthened underground drainage is most effective',
    distractorsEn: [
      'Subterranean drains are obsolete whenever rooftop gardens are installed',
      'Sponge infrastructure fails unless concrete highways are doubled in width',
      'Only nature-based measures alone can prevent flooding without engineered pipes',
    ],
    distractorsHi: [
      'Subterranean drains are obsolete whenever rooftop gardens are installed',
      'Sponge infrastructure fails unless concrete highways are doubled in width',
      'Only nature-based measures alone can prevent flooding without engineered pipes',
    ],
    explanation_en: 'The last sentence states nature-based measures "work best when paired with upgraded subterranean drainage rather than as a stand-alone replacement", directly supporting a complementary hybrid strategy.',
    explanation_hi: 'अंतिम वाक्य बताता है कि प्रकृति-आधारित उपाय उन्नत भूमिगत नालों के साथ मिलकर (संयुक्त रूप से) सर्वोत्तम परिणाम देते हैं, न कि अकेले।',
    formula_en: 'Paired X + Y ("not stand-alone") = complementary/hybrid strategy.', formula_hi: '"stand-alone replacement" का निषेध ⇒ संयुक्त/पूरक रणनीति।',
    shortcut_en: '"Paired with upgraded subterranean drainage" = hybrid approach.', shortcut_hi: 'अंतिम वाक्य से संयुक्त रणनीति सिद्ध होती है।',
    common_mistakes_en: 'Picking "nature-based measures alone" (directly negated by "rather than as a stand-alone replacement").', common_mistakes_hi: 'अंतिम वाक्य के अंतिम भाग को अनदेखा करना।',
  });
}

// ================= HINDI LANGUAGE (30: MS2B-0206..0235) =================
// Strict Language Rule: options stay purely in Devanagari Hindi so English never leaks answers!
// संधि (4: 206..209)
{
  push({
    seq: 206, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'sandhi', difficulty: 'medium',
    question_en: 'Identify the correct Sandhi-Vichchhed (संधि-विच्छेद) of the Hindi word "इत्यादि":',
    question_hi: '"इत्यादि" शब्द का सही संधि-विच्छेद और संधि का भेद चुनिए:',
    correctEn: 'इति + आदि (यण स्वर संधि)', correctHi: 'इति + आदि (यण स्वर संधि)',
    distractorsEn: ['इत + यादि (दीर्घ संधि)', 'इती + आदि (गुण संधि)', 'इत्य + आदि (अयादि संधि)'],
    distractorsHi: ['इत + यादि (दीर्घ संधि)', 'इती + आदि (गुण संधि)', 'इत्य + आदि (अयादि संधि)'],
    explanation_en: 'In Yan Swara Sandhi (यण संधि), इ/ई followed by a dissimilar vowel (आ) transforms into य् + आ = या: इति + आदि = इत्यादि।',
    explanation_hi: 'यण स्वर संधि के नियमानुसार इ/ई के बाद असमान स्वर (आ) आने पर इ का "य्" हो जाता है: इति + आदि = इत्यादि।',
    formula_en: 'यण संधि: इ/ई + असमान स्वर → य् + स्वर', formula_hi: 'इ + आ = या (यण स्वर संधि)',
    shortcut_en: 'य/व के पहले आधा व्यंजन ("त्य") यण संधि की पहचान है।', shortcut_hi: 'य/व से पूर्व अर्ध व्यंजन ("त्य") = यण संधि।',
    common_mistakes_en: 'Selecting दीर्घ "इती + आदि" or splitting "इत्य + आदि".', common_mistakes_hi: 'इति की जगह "इती" या "इत्य" चुन लेना।',
  });

  push({
    seq: 207, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'sandhi', difficulty: 'medium',
    question_en: 'Select the correct Sandhi-Vichchhed of the word "जगदीश":',
    question_hi: '"जगदीश" शब्द का सही संधि-विच्छेद क्या होगा?',
    correctEn: 'जगत् + ईश (व्यंजन संधि)', correctHi: 'जगत् + ईश (व्यंजन संधि)',
    distractorsEn: ['जग + दीश (दीर्घ संधि)', 'जगत + ईश (स्वर संधि)', 'जगद् + ईश (विसर्ग संधि)'],
    distractorsHi: ['जग + दीश (दीर्घ संधि)', 'जगत + ईश (स्वर संधि)', 'जगद् + ईश (विसर्ग संधि)'],
    explanation_en: 'Under Vyanjan Sandhi (वर्ग के पहले वर्ण का तीसरे में परिवर्तन), त् followed by vowel ई becomes द्, giving जगत् + ईश = जगदीश। Note the halant (त्) is mandatory.',
    explanation_hi: 'व्यंजन संधि में क्, च्, ट्, त्, प् के बाद स्वर आने पर वह अपने वर्ग के तीसरे वर्ण (यहाँ त् → द्) में बदल जाता है। अतः हलंत युक्त "जगत् + ईश" शुद्ध है।',
    formula_en: 'त् + स्वर → द् + स्वर (व्यंजन संधि)', formula_hi: 'त् + ई = दी (व्यंजन संधि)',
    shortcut_en: 'जगत् में हलंत आवश्यक है; बिना हलंत "जगत" अशुद्ध है।', shortcut_hi: 'हलंत "जगत्" व दीर्घ "ईश" की पहचान करें।',
    common_mistakes_en: 'Choosing "जगत + ईश" missing the halant under त।', common_mistakes_hi: 'हलंत चिह्न (त्) न होने वाला विकल्प चुन लेना।',
  });

  push({
    seq: 208, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'sandhi', difficulty: 'hard',
    question_en: 'Identify the correct Sandhi-Vichchhed of "निश्चल":',
    question_hi: '"निश्चल" शब्द का सही संधि-विच्छेद चुनिए:',
    correctEn: 'निः + चल (विसर्ग संधि)', correctHi: 'निः + चल (विसर्ग संधि)',
    distractorsEn: ['निश् + चल (व्यंजन संधि)', 'निस + चल (गुण संधि)', 'नि + श्चल (विसर्ग संधि)'],
    distractorsHi: ['निश् + चल (व्यंजन संधि)', 'निस + चल (गुण संधि)', 'नि + श्चल (विसर्ग संधि)'],
    explanation_en: 'In Visarga Sandhi, when विसर्ग (ः) is followed by च or छ, it converts into श्: निः + चल = निश्चल।',
    explanation_hi: 'विसर्ग संधि के नियमानुसार विसर्ग (ः) के बाद च या छ आने पर विसर्ग का "श्" हो जाता है: निः + चल = निश्चल।',
    formula_en: 'ः + च/छ → श् + च/छ', formula_hi: 'विसर्ग + च/छ = श्च/श्छ',
    shortcut_en: 'श् + च वाले शब्दों (निश्चल, निश्छल) में निः + ... विसर्ग संधि होती है।', shortcut_hi: 'निः + चल = निश्चल (विसर्ग संधि)।',
    common_mistakes_en: 'Picking "निश् + चल" or "निस + चल" instead of विसर्ग "निः".', common_mistakes_hi: 'निः के स्थान पर "निश्" या "निस" लिख देना।',
  });

  push({
    seq: 209, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'sandhi', difficulty: 'hard',
    question_en: 'Identify the Sandhi type and split for the word "पावक":',
    question_hi: '"पावक" शब्द में कौन-सी संधि और सही संधि-विच्छेद है?',
    correctEn: 'पौ + अक (अयादि स्वर संधि)', correctHi: 'पौ + अक (अयादि स्वर संधि)',
    distractorsEn: ['पो + अक (अयादि संधि)', 'पा + वक (दीर्घ संधि)', 'पव + अक (गुण संधि)'],
    distractorsHi: ['पो + अक (अयादि संधि)', 'पा + वक (दीर्घ संधि)', 'पव + अक (गुण संधि)'],
    explanation_en: 'Under Ayadi Swara Sandhi, औ followed by अ transforms into आव् (पो + अन = पवन where ओ→अव्, whereas पौ + अक = पावक where औ→आव्).',
    explanation_hi: 'अयादि स्वर संधि में ओ + अ = अव् (पवन) तथा औ + अ = आव् (पावक) बनता है। अतः पौ + अक = पावक बिल्कुल सही है।',
    formula_en: 'ए→अय् | ऐ→आय् | ओ→अव् | औ→आव्', formula_hi: 'औ + अ = आव् (पौ + अक = पावक)',
    shortcut_en: '"पाव" (आव् ध्वनि) के कारण दो मात्रा वाला "पौ" प्रयुक्त होगा (पवन में "पो")।', shortcut_hi: '"आव्" ध्वनि = औ की मात्रा (पौ + अक)।',
    common_mistakes_en: 'Confusing "पो + अक" (which forms पवक, analogous to पवन) with "पौ + अक".', common_mistakes_hi: '"पो + अन (पवन)" के भ्रम में "पो + अक" चुन लेना।',
  });
}

// समास (4: 210..213)
{
  push({
    seq: 210, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'samas', difficulty: 'medium',
    question_en: 'Identify the Samas (समास) in the Hindi compound word "यथाशक्ति":',
    question_hi: '"यथाशक्ति" शब्द में कौन-सा समास है?',
    correctEn: 'अव्ययीभाव समास', correctHi: 'अव्ययीभाव समास',
    distractorsEn: ['तत्पुरुष समास', 'कर्मधारय समास', 'द्विगु समास'], distractorsHi: ['तत्पुरुष समास', 'कर्मधारय समास', 'द्विगु समास'],
    explanation_en: 'In "यथाशक्ति" (शक्ति के अनुसार), the first term "यथा" is an indeclinable (अव्यय) and predominates over the second noun, classifying it as अव्ययीभाव समास।',
    explanation_hi: '"यथाशक्ति" का समास-विग्रह "शक्ति के अनुसार" है। इसमें प्रथम पद "यथा" अव्यय और प्रधान है, अतः यह अव्ययीभाव समास है।',
    formula_en: 'अव्ययीभाव समास: प्रथम पद अव्यय/उपसर्ग (यथा, प्रति, आ, भर, बे)', formula_hi: 'प्रथम पद अव्यय (यथा, प्रति, भर) = अव्ययीभाव समास',
    shortcut_en: 'यथा, प्रति, आ, बे आदि से शुरू होने वाले पद अव्ययीभाव समास होते हैं।', shortcut_hi: '"यथा" उपसर्ग/अव्यय से तुरंत अव्ययीभाव समास पहचानें।',
    common_mistakes_en: 'Misclassifying "यथाशक्ति" as तत्पुरुष because the expansion uses "के अनुसार".', common_mistakes_hi: '"के अनुसार" देखकर तत्पुरुष समास समझ लेना।',
  });

  push({
    seq: 211, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'samas', difficulty: 'medium',
    question_en: 'Which Samas is present in "नीलकमल" (नीला है जो कमल)?',
    question_hi: '"नीलकमल" शब्द में कौन-सा समास प्रयुक्त हुआ है?',
    correctEn: 'कर्मधारय समास', correctHi: 'कर्मधारय समास',
    distractorsEn: ['द्वंद्व समास', 'अव्ययीभाव समास', 'द्विगु समास'], distractorsHi: ['द्वंद्व समास', 'अव्ययीभाव समास', 'द्विगु समास'],
    explanation_en: 'In "नीलकमल", the first term "नील" (विशेषण / adjective) describes the second term "कमल" (विशेष्य / noun) — "नीला है जो कमल" — characteristic of कर्मधारय समास।',
    explanation_hi: 'जहाँ प्रथम पद विशेषण (नील) और द्वितीय पद विशेष्य (कमल) हो तथा विग्रह "है जो" या "के समान" आए, वहाँ कर्मधारय समास होता है।',
    formula_en: 'कर्मधारय समास: विशेषण-विशेष्य अथवा उपमान-उपमेय संबंध', formula_hi: 'विशेषण + विशेष्य = कर्मधारय समास',
    shortcut_en: 'नीला (गुण) + कमल (संज्ञा) ⇒ कर्मधारय।', shortcut_hi: 'विशेषण + संज्ञा संबंध = कर्मधारय समास।',
    common_mistakes_en: 'Confusing "नीलकमल" with बहुव्रीहि (which applies when referring to a specific third deity like नीलकंठ = शिव).', common_mistakes_hi: '"नीलकंठ" समझकर बहुव्रीहि समास चुन लेना।',
  });

  push({
    seq: 212, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'samas', difficulty: 'medium',
    question_en: 'Identify the Samas in "चक्रपाणि" (चक्र है हाथ में जिनके अर्थात् विष्णु):',
    question_hi: '"चक्रपाणि" शब्द किस समास का उदाहरण है?',
    correctEn: 'बहुव्रीहि समास', correctHi: 'बहुव्रीहि समास',
    distractorsEn: ['द्विगु समास', 'तत्पुरुष समास', 'द्वंद्व समास'], distractorsHi: ['द्विगु समास', 'तत्पुरुष समास', 'द्वंद्व समास'],
    explanation_en: '"चक्रपाणि" means one holding the Sudarshana Chakra in hand — referring to a distinct third person (Lord Vishnu), which is the hallmark of बहुव्रीहि समास।',
    explanation_hi: 'जब दोनों पद मिलकर किसी तीसरे विशेष अर्थ (यहाँ "चक्र है पाणि/हाथ में जिनके" अर्थात् भगवान विष्णु) की ओर संकेत करें, तो वहाँ बहुव्रीहि समास होता है।',
    formula_en: 'बहुव्रीहि समास: दोनों पद गौण, तीसरा अन्य पद प्रधान', formula_hi: 'तीसरे विशेष अर्थ का बोध = बहुव्रीहि समास',
    shortcut_en: 'चक्रपाणि → भगवान विष्णु (तीसरा अर्थ) = बहुव्रीहि।', shortcut_hi: 'विशिष्ट तीसरा अर्थ (विष्णु) = बहुव्रीहि समास।',
    common_mistakes_en: 'Labeling it तत्पुरुष based solely on "हाथ में".', common_mistakes_hi: '"हाथ में" देखकर अधिकरण तत्पुरुष मान लेना।',
  });

  push({
    seq: 213, subjectPool: 'hindi', topic: 'sandhi_samas', subtopic: 'samas', difficulty: 'easy',
    question_en: 'Select the correct Samas classification for "त्रिफला" (तीन फलों का समाहार):',
    question_hi: '"त्रिफला" (तीन फलों का समाहार) शब्द में कौन-सा समास है?',
    correctEn: 'द्विगु समास', correctHi: 'द्विगु समास',
    distractorsEn: ['द्वंद्व समास', 'अव्ययीभाव समास', 'कर्मधारय समास'], distractorsHi: ['द्वंद्व समास', 'अव्ययीभाव समास', 'कर्मधारय समास'],
    explanation_en: 'In "त्रिफला", the first term "त्रि" (तीन) is a numeral indicating a group/collection ("तीन फलों का समाहार"), which defines द्विगु समास।',
    explanation_hi: 'जिस समास का पूर्वपद संख्यावाचक विशेषण हो और समस्तपद किसी समूह या समाहार का बोध कराए (जैसे त्रिफला, चौराहा), वह द्विगु समास होता है।',
    formula_en: 'द्विगु समास: प्रथम पद संख्यावाची + समूह/समाहार बोध', formula_hi: 'प्रथम पद संख्यावाची = द्विगु समास',
    shortcut_en: '"त्रि" (3) संख्यावाची होने से द्विगु समास है।', shortcut_hi: 'संख्यावाची पूर्वपद ("त्रि") = द्विगु।',
    common_mistakes_en: 'Confusing द्विगु (numbers/group) with द्वंद्व (both equal joined by "और", e.g., माता-पिता).', common_mistakes_hi: 'द्विगु और द्वंद्व समास के नाम आपस में बदल देना।',
  });
}

// पर्यायवाची (4: 214..217)
{
  push({
    seq: 214, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'paryayvachi', difficulty: 'medium',
    question_en: 'Which option does NOT denote a synonym (पर्यायवाची) of the Hindi word "कमल" (Lotus)?',
    question_hi: 'निम्नलिखित में से कौन-सा शब्द "कमल" का पर्यायवाची नहीं है?',
    correctEn: 'वारिद', correctHi: 'वारिद',
    distractorsEn: ['पंकज', 'सरोज', 'राजीव'], distractorsHi: ['पंकज', 'सरोज', 'राजीव'],
    explanation_en: 'पंकज, सरोज और राजीव "कमल" के पर्यायवाची हैं (पंक + ज = कीचड़ में जन्मा), जबकि "वारिद" (वारि + द = जल देने वाला) "बादल" का पर्यायवाची है।',
    explanation_hi: 'पंकज, सरोज व राजीव कमल के पर्यायवाची हैं; "वारिद" (वारि देने वाला अर्थात् बादल) कमल का नहीं बल्कि बादल का पर्यायवाची है।',
    formula_en: 'जल शब्द + ज = कमल (जलज, वारिज); जल + द = बादल (जलद, वारिद); जल + धि = समुद्र', formula_hi: '+ज = कमल; +द = बादल; +धि = समुद्र',
    shortcut_en: 'अंत में "द" (देने वाला) बादल का संकेत है ("वारिद")।', shortcut_hi: 'अंतिम अक्षर "द" (वारिद = बादल) से पहचानें।',
    common_mistakes_en: 'Confusing "वारिज" (कमल) with "वारिद" (बादल).', common_mistakes_hi: 'वारिज और वारिद को एक ही मान लेना।',
  });

  push({
    seq: 215, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'paryayvachi', difficulty: 'medium',
    question_en: 'Identify the correct synonym (पर्यायवाची) group for "विद्युत / बिजली":',
    question_hi: 'निम्नलिखित में से कौन-सा शब्द समूह "बिजली" का सही पर्यायवाची है?',
    correctEn: 'दामिनी, चपला, तड़ित', correctHi: 'दामिनी, चपला, तड़ित',
    distractorsEn: ['तटिनी, सरिता, तरंगिणी', 'शशि, मयंक, राकेश', 'विभावरी, रजनी, यामिनी'],
    distractorsHi: ['तटिनी, सरिता, तरंगिणी', 'शशि, मयंक, राकेश', 'विभावरी, रजनी, यामिनी'],
    explanation_en: 'दामिनी, चपला, तड़ित व चंचला "बिजली" (विद्युत) के पर्यायवाची हैं। तटिनी/सरिता नदी के, शशि/मयंक चंद्रमा के तथा विभावरी/रजनी रात्रि के पर्यायवाची हैं।',
    explanation_hi: 'दामिनी, चपला और तड़ित बिजली के पर्यायवाची हैं। शेष विकल्प क्रमशः नदी, चंद्रमा व रात्रि के हैं।',
    formula_en: 'बिजली = दामिनी, चपला, तड़ित, सौदामिनी, क्षणप्रभा', formula_hi: 'दामिनी / चपला / तड़ित = बिजली',
    shortcut_en: 'क्षणप्रभा / चपला / दामिनी = बिजली।', shortcut_hi: 'दामिनी व तड़ित = बिजली।',
    common_mistakes_en: 'Confusing "तटिनी" (नदी) with "तड़ित" (बिजली).', common_mistakes_hi: '"तटिनी" (नदी) और "तड़ित" (बिजली) में भ्रम होना।',
  });

  push({
    seq: 216, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'paryayvachi', difficulty: 'hard',
    question_en: 'Which of the following is a valid synonym (पर्यायवाची) of "अश्व" (Horse)?',
    question_hi: 'निम्नलिखित में से कौन-सा शब्द "अश्व" का सही पर्यायवाची है?',
    correctEn: 'तुरंग', correctHi: 'तुरंग',
    distractorsEn: ['कुंजर', 'केसरी', 'विहग'], distractorsHi: ['कुंजर', 'केसरी', 'विहग'],
    explanation_en: 'तुरंग, हय, बाजि और घोटक "अश्व" (घोड़ा) के पर्यायवाची हैं। कुंजर हाथी का, केसरी सिंह का तथा विहग पक्षी का पर्यायवाची है।',
    explanation_hi: 'तुरंग (तथा हय, घोटक, सेंधव) अश्व के पर्यायवाची हैं। कुंजर = हाथी, केसरी = शेर तथा विहग = पक्षी।',
    formula_en: 'अश्व = तुरंग, हय, बाजि, घोटक; तरंग = लहर', formula_hi: 'तुरंग = घोड़ा; तरंग = लहर',
    shortcut_en: 'तुरंग (घोड़ा); कुंजर (हाथी); केसरी (सिंह)।', shortcut_hi: 'तुरंग = अश्व।',
    common_mistakes_en: 'Confusing "कुंजर" (हाथी) or "तरंग" (लहर) with "तुरंग".', common_mistakes_hi: '"कुंजर" को घोड़े का पर्यायवाची मान लेना।',
  });

  push({
    seq: 217, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'paryayvachi', difficulty: 'medium',
    question_en: 'Select the synonym set matching "अग्नि" (Fire):',
    question_hi: 'निम्नलिखित में से किस विकल्प में "अग्नि" के पर्यायवाची शब्द हैं?',
    correctEn: 'पावक, अनल, कृशानु', correctHi: 'पावक, अनल, कृशानु',
    distractorsEn: ['अनिल, समीर, मारुत', 'सविता, अर्क, अंशुमाली', 'अमिय, पीयूष, सुधा'],
    distractorsHi: ['अनिल, समीर, मारुत', 'सविता, अर्क, अंशुमाली', 'अमिय, पीयूष, सुधा'],
    explanation_en: 'पावक, अनल, कृशानु व हुताशन "अग्नि" के पर्यायवाची हैं। "अनिल" हवा/वायु का, "सविता" सूर्य का तथा "अमिय/पीयूष" अमृत के पर्यायवाची हैं।',
    explanation_hi: 'पावक, अनल व कृशानु अग्नि के पर्यायवाची हैं; ध्यान रहे "अनिल" वायु का पर्यायवाची है।',
    formula_en: 'अनल = आग; अनिल = हवा (महत्वपूर्ण शब्द-युग्म)', formula_hi: 'अनल = अग्नि; अनिल = वायु',
    shortcut_en: 'अनल (आग) बनाम अनिल (हवा) का अंतर पक्का रखें।', shortcut_hi: 'अनल/पावक/कृशानु = अग्नि।',
    common_mistakes_en: 'Confusing "अनिल" (वायु) with "अनल" (अग्नि).', common_mistakes_hi: 'अनल और अनिल के सूक्ष्म अंतर को न देखना।',
  });
}

// विलोम शब्द (4: 218..221)
{
  push({
    seq: 218, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'vilom', difficulty: 'hard',
    question_en: 'Choose the exact antonym (विलोम शब्द) of the Hindi word "आविर्भाव":',
    question_hi: '"आविर्भाव" शब्द का सही विलोम शब्द चुनिए:',
    correctEn: 'तिरोभाव', correctHi: 'तिरोभाव',
    distractorsEn: ['प्रादुर्भाव', 'उद्भव', 'अनुभाव'], distractorsHi: ['प्रादुर्भाव', 'उद्भव', 'अनुभाव'],
    explanation_en: '"आविर्भाव" का अर्थ प्रकट होना या उत्पन्न होना है (प्रादुर्भाव व उद्भव इसके समानार्थी हैं), अतः इसका ठीक विलोम "तिरोभाव" (अदृश्य/लुप्त होना) है।',
    explanation_hi: 'आविर्भाव (प्रकट होना) का सटीक विलोम तिरोभाव (विलीन या अदृश्य होना) होता है; प्रादुर्भाव इसका समानार्थी है।',
    formula_en: 'आविर्भाव ↔ तिरोभाव', formula_hi: 'आविर्भाव ↔ तिरोभाव',
    shortcut_en: 'प्रादुर्भाव समानार्थी है; तिरोभाव विलोम है।', shortcut_hi: 'आविर्भाव का विलोम = तिरोभाव।',
    common_mistakes_en: 'Selecting "प्रादुर्भाव" (which is actually a synonym).', common_mistakes_hi: 'समानार्थी शब्द प्रादुर्भाव को विलोम समझ लेना।',
  });

  push({
    seq: 219, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'vilom', difficulty: 'medium',
    question_en: 'Select the accurate antonym (विलोम) of "स्थावर":',
    question_hi: '"स्थावर" शब्द का उपयुक्त विलोम शब्द क्या है?',
    correctEn: 'जंगम', correctHi: 'जंगम',
    distractorsEn: ['स्थिर', 'अचल', 'चंचल'], distractorsHi: ['स्थिर', 'अचल', 'चंचल'],
    explanation_en: '"स्थावर" का अर्थ एक स्थान पर स्थिर रहने वाला है (जैसे अचल), जिसका मानक विलोम "जंगम" (जो चल-फिर सके) है। (चंचल का विलोम गंभीर/स्थिर होता है।)',
    explanation_hi: 'स्थावर (स्थिर संपत्ति/पदार्थ) का मानक विलोम "जंगम" (चलायमान) होता है। "स्थिर" व "चंचल" जोड़ा अलग है।',
    formula_en: 'स्थावर ↔ जंगम | स्थिर ↔ चंचल', formula_hi: 'स्थावर ↔ जंगम',
    shortcut_en: 'तत्सम विलोम जोड़ा: स्थावर ↔ जंगम।', shortcut_hi: 'स्थावर का ठीक विलोम जंगम है।',
    common_mistakes_en: 'Picking "चंचल" instead of the standard lexical pair "जंगम".', common_mistakes_hi: '"चंचल" चुन लेना जबकि मानक विलोम "जंगम" है।',
  });

  push({
    seq: 220, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'vilom', difficulty: 'medium',
    question_en: 'Choose the correct antonym (विलोम शब्द) for "कृत्रिम":',
    question_hi: '"कृत्रिम" शब्द का सटीक विलोम शब्द चुनिए:',
    correctEn: 'नैसर्गिक', correctHi: 'नैसर्गिक',
    distractorsEn: ['बनावटी', 'नकली', 'मानवकृत'], distractorsHi: ['बनावटी', 'नकली', 'मानवकृत'],
    explanation_en: '"कृत्रिम" (बनावटी/मानव-निर्मित) का तत्सम विलोम "नैसर्गिक" या "प्राकृतिक" होता है। बनावटी और नकली इसके समानार्थी हैं।',
    explanation_hi: 'कृत्रिम का अर्थ बनावटी है और इसका शुद्ध विलोम "नैसर्गिक" (प्राकृतिक/स्वाभाविक) होता है।',
    formula_en: 'कृत्रिम ↔ नैसर्गिक / प्राकृतिक', formula_hi: 'कृत्रिम ↔ नैसर्गिक',
    shortcut_en: 'नैसर्गिक = प्राकृतिक।', shortcut_hi: 'कृत्रिम = बनावटी; नैसर्गिक = प्राकृतिक।',
    common_mistakes_en: 'Not recognizing "नैसर्गिक" means natural.', common_mistakes_hi: '"नैसर्गिक" का अर्थ न समझ पाने से त्रुटि।',
  });

  push({
    seq: 221, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'vilom', difficulty: 'easy',
    question_en: 'Identify the antonym (विलोम) of "उत्कर्ष":',
    question_hi: '"उत्कर्ष" शब्द का विलोम शब्द क्या होगा?',
    correctEn: 'अपकर्ष', correctHi: 'अपकर्ष',
    distractorsEn: ['प्रगति', 'उन्नति', 'निष्कर्ष'], distractorsHi: ['प्रगति', 'उन्नति', 'निष्कर्ष'],
    explanation_en: 'उत्कर्ष (उन्नति/ऊपर उठना) का विलोम उपसर्ग "अप-" से निर्मित "अपकर्ष" (अवनति/पतन) होता है।',
    explanation_hi: 'उत्कर्ष (ऊपर की ओर बढ़ना) का ठीक विलोम "अपकर्ष" (पतन/नीचे गिरना) होता है। "निष्कर्ष" का अर्थ परिणाम है।',
    formula_en: 'उत्कर्ष ↔ अपकर्ष | अनुराग ↔ विराग', formula_hi: 'उत्कर्ष ↔ अपकर्ष',
    shortcut_en: 'उत् (ऊपर) ↔ अप (नीचे) ⇒ अपकर्ष।', shortcut_hi: 'उत्कर्ष का विलोम अपकर्ष।',
    common_mistakes_en: 'Confusing sound-alike "निष्कर्ष" (conclusion) with "अपकर्ष" (decline).', common_mistakes_hi: 'ध्वनि-साम्य के कारण "निष्कर्ष" चुन लेना।',
  });
}

// उपसर्ग एवं प्रत्यय (4: 222..225)
{
  push({
    seq: 222, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'upsarg_pratyay', difficulty: 'medium',
    question_en: 'Identify the prefix (उपसर्ग) used in the Hindi word "अध्यक्ष":',
    question_hi: '"अध्यक्ष" शब्द में कौन-सा उपसर्ग निहित है?',
    correctEn: 'अधि', correctHi: 'अधि',
    distractorsEn: ['अध', 'अ', 'अध्य'], distractorsHi: ['अध', 'अ', 'अध्य'],
    explanation_en: 'यण संधि द्वारा "अधि + अक्ष" मिलकर "अध्यक्ष" बनता है, अतः इसमें मूल उपसर्ग "अधि" है।',
    explanation_hi: '"अध्यक्ष" का संधि-विच्छेद "अधि + अक्ष" होता है। अतः इसमें "अधि" उपसर्ग का प्रयोग हुआ है।',
    formula_en: 'अधि + अक्ष = अध्यक्ष; अति + अधिक = अत्यधिक', formula_hi: 'उपसर्ग = अधि (अधि + अक्ष)',
    shortcut_en: 'य/व से पहले आधे वर्ण पर इ/उ की मात्रा लगाएँ: ध्य → धि ⇒ अधि।', shortcut_hi: 'अधि + अक्ष = अध्यक्ष।',
    common_mistakes_en: 'Writing non-existent prefixes "अध्य" or "अध" without splitting Yan Sandhi.', common_mistakes_hi: 'यण संधि तोड़े बिना सीधे "अध" या "अध्य" मान लेना।',
  });

  push({
    seq: 223, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'upsarg_pratyay', difficulty: 'medium',
    question_en: 'Identify the root word and suffix (मूल शब्द + प्रत्यय) in "सामाजिक":',
    question_hi: '"सामाजिक" शब्द में कौन-सा मूल शब्द और प्रत्यय प्रयुक्त हुआ है?',
    correctEn: 'समाज + इक', correctHi: 'समाज + इक',
    distractorsEn: ['सामाज + इक', 'समाज + क', 'सम + आजिक'], distractorsHi: ['सामाज + इक', 'समाज + क', 'सम + आजिक'],
    explanation_en: 'प्रत्यय "इक" जुड़ने पर मूल शब्द के प्रथम स्वर में वृद्धि होती है (अ → आ, इ → ऐ, उ → औ): समाज + इक = सामाजिक।',
    explanation_hi: 'संस्कृत-तत्सम "इक" प्रत्यय लगने से आदि स्वर दीर्घ/वृद्धि हो जाता है: समाज + इक = सामाजिक (इसी प्रकार नीति+इक = नैतिक)।',
    formula_en: 'मूल शब्द + इक ⇒ आदि स्वर (अ→आ, इ→ऐ, उ→औ)', formula_hi: 'समाज + इक = सामाजिक',
    shortcut_en: 'सार्थक मूल शब्द "समाज" होता है ("सामाज" नहीं)।', shortcut_hi: 'सार्थक मूल शब्द = समाज; प्रत्यय = इक।',
    common_mistakes_en: 'Choosing non-word "सामाज + इक".', common_mistakes_hi: 'आदि वृद्धि के नियम को अनदेखा कर "सामाज" चुन लेना।',
  });

  push({
    seq: 224, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'upsarg_pratyay', difficulty: 'medium',
    question_en: 'Identify the suffix (प्रत्यय) in the Hindi noun "लिखावट":',
    question_hi: '"लिखावट" शब्द में कौन-सा कृत् प्रत्यय लगा है?',
    correctEn: 'आवट', correctHi: 'आवट',
    distractorsEn: ['वट', 'हट', 'आहट'], distractorsHi: ['वट', 'हट', 'आहट'],
    explanation_en: 'धातु "लिख" में "आवट" प्रत्यय जुड़ने से "लिखावट" (भाववाचक संज्ञा) बनता है: लिख् + आवट = लिखावट (तथा सजावट, बनावट)।',
    explanation_hi: '"लिख" क्रिया धातु के साथ "आवट" कृत् प्रत्यय जोड़कर भाववाचक संज्ञा "लिखावट" बनती है।',
    formula_en: 'लिख + आवट = लिखावट; घबरा + आहट = घबराहट', formula_hi: 'लिख + आवट = लिखावट',
    shortcut_en: 'लिख में आ की मात्रा प्रत्यय "आवट" से आती है, न कि केवल "वट"।', shortcut_hi: 'लिख + आवट ⇒ आवट प्रत्यय।',
    common_mistakes_en: 'Picking "वट" (which leaves invalid root "लिखा").', common_mistakes_hi: 'मूल धातु "लिख" के स्थान पर "वट" अलग कर देना।',
  });

  push({
    seq: 225, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'upsarg_pratyay', difficulty: 'hard',
    question_en: 'Identify the word that does NOT contain the prefix "अति":',
    question_hi: 'निम्नलिखित में से किस शब्द में "अति" उपसर्ग का प्रयोग नहीं हुआ है?',
    correctEn: 'अतिथि', correctHi: 'अतिथि',
    distractorsEn: ['अत्यंत', 'अत्याचार', 'अतिरिक्त'], distractorsHi: ['अत्यंत', 'अत्याचार', 'अतिरिक्त'],
    explanation_en: '"अत्यंत" (अति + अंत), "अत्याचार" (अति + आचार) व "अतिरिक्त" (अति + रिक्त) में "अति" उपसर्ग है; किंतु "अतिथि" में "अ" उपसर्ग + "तिथि" (जिसके आने की कोई तिथि न हो) मूल शब्द है।',
    explanation_hi: '"अत्यंत" (अति+अंत), "अत्याचार" (अति+आचार) व "अतिरिक्त" (अति+रिक्त) में "अति" उपसर्ग है, जबकि "अतिथि" = अ (नहीं) + तिथि (तारीख) से बना है।',
    formula_en: 'अ + तिथि = अतिथि (उपसर्ग "अ"); अति + अंत = अत्यंत (उपसर्ग "अति")', formula_hi: 'अतिथि = अ + तिथि (उपसर्ग: अ)',
    shortcut_en: '"अतिथि" = बिना तिथि के आने वाला ⇒ उपसर्ग "अ"।', shortcut_hi: 'अ + तिथि = अतिथि ("अ" उपसर्ग)।',
    common_mistakes_en: 'Seeing visual prefix letters "अति-" inside अतिथि without splitting meaningful root.', common_mistakes_hi: 'शुरू में "अति" अक्षर देखकर इसे अति उपसर्ग मान लेना।',
  });
}

// मुहावरे (4: 226..229)
{
  push({
    seq: 226, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'muhavare', difficulty: 'medium',
    question_en: 'Select the accurate idiomatic meaning of "गागर में सागर भरना":',
    question_hi: '"गागर में सागर भरना" मुहावरे का सही अर्थ क्या है?',
    correctEn: 'थोड़े शब्दों में बहुत गहरी और विस्तृत बात कह देना',
    correctHi: 'थोड़े शब्दों में बहुत गहरी और विस्तृत बात कह देना',
    distractorsEn: [
      'बड़े लक्ष्य के लिए अल्प साधन जुटाना',
      'व्यर्थ के कार्यों में अत्यधिक समय नष्ट करना',
      'असंभव दिखने वाला शारीरिक श्रम करना',
    ],
    distractorsHi: [
      'बड़े लक्ष्य के लिए अल्प साधन जुटाना',
      'व्यर्थ के कार्यों में अत्यधिक समय नष्ट करना',
      'असंभव दिखने वाला शारीरिक श्रम करना',
    ],
    explanation_en: 'बिहारी के दोहों के संदर्भ में प्रसिद्ध "गागर में सागर भरना" मुहावरे का अर्थ सीमित शब्दों में विशाल या गूढ़ भाव व्यक्त कर देना है।',
    explanation_hi: '"गागर में सागर भरना" का अर्थ संक्षेप में (थोड़े शब्दों में) बहुत अधिक या गंभीर अर्थ प्रकट करना होता है।',
    formula_en: 'संक्षिप्त रूप में गहन भाव = गागर में सागर भरना', formula_hi: 'अल्प शब्दों में विस्तृत भाव',
    shortcut_en: 'बिहारी सतसई के दोहों हेतु प्रयुक्त प्रसिद्ध उक्ति।', shortcut_hi: 'संक्षेप में बड़ी बात कहना।',
    common_mistakes_en: 'Interpreting physically as collecting water or doing impossible tasks.', common_mistakes_hi: 'शाब्दिक "असंभव काम करना" अर्थ चुन लेना।',
  });

  push({
    seq: 227, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'muhavare', difficulty: 'medium',
    question_en: 'Choose the exact meaning of the Hindi idiom "आँखें बिछाना":',
    question_hi: '"आँखें बिछाना" मुहावरे का सटीक अर्थ चुनिए:',
    correctEn: 'प्रेम व आदर सहित प्रतीक्षा या स्वागत करना', correctHi: 'प्रेम व आदर सहित प्रतीक्षा या स्वागत करना',
    distractorsEn: ['किसी पर लगातार क्रोध भरी नजर रखना', 'अत्यंत थक कर गहरी नींद सो जाना', 'सब कुछ देखते हुए भी अनजान बनना'],
    distractorsHi: ['किसी पर लगातार क्रोध भरी नजर रखना', 'अत्यंत थक कर गहरी नींद सो जाना', 'सब कुछ देखते हुए भी अनजान बनना'],
    explanation_en: '"आँखें बिछाना" (या पलकें बिछाना) मुहावरे का अर्थ किसी प्रिय अतिथि की अत्यंत सम्मान व प्रेमपूर्वक प्रतीक्षा या स्वागत करना है।',
    explanation_hi: 'किसी का आदर-सत्कार या अत्यंत उत्सुकता व प्रेम से इंतजार करने को "आँखें बिछाना" कहते हैं।',
    formula_en: 'आँखें बिछाना = आदरपूर्वक प्रतीक्षा/स्वागत; आँखें चुराना = कतराना', formula_hi: 'आँखें बिछाना = सत्कारपूर्ण प्रतीक्षा',
    shortcut_en: 'पलक-पाँवड़े बिछाना / आँखें बिछाना = हार्दिक स्वागत व प्रतीक्षा।', shortcut_hi: 'सम्मान सहित प्रतीक्षा।',
    common_mistakes_en: 'Confusing with "आँखें दिखाना" (डराना/क्रोध करना) or "आँखें फेरना".', common_mistakes_hi: '"आँखें दिखाना" (क्रोध) से भ्रमित होना।',
  });

  push({
    seq: 228, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'muhavare', difficulty: 'medium',
    question_en: 'What is the meaning of the Hindi idiom "काठ का उल्लू होना"?',
    question_hi: '"काठ का उल्लू होना" मुहावरे का सही अर्थ क्या है?',
    correctEn: 'बिल्कुल मूर्ख या बुद्धिहीन होना', correctHi: 'बिल्कुल मूर्ख या बुद्धिहीन होना',
    distractorsEn: ['रात्रि में अत्यधिक सक्रिय व चतुर रहना', 'अचल और अत्यंत धैर्यवान होना', 'लकड़ी की उत्कृष्ट नक्काशी करना'],
    distractorsHi: ['रात्रि में अत्यधिक सक्रिय व चतुर रहना', 'अचल और अत्यंत धैर्यवान होना', 'लकड़ी की उत्कृष्ट नक्काशी करना'],
    explanation_en: '"काठ का उल्लू" मुहावरे का अर्थ एकदम निर्बुद्धि या नितांत मूर्ख व्यक्ति से है (जड़-मूर्ख)।',
    explanation_hi: 'अति मूर्ख या कुछ भी न समझने वाले जड़ व्यक्ति के लिए "काठ का उल्लू" मुहावरा प्रयुक्त होता है।',
    formula_en: 'काठ का उल्लू = महामूर्ख', formula_hi: 'काठ का उल्लू = अत्यंत मूर्ख',
    shortcut_en: 'काठ (निर्जीव लकड़ी) + उल्लू = जड़ मूर्ख।', shortcut_hi: 'मूर्ख होना।',
    common_mistakes_en: 'Assuming "उल्लू" relates positively to nocturnal cleverness.', common_mistakes_hi: 'धैर्यवान या चतुर अर्थ समझ लेना।',
  });

  push({
    seq: 229, subjectPool: 'hindi', topic: 'shabdavali', subtopic: 'muhavare', difficulty: 'hard',
    question_en: 'Identify the right Hindi idiom meaning "कठोर परिश्रम के बाद अत्यंत कम लाभ मिलना":',
    question_hi: '"कठोर परिश्रम करने पर बहुत तुच्छ/कम परिणाम प्राप्त होना" के लिए उपयुक्त लोकोक्ति कौन-सी है?',
    correctEn: 'खोदा पहाड़ निकली चुहिया', correctHi: 'खोदा पहाड़ निकली चुहिया',
    distractorsEn: ['नाच न जाने आँगन टेढ़ा', 'ऊँची दुकान फीका पकवान', 'अंधों में काना राजा'],
    distractorsHi: ['नाच न जाने आँगन टेढ़ा', 'ऊँची दुकान फीका पकवान', 'अंधों में काना राजा'],
    explanation_en: '"खोदा पहाड़ निकली चुहिया" का अर्थ अधिक मेहनत के बाद बहुत छोटा फल मिलना है। (ऊँची दुकान फीका पकवान = केवल दिखावा अधिक होना; नाच न जाने आँगन टेढ़ा = अपनी कमी छिपाने को दूसरों में दोष निकालना।)',
    explanation_hi: 'पहाड़ खोदने जितना परिश्रम करने पर चुहिया जैसा छोटा फल मिलना = अधिक श्रम पर अल्प लाभ।',
    formula_en: 'खोदा पहाड़ निकली चुहिया = अधिक परिश्रम, कम फल', formula_hi: 'खोदा पहाड़ निकली चुहिया = अधिक श्रम, अल्प फल',
    shortcut_en: 'परिश्रम बनाम परिणाम तुलना वाली लोकोक्ति चुनें।', shortcut_hi: 'पहाड़ खोदना बनाम चुहिया निकलना।',
    common_mistakes_en: 'Confusing with "ऊँची दुकान फीका पकवान" (which concerns hollow reputation/show-off).', common_mistakes_hi: '"ऊँची दुकान फीका पकवान" से भ्रमित होना।',
  });
}

// वाक्य एवं वर्तनी शुद्धि (3: 230..232)
{
  push({
    seq: 230, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'vakya_shuddhi', difficulty: 'medium',
    question_en: 'Identify the word with accurate standard Hindi spelling (शुद्ध वर्तनी):',
    question_hi: 'निम्नलिखित विकल्पों में से शुद्ध वर्तनी वाला शब्द चुनिए:',
    correctEn: 'कवयित्री', correctHi: 'कवयित्री',
    distractorsEn: ['कवियत्री', 'कवयत्री', 'कवियित्री'], distractorsHi: ['कवियत्री', 'कवयत्री', 'कवियित्री'],
    explanation_en: '"कवि" का स्त्रीलिंग रूप शुद्ध वर्तनी में "कवयित्री" लिखा जाता है — "क-व-यि-त्री" (न कि कवियत्री या कवयत्री)।',
    explanation_hi: '"कवयित्री" शुद्ध वर्तनी है। इसमें "व" पर कोई मात्रा नहीं लगती तथा "य" पर ह्रस्व इ की मात्रा (यि) और अंत में दीर्घ "त्री" लगती है।',
    formula_en: 'क + व + यि + त्री = कवयित्री', formula_hi: 'कवयित्री (व पर मात्रा नहीं; य पर इ की मात्रा)',
    shortcut_en: 'ध्यान रखें: "कव-" बिना मात्रा का रहता है ⇒ कवयित्री।', shortcut_hi: 'कव-यि-त्री रूप स्मरण रखें।',
    common_mistakes_en: 'Misspelling as "कवियत्री" following masculine "कवि".', common_mistakes_hi: '"कवि" देखकर "कवियत्री" लिखने की सबसे सामान्य भूल।',
  });

  push({
    seq: 231, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'vakya_shuddhi', difficulty: 'medium',
    question_en: 'Choose the option with pure standard Hindi spelling (शुद्ध वर्तनी) for "उज्ज्वल":',
    question_hi: 'निम्न में से शुद्ध वर्तनी वाला शब्द पहचानिए:',
    correctEn: 'उज्ज्वल', correctHi: 'उज्ज्वल',
    distractorsEn: ['उज्वल', 'उज्जवल', 'उजज्वल'], distractorsHi: ['उज्वल', 'उज्जवल', 'उजज्वल'],
    explanation_en: 'संधि "उत् + ज्वल" से व्यंजन संधि द्वारा त् का ज् होने से दोनों ज आधे रहते हैं: उ + ज् + ज् + व + ल = उज्ज्वल।',
    explanation_hi: 'उत् + ज्वल = उज्ज्वल में दोनों "ज" आधे (अर्ध ज्) होते हैं, क्योंकि "ज्वल" में पहला ज स्वयं आधा है और उत् का त् भी आधे ज् में बदलता है।',
    formula_en: 'उत् + ज्वल = उज्ज्वल (दो आधे ज्)', formula_hi: 'उत् + ज्वल = उज्ज्वल (दो अर्ध ज्)',
    shortcut_en: '"उज्ज्वल" में दोनों ज आधे और व पूरा होता है।', shortcut_hi: 'दोनों ज आधे ⇒ उज्ज्वल।',
    common_mistakes_en: 'Writing second ज full as "उज्जवल".', common_mistakes_hi: 'दूसरे ज को पूरा लिखकर "उज्जवल" चुन लेना।',
  });

  push({
    seq: 232, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'vakya_shuddhi', difficulty: 'medium',
    question_en: 'Select the grammatically accurate Hindi sentence (शुद्ध वाक्य):',
    question_hi: 'निम्नलिखित में से व्याकरणिक दृष्टि से शुद्ध वाक्य चुनिए:',
    correctEn: 'गीतों की एक पुस्तक ला दीजिए।', correctHi: 'गीतों की एक पुस्तक ला दीजिए।',
    distractorsEn: [
      'एक गीतों की पुस्तक ला दीजिए।',
      'कृपया आज का अवकाश देने की कृपा करें।',
      'अनेकों लोगों ने इस समारोह में भाग लिया।',
    ],
    distractorsHi: [
      'एक गीतों की पुस्तक ला दीजिए।',
      'कृपया आज का अवकाश देने की कृपा करें।',
      'अनेकों लोगों ने इस समारोह में भाग लिया।',
    ],
    explanation_en: '"गीतों की एक पुस्तक ला दीजिए" क्रम व संख्या की दृष्टि से पूर्णतः शुद्ध है। "एक गीतों की..." पदक्रम दोष है; "कृपया... कृपा करें" पुनरुक्ति दोष है; तथा "अनेक" स्वयं बहुवचन है ("अनेकों" अशुद्ध है)।',
    explanation_hi: 'विकल्पों में "गीतों की एक पुस्तक ला दीजिए" शुद्ध है। "अनेकों" शब्द अशुद्ध है ("अनेक" अपने आप में बहुवचन है), "कृपया... कृपा" में पुनरुक्ति दोष है, व "एक" विशेषण "पुस्तक" के पहले आना चाहिए।',
    formula_en: 'पुनरुक्ति व अशुद्ध बहुवचन ("अनेकों" → "अनेक") से बचें।', formula_hi: 'शुद्ध बहुवचन: अनेक; शुद्ध पदक्रम: गीतों की एक पुस्तक',
    shortcut_en: '"अनेकों" व दोहरी "कृपा" देखते ही काटें।', shortcut_hi: 'दोष-रहित वाक्य = गीतों की एक पुस्तक ला दीजिए।',
    common_mistakes_en: 'Accepting colloquial "अनेकों लोगों ने" in formal grammar.', common_mistakes_hi: 'बोलचाल में प्रचलित "अनेकों" को शुद्ध मान लेना।',
  });
}

// व्याकरण: रस, अलंकार, कारक (3: 233..235)
{
  push({
    seq: 233, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'vyakaran', difficulty: 'medium',
    question_en: 'Identify the Karaka (कारक) in the sentence "पेड़ से पत्ता गिरा":',
    question_hi: '"पेड़ से पत्ता गिरा" वाक्य में रेखांकित परसर्ग "से" किस कारक का चिह्न है?',
    correctEn: 'अपादान कारक', correctHi: 'अपादान कारक',
    distractorsEn: ['करण कारक', 'संप्रदान कारक', 'संबंध कारक'], distractorsHi: ['करण कारक', 'संप्रदान कारक', 'संबंध कारक'],
    explanation_en: 'जब किसी वस्तु का दूसरे से अलग होने (अलगाव / पृथकता) का भाव प्रकट हो (यहाँ पत्ता पेड़ से अलग हो रहा है), तो वहाँ "से" विभक्ति अपादान कारक की होती है। साधन के अर्थ में "से" करण कारक होता है (जैसे कलम से लिखना)।',
    explanation_hi: 'पेड़ से पत्ते के अलग होने का भाव होने के कारण यहाँ "से" अपादान कारक (अलगाव) का चिह्न है।',
    formula_en: 'करण कारक = साधन (से/के द्वारा); अपादान कारक = अलगाव/तुलना (से अलग होना)', formula_hi: 'अलगाव के अर्थ में "से" = अपादान कारक',
    shortcut_en: 'अलग होना (गिरना, निकलना, डरना) ⇒ अपादान कारक।', shortcut_hi: 'पत्ते का पेड़ से अलग होना = अपादान कारक।',
    common_mistakes_en: 'Confusing "से" of करण कारक (instrument) with अपादान कारक (separation).', common_mistakes_hi: '"से" देखकर साधन वाला करण कारक चुन लेना।',
  });

  push({
    seq: 234, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'vyakaran', difficulty: 'hard',
    question_en: 'Which Alankara (अलंकार) appears when a single word used once in poetry conveys multiple distinct meanings ("रहिमन पानी राखिए... पानी गए न ऊबरै, मोती, मानुष, चून")?',
    question_hi: '"रहिमन पानी राखिए, बिन पानी सब सून। पानी गए न ऊबरै, मोती, मानुष, चून॥" पंक्ति में प्रमुख अलंकार कौन-सा है?',
    correctEn: 'श्लेष अलंकार', correctHi: 'श्लेष अलंकार',
    distractorsEn: ['यमक अलंकार', 'रूपक अलंकार', 'उत्प्रेक्षा अलंकार'], distractorsHi: ['यमक अलंकार', 'रूपक अलंकार', 'उत्प्रेक्षा अलंकार'],
    explanation_en: 'यहाँ "पानी" शब्द के एक ही प्रयोग में मोती (चमक), मानुष (इज्जत/सम्मान) व चून (जल) तीन भिन्न अर्थ चिपके हुए हैं — यही श्लेष अलंकार (श्लेष = चिपका हुआ) है। यमक में शब्द की आवृत्ति भिन्न अर्थों में बार-बार होती है।',
    explanation_hi: 'जहाँ एक शब्द (यहाँ दूसरे दोहे में "पानी") से अनेक अर्थ प्रकट हों (चमक, प्रतिष्ठा, जल), वहाँ श्लेष अलंकार होता है।',
    formula_en: 'श्लेष = एक शब्द में अनेक अर्थ; यमक = एक शब्द अनेक बार अलग अर्थ में', formula_hi: 'श्लेष अलंकार = एक शब्द के अनेक अर्थ चिपके होना',
    shortcut_en: 'मोती-मानुष-चून के तीन अर्थ पानी में निहित ⇒ श्लेष अलंकार।', shortcut_hi: 'श्लेष (चिपके अर्थ) = मोती-चमक, मानुष-इज्जत, चून-जल।',
    common_mistakes_en: 'Confusing श्लेष with यमक अलंकार (e.g., कनक-कनक ते सौ गुनी).', common_mistakes_hi: 'यमक और श्लेष अलंकार के उदाहरण मिला देना।',
  });

  push({
    seq: 235, subjectPool: 'hindi', topic: 'vyakaran', subtopic: 'vyakaran', difficulty: 'medium',
    question_en: 'Select the permanent emotion (स्थायी भाव) associated with "वीर रस" (Vira Rasa) in Hindi poetics:',
    question_hi: 'हिंदी काव्यशास्त्र के अनुसार "वीर रस" का स्थायी भाव क्या होता है?',
    correctEn: 'उत्साह', correctHi: 'उत्साह',
    distractorsEn: ['रति', 'क्रोध', 'विस्मय'], distractorsHi: ['रति', 'क्रोध', 'विस्मय'],
    explanation_en: 'वीर रस का स्थायी भाव "उत्साह" है। अन्य स्थायी भाव: शृंगार = रति, रौद्र = क्रोध, अद्भुत = विस्मय, करुण = शोक, शांत = निर्वेद।',
    explanation_hi: 'वीर रस का स्थायी भाव उत्साह होता है। रति शृंगार का, क्रोध रौद्र का तथा विस्मय अद्भुत रस का स्थायी भाव है।',
    formula_en: 'वीर → उत्साह | रौद्र → क्रोध | शृंगार → रति | अद्भुत → विस्मय', formula_hi: 'वीर रस = उत्साह',
    shortcut_en: 'युद्ध/दान/दया में मन का भाव "उत्साह" होता है।', shortcut_hi: 'वीर रस का स्थायी भाव = उत्साह।',
    common_mistakes_en: 'Confusing वीर रस (उत्साह) with रौद्र रस (क्रोध).', common_mistakes_hi: 'वीर रस का स्थायी भाव क्रोध (जो रौद्र का है) समझ लेना।',
  });
}

// ================= COMPUTER AWARENESS PART 1 (15: MS2B-0236..0250) =================
// Computer Fundamentals (4: 236..239)
{
  push({
    seq: 236, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'computer_architecture', difficulty: 'medium',
    question_en: 'In CPU memory hierarchy, why is Cache memory significantly faster (and more expensive per megabyte) than standard main system RAM?',
    question_hi: 'CPU मेमोरी पदानुक्रम में, कैश मेमोरी (Cache Memory) सामान्य मुख्य RAM की तुलना में काफी तेज (तथा प्रति मेगाबाइट महंगी) क्यों होती है?',
    correctEn: 'Cache uses Static RAM (SRAM) flip-flops inside/near the CPU instead of Dynamic RAM (DRAM) capacitors requiring periodic refresh',
    correctHi: 'कैश मेमोरी में रिफ्रेश की आवश्यकता वाली DRAM के बजाय CPU के पास उच्च गति वाली Static RAM (SRAM) का उपयोग होता है',
    distractorsEn: [
      'Cache stores persistent files magnetically on non-volatile NAND flash arrays',
      'Cache communicates over slow PCIe external motherboard bus channels',
      'Cache operates solely using optical read-only storage platters',
    ],
    distractorsHi: [
      'कैश डेटा को गैर-वाष्पशील चुंबकीय डिस्क पर स्थायी रूप से संग्रहीत करता है',
      'कैश बाहरी मदरबोर्ड बस के माध्यम से संचार करता है',
      'कैश केवल ऑप्टिकल डिस्क रीडर पर कार्य करता है',
    ],
    explanation_en: 'CPU L1/L2/L3 Cache relies on SRAM (6-transistor flip-flop latches needing no periodic refresh cycles) situated directly on-die with the CPU, whereas main memory uses DRAM (capacitor-based cells requiring constant refresh). Both SRAM and DRAM are volatile.',
    explanation_hi: 'कैश मेमोरी CPU चिप के अत्यंत निकट स्थित Static RAM (SRAM) पर आधारित होती है जिसे बार-बार रिफ्रेश नहीं करना पड़ता, जबकि मुख्य मेमोरी DRAM कैपेसिटर आधारित होती है।',
    formula_en: 'Speed hierarchy: Registers > L1/L2/L3 Cache (SRAM) > Main RAM (DRAM) > SSD/HDD', formula_hi: 'रजिस्टर > कैश (SRAM) > मुख्य RAM (DRAM) > SSD',
    shortcut_en: 'Cache = SRAM (fast, no refresh); Main Memory = DRAM (needs refresh).', shortcut_hi: 'कैश = SRAM; मुख्य मेमोरी = DRAM।',
    common_mistakes_en: 'Thinking Cache memory is non-volatile ROM.', common_mistakes_hi: 'कैश मेमोरी को स्थायी (Non-volatile) ROM समझ लेना।',
  });

  push({
    seq: 237, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'binary_units', difficulty: 'easy',
    question_en: 'In binary digital computing memory addressing, 1 Kibibyte / traditional Kilobyte (2¹⁰ bytes) equals how many bits?',
    question_hi: 'बाइनरी डिजिटल कंप्यूटर मेमोरी में 1 किलोबाइट (2¹⁰ बाइट्स / 1024 बाइट्स) कितने बिट्स के बराबर होता है?',
    correctEn: '8,192 bits', correctHi: '8,192 बिट्स',
    distractorsEn: ['1,024 bits', '4,096 bits', '8,000 bits'], distractorsHi: ['1,024 बिट्स', '4,096 बिट्स', '8,000 बिट्स'],
    explanation_en: '1 Byte = 8 bits. Therefore 1,024 bytes = 1,024 × 8 = 8,192 bits (= 2¹³ bits). (4 bits make 1 Nibble.)',
    explanation_hi: '1 बाइट = 8 बिट्स। अतः 1024 बाइट्स = 1024 × 8 = 8,192 बिट्स। (4 बिट्स = 1 निबल होता है।)',
    formula_en: '1 Byte = 8 bits; 1 Nibble = 4 bits; 2¹⁰ × 2³ = 2¹³ = 8,192 bits', formula_hi: '1 बाइट = 8 बिट्स ⇒ 1024 × 8 = 8,192 बिट्स',
    shortcut_en: 'Multiply 1024 bytes × 8 = 8192 bits.', shortcut_hi: '1024 × 8 = 8,192 बिट्स।',
    common_mistakes_en: 'Confusing bytes with bits and answering 1,024.', common_mistakes_hi: 'बिट और बाइट को समान मानकर 1024 चुन लेना।',
  });

  push({
    seq: 238, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'cpu_registers', difficulty: 'hard',
    question_en: 'Inside a CPU following Von Neumann architecture, which dedicated register always stores the memory address of the next instruction to be fetched from main memory?',
    question_hi: 'वॉन न्यूमैन आर्किटेक्चर पर आधारित CPU में कौन-सा विशिष्ट रजिस्टर मुख्य मेमोरी से निष्पादित होने वाले अगले निर्देश (Next Instruction) का पता संग्रहीत रखता है?',
    correctEn: 'Program Counter (PC)', correctHi: 'प्रोग्राम काउंटर (Program Counter - PC)',
    distractorsEn: ['Instruction Register (IR)', 'Accumulator (AC)', 'Memory Buffer Register (MBR)'],
    distractorsHi: ['इंस्ट्रक्शन रजिस्टर (IR)', 'एक्यूमुलेटर (AC)', 'मेमोरी बफर रजिस्टर (MBR)'],
    explanation_en: 'The Program Counter (PC) holds the address of the upcoming instruction to fetch. Instruction Register (IR) holds the currently fetched opcode/instruction itself while decoding; Accumulator (AC) holds intermediate ALU arithmetic results.',
    explanation_hi: 'प्रोग्राम काउंटर (PC) अगले निर्देश का मेमोरी एड्रेस रखता है। इंस्ट्रक्शन रजिस्टर (IR) वर्तमान निर्देश को डिकोड हेतु रखता है तथा एक्यूमुलेटर ALU परिणाम संचित करता है।',
    formula_en: 'PC = Address of NEXT instruction; IR = CURRENT instruction being decoded', formula_hi: 'PC = अगले निर्देश का पता; IR = वर्तमान निर्देश',
    shortcut_en: 'Program Counter tracks where the program goes next.', shortcut_hi: 'अगले निर्देश का पता = प्रोग्राम काउंटर (PC)।',
    common_mistakes_en: 'Picking Instruction Register (IR), which stores the current instruction bits rather than the next address.', common_mistakes_hi: 'IR (वर्तमान निर्देश) और PC (अगला पता) में भ्रमित होना।',
  });

  push({
    seq: 239, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'data_representation', difficulty: 'medium',
    question_en: 'Standard 7-bit ASCII encoding can represent up to how many unique characters?',
    question_hi: 'मानक 7-बिट ASCII एन्कोडिंग प्रणाली अधिकतम कितने अद्वितीय अक्षरों/प्रतीकों का प्रतिनिधित्व कर सकती है?',
    correctEn: '128 characters', correctHi: '128 अक्षर/प्रतीक',
    distractorsEn: ['64 characters', '256 characters', '65,536 characters'], distractorsHi: ['64 अक्षर/प्रतीक', '256 अक्षर/प्रतीक', '65,536 अक्षर/प्रतीक'],
    explanation_en: 'With 7 bits, total distinct binary combinations = 2⁷ = 128 (codes 0 through 127). Extended 8-bit variants allow 2⁸ = 256 codes; 16-bit Unicode BMP covers 65,536 code points.',
    explanation_hi: '7 बिट्स में कुल बाइनरी संयोजन = 2⁷ = 128 (कोड 0 से 127)। 8-बिट विस्तारित ASCII में 2⁸ = 256 वर्ण होते हैं।',
    formula_en: 'n-bit codes = 2^n distinct symbols (7 bits → 2⁷ = 128)', formula_hi: 'n-बिट क्षमता = 2^n (2⁷ = 128)',
    shortcut_en: '2⁷ = 128.', shortcut_hi: '2⁷ = 128।',
    common_mistakes_en: 'Choosing 256 (which corresponds to 8-bit extended ASCII / 1 byte).', common_mistakes_hi: '8-बिट की क्षमता 256 चुन लेना।',
  });
}

// Hardware & Software (4: 240..243)
{
  push({
    seq: 240, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'hardware_software', difficulty: 'medium',
    question_en: 'Which optical/magnetic input recognition technology is universally printed at the bottom of bank cheques using special magnetized iron-oxide ink numerals?',
    question_hi: 'बैंक चेकों के निचले हिस्से पर विशेष चुंबकीय आयरन-ऑक्साइड स्याही में छपे अंकों को पढ़ने के लिए किस इनपुट तकनीक का उपयोग किया जाता है?',
    correctEn: 'MICR (Magnetic Ink Character Recognition)', correctHi: 'MICR (मैग्नेटिक इंक कैरेक्टर रिकॉग्निशन)',
    distractorsEn: ['OMR (Optical Mark Recognition)', 'OCR (Optical Character Recognition)', 'BCR (Barcode Reader)'],
    distractorsHi: ['OMR (ऑप्टिकल मार्क रिकॉग्निशन)', 'OCR', 'बारकोड रीडर (BCR)'],
    explanation_en: 'Bank cheques use 9-digit MICR codes printed in special magnetic toner so high-speed readers verify authenticity even if stamped or slightly crumpled. OMR reads shaded exam bubble sheets; OCR converts scanned printed text.',
    explanation_hi: 'बैंक चेक प्रसंस्करण में MICR तकनीक चुंबकीय स्याही के अंकों को पढ़ती है। OMR परीक्षा की गोले वाली उत्तर-पुस्तिका जाँचता है।',
    formula_en: 'Cheques = MICR; MCQ Bubbles = OMR; Printed text scan = OCR', formula_hi: 'बैंक चेक = MICR; गोला-पत्रक = OMR',
    shortcut_en: 'Magnetized cheque numbers → MICR.', shortcut_hi: 'चुंबकीय स्याही व बैंक चेक = MICR।',
    common_mistakes_en: 'Mixing OMR (bubbles) or OCR (optical font) with MICR.', common_mistakes_hi: 'OMR या OCR चुन लेना।',
  });

  push({
    seq: 241, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'hardware_software', difficulty: 'medium',
    question_en: 'What is the fundamental functional difference between a Compiler and an Interpreter in programming language translation?',
    question_hi: 'प्रोग्रामिंग भाषा अनुवाद में कंपाइलर (Compiler) और इंटरप्रेटर (Interpreter) के बीच मूलभूत कार्यात्मक अंतर क्या है?',
    correctEn: 'A compiler translates the entire source code into machine/object code before execution, whereas an interpreter translates and executes line-by-line',
    correctHi: 'कंपाइलर पूरे सोर्स कोड को एक साथ मशीन कोड में अनुवाद करता है, जबकि इंटरप्रेटर पंक्ति-दर-पंक्ति अनुवाद व निष्पादन करता है',
    distractorsEn: [
      'A compiler translates only assembly mnemonics, whereas an interpreter converts binary into C code',
      'An interpreter permanently produces standalone executable files without needing source code later',
      'Compilers only inspect syntax and never detect semantic type errors before runtime',
    ],
    distractorsHi: [
      'कंपाइलर केवल असेंबली कोड बदलता है जबकि इंटरप्रेटर बाइनरी को C में बदलता है',
      'इंटरप्रेटर बिना सोर्स कोड के चलने वाली स्थायी .exe फाइल बनाता है',
      'कंपाइलर केवल वाक्यात्मक जाँच करता है',
    ],
    explanation_en: 'A Compiler (e.g., C/C++) parses and compiles an entire program into machine code ahead of running (faster execution, reports all syntax errors together). An Interpreter (e.g., Python) translates and executes statements sequentially line-by-line, stopping at the first error.',
    explanation_hi: 'कंपाइलर संपूर्ण प्रोग्राम को एक साथ ऑब्जेक्ट/मशीन कोड में बदलकर निष्पादन योग्य फाइल बनाता है, जबकि इंटरप्रेटर कोड को एक-एक पंक्ति पढ़कर तुरंत चलाता है।',
    formula_en: 'Compiler = Whole-file ahead-of-time; Interpreter = Line-by-line runtime', formula_hi: 'कंपाइलर = पूरा प्रोग्राम एक साथ; इंटरप्रेटर = पंक्ति-दर-पंक्ति',
    shortcut_en: 'Compile whole file vs Interpret line-by-line.', shortcut_hi: 'एक साथ बनाम पंक्ति-दर-पंक्ति।',
    common_mistakes_en: 'Confusing Assembler (Assembly → Machine) with Compiler/Interpreter.', common_mistakes_hi: 'असेंबलर (असेंबली कोड) से भ्रमित होना।',
  });

  push({
    seq: 242, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'hardware_software', difficulty: 'medium',
    question_en: 'During a computer’s cold boot power-on sequence, which firmware routine first checks essential hardware (RAM, keyboard, storage, GPU) before loading the Operating System?',
    question_hi: 'कंप्यूटर के कोल्ड बूट (चालू होने) के दौरान ऑपरेटिंग सिस्टम लोड होने से पहले कौन-सी फर्मवेयर प्रक्रिया आवश्यक हार्डवेयर (RAM, कीबोर्ड, डिस्क) की जाँच करती है?',
    correctEn: 'POST (Power-On Self-Test) inside BIOS / UEFI', correctHi: 'BIOS / UEFI के अंतर्गत POST (Power-On Self-Test)',
    distractorsEn: ['Bootstrap Loader defragmentation', 'Virtual Memory Paging Daemon', 'Kernel Context Switcher'],
    distractorsHi: ['डिस्क डिफ्रैगमेंटेशन', 'वर्चुअल मेमोरी पेजिंग', 'कर्नेल कॉन्टेक्स्ट स्विचर'],
    explanation_en: 'On power-on, CPU jumps to non-volatile BIOS/UEFI firmware in ROM/Flash which runs POST (Power-On Self-Test) to validate hardware, then invokes the bootloader (MBR/GPT EFI partition) to start the OS.',
    explanation_hi: 'पावर ऑन होते ही ROM/Flash में संग्रहीत BIOS/UEFI फर्मवेयर सबसे पहले POST (Power-On Self-Test) चलाकर हार्डवेयर की जाँच करता है और फिर बूटलोडर से OS लोड करता है।',
    formula_en: 'Power On → BIOS/UEFI POST → Bootloader → OS Kernel', formula_hi: 'पावर ऑन → BIOS/UEFI POST → बूटलोडर → OS',
    shortcut_en: 'POST tests hardware right when power turns on.', shortcut_hi: 'Power-On Self-Test = POST।',
    common_mistakes_en: 'Saying OS runs before POST.', common_mistakes_hi: 'POST से पहले ऑपरेटिंग सिस्टम शुरू होने का विकल्प चुनना।',
  });

  push({
    seq: 243, subjectPool: 'computer', topic: 'fundamentals', subtopic: 'hardware_software', difficulty: 'medium',
    question_en: 'Which output device classifies strictly as an "Impact Printer" that prints characters by physically striking an inked ribbon against paper?',
    question_hi: 'निम्नलिखित में से कौन-सा प्रिंटर एक "इम्पैक्ट प्रिंटर" (Impact Printer) है जो स्याही वाले रिबन पर भौतिक प्रहार करके कागज पर अक्षर छापता है?',
    correctEn: 'Dot-Matrix Printer', correctHi: 'डॉट-मैट्रिक्स प्रिंटर (Dot-Matrix)',
    distractorsEn: ['Laser Printer', 'Thermal Inkjet Printer', 'Electrostatic Plotter'],
    distractorsHi: ['लेजर प्रिंटर', 'थर्मल इंकजेट प्रिंटर', 'इलेक्ट्रोस्टैटिक प्लॉटर'],
    explanation_en: 'Dot-Matrix, Daisy-Wheel, and Line Printers are Impact printers (striking pins/hammers onto an inked ribbon, useful for multi-part carbon copies). Laser, Inkjet, and Thermal printers are Non-Impact printers.',
    explanation_hi: 'डॉट-मैट्रिक्स, डेजी-व्हील व ड्रम प्रिंटर इम्पैक्ट श्रेणी में आते हैं जो रिबन पर चोट करके छापते हैं (कार्बन कॉपी हेतु उपयोगी)। लेजर व इंकजेट नॉन-इम्पैक्ट प्रिंटर हैं।',
    formula_en: 'Impact = Dot-Matrix, Daisy-Wheel, Line | Non-Impact = Laser, Inkjet, Thermal', formula_hi: 'इम्पैक्ट = डॉट-मैट्रिक्स; नॉन-इम्पैक्ट = लेजर, इंकजेट',
    shortcut_en: 'Ribbon strike (dot-matrix pins) = Impact.', shortcut_hi: 'रिबन पर प्रहार = डॉट-मैट्रिक्स (इम्पैक्ट)।',
    common_mistakes_en: 'Thinking Inkjet sprays are physical impact.', common_mistakes_hi: 'इंकजेट प्रिंटर को इम्पैक्ट मान लेना।',
  });
}

// Operating Systems (4: 244..247)
{
  push({
    seq: 244, subjectPool: 'computer', topic: 'operating_systems', subtopic: 'deadlocks', difficulty: 'hard',
    question_en: 'In Operating Systems resource management, which set lists ALL FOUR necessary Coffman conditions that must hold simultaneously for a Deadlock to occur?',
    question_hi: 'ऑपरेटिंग सिस्टम संसाधन प्रबंधन में डेडलॉक (Deadlock) उत्पन्न होने के लिए कौन-सी चार आवश्यक कॉफमैन शर्तें एक साथ सत्य होनी चाहिए?',
    correctEn: 'Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait',
    correctHi: 'पारस्परिक अपवर्जन (Mutual Exclusion), होल्ड एंड वेट, नो प्रीएम्प्शन, सर्कुलर वेट',
    distractorsEn: [
      'Mutual Exclusion, Starvation, Paging, Priority Inversion',
      'Hold and Wait, Preemptive Scheduling, Thrashing, Buffering',
      'Spooling, Mutual Exclusion, Context Switching, Semaphore Release',
    ],
    distractorsHi: [
      'पारस्परिक अपवर्जन, स्टार्वेशन, पेजिंग, प्राथमिकता व्युत्क्रमण',
      'होल्ड एंड वेट, प्रीएम्प्टिव शेड्यूलिंग, थ्रैशिंग, बफरिंग',
      'स्पूलिंग, पारस्परिक अपवर्जन, कॉन्टेक्स्ट स्विचिंग, सेमाफोर',
    ],
    explanation_en: 'Coffman (1971) proved Deadlock happens iff all four conditions hold together: (1) Mutual Exclusion, (2) Hold and Wait, (3) No Preemption, and (4) Circular Wait. Breaking any single condition prevents deadlocks.',
    explanation_hi: 'डेडलॉक के लिए चारों कॉफमैन शर्तों—Mutual Exclusion, Hold and Wait, No Preemption तथा Circular Wait—का एक साथ होना अनिवार्य है।',
    formula_en: 'Deadlock ⇔ Mutual Exclusion ∧ Hold-Wait ∧ No-Preemption ∧ Circular-Wait', formula_hi: 'डेडलॉक की 4 शर्तें: ME + H&W + No Preemption + Circular Wait',
    shortcut_en: 'No Preemption (not Preemptive Scheduling) belongs to Deadlock.', shortcut_hi: 'चारों शर्तों में "No Preemption" व "Circular Wait" मुख्य पहचान हैं।',
    common_mistakes_en: 'Confusing Thrashing / Starvation (performance states) with Deadlock’s four Coffman conditions.', common_mistakes_hi: 'थ्रैशिंग या पेजिंग को डेडलॉक की शर्त मान लेना।',
  });

  push({
    seq: 245, subjectPool: 'computer', topic: 'operating_systems', subtopic: 'virtual_memory', difficulty: 'hard',
    question_en: 'In virtual memory management, what is "Thrashing" in an overloaded Operating System?',
    question_hi: 'वर्चुअल मेमोरी प्रबंधन में एक अतिभारित ऑपरेटिंग सिस्टम में "थ्रैशिंग" (Thrashing) किसे कहते हैं?',
    correctEn: 'Excessive page-fault swapping activity where the CPU spends more time paging data between RAM and disk than executing useful instructions',
    correctHi: 'अत्यधिक पेज फॉल्ट के कारण CPU का वास्तविक कार्य करने के बजाय RAM और डिस्क के बीच पेज स्वैप करने में सर्वाधिक समय खर्च करना',
    distractorsEn: [
      'Permanent deletion of unreferenced kernel sectors due to hardware corruption',
      'Running multi-core parallel threads inside L1 CPU cache without RAM access',
      'Compressing user files automatically to expand secondary disk free space',
    ],
    distractorsHi: [
      'हार्डवेयर खराबी से कर्नेल सेक्टरों का स्थायी रूप से नष्ट हो जाना',
      'RAM के बिना केवल L1 कैश में थ्रेड्स चलाना',
      'डिस्क स्थान बढ़ाने हेतु फाइलों का स्वतः संपीड़न',
    ],
    explanation_en: 'When active processes demand more physical frames than RAM supplies, constant page faults force continuous swap-in/swap-out disk I/O ("Thrashing"), causing CPU utilization to plummet drastically.',
    explanation_hi: 'जब प्रक्रियाओं के लिए पर्याप्त RAM फ्रेम उपलब्ध न हों, तो सिस्टम लगातार डिस्क-से-RAM पेजिंग (पेज फॉल्ट) में उलझ जाता है जिससे CPU दक्षता गिर जाती है — इसे थ्रैशिंग कहते हैं।',
    formula_en: 'Insufficient Working-Set Frames → High Page Faults → Disk Swapping → Thrashing', formula_hi: 'कम RAM फ्रेम → लगातार पेज फॉल्ट → थ्रैशिंग',
    shortcut_en: 'Thrashing = excessive paging overhead starving CPU work.', shortcut_hi: 'अत्यधिक पेज स्वैपिंग = थ्रैशिंग।',
    common_mistakes_en: 'Confusing Thrashing with physical hard-drive crash or disk fragmentation.', common_mistakes_hi: 'थ्रैशिंग को हार्ड डिस्क खराब होना समझ लेना।',
  });

  push({
    seq: 246, subjectPool: 'computer', topic: 'operating_systems', subtopic: 'cpu_scheduling', difficulty: 'medium',
    question_en: 'Which CPU scheduling algorithm assigns a fixed cyclic "Time Quantum" to every ready process, ensuring starvation-free interactive time-sharing responsiveness?',
    question_hi: 'कौन-सा CPU शेड्यूलिंग एल्गोरिथ्म प्रत्येक तैयार प्रक्रिया को एक निश्चित "टाइम क्वांटम" (Time Quantum) चक्रीय रूप से आवंटित कर टाइम-शेयरिंग सिस्टम में भुखमरी (Starvation) रोकता है?',
    correctEn: 'Round-Robin (RR) Scheduling', correctHi: 'राउंड-रॉबिन (Round-Robin) शेड्यूलिंग',
    distractorsEn: ['Shortest Job First (SJF Non-preemptive)', 'First-Come First-Served (FCFS)', 'Highest Priority Non-Preemptive'],
    distractorsHi: ['शॉर्टेस्ट जॉब फर्स्ट (SJF)', 'फर्स्ट-कम फर्स्ट-सर्व्ड (FCFS)', 'गैर-प्रीएम्प्टिव प्राथमिकता'],
    explanation_en: 'Round-Robin assigns each process in the ready FIFO queue an equal time slice (quantum q). Unfinished processes preempt back to the tail, preventing starvation and optimizing response time in interactive OS.',
    explanation_hi: 'राउंड-रॉबिन (RR) शेड्यूलिंग में प्रत्येक प्रक्रिया को समान समय-खंड (Time Quantum) मिलता है; समय समाप्त होने पर अगली प्रक्रिया को अवसर मिलता है जिससे इंटरैक्टिव सिस्टम तेज रहता है।',
    formula_en: 'Time Quantum (q) + Preemptive FIFO queue = Round-Robin', formula_hi: 'निश्चित टाइम क्वांटम = राउंड-रॉबिन',
    shortcut_en: 'Time Quantum / Time-sharing → Round-Robin.', shortcut_hi: 'टाइम क्वांटम देखते ही राउंड-रॉबिन चुनें।',
    common_mistakes_en: 'Picking SJF (which minimizes average wait time but can starve long processes).', common_mistakes_hi: 'SJF (जो लंबी प्रक्रियाओं में स्टार्वेशन कर सकता है) चुन लेना।',
  });

  push({
    seq: 247, subjectPool: 'computer', topic: 'operating_systems', subtopic: 'file_systems_modes', difficulty: 'medium',
    question_en: 'How does an ordinary User-Mode application safely request privileged Operating System operations (such as opening a disk file or allocating raw memory)?',
    question_hi: 'एक सामान्य यूजर-मोड एप्लिकेशन सुरक्षित रूप से ऑपरेटिंग सिस्टम के विशेषाधिकार प्राप्त कार्य (जैसे फाइल खोलना या मेमोरी माँगना) कैसे करवाता है?',
    correctEn: 'Via a System Call (software trap / interrupt transitioning CPU from User Mode to Kernel Mode)',
    correctHi: 'सिस्टम कॉल (System Call) के माध्यम से (जो CPU को यूजर मोड से कर्नेल मोड में लाता है)',
    distractorsEn: [
      'Direct hardware port manipulation bypassing OS protection rings permanently',
      'Rebooting the BIOS firmware before every file write instruction',
      'Executing HTML client scripts inside the ALU arithmetic register',
    ],
    distractorsHi: [
      'सीधे हार्डवेयर पोर्ट को नियंत्रित करके',
      'हर फाइल लेखन पर BIOS को रीबूट करके',
      'ALU रजिस्टर में स्क्रिप्ट चलाकर',
    ],
    explanation_en: 'User programs cannot directly touch protected hardware; they invoke a System Call (e.g., `open()`, `read()`, `fork()`) which triggers a controlled trap switching the CPU mode bit from User Mode (1) to Kernel Mode (0).',
    explanation_hi: 'उपयोगकर्ता प्रोग्राम सीधे हार्डवेयर को नहीं छू सकते; वे System Call (ट्रैप) के माध्यम से सुरक्षित रूप से कर्नेल मोड में प्रवेश कर सेवा प्राप्त करते हैं।',
    formula_en: 'User Mode → System Call (Trap) → Kernel Mode Service → Return to User Mode', formula_hi: 'यूजर मोड → सिस्टम कॉल → कर्नेल मोड',
    shortcut_en: 'Controlled gateway into kernel = System Call.', shortcut_hi: 'कर्नेल सेवा का सुरक्षित मार्ग = सिस्टम कॉल।',
    common_mistakes_en: 'Assuming applications access raw disk controllers directly.', common_mistakes_hi: 'एप्लिकेशन को सीधे हार्डवेयर नियंत्रण का अधिकार मान लेना।',
  });
}

// Microsoft Office / Spreadsheets (3: 248..250)
{
  push({
    seq: 248, subjectPool: 'computer', topic: 'office_tools', subtopic: 'ms_excel', difficulty: 'medium',
    question_en: 'In Microsoft Excel, if cell C1 contains the formula `= $A$1 * B1` and is copied down one row to cell C2, what formula will C2 evaluate?',
    question_hi: 'माइक्रोसॉफ्ट एक्सेल (MS Excel) में यदि सेल C1 में सूत्र `= $A$1 * B1` है और इसे नीचे सेल C2 में कॉपी किया जाए, तो C2 में क्या सूत्र प्राप्त होगा?',
    correctEn: '= $A$1 * B2', correctHi: '= $A$1 * B2',
    distractorsEn: ['= $A$2 * B2', '= A2 * B2', '= $A$1 * B1'], distractorsHi: ['= $A$2 * B2', '= A2 * B2', '= $A$1 * B1'],
    explanation_en: 'Dollar signs `$A$1` lock both column A and row 1 (Absolute Reference), so `$A$1` stays fixed when copied. `B1` is a Relative Reference, shifting one row down to `B2`. Result: `= $A$1 * B2`.',
    explanation_hi: 'डॉलर चिह्न `$A$1` निरपेक्ष संदर्भ (Absolute Reference) बनाता है जो कॉपी करने पर भी स्थिर रहता है, जबकि सापेक्ष संदर्भ `B1` अगली पंक्ति `B2` में बदल जाता है। अतः उत्तर `= $A$1 * B2` होगा।',
    formula_en: '$A$1 = Absolute (column & row locked); B1 = Relative (shifts on copy)', formula_hi: '$ चिह्न पंक्ति/स्तंभ को स्थिर रखता है।',
    shortcut_en: '$ freezes A and 1; un-prefixed B1 advances to B2.', shortcut_hi: '$A$1 स्थिर रहेगा व B1 → B2 होगा।',
    common_mistakes_en: 'Incrementing `$A$1` to `$A$2` or keeping B1 unchanged.', common_mistakes_hi: 'निरपेक्ष संदर्भ `$A$1` को भी `$A$2` में बदल देना।',
  });

  push({
    seq: 249, subjectPool: 'computer', topic: 'office_tools', subtopic: 'ms_word', difficulty: 'medium',
    question_en: 'In Microsoft Word, which keyboard shortcut opens the "Find and Replace" dialog directly switched to the Replace tab?',
    question_hi: 'माइक्रोसॉफ्ट वर्ड (MS Word) में कौन-सी कीबोर्ड शॉर्टकट कुंजी सीधे "Find and Replace" संवाद बॉक्स का Replace टैब खोलती है?',
    correctEn: 'Ctrl + H', correctHi: 'Ctrl + H',
    distractorsEn: ['Ctrl + R', 'Ctrl + F', 'Ctrl + E'], distractorsHi: ['Ctrl + R', 'Ctrl + F', 'Ctrl + E'],
    explanation_en: 'In MS Word (Windows), `Ctrl + H` opens Replace; `Ctrl + F` opens Navigation/Find; `Ctrl + R` right-aligns text; `Ctrl + E` center-aligns text.',
    explanation_hi: 'MS Word में `Ctrl + H` से Replace, `Ctrl + F` से Find, `Ctrl + R` से Right Align तथा `Ctrl + E` से Center Align होता है।',
    formula_en: 'Ctrl+H = Replace | Ctrl+F = Find | Ctrl+R = Right Align | Ctrl+E = Center Align', formula_hi: 'Ctrl + H = Replace (प्रतिस्थापित करें)',
    shortcut_en: 'Ctrl + R is Right-Align (NOT Replace!), so Replace uses Ctrl + H.', shortcut_hi: 'Ctrl + R राइट एलाइन के लिए है, अतः Replace = Ctrl + H।',
    common_mistakes_en: 'Guessing `Ctrl + R` for Replace (which actually aligns text Right).', common_mistakes_hi: 'Replace के लिए `Ctrl + R` चुनने की सामान्य भूल।',
  });

  push({
    seq: 250, subjectPool: 'computer', topic: 'office_tools', subtopic: 'ms_powerpoint', difficulty: 'hard',
    question_en: 'In Microsoft PowerPoint, what is the difference between pressing `F5` and pressing `Shift + F5`?',
    question_hi: 'माइक्रोसॉफ्ट पावरपॉइंट (MS PowerPoint) में केवल `F5` दबाने और `Shift + F5` दबाने के बीच क्या अंतर है?',
    correctEn: '`F5` launches the slideshow from the 1st slide, whereas `Shift + F5` starts the slideshow from the currently selected slide',
    correctHi: '`F5` स्लाइड शो को पहली स्लाइड से शुरू करता है, जबकि `Shift + F5` वर्तमान चयनित स्लाइड से स्लाइड शो प्रारंभ करता है',
    distractorsEn: [
      '`F5` closes Presenter View permanently, whereas `Shift + F5` exports slides as PDF',
      '`Shift + F5` duplicates the current slide Master template across all slides',
      '`F5` starts from the current slide, whereas `Shift + F5` always jumps back to Slide 1',
    ],
    distractorsHi: [
      '`F5` प्रेजेंटर व्यू बंद करता है जबकि `Shift + F5` PDF निर्यात करता है',
      '`Shift + F5` वर्तमान स्लाइड मास्टर की प्रति बनाता है',
      '`F5` वर्तमान स्लाइड से तथा `Shift + F5` पहली स्लाइड से शो शुरू करता है',
    ],
    explanation_en: 'Pressing `F5` begins presentation from Slide 1, whereas `Shift + F5` starts immediately from whichever slide you are currently editing.',
    explanation_hi: 'PowerPoint में `F5` पूरे प्रेजेंटेशन को स्लाइड 1 से चलाता है तथा `Shift + F5` वर्तमान स्लाइड से स्लाइड शो शुरू करता है।',
    formula_en: 'F5 = From Beginning (Slide 1); Shift+F5 = From Current Slide', formula_hi: 'F5 = प्रारंभ से; Shift+F5 = वर्तमान स्लाइड से',
    shortcut_en: 'Shift adds context → current slide (`Shift + F5`).', shortcut_hi: 'F5 = पहली स्लाइड; Shift+F5 = वर्तमान स्लाइड।',
    common_mistakes_en: 'Swapping the two shortcuts.', common_mistakes_hi: 'दोनों शॉर्टकट के कार्यों को उल्टा समझ लेना।',
  });
}

if (items.length !== 50) throw new Error(`Expected 50 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
const byPool = items.reduce((a, q) => { a[q.subjectPool] = (a[q.subjectPool] || 0) + 1; return a; }, {});
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-005', subjectBreakdown: byPool, count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-005.json:', items.length, byPool, diffCounts);
