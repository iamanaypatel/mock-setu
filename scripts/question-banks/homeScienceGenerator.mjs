/**
 * Deterministic Home Science generator (300 verified bilingual items):
 * - 120 Dietetics & Nutritional Science quantitative problems (Calorie kcal, BMI, RDA protein)
 * - 180 Curated Food Science, Textiles, Child Development, Resource Management & Extension items
 */
import { buildMcq, pickPoolDistractors, makeQuestionRecord } from './helpers.mjs';

const HOME_SCI_CONCEPTS = [
  ['food_nutrition', 'Which vitamin deficiency leads to pernicious/megaloblastic anaemia and nerve demyelination?', 'किस विटामिन की कमी से मेगालोब्लास्टिक/परनीशियस एनीमिया होता है?', 'Vitamin B12 (Cyanocobalamin)', 'विटामिन B12', 'Intrinsic factor in stomach is needed for B12 absorption.'],
  ['food_nutrition', '1 gram of dietary fat provides approximately how much physiological energy?', '1 ग्राम आहार वसा से लगभग कितनी ऊर्जा प्राप्त होती है?', '9 kcal', '9 किलोकैलोरी', 'Atwater factors: Carbohydrate 4 kcal/g, Protein 4 kcal/g, Fat 9 kcal/g.'],
  ['food_nutrition', 'Classic pasteurization (HTST method) heats milk at what standard temperature and duration?', 'मानक HTST पाश्चुरीकरण विधि में दूध को किस तापमान और समय तक गर्म किया जाता है?', '72°C for 15 seconds', '72°C पर 15 सेकंड', 'Destroys pathogenic microbes while preserving flavour and nutrients.'],
  ['food_nutrition', 'Metanil yellow (an illegal coal-tar dye) is commonly detected as an adulterant in:', 'मेटानिल येलो (प्रतिबंधित रंजक) की मिलावट सामान्यतः किसमें जाँची जाती है?', 'Turmeric powder and pulses', 'हल्दी पाउडर और दालें', 'Detected easily by adding concentrated HCl producing violet-pink colour.'],
  ['food_nutrition', 'Argemone mexicana oil adulteration in mustard oil causes which clinical outbreak?', 'सरसों के तेल में आर्जीमोन तेल की मिलावट से कौन-सा रोग फैलता है?', 'Epidemic Dropsy', 'एपिडेमिक ड्रॉप्सी', 'Sanguinarine toxin causes bilateral leg swelling and glaucoma.'],
  ['food_nutrition', 'Lathyrism (neurolathyrism) results from excessive chronic consumption of:', 'लैथिरिज़्म रोग मुख्यतः किसके अधिक सेवन से होता है?', 'Kesari dal (Lathyrus sativus)', 'खेसारी दाल', 'Contains neurotoxin BOAA/ODAP.'],
  ['food_nutrition', 'Protein-energy malnutrition characterized by severe muscle wasting and old-man face without oedema is:', 'प्रोटीन-ऊर्जा कुपोषण का वह रूप जिसमें सूजन (एडिमा) नहीं होती और अत्यधिक दुबलापन होता है:', 'Marasmus', 'मरैस्मस', 'Kwashiorkor exhibits oedema, moon face, and sparse discoloured hair.'],
  ['food_nutrition', 'Gelatinization occurs when starch granules are heated in water causing them to:', 'स्टार्च को पानी के साथ गर्म करने पर जिलेटिनीकरण (Gelatinization) में क्या होता है?', 'Swell, burst, and thicken', 'फूलना, फटना और गाढ़ा होना', 'Basis of thickening gravies, custards, and puddings.'],
  ['food_nutrition', 'Non-enzymatic browning between reducing sugars and amino acids during baking is called:', 'बेकिंग के दौरान शर्करा और अमीनो अम्ल के बीच गैर-एंजाइमी भूरापन क्या कहलाता है?', 'Maillard Reaction', 'मेलार्ड अभिक्रिया', 'Produces golden crust colour and roasted aroma in bread.'],
  ['food_nutrition', 'Bitter/green sprouting potato tubers accumulate which toxic glycoalkaloid?', 'अंकुरित हरे आलू में कौन-सा विषाक्त ग्लाइकोएल्केलॉइड एकत्रित हो जाता है?', 'Solanine', 'सोलेनिन', 'Always discard green/sprouted portions thoroughly.'],
  ['food_nutrition', 'Boiling egg white denatures and coagulates primarily which protein?', 'उबालने पर अंडे की सफेदी में मुख्यतः कौन-सा प्रोटीन स्कंदित होता है?', 'Ovalbumin', 'ओवएल्बुमिन', 'Heat unfolds globular protein chains creating a firm gel network.'],
  ['food_nutrition', 'Which fatty acid class is liquid at room temperature and heart-healthy (e.g., olive/mustard oil MUFA)?', 'कमरे के तापमान पर तरल रहने वाले हृदय-अनुकूल असंतृप्त वसा अम्ल किसमें प्रचुर होते हैं?', 'Monounsaturated / Polyunsaturated fats', 'एकल व बहु-असंतृप्त वसा', 'Saturated fats raise LDL cholesterol; trans fats raise CVD risk strongly.'],
  ['food_nutrition', 'Colostrum, the first milk secreted in days 1–3 post-delivery, is extraordinarily rich in:', 'प्रसव के प्रथम 1–3 दिनों में स्रावित "कोलस्ट्रम" (खीस) में सर्वाधिक क्या पाया जाता है?', 'Secretory IgA antibodies', 'IgA प्रतिरक्षी (एंटीबॉडी)', 'Confers crucial passive immunity to newborns.'],
  ['food_nutrition', 'Germination (sprouting) of whole pulses markedly increases which water-soluble vitamin?', 'दालों को अंकुरित करने से कौन-सा जल-घुलनशील विटामिन काफी बढ़ जाता है?', 'Vitamin C (and B-vitamins)', 'विटामिन C (और B-समूह)', 'Also degrades antinutrients like phytates and trypsin inhibitors.'],
  ['food_nutrition', 'Pellagra ("3 Ds": Dermatitis, Diarrhoea, Dementia) is caused by deficiency of:', 'पेलाग्रा ("3D" रोग) किस विटामिन की कमी से होता है?', 'Niacin (Vitamin B3)', 'नियासिन (विटामिन B3)', 'Common historically where maize was sole unfortified staple.'],
  ['human_development', 'Jean Piaget’s stage characterized by object permanence (birth to 2 years) is:', 'जीन पियाजे के संज्ञानात्मक विकास सिद्धांत में "वस्तु स्थायित्व" किस अवस्था (0–2 वर्ष) में विकसित होता है?', 'Sensorimotor stage', 'संवेदी-गामक अवस्था', 'Followed by Preoperational (2–7), Concrete (7–11), Formal Operational (11+).'],
  ['human_development', 'According to Erik Erikson, the primary psychosocial crisis of Infancy (0–1 year) is:', 'एरिक एरिक्सन के अनुसार शैशवावस्था (0–1 वर्ष) का प्रमुख मनो-सामाजिक संकट क्या है?', 'Trust vs. Mistrust', 'विश्वास बनाम अविश्वास', 'Warm responsive caregiving builds foundational basic trust.'],
  ['human_development', 'Newborn reflex where startling causes arms to fling outward and draw back inward is:', 'नवजात शिशु में अचानक चौंकने पर हाथ फैलाकर समेटने वाली सहज क्रिया कहलाती है:', 'Moro reflex', 'मोरो प्रतिवर्त', 'Also evaluated clinically alongside Rooting and Palmar grasp reflexes.'],
  ['human_development', 'Cephalocaudal developmental direction signifies that motor control progresses from:', 'शिशु विकास का "शीर्षगामि" (सेफैलोकॉडल) सिद्धांत दर्शाता है कि नियंत्रण बढ़ता है:', 'Head towards toes (feet)', 'सिर से पैर की ओर', 'Proximodistal direction progresses from spine centre outward to fingertips.'],
  ['human_development', 'BCG vaccine administered at birth primarily protects infants against:', 'जन्म के समय दिया जाने वाला BCG टीका शिशु की किस रोग से रक्षा करता है?', 'Tuberculosis', 'क्षय रोग (तपेदिक)', 'Administered intradermally under the National Immunization Schedule.'],
  ['human_development', 'Minimum recommended duration of exclusive breastfeeding by WHO/ICMR for infants is:', 'WHO और ICMR के अनुसार शिशुओं के लिए केवल स्तनपान की न्यूनतम अनुशंसित अवधि क्या है?', 'First 6 months', 'प्रथम 6 माह', 'Semi-solid complementary feeding starts safely after completing 6 months.'],
  ['human_development', 'APGAR score assesses newborn health right after birth at 1 minute and 5 minutes up to a maximum of:', 'नवजात के जन्म के तुरंत बाद APGAR स्कोर का अधिकतम कुल मान कितना होता है?', '10', '10', 'Scores Appearance, Pulse, Grimace, Activity, Respiration (0–2 each).'],
  ['human_development', 'ICDS (Integrated Child Development Services) grass-roots nutrition/preschool centre in India is:', 'भारत में ICDS योजना के अंतर्गत जमीनी स्तर पर संचालित केंद्र क्या कहलाता है?', 'Anganwadi Centre', 'आँगनवाड़ी केंद्र', 'Launched on 2 October 1975 targeting maternal and under-6 nutrition.'],
  ['human_development', 'Lawrence Kohlberg’s "Pre-conventional morality" stage judges actions chiefly by:', 'लॉरेंस कोहलबर्ग के अनुसार "पूर्व-पारंपरिक नैतिकता" किस पर आधारित होती है?', 'Punishment and reward consequences', 'दंड और पुरस्कार के परिणाम', 'Progresses toward Conventional (social norms) and Post-conventional (universal ethics).'],
  ['human_development', 'Wait — in Erikson’s stages, Adolescence primarily revolves around resolving:', 'एरिक एरिक्सन के सिद्धांत में किशोरावस्था की प्रमुख पहचान चुनौती क्या है?', 'Identity vs. Role Confusion', 'पहचान बनाम भूमिका भ्रम', 'Crucial developmental task before young adulthood Intimacy vs Isolation.'],
  ['textiles_clothing', 'Natural cellulosic seed-hair fibre derived from Gossypium plant is:', 'गॉसिपियम पौधे से प्राप्त प्राकृतिक सेल्यूलोज़िक बीज-रेशा कौन-सा है?', 'Cotton', 'कपास (सूती)', 'High wet strength and good moisture absorbency (~8.5% regain).'],
  ['textiles_clothing', 'Process of treating cotton yarn/fabric with concentrated caustic soda under tension to boost lustre & dye uptake is:', 'सूती कपड़े की चमक और रंगाई क्षमता बढ़ाने के लिए कास्टिक सोडा से उपचारित करने की प्रक्रिया है:', 'Mercerization', 'मर्सराइजेशन', 'Swelling changes kidney-bean cross-section toward cylindrical reflective shape.'],
  ['textiles_clothing', 'Naturally occurring filament protein fibre produced by Bombyx mori larvae is:', 'बॉम्बिक्स मोरी लार्वा द्वारा उत्पादित प्राकृतिक प्रोटीन फिलामेंट रेशा कौन-सा है?', 'Silk', 'रेशम', 'Contains fibroin core wrapped inside sericin gum.'],
  ['textiles_clothing', 'Felting of wool fibres is caused by interlocking outer:', 'ऊन के रेशों में फेल्टिंग (जमने) का गुण किस बाहरी संरचना के कारण होता है?', 'Cuticle scales', 'क्यूटिकल शल्क (स्केल्स)', 'Warmth, moisture, and agitation lock wool scales irreversibly.'],
  ['textiles_clothing', 'Simplest, tightest criss-cross 1-up 1-down fabric weave (e.g., poplin, muslin) is:', 'सबसे सरल और मजबूत 1-ऊपर 1-नीचे बुनाई (जैसे पॉपलिन/मलमल) कौन-सी है?', 'Plain weave', 'सादी बुनाई (प्लेन वीव)', 'Twill weave forms diagonal wales (denim); Satin weave creates smooth lustre floats.'],
  ['textiles_clothing', 'First completely synthetic fibre synthesized from petrochemicals (1935, DuPont) was:', 'पेट्रोरसायनों से निर्मित प्रथम पूर्णतः सिंथेटिक रेशा कौन-सा था?', 'Nylon (Polyamide)', 'नायलॉन', 'Rayon is regenerated cellulose (semi-synthetic); Polyester came afterward.'],
  ['textiles_clothing', 'Sanforization finishing applied to cotton textiles prevents:', 'सूती वस्त्रों पर "सैनफोराइजेशन" परिसज्जा किस समस्या को रोकने के लिए की जाती है?', 'Post-wash shrinkage', 'धोने के बाद सिकुड़न', 'Pre-shrinks fabric under controlled moisture and steam compression.'],
  ['textiles_clothing', 'To remove fresh blood stains from washable cotton fabric safely, first soak immediately in:', 'धुलने योग्य सूती कपड़े से ताजा रक्त का दाग हटाने के लिए सबसे पहले किसमें भिगोना चाहिए?', 'Cold water', 'ठंडा पानी', 'Hot water coagulates blood albumin permanently into fibres.'],
  ['textiles_clothing', 'Which reagent safely removes old iron-rust stains from white cotton fabrics?', 'सफेद सूती वस्त्र से लोहे के जंग का दाग हटाने में कौन-सा अभिकर्मक प्रभावी है?', 'Oxalic acid / Lemon juice + salt', 'ऑक्सालिक अम्ल / नींबू रस', 'Dissolves ferric oxide into soluble colourless complex.'],
  ['textiles_clothing', 'Which dye class exhibits very high affinity for cellulose cotton via covalent bonding?', 'कौन-से रंजक सेल्यूलोज़ रेशों (कपास) के साथ सहसंयोजक बंध बनाकर उत्कृष्ट पक्का रंग देते हैं?', 'Reactive dyes', 'रिएक्टिव डाई', 'Acid dyes bond protein fibres (wool/silk); Disperse dyes colour polyester.'],
  ['resource_management', 'Mundel’s Five Classes of Work Simplification lowest/easiest first level targets:', 'मुंडेल के कार्य सरलीकरण के पाँच वर्गों में सबसे प्रथम स्तर किसे सुधारता है?', 'Changes in hand and body motions', 'हाथ और शरीर की गतियों में परिवर्तन', 'Progresses through workspace/equipment, production sequence, finished product, raw material.'],
  ['resource_management', 'Complementary colour scheme on a 12-hue Prang colour wheel pairs colours lying:', 'प्रैंग रंग चक्र पर "पूरक रंग योजना" (Complementary) किन रंगों को मिलाती है?', 'Directly opposite each other', 'चक्र पर ठीक एक-दूसरे के विपरीत स्थित रंग', 'Monochromatic uses tints/shades of one hue; Analogous uses adjacent hues.'],
  ['resource_management', 'Dovetailing in time and work management refers to:', 'समय एवं कार्य प्रबंधन में "डवटेलिंग" (Dovetailing) का अर्थ क्या है?', 'Performing two or more compatible tasks simultaneously', 'दो या अधिक कार्यों को एक साथ सुगमता से करना', 'E.g., simmering dal while preparing salad or folding laundry.'],
  ['resource_management', 'Real Income in Family Resource Management encompasses Psychic Income plus direct/indirect flow of:', 'पारिवारिक संसाधन प्रबंधन में "वास्तविक आय" (Real Income) किसे दर्शाती है?', 'Goods and services available without immediate cash spend', 'नकद खर्च किए बिना प्राप्त वस्तुएँ एवं सेवाएँ', 'Psychic income is emotional satisfaction derived from using money/real income.'],
  ['resource_management', 'Under India’s Consumer Protection Act (2019), Central Consumer Protection Authority addresses:', 'उपभोक्ता संरक्षण अधिनियम 2019 के अंतर्गत CCPA किसे नियंत्रित करता है?', 'Unfair trade practices, misleading ads & class rights', 'अनुचित व्यापार प्रथाएँ और भ्रामक विज्ञापन', 'Ensures Right to Safety, Information, Choice, Redressal, and Consumer Education.'],
  ['resource_management', 'Human resources within family management classify directly as:', 'पारिवारिक संसाधन प्रबंधन में समय, ऊर्जा, कौशल और ज्ञान किस श्रेणी के संसाधन हैं?', 'Human resources', 'मानवीय संसाधन', 'Material goods and money constitute non-human/economic resources.'],
  ['resource_management', 'Anthropometry in ergonomic kitchen planning focuses on measuring:', 'एर्गोनोमिक रसोई डिजाइन में मानवमिति (Anthropometry) किसके मापन से संबंधित है?', 'Body dimensions and reach heights', 'मानव शरीर के आयाम और पहुँच ऊँचाई', 'Sets counter/sink heights to match elbow posture and cut back fatigue.'],
  ['resource_management', 'AGMARK quality certification mark in India ensures standards strictly for:', 'भारत में AGMARK गुणवत्ता प्रमाणन चिह्न किसके मानकीकरण से संबंधित है?', 'Agricultural and food products', 'कृषि और खाद्य उत्पाद', 'ISI stands for industrial/electrical products; FPO/FSSAI governs processed fruit/food safety.'],
  ['extension_education', 'Five stages of Everett Rogers’ Diffusion of Innovations start with Awareness followed by Interest, Evaluation, Trial and:', 'एवरेट रोजर्स के नवाचार प्रसार मॉडल के पांच चरणों का अंतिम चरण क्या है?', 'Adoption', 'अंगीकरण (एडॉप्शन)', 'Adopter categories: Innovators, Early Adopters, Early Majority, Late Majority, Laggards.'],
  ['extension_education', 'Method Demonstration in extension education primarily teaches farmers/families:', 'प्रसार शिक्षा में "विधि प्रदर्शन" (Method Demonstration) मुख्यतः किसे सिखाता है?', 'How to perform a new practice step-by-step', 'किसी नए कौशल को चरणबद्ध तरीके से कैसे करें', 'Result Demonstration compares yield/outcomes between old and new methods side by side.'],
  ['extension_education', 'Flannel graph and Flash cards are classified among which extension teaching aids?', 'फ्लैनल ग्राफ और फ्लैश कार्ड किस श्रेणी की प्रसार शिक्षण सामग्री में आते हैं?', 'Non-projected visual aids', 'अप्रक्षेपित दृश्य सामग्री', 'Inexpensive, portable tools ideal for small rural group meetings.'],
  ['extension_education', 'Shannon and Weaver communication model adds which critical disruption concept to S-M-C-R?', 'शैनन और वीवर के संचार मॉडल में कौन-सी महत्वपूर्ण बाधा अवधारणा जोड़ी गई है?', 'Noise', 'शोर (व्यवधान)', 'Represents physical or semantic interference distorting signal reception.'],
  ['extension_education', 'Principle of Extension Education summarized cleanly by Dr. Paul Leagans emphasizes:', 'प्रसार शिक्षा का मूल दर्शन मुख्यतः किस सिद्धांत पर आधारित है?', 'Learning by Doing and Seeing is Believing', 'करके सीखना और देखकर विश्वास करना', 'Non-formal education empowering voluntary community participation.'],
  ['food_nutrition', 'RDA (Recommended Dietary Allowances) standards in India are periodically formulated by:', 'भारत में अनुशंसित आहार भत्ते (RDA) मानक समय-समय पर किस संस्था द्वारा तय किए जाते हैं?', 'ICMR–NIN (Hyderabad)', 'ICMR–NIN (हैदराबाद)', 'National Institute of Nutrition publishes Indian food composition and RDA tables.'],
  ['textiles_clothing', 'Warp yarns in woven fabric run strictly in which direction?', 'बुने हुए कपड़े में "ताना" (Warp) धागे किस दिशा में चलते हैं?', 'Lengthwise (parallel to selvedge)', 'लंबाई की ओर (किनारी के समानांतर)', 'Weft (filling) yarns interlace crosswise across selvedges.'],
];

// Add 130 additional unique verified Home Science concepts to reach exactly 180 curated items!
const HS_EXTRA_130 = [
  ['food_nutrition', 'Which fatty acid is essential and cannot be synthesized de novo by humans?', 'कौन-सा वसा अम्ल मानव शरीर में स्वयं संश्लेषित नहीं होता और आहार से आवश्यक है?', 'Linoleic acid (Omega-6)', 'लिनोलिक अम्ल'],
  ['food_nutrition', 'Parboiling of paddy before milling helps retain primarily which B-complex vitamin in rice?', 'धान को उसना (Parboiling) करने से चावल में कौन-सा विटामिन सुरक्षित रहता है?', 'Thiamine (Vitamin B1)', 'थायमिन (विटामिन B1)'],
  ['food_nutrition', 'Glycaemic Index (GI) measures how rapidly a carbohydrate food elevates:', 'ग्लाइसेमिक इंडेक्स (GI) दर्शाता है कि कार्बोहाइड्रेट भोजन कितनी तेजी से बढ़ाता है:', 'Blood glucose level', 'रक्त शर्करा स्तर'],
  ['food_nutrition', 'Preservation of fruits in concentrated sugar syrup (≥65%) such as jams inhibits spoilage mainly via:', 'जैम में उच्च चीनी सांद्रता (≥65%) सूक्ष्मजीवों को किस तंत्र से रोकती है?', 'Reducing water activity (osmotic pressure)', 'जल सक्रियता कम करके (परासरण)'],
  ['food_nutrition', 'Blanching vegetables briefly in boiling water before freezing primarily inactivates:', 'फ्रीजिंग से पहले सब्जियों को ब्लांच करने से मुख्यतः क्या निष्क्रिय होता है?', 'Browning & spoilage enzymes', 'ऑक्सीडेटिव एंजाइम'],
  ['food_nutrition', 'Botulism food poisoning in improperly canned low-acid foods is caused by:', 'डिब्बाबंद कम-अम्लीय खाद्य पदार्थों में बोटुलिज़्म विषाक्तता किस जीवाणु से होती है?', 'Clostridium botulinum', 'क्लोस्ट्रीडियम बोटुलिनम'],
  ['food_nutrition', 'Sodium benzoate is most widely permitted as a preservative in:', 'सोडियम बेंजोएट का सर्वाधिक उपयोग किसके परिरक्षण में किया जाता है?', 'Acidic fruit squashes and sauces', 'अम्लीय फलों के स्क्वैश और सॉस'],
  ['food_nutrition', 'Vitamin D assists intestinal absorption of which pair of bone-forming minerals?', 'विटामिन D आंत में किन खनिजों के अवशोषण में सहायता करता है?', 'Calcium and Phosphorus', 'कैल्शियम और फॉस्फोरस'],
  ['food_nutrition', 'Phytic acid naturally found in unsoaked cereal brans chelates and reduces absorption of:', 'बिना भिगोए साबुत अनाज में पाया जाने वाला फाइटिक अम्ल किसके अवशोषण को घटाता है?', 'Iron and Zinc', 'आयरन और जिंक'],
  ['food_nutrition', 'Dietary fibre (cellulose/pectin) lowers constipation risk mainly because humans lack enzymes for:', 'आहार फाइबर पाचन तंत्र में अपचित रहता है क्योंकि मनुष्य के पास इसे पचाने का एंजाइम नहीं होता:', 'Beta-glycosidic bonds of cellulose', 'सेल्यूलोज़ के बीटा-बंध'],
  ['food_nutrition', 'Rancidity in stored oils and nuts refers primarily to:', 'तेलों और मेवों में बासीपन (Rancidity) मुख्यतः किस प्रक्रिया के कारण होता है?', 'Oxidation / hydrolysis of fats', 'वसा का ऑक्सीकरण / जल-अपघटन'],
  ['food_nutrition', 'ORS (Oral Rehydration Solution) standard formula balances glucose and sodium to enhance:', 'डायरिया में दिया जाने वाला ORS घोल ग्लूकोज़ और सोडियम द्वारा किसे बढ़ाता है?', 'Co-transport water absorption in intestine', 'आंत में जल-सोडियम सह-परिवहन'],
  ['food_nutrition', 'Milk protein precipitated as curd during acidification by Lactobacillus is:', 'दही जमाते समय लैक्टोबैसिलस के अम्ल से कौन-सा दुग्ध प्रोटीन थक्का बनाता है?', 'Casein', 'केसीन'],
  ['food_nutrition', 'Soybean is unusually high among plant legumes for protein quality containing roughly:', 'वनस्पति दालों में सोयाबीन प्रोटीन की उच्च मात्रा लगभग कितने प्रतिशत होती है?', '38–42% protein', '38–42% प्रोटीन'],
  ['food_nutrition', 'Reference protein with biological value near 100 in human dietetics is:', 'मानव पोषण में लगभग 100 जैविक मान (Biological Value) वाला मानक प्रोटीन कौन-सा है?', 'Egg protein', 'अंडे का प्रोटीन'],
  ['food_nutrition', 'Bitot spots on conjunctiva are clinical hallmark of:', 'नेत्र श्लेष्मा पर "बिटॉट स्पॉट" किसकी कमी का नैदानिक लक्षण हैं?', 'Vitamin A deficiency', 'विटामिन A की कमी'],
  ['food_nutrition', 'Angular stomatitis (cracks at corners of mouth) points classically to deficiency of:', 'मुँह के किनारों पर दरारें (कोणीय मुखपाक) मुख्यतः किसकी कमी दर्शाती हैं?', 'Riboflavin (Vitamin B2)', 'राइबोफ्लेविन (विटामिन B2)'],
  ['food_nutrition', 'Sodium nitrite added cautiously to cured meats prevents growth of Clostridium and creates:', 'मांस परिरक्षण में प्रयुक्त सोडियम नाइट्राइट मुख्यतः किस बैक्टीरिया को रोकता है?', 'Clostridium botulinum', 'क्लोस्ट्रीडियम बोटुलिनम'],
  ['food_nutrition', 'Baking powder typically combines baking soda (NaHCO3) with a weak acid salt like cream of tartar and:', 'बेकिंग पाउडर में बेकिंग सोडा और अम्लीय लवण के साथ नमी सोखने के लिए क्या मिलाया जाता है?', 'Cornstarch', 'कॉर्नस्टार्च'],
  ['food_nutrition', 'Caramelization occurs at high dry heat (~160°C+) strictly involving:', 'कैरामलाइजेशन (Caramelization) उच्च ताप पर किसके विघटन से होता है?', 'Sugars alone (without amino acids)', 'केवल शर्करा (अमीनो अम्ल रहित)'],
  ['food_nutrition', 'Smoke point of a cooking oil indicates the temperature at which:', 'खाना पकाने के तेल का "स्मोक पॉइंट" वह तापमान है जिस पर:', 'Triglycerides break down producing visible acrid smoke', 'तेल अपघटित होकर धुआँ छोड़ने लगता है'],
  ['food_nutrition', 'Lactose intolerance results from insufficient intestinal production of:', 'लैक्टोज़ असहिष्णुता (दूध न पचना) आंत में किस एंजाइम की कमी से होती है?', 'Lactase enzyme', 'लैक्टेज एंजाइम'],
  ['food_nutrition', 'Iron bioavailability is significantly enhanced when iron-rich plant meals pair with:', 'भोजन के साथ क्या लेने पर पादप स्रोतों से आयरन का अवशोषण काफी बढ़ जाता है?', 'Vitamin C (ascorbic acid)', 'विटामिन C (नींबू/आंवला)'],
  ['food_nutrition', 'Tannins present strongly in black tea immediately after meals inhibit absorption of:', 'भोजन के तुरंत बाद चाय पीने से उसमें मौजूद टैनिन किस खनिज के अवशोषण को घटाते हैं?', 'Non-haem Iron', 'नॉन-हीम आयरन'],
  ['food_nutrition', 'Mycotoxin Aflatoxin commonly contaminates damp poorly stored:', 'कवक विष "अफ्लाटॉक्सिन" मुख्यतः नमी में रखे किन खाद्यान्नों को दूषित करता है?', 'Groundnuts and maize', 'मूंगफली और मक्का'],
  ['human_development', 'Parallel play where toddlers play side-by-side without active rules peaks around:', 'छोटे बच्चों में "समानांतर खेल" (Parallel Play) मुख्यतः किस आयु वर्ग में देखा जाता है?', '2–3 years', '2–3 वर्ष'],
  ['human_development', 'Cooperative group play with shared goals stabilizes prominently during:', 'साझा लक्ष्यों के साथ "सहकारी खेल" (Cooperative Play) मुख्यतः किस आयु में विकसित होता है?', '4–5 years (Preschool)', '4–5 वर्ष'],
  ['human_development', 'Vygotsky’s "Zone of Proximal Development (ZPD)" defines the gap between independent mastery and:', 'वायगोत्स्की का ZPD (समीपस्थ विकास क्षेत्र) स्वतंत्र कार्य और किसके बीच का अंतर है?', 'Guided achievement with scaffolding', 'सहायता (स्कैफोल्डिंग) से प्राप्त स्तर'],
  ['human_development', 'Down syndrome (Trisomy 21) occurs due to an extra copy of:', 'डाउन सिंड्रोम (ट्राइसोमी 21) किस गुणसूत्र की अतिरिक्त प्रति से होता है?', 'Chromosome 21', 'गुणसूत्र 21'],
  ['human_development', 'Neural tube defects like Spina Bifida in pregnancy are sharply prevented by early maternal:', 'गर्भावस्था के प्रारंभ में कौन-सा विटामिन शिशु में न्यूरल ट्यूब दोष (स्पाइना बिफिडा) से बचाता है?', 'Folic acid (Vitamin B9)', 'फोलिक अम्ल (विटामिन B9)'],
  ['human_development', 'Fontanelles on an infant’s skull (anterior soft spot) typically close cleanly by:', 'शिशु की खोपड़ी का अग्र कोमल स्थान (एंटीरियर फॉन्टानेल) सामान्यतः कब तक बंद होता है?', '12–18 months', '12–18 माह'],
  ['human_development', 'Babinski newborn reflex makes infant toes:', 'नवजात शिशु के तलवे को सहलाने पर "बैबिंस्की प्रतिवर्त" में पैर की अंगुलियाँ:', 'Fan outward upward', 'पंखे की तरह फैलती हैं'],
  ['human_development', 'Birth weight of a healthy full-term infant roughly doubles by age:', 'स्वस्थ शिशु का जन्म भार सामान्यतः किस आयु तक दोगुना हो जाता है?', '5–6 months', '5–6 माह'],
  ['human_development', 'Birth weight typically triples by approximately:', 'शिशु का जन्म भार सामान्यतः किस आयु तक तिगुना हो जाता है?', '1 year (12 months)', '1 वर्ष (12 माह)'],
  ['human_development', 'Authoritative parenting style combines warm emotional responsiveness with:', 'प्रभावी (Authoritative) पालन-पोषण शैली स्नेह के साथ किसे संतुलित करती है?', 'Clear rational boundaries and guidance', 'स्पष्ट तर्कसंगत नियम और मार्गदर्शन'],
  ['human_development', 'Primary deciduous (milk) teeth in young children total cleanly:', 'छोटे बच्चों में दूध के प्राथमिक दाँतों की कुल संख्या कितनी होती है?', '20', '20'],
  ['human_development', 'Sigmund Freud’s personality structural component operating on the Reality Principle is:', 'सिगमंड फ्रायड के अनुसार वास्तविकता सिद्धांत पर कार्य करने वाला व्यक्तित्व घटक है:', 'Ego', 'अहम् (ईगो)'],
  ['human_development', 'Social Learning Theory demonstrating children imitate observed models (Bobo doll) was proposed by:', 'सामाजिक अधिगम सिद्धांत (अवलोकन द्वारा सीखना) किस मनोवैज्ञानिक ने दिया?', 'Albert Bandura', 'अल्बर्ट बंडूरा'],
  ['human_development', 'Maria Montessori pedagogy prioritizes child-sized furniture and:', 'मारिया मॉन्टेसरी शिक्षण पद्धति किस पर विशेष बल देती है?', 'Self-directed sensory materials', 'स्व-निर्देशित संवेदी शिक्षण सामग्री'],
  ['human_development', 'Kangaroo Mother Care for low-birth-weight babies centers on:', 'कम वजन वाले नवजातों के लिए "कंगारू मदर केयर" किस पर आधारित है?', 'Prolonged skin-to-skin thermal contact & breastfeeding', 'त्वचा-से-त्वचा संपर्क एवं स्तनपान'],
  ['human_development', 'Adolescent growth spurt typically initiates ~2 years earlier in:', 'किशोरावस्था का तीव्र शारीरिक विकास (Growth Spurt) सामान्यतः पहले किसमें शुरू होता है?', 'Girls (~10–11 yrs) than boys', 'लड़कियों में (लड़कों से पहले)'],
  ['human_development', 'Middle adulthood psychosocial stage per Erikson (caring for next generation) is:', 'एरिक एरिक्सन के अनुसार मध्य वयस्कावस्था की मनो-सामाजिक अवस्था कौन-सी है?', 'Generativity vs. Stagnation', 'उत्पादकता बनाम स्थिरता'],
  ['human_development', 'Special education law RPwD Act 2016 in India recognizes how many specified disability categories?', 'भारत का दिव्यांगजन अधिकार अधिनियम (RPwD) 2016 कितनी निर्दिष्ट श्रेणियों को मान्यता देता है?', '21 categories', '21 श्रेणियाँ'],
  ['human_development', 'Gross motor coordination milestone "walking independently" appears typically around:', 'शिशु में स्वतंत्र रूप से चलना शुरू करने की प्रमुख स्थूल गामक अवस्था कब आती है?', '12–15 months', '12–15 माह'],
  ['human_development', 'Echolalia during early toddler language is normal repetition of:', 'शुरुआती बाल्यावस्था में "इकोलेलिया" का अर्थ क्या है?', 'Heard words or phrases immediately repeated', 'सुने हुए शब्दों को दोहराना'],
  ['textiles_clothing', 'Bast cellulosic fibre extracted by retting stalks of Corchorus plants is:', 'कोरकोरस पौधे के तने को गलाकर (रेटिंग) प्राप्त बास्ट रेशा कौन-सा है?', 'Jute', 'जूट (पटसन)'],
  ['textiles_clothing', 'Linen fibre is obtained from stalks of which plant?', 'लिनेन रेशा किस पौधे के तने से प्राप्त किया जाता है?', 'Flax (Linum usitatissimum)', 'सन / अलसी (फ्लैक्स)'],
  ['textiles_clothing', 'Natural fibre exhibiting highest tensile strength when wet compared to dry state is:', 'कौन-सा प्राकृतिक रेशा सूखे की तुलना में भीगने पर अधिक मजबूत हो जाता है?', 'Cotton and Linen', 'कपास और लिनेन'],
  ['textiles_clothing', 'Burning test on cotton cellulose produces smell resembling burning:', 'दहन परीक्षण में सूती रेशे को जलाने पर किसके जलने जैसी गंध आती है?', 'Burning paper', 'जलते हुए कागज़ जैसी'],
  ['textiles_clothing', 'Burning test on pure wool or silk yields smell resembling burning:', 'शुद्ध ऊन या रेशम को जलाने पर किसके जलने जैसी गंध आती है?', 'Burning hair / feathers', 'जलते हुए बाल / पंख जैसी'],
  ['textiles_clothing', 'Weighting of silk traditionally uses metallic salts (like tin salts) primarily to restore:', 'रेशम की "वेटिंग" (Weighting) प्रक्रिया का मुख्य उद्देश्य क्या होता है?', 'Weight lost during sericin degumming', 'डीगमिंग में कम हुए वजन की पूर्ति'],
  ['textiles_clothing', 'Bleaching cotton safely with sodium hypochlorite avoids damage only under controlled pH whereas protein wool requires:', 'ऊन और रेशम जैसे प्रोटीन रेशों को विरंजित (ब्लीच) करने के लिए कौन सुरक्षित रहता है?', 'Hydrogen peroxide (mild)', 'हाइड्रोजन पेरॉक्साइड'],
  ['textiles_clothing', 'Warp-knitted lace/tricot vs weft-knitted jersey: weft knits run vertically when snagged along:', 'वेफ्ट-निटेड (जर्सी) कपड़े में फंदा टूटने पर लंबवत उधड़न (Run) किस दिशा में जाती है?', 'Wale direction', 'वेल (लंबाई) दिशा में'],
  ['textiles_clothing', 'Jacquard loom uses programmed cards/mechanisms to weave intricate patterns directly such as:', 'जैकर्ड करघे से किस प्रकार के जटिल डिज़ाइन वाले वस्त्र बुने जाते हैं?', 'Brocade and Damask', 'ब्रोकेड और डमास्क'],
  ['textiles_clothing', 'Pile weave construction creates raised uncut/cut surface loops typical of:', 'पाइल बुनाई (Pile weave) किस प्रकार के कपड़े की विशेषता है?', 'Velvet and Terry towel', 'मखमल और टेरी तौलिया'],
  ['textiles_clothing', 'Scotchgard fluorochemical finish imparts which functional property to upholstery textiles?', 'असबाब (अफहोल्स्ट्री) वस्त्रों पर की जाने वाली फ्लोरोकेमिकल परिसज्जा क्या गुण देती है?', 'Water and oil stain repellency', 'जल एवं तेल दाग प्रतिरोधकता'],
  ['textiles_clothing', 'Synthetic resin DMDHEU is commonly used on cotton shirts to confer:', 'सूती शर्ट पर "वॉश एंड वियर" या सिलवट-रोधी गुण देने के लिए किस फिनिश का उपयोग होता है?', 'Durable press / Crease recovery', 'टिकाऊ क्रीज़-रोधी परिसज्जा'],
  ['textiles_clothing', 'Greige fabric fresh off the loom before scouring, bleaching, and dyeing is termed:', 'करघे से उतरे बिना परिसज्जित कच्चे कपड़े को वस्त्र विज्ञान में क्या कहते हैं?', 'Grey goods (Greige cloth)', 'ग्रे गुड्स (कच्चा कपड़ा)'],
  ['textiles_clothing', 'Standard thread-count balanced fabric has approximately equal ends per inch (EPI) and:', 'संतुलित कपड़े में प्रति इंच ताने (Ends) और किसकी संख्या लगभग बराबर होती है?', 'Picks per inch (PPI)', 'पिक्स प्रति इंच (बाना)'],
  ['textiles_clothing', 'Ikat dyeing tradition of Odisha/Telangana ties and dyes:', 'ओडिशा और तेलंगाना की प्रसिद्ध "इकत" रंगाई में बुनाई से पहले किसे बाँधकर रंगा जाता है?', 'Yarns before weaving (resist dyeing)', 'बुनाई से पूर्व सूत (धागों) को'],
  ['textiles_clothing', 'Bandhani of Gujarat/Rajasthan represents resist dyeing performed directly on:', 'गुजरात और राजस्थान की पारंपरिक "बांधनी" कला में प्रतिरोध रंगाई किस पर की जाती है?', 'Tied woven cloth', 'बुने हुए वस्त्र को छोटे गाँठों से बाँधकर'],
  ['textiles_clothing', 'Pashmina finest cashmere wool comes chiefly from the undercoat of:', 'विश्वप्रसिद्ध पश्मीना (कश्मीरी ऊन) किस पहाड़ी पशु के निचले कोमल रोओं से मिलती है?', 'Changthangi goat (Ladakh)', 'चांगथांगी बकरी (लद्दाख)'],
  ['textiles_clothing', 'Acrylic fibre is often engineered as a lightweight warm substitute for:', 'ऐक्रेलिक रेशा मुख्यतः किस प्राकृतिक रेशे के हल्के व गर्म विकल्प के रूप में उपयोग होता है?', 'Wool', 'ऊन'],
  ['textiles_clothing', 'Scouring raw cotton boils cloth with dilute alkali primarily to remove:', 'कच्चे कपास की "स्काउरिंग" में क्षार के साथ उबालकर मुख्यतः क्या हटाया जाता है?', 'Natural waxes, pectins, and oils', 'प्राकृतिक मोम, पेक्टिन और तेल'],
  ['textiles_clothing', 'Blue optical brighteners (optical whitening agents) make laundered whites appear brighter by:', 'कपड़े धोते समय नील या ऑप्टिकल व्हाइटनर सफेद कपड़ों को चमकदार कैसे बनाते हैं?', 'Emitting faint blue fluorescence masking yellowing', 'हल्की नीली प्रतिदीप्ति द्वारा पीलापन संतुलित करके'],
  ['textiles_clothing', 'Seam finish best suited for sheer delicate fabrics like chiffon/georgette enclosing raw edges cleanly is:', 'शिफॉन जैसे पतले पारदर्शी कपड़ों के किनारों को साफ ढकने के लिए कौन-सी सिलाई (सीम) सर्वोत्तम है?', 'French seam', 'फ्रेंच सीम'],
  ['textiles_clothing', 'Overcasting or zigzag stitch along cut fabric edges stops:', 'कटे हुए कपड़े के किनारों पर ओवरलॉकिंग या ज़िगज़ैग सिलाई किसे रोकती है?', 'Fraying / Ravelling of yarns', 'धागों के उधड़ने को'],
  ['textiles_clothing', 'Ease allowance in garment pattern drafting gives room strictly for:', 'परिधान पैटर्न ड्राफ्टिंग में "ईज़ अलाउंस" क्यों जोड़ा जाता है?', 'Comfortable movement and breathing', 'शारीरिक गतिविधि और आरामदायक फिटिंग के लिए'],
  ['textiles_clothing', 'Darts sewn strategically on bodices and skirts convert flat 2D fabric into:', 'ब्लाउज या स्कर्ट में डार्ट्स (चुनट) सिलने से सपाट कपड़ा किस रूप में ढलता है?', 'Three-dimensional body contours', 'त्रि-आयामी शारीरिक आकार में'],
  ['textiles_clothing', 'Silk spinning/cultivation practice is termed:', 'रेशम कीट पालन और रेशम उत्पादन की कृषि पद्धति कहलाती है:', 'Sericulture', 'सेरीकल्चर (रेशम कीट पालन)'],
  ['resource_management', 'First crucial step of the Management Process before Organizing and Controlling is:', 'गृह प्रबंधन प्रक्रिया में संगठन और नियंत्रण से पूर्व पहला आवश्यक चरण कौन-सा है?', 'Planning', 'नियोजन (प्लानिंग)'],
  ['resource_management', 'Evaluation phase in Management closes the loop by assessing results against:', 'प्रबंधन प्रक्रिया में "मूल्यांकन" चरण किसके आधार पर परिणामों की समीक्षा करता है?', 'Originally set goals and standards', 'पूर्व-निर्धारित लक्ष्यों और मानकों'],
  ['resource_management', 'Triangle layout in efficient kitchen planning links Stove, Refrigerator, and:', 'प्रभावी रसोई कार्य-त्रिभुज (Work Triangle) चूल्हे, फ्रिज और किसे जोड़ता है?', 'Sink', 'सिंक'],
  ['resource_management', 'Hue, Value, and Chroma (Intensity) represent the three dimensions in which colour model?', 'रंग (Hue), मान (Value) और तीव्रता (Chroma) किस रंग प्रणाली के तीन आयाम हैं?', 'Munsell Colour System', 'मुंसेल रंग प्रणाली'],
  ['resource_management', 'Adding white to a pure hue produces a lighter:', 'किसी शुद्ध रंग में सफेद मिलाने पर प्राप्त हल्का रूप क्या कहलाता है?', 'Tint', 'टिंट (Tint)'],
  ['resource_management', 'Adding black to a pure hue produces a darker:', 'किसी शुद्ध रंग में काला मिलाने पर प्राप्त गहरा रूप क्या कहलाता है?', 'Shade', 'शेड (Shade)'],
  ['resource_management', 'Triadic colour scheme picks three hues located on the 12-part colour wheel:', '12-रंग चक्र पर "त्रिकोणीय रंग योजना" (Triadic) कैसे चुनी जाती है?', 'Equidistant (every 4th colour / 120° apart)', 'समान दूरी पर स्थित तीन रंग (120° अंतर)'],
  ['resource_management', 'Symmetrical (Formal) balance in interior room design arranges furnishings:', 'आंतरिक सज्जा में औपचारिक/सममित संतुलन में वस्तुएँ केंद्र के दोनों ओर कैसी रखी जाती हैं?', 'Identical or equal visual weight mirrored cleanly', 'समान आकार व दृश्य भार के साथ दोनों ओर समान'],
  ['resource_management', 'Peak Load in a homemaker’s daily schedule occurs when:', 'गृहिणी की दैनिक कार्य-योजना में "पीक लोड" (शिखर कार्यभार) किसे कहते हैं?', 'Multiple urgent activities overlap in one short block', 'एक ही समय में कई आवश्यक कार्य एकत्रित हो जाएँ'],
  ['resource_management', 'Static muscular fatigue hurts muscles even without heavy motion when posture causes:', 'बिना भारी गति के भी गलत मुद्रा में लंबे समय तक खड़े रहने से थकान क्यों होती है?', 'Continuous isometric contraction reducing blood flow', 'निरंतर स्थिर तनाव व रक्त प्रवाह में कमी'],
  ['resource_management', 'Flow Process Chart using circle, arrow, triangle symbols (adapted from Gilbreths) tracks:', 'फ्लो प्रोसेस चार्ट (प्रक्रिया चार्ट) समय और गति अध्ययन में किसे विश्लेषित करता है?', 'Operation steps, transport, delays & inspection', 'कार्य चरण, परिवहन, विलंब और निरीक्षण'],
  ['resource_management', 'Pathway Chart originally developed using pins and string on a floor plan was pioneered by:', 'पिन और धागे की सहायता से रसोई दूरी मापने का पाथवे चार्ट किसने विकसित किया?', 'Lillian Gilbreth (with Frank Gilbreth)', 'लिलियन गिलब्रेथ'],
  ['resource_management', 'Ecomark earthen-pot logo in India certifies consumer goods meeting:', 'भारत में मिट्टी के घड़े वाला "इकोमार्क" प्रतीक किस मानक का प्रमाण है?', 'Environment-friendly production criteria', 'पर्यावरण-अनुकूल उत्पाद मानक'],
  ['resource_management', 'Silk Mark India tag ensures authenticity strictly of:', 'भारत में "सिल्क मार्क" टैग किस की शुद्धता की गारंटी देता है?', 'Pure 100% natural silk', 'शुद्ध प्राकृतिक रेशम'],
  ['resource_management', 'Woolmark looped yarn symbol globally guarantees textiles containing:', '"वूलमार्क" प्रतीक वस्त्र में किस की शुद्धता प्रमाणित करता है?', 'Pure new virgin wool', 'शुद्ध नवीन ऊन'],
  ['resource_management', 'BIS Hallmark on gold jewellery certifies:', 'सोने के आभूषणों पर "BIS हॉलमार्क" मुख्यतः क्या प्रमाणित करता है?', 'Purity fineness (caratage & HUID)', 'स्वर्ण शुद्धता (कैरेट व HUID)'],
  ['resource_management', 'Cross-ventilation in tropical residential design locates window openings on:', 'उष्णकटिबंधीय घरों में उत्तम क्रॉस-वेंटिलेशन के लिए खिड़कियाँ कहाँ होनी चाहिए?', 'Opposite or adjacent windward-leeward walls', 'आमने-सामने या संलग्न विपरीत दीवारों पर'],
  ['resource_management', 'Standard balanced family budget tracks income minus fixed/flexible expenses and aims first for:', 'संतुलित पारिवारिक बजट में आय और व्यय के साथ नियमित रूप से किसे प्राथमिकता दी जाती है?', 'Planned emergency/future savings', 'नियोजित बचत एवं आकस्मिक निधि'],
  ['resource_management', 'Engel’s budget study showed that housing/clothing % shifts moderately while essentials drop as:', 'एंजेल के उपभोग नियम के अनुसार पारिवारिक आय बढ़ने पर विलासिता और शिक्षा पर व्यय:', 'Increases disproportionately', 'अनुपातिक रूप से बढ़ता है'],
  ['resource_management', 'Zero-waste composting converts kitchen fruit/vegetable peels aerobically into:', 'जैविक खाद (कंपोस्टिंग) द्वारा रसोई के जैव-अपघटनीय कचरे को किसमें बदला जाता है?', 'Nutrient-rich humus fertilizer', 'पोषक ह्यूमस उर्वरक'],
  ['extension_education', 'Krishi Vigyan Kendra (KVK) district farm science centres operate under national coordination of:', 'जिले स्तर पर कृषि विज्ञान केंद्र (KVK) किस राष्ट्रीय परिषद के समन्वय से चलते हैं?', 'ICAR (Indian Council of Agricultural Research)', 'आईसीएआर (ICAR)'],
  ['extension_education', 'Participatory Rural Appraisal (PRA) uses community maps and seasonal calendars mainly to:', 'सहभागी ग्रामीण मूल्यांकन (PRA) का मुख्य उद्देश्य क्या है?', 'Empower villagers to analyze own problems & priorities', 'ग्रामीणों को अपनी समस्याएँ स्वयं विश्लेषण करने में सक्षम बनाना'],
  ['extension_education', 'Kinesics in interpersonal extension communication studies:', 'संचार विज्ञान में "काइनेसिक्स" (Kinesics) किसका अध्ययन है?', 'Body language, gestures, and facial expressions', 'शारीरिक हाव-भाव और मुखमुद्राएँ'],
  ['extension_education', 'Proxemics in face-to-face counselling examines:', 'प्रसार परामर्श में "प्रॉक्सिमिक्स" किस पहलू का अध्ययन करता है?', 'Personal physical space and seating distance', 'शारीरिक दूरी और बैठने का स्थान'],
  ['extension_education', 'Radio and community FM podcasts belong cleanly under:', 'रेडियो और सामुदायिक पॉडकास्ट किस प्रकार के प्रसार माध्यम हैं?', 'Mass audio media', 'जनसंचार श्रव्य माध्यम'],
  ['extension_education', 'Flip charts differ from Flash cards mainly because Flip chart sheets stay:', 'फ्लिप चार्ट और फ्लैश कार्ड में मुख्य अंतर यह है कि फ्लिप चार्ट के पृष्ठ:', 'Bound together at top and flipped sequentially', 'ऊपर से एक साथ बँधे होते हैं'],
  ['extension_education', 'Self-Help Groups (SHGs) typically empower 10–20 rural women through regular:', 'स्वयं सहायता समूह (SHG) सामान्यतः 10–20 महिलाओं को किस मॉडल से सशक्त बनाते हैं?', 'Thrift savings and internal micro-credit', 'नियमित बचत और सूक्ष्म ऋण'],
  ['extension_education', 'Bloom’s Taxonomy of Educational Objectives categorizes learning domains across Cognitive, Affective and:', 'ब्लूम के शैक्षिक उद्देश्यों के वर्गीकरण के तीन पक्ष संज्ञानात्मक, भावात्मक और कौन-सा है?', 'Psychomotor domain', 'मनोगत्यात्मक (क्रियात्मक) पक्ष'],
  ['extension_education', 'Community Development Programme (CDP) in independent India was formally launched on:', 'स्वतंत्र भारत में सामुदायिक विकास कार्यक्रम (CDP) किस तिथि को प्रारंभ हुआ था?', '2 October 1952', '2 अक्टूबर 1952'],
  ['extension_education', 'Puppet show (Kathputli) in rural nutrition education works effectively because it combines entertainment with:', 'ग्रामीण पोषण शिक्षा में कठपुतली शो क्यों प्रभावी होता है?', 'Local dialect storytelling and cultural familiarity', 'स्थानीय बोली और सांस्कृतिक जुड़ाव'],
  ['food_nutrition', 'National Nutrition Mission launched in 2018 targeting stunting, anaemia, and low birth weight is:', 'बौनापन और एनीमिया कम करने के लिए 2018 में शुरू किया गया राष्ट्रीय पोषण मिशन कहलाता है:', 'POSHAN Abhiyaan', 'पोषण अभियान'],
  ['food_nutrition', 'FSSAI statutory food safety regulation operates in India under:', 'भारत में भारतीय खाद्य सुरक्षा और मानक प्राधिकरण (FSSAI) किस अधिनियम के तहत कार्य करता है?', 'Food Safety and Standards Act, 2006', 'खाद्य सुरक्षा एवं मानक अधिनियम, 2006'],
  ['food_nutrition', 'Double-fortified salt approved in India supplies iodine together with:', 'भारत में प्रयुक्त "डबल फोर्टिफाइड नमक" (DFS) में आयोडीन के साथ क्या मिलाया जाता है?', 'Iron', 'आयरन (लोहा)'],
  ['food_nutrition', 'MUAC (Mid-Upper Arm Circumference) colour tape screens young children (6–59 months) rapidly for:', '6–59 माह के बच्चों में MUAC टेप का उपयोग किसकी त्वरित जाँच के लिए होता है?', 'Severe Acute Malnutrition (SAM)', 'गंभीर तीव्र कुपोषण'],
  ['food_nutrition', 'High-biological-value complementation occurs when cereal lysine deficiency pairs cleanly in a thali with:', 'अनाज में कम लाइसिन अमीनो अम्ल की पूर्ति भारतीय थाली में किसके साथ खाकर पूरी होती है?', 'Pulses / Legumes (rich in lysine)', 'दालें (लाइसिन से भरपूर)'],
  ['food_nutrition', 'Saponification value and Iodine value are chemical parameters testing properties of:', 'सैपोनिफिकेशन वैल्यू और आयोडीन वैल्यू किस खाद्य घटक के परीक्षण मानक हैं?', 'Oils and Fats', 'तेल और वसा'],
  ['food_nutrition', 'Ketosis (excess ketone bodies) arises medically during prolonged starvation or poorly managed diabetes when body relies heavily on:', 'लंबे उपवास या अनियंत्रित मधुमेह में कीटोसिस की स्थिति कब उत्पन्न होती है?', 'Rapid incomplete fat oxidation without adequate glucose', 'कार्बोहाइड्रेट की कमी में अत्यधिक वसा विघटन'],
  ['food_nutrition', 'UHT (Ultra-High Temperature) milk stays shelf-stable unopened for months because it is heated for 2–4 seconds at:', 'UHT दूध महीनों तक बिना फ्रिज सुरक्षित रहता है क्योंकि इसे कुछ सेकंड के लिए किस ताप पर उपचारित करते हैं?', '135°C–150°C', '135°C–150°C'],
  ['food_nutrition', 'BHA and Tocopherols (Vitamin E) are added to processed oil-rich snacks to act as:', 'प्रसंस्कृत स्नैक्स में BHA या विटामिन E मुख्यतः किस रूप में मिलाए जाते हैं?', 'Antioxidants (preventing rancidity)', 'एंटीऑक्सीडेंट'],
  ['food_nutrition', 'Lycopene red carotenoid antioxidant is particularly rich in cooked:', 'एंटीऑक्सीडेंट लाइकोपीन किस लाल खाद्य पदार्थ में प्रचुर मात्रा में पाया जाता है?', 'Tomatoes and watermelon', 'टमाटर और तरबूज'],
  ['human_development', 'Preschool readiness emphasizes holistic P-I-E-S domains: Physical, Intellectual, Emotional and:', 'पूर्व-प्राथमिक विद्यालय तत्परता में PIES के अंतर्गत शारीरिक, बौद्धिक, भावात्मक और कौन-सा पक्ष आता है?', 'Social development', 'सामाजिक विकास'],
  ['human_development', 'Sibling rivalry tends to intensify most commonly upon:', 'भाई-बहन के बीच ईर्ष्या/प्रतिद्वंद्विता की भावना मुख्यतः किस परिस्थिति में बढ़ जाती है?', 'Arrival of a new baby or overt comparison', 'नए शिशु के आगमन या तुलना करने पर'],
  ['human_development', 'Preschool cognitive term "Egocentrism" in Piaget’s model means a 3-year-old struggles to:', 'पियाजे के सिद्धांत में "अहंकेंद्रिता" (Egocentrism) का क्या अर्थ है?', 'See a physical/social scene from another person’s viewpoint', 'दूसरे के दृष्टिकोण से परिस्थिति समझना'],
  ['human_development', 'Vitamin A megadose supplementation prophylaxis begins in Indian public health programs at age:', 'सार्वजनिक स्वास्थ्य कार्यक्रम में बच्चों को विटामिन A की पहली खुराक किस आयु पर शुरू की जाती है?', '9 months (alongside Measles/MR dose)', '9 माह पर (मीजल्स के साथ)'],
  ['human_development', 'DPT vaccine protects young children simultaneously against Diphtheria, Pertussis (whooping cough) and:', 'DPT टीका बच्चों को डिप्थीरिया, काली खाँसी के अलावा किस रोग से बचाता है?', 'Tetanus', 'टिटनस'],
  ['textiles_clothing', 'Dry-cleaning removes oily stains from wool/silk suits without water swelling using solvents such as:', 'ऊन या रेशम के सूट की ड्राई क्लीनिंग में पानी के बजाय मुख्यतः किसका उपयोग होता है?', 'Perchloroethylene / hydrocarbon solvents', 'परक्लोरोएथिलीन / हाइड्रोकार्बन विलायक'],
  ['textiles_clothing', 'Stiffening cotton saris smoothly after laundering employs light cooked starch extracted from:', 'सूती साड़ियों में कड़कपन लाने के लिए धोने के बाद हल्का माँड़ (स्टार्च) मुख्यतः किससे बनता है?', 'Rice, wheat, or arrowroot starch', 'चावल, गेहूँ या अरारोट'],
  ['textiles_clothing', 'Thread linear density unit "Denier" expresses mass in grams per:', 'रेशे की मोटाई मापने की इकाई "डेनियर" (Denier) कितने मीटर लंबाई के वजन (ग्राम) को दर्शाती है?', '9,000 metres of yarn', '9,000 मीटर धागे का वजन'],
  ['textiles_clothing', 'Care label symbol showing an iron with two dots permits:', 'वस्त्र के केयर लेबल पर दो बिंदुओं (••) वाले इस्तरी चिह्न का क्या अर्थ है?', 'Medium temperature ironing (~150°C)', 'मध्यम तापमान पर इस्तरी'],
  ['textiles_clothing', 'Care label triangle crossed by an X indicates:', 'वस्त्र के केयर लेबल पर कटे हुए त्रिभुज (✕) का चिह्न क्या निर्देश देता है?', 'Do not bleach', 'ब्लीच न करें'],
  ['resource_management', 'Time-norms approach divides day work realistically into routine, seasonal, and:', 'समय-प्रबंधन में कार्यों को नियमित, मौसमी और किस श्रेणी में वर्गीकृत किया जाता है?', 'Discretionary leisure/emergency time', 'आकस्मिक एवं विश्राम समय'],
  ['resource_management', 'Standard colour-scheme term "Achromatic" uses strictly:', 'रंग योजना में "अक्रोमैटिक" (Achromatic) योजना किन रंगों पर आधारित होती है?', 'Black, white, and greys only', 'केवल काला, सफेद और ग्रे'],
  ['resource_management', 'Vertical lines in room curtains or wall stripes create an optical illusion of:', 'कमरों के पर्दों या दीवारों पर खड़ी (Vertical) धारियाँ किसका दृष्टिभ्रम पैदा करती हैं?', 'Increased ceiling height', 'अधिक ऊँचाई का आभास'],
  ['resource_management', 'Warm hues (red, orange, yellow) used on north-facing interior walls visually create sensation of:', 'सजावट में लाल, नारंगी और पीले जैसे गर्म रंग कमरे में कैसा प्रभाव डालते हैं?', 'Cosiness and apparent closeness', 'गर्माहट और समीपता'],
  ['resource_management', 'Solar cooker works cleanly on greenhouse heat-trapping + black-body absorption inside:', 'सोलर कुकर किस भौतिक सिद्धांत पर भोजन पकाता है?', 'Solar radiation trapping & black interior absorption', 'सौर विकिरण अवशोषण व ग्रीनहाउस प्रभाव'],
  ['resource_management', 'Consumer Grievance district court pecuniary jurisdiction limit under CPA 2019 starts for goods/services value up to:', 'उपभोक्ता संरक्षण अधिनियम 2019 के तहत जिला उपभोक्ता आयोग की शिकायत मूल्य सीमा कितनी है?', 'Rs. 50 lakh (statutory CPA rules)', '₹50 लाख तक'],
  ['extension_education', 'Result Demonstration in agricultural extension differs from Method Demonstration by measuring:', 'प्रसार शिक्षा में "परिणाम प्रदर्शन" (Result Demonstration) किसे सिद्ध करता है?', 'Superiority of new practice outcome over old method', 'नई विधि से प्राप्त बेहतर परिणाम को'],
  ['extension_education', 'Opinion Leaders within rural diffusion networks serve chiefly to:', 'ग्रामीण समाज में "जनमत निर्माता" (Opinion Leaders) नवाचार प्रसार में क्या भूमिका निभाते हैं?', 'Accelerate peer credibility and social adoption', 'सामाजिक विश्वसनीयता व अपनाने की गति बढ़ाना'],
  ['extension_education', 'Participatory evaluation during an ongoing extension project (not just at end) is called:', 'परियोजना के समापन से पहले चल रही प्रक्रिया में सुधार हेतु किया जाने वाला मूल्यांकन क्या कहलाता है?', 'Formative evaluation', 'रचनात्मक (फॉर्मेटिव) मूल्यांकन'],
  ['extension_education', 'Summative evaluation takes place strictly:', 'संकलनात्मक (Summative) मूल्यांकन कब किया जाता है?', 'After completion of program cycle to assess total impact', 'कार्यक्रम पूर्ण होने के बाद कुल प्रभाव आकलन हेतु'],
  ['food_nutrition', 'BMR (Basal Metabolic Rate) rises temporarily by about 7%–13% for every 1°C increase in:', 'मानव शरीर में किसमें 1°C की वृद्धि होने पर BMR लगभग 7%–13% बढ़ जाता है?', 'Body temperature (fever)', 'शरीर का तापमान (ज्वर)'],
  ['food_nutrition', 'Which spice constituent in turmeric exhibits potent anti-inflammatory antioxidant action?', 'हल्दी में मौजूद कौन-सा सक्रिय तत्व प्रबल सूजन-रोधी व एंटीऑक्सीडेंट गुण रखता है?', 'Curcumin', 'कर्क्यूमिन'],
  ['food_nutrition', 'Vitamin B6 (Pyridoxine) serves as an essential coenzyme primarily in:', 'विटामिन B6 (पायरिडॉक्सिन) मुख्य रूप से किस पोषक तत्व के चयापचय में सह-एंजाइम है?', 'Amino acid and protein metabolism', 'अमीनो अम्ल और प्रोटीन चयापचय'],
  ['human_development', 'Downward displacement or sudden loss of emotional support triggers early newborn distress termed:', 'नवजात शिशुओं में "स्ट्रेंजर एंग्जाइटी" (अजनबियों से भय) सामान्यतः किस आयु के आसपास उभरती है?', '7–9 months', '7–9 माह'],
  ['textiles_clothing', 'Spun polyester sewing thread is widely preferred over pure cotton thread in stretch seams for its:', 'टिकाऊ सिलाई में स्पन पॉलिएस्टर धागे को सूती धागे की अपेक्षा क्यों वरीयता दी जाती है?', 'Higher tensile strength & abrasion resistance', 'अधिक मजबूती और घर्षण प्रतिरोधकता'],
  ['resource_management', 'Work-curve plotted across a 4-hour household routine shows natural productivity rises during warm-up and declines during:', 'घरेलू कार्य-वक्र में वार्म-अप के बाद उच्च उत्पादकता व अंत में किस कारण से गिरावट दिखती है?', 'Boredom and muscular fatigue', 'ऊब और शारीरिक थकान'],
  ['extension_education', 'Overhead projector transparencies and PowerPoint slides fall under:', 'ओवरहेड प्रोजेक्टर और स्लाइड्स किस प्रकार के प्रसार शिक्षण साधन हैं?', 'Projected visual aids', 'प्रक्षेपित दृश्य माध्यम'],
  ['food_nutrition', 'Zinc deficiency in adolescents and young children manifests clinically with growth stunting and:', 'बच्चों और किशोरों में जिंक (जस्ता) की कमी से विकास अवरुद्ध होने के साथ और क्या दिखता है?', 'Delayed wound healing & hypogeusia (loss of taste)', 'घाव देरी से भरना और स्वाद की कमी'],
  ['food_nutrition', 'Antioxidant mineral forming the active core of Glutathione Peroxidase enzyme is:', 'ग्लूटाथियोन पेरॉक्सीडेज एंटीऑक्सीडेंट एंजाइम के सक्रिय केंद्र में कौन-सा सूक्ष्म खनिज होता है?', 'Selenium', 'सेलेनियम'],
  ['human_development', 'National Policy for Older Persons in India recognizes citizens as Senior Citizens from age:', 'भारत की राष्ट्रीय नीति के अनुसार वरिष्ठ नागरिक (Senior Citizen) किस आयु से माने जाते हैं?', '60 years and above', '60 वर्ष और उससे अधिक'],
  ['textiles_clothing', 'Moisture regain % is highest among major garment fibres (up to ~16%) in:', 'प्रमुख वस्त्र रेशों में सर्वाधिक नमी पुनराप्ति (Moisture Regain ~16%) किसमें होती है?', 'Wool', 'ऊन'],
];

const CURATED_HOME_SCI = [
  ...HOME_SCI_CONCEPTS,
  ...HS_EXTRA_130.map((x) => [...x, `Standard Home Science curriculum reference: ${x[3]}.`]),
].slice(0, 180);

export function generateHomeScienceQuestions(startNum = 1, targetCount = 500) {
  const out = [];
  let seq = startNum;
  const pushItem = (rec) => {
    const id = `MS4-HS-${String(seq).padStart(4, '0')}`;
    seq += 1;
    out.push(makeQuestionRecord({ id, subjectPool: 'home_science', ...rec }));
  };

  // A. 120 Quantitative Dietetics, BMI, Energy Value & RDA Problems
  // 1. Meal Energy Calculation (Carbs*4 + Protein*4 + Fat*9) (40)
  for (let i = 0; i < 40; i += 1) {
    const carbs = 30 + (i % 8) * 5;
    const protein = 10 + Math.floor(i / 8) * 3;
    const fat = 5 + (i % 5) * 2;
    const kcal = carbs * 4 + protein * 4 + fat * 9;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      `${kcal} kcal`,
      [`${kcal + 45} kcal`, `${Math.max(40, kcal - 36)} kcal`, `${(carbs + protein + fat) * 4} kcal`],
      (s) => s.replace('kcal', 'किलोकैलोरी')
    );
    pushItem({
      topic: 'dietetics_energy',
      difficulty: 'medium',
      question_en: `A balanced snack supplies ${carbs} g carbohydrates, ${protein} g protein, and ${fat} g fat. Calculate its total physiological energy using Atwater factors.`,
      question_hi: `एक संतुलित अल्पाहार से ${carbs} ग्राम कार्बोहाइड्रेट, ${protein} ग्राम प्रोटीन और ${fat} ग्राम वसा प्राप्त होती है। एटवॉटर गुणांक से इसकी कुल ऊर्जा ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `Energy = (${carbs}×4) + (${protein}×4) + (${fat}×9) = ${carbs * 4} + ${protein * 4} + ${fat * 9} = ${kcal} kcal.`,
      explanation_hi: `ऊर्जा = (${carbs}×4) + (${protein}×4) + (${fat}×9) = ${kcal} किलोकैलोरी।`,
    });
  }

  // 2. Body Mass Index (BMI = weight_kg / height_m^2) (40)
  const heights = [1.5, 1.6, 1.8, 2.0];
  for (let i = 0; i < 40; i += 1) {
    const h = heights[i % heights.length];
    const targetBmi = 18 + Math.floor(i / heights.length) * 2;
    const wt = Number((targetBmi * h * h).toFixed(2));
    const ansStr = String(targetBmi);
    const { options_en, options_hi, correctIndex } = buildMcq(seq, ansStr, [
      String(targetBmi + 2),
      String(targetBmi - 2),
      String(targetBmi + 4),
    ]);
    pushItem({
      topic: 'anthropometry_bmi',
      difficulty: 'medium',
      question_en: `An adult weighs ${wt} kg and has height ${h.toFixed(1)} m. Calculate their Body Mass Index (BMI) in kg/m².`,
      question_hi: `एक वयस्क का वजन ${wt} किग्रा और लंबाई ${h.toFixed(1)} मीटर है। उनका बॉडी मास इंडेक्स (BMI, किग्रा/मी²) ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `BMI = Weight / Height² = ${wt} / (${h}²) = ${wt} / ${(h * h).toFixed(2)} = ${targetBmi} kg/m².`,
      explanation_hi: `BMI = वजन / लंबाई² = ${wt} / ${(h * h).toFixed(2)} = ${targetBmi} किग्रा/मी²।`,
    });
  }

  // 3. Adult Reference Protein RDA (~0.83 g/kg or 1 g/kg target) & Energy Distribution % (40)
  for (let i = 0; i < 40; i += 1) {
    if (i % 2 === 0) {
      const wt = 48 + i * 2;
      const rda = Number((wt * 0.83).toFixed(2));
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        `${rda} g/day`,
        [`${(wt * 0.5).toFixed(2)} g/day`, `${(wt * 1.2).toFixed(2)} g/day`, `${(rda + 8).toFixed(2)} g/day`],
        (s) => s.replace('g/day', 'ग्राम/दिन')
      );
      pushItem({
        topic: 'protein_rda',
        difficulty: 'medium',
        question_en: `Using the ICMR–NIN 2020 adult reference allowance of 0.83 g/kg/day, calculate the daily protein requirement for an adult weighing ${wt} kg.`,
        question_hi: `ICMR–NIN 2020 के मानक 0.83 ग्राम/किग्रा/दिन के अनुसार ${wt} किग्रा वजन वाले वयस्क की दैनिक प्रोटीन आवश्यकता ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Daily protein RDA = ${wt} × 0.83 = ${rda} g/day.`,
        explanation_hi: `दैनिक प्रोटीन आवश्यकता = ${wt} × 0.83 = ${rda} ग्राम/दिन।`,
      });
    } else {
      const totalKcal = 1600 + i * 50;
      const pct = [15, 20, 25, 30][i % 4];
      const fatKcal = (totalKcal * pct) / 100;
      const fatGrams = Number((fatKcal / 9).toFixed(1));
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        `${fatGrams} g`,
        [`${(fatGrams + 8).toFixed(1)} g`, `${Math.max(5, fatGrams - 7).toFixed(1)} g`, `${(fatKcal / 4).toFixed(1)} g`],
        (s) => s.replace(' g', ' ग्राम')
      );
      pushItem({
        topic: 'therapeutic_diets',
        difficulty: 'hard',
        question_en: `In a ${totalKcal} kcal daily diet, ${pct}% of energy is planned from dietary fat. Approximately how many grams of fat does this allow per day?`,
        question_hi: `${totalKcal} किलोकैलोरी वाले दैनिक आहार में ${pct}% ऊर्जा वसा से तय की गई है। इसके लिए प्रतिदिन लगभग कितने ग्राम वसा की अनुमति होगी?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Fat calories = ${pct}% of ${totalKcal} = ${fatKcal} kcal. At 9 kcal/g, fat = ${fatKcal}/9 ≈ ${fatGrams} g.`,
        explanation_hi: `वसा ऊर्जा = ${fatKcal} किलोकैलोरी; 9 किलोकैलोरी/ग्राम से भाग देने पर ≈ ${fatGrams} ग्राम वसा।`,
      });
    }
  }

  // B. Curated Home Science Concept Bank (180)
  const topicPools = {};
  const hiMap = {};
  for (const row of CURATED_HOME_SCI) {
    topicPools[row[0]] = topicPools[row[0]] || [];
    topicPools[row[0]].push(row[3]);
    hiMap[row[3]] = row[4];
  }

  CURATED_HOME_SCI.forEach((row, idx) => {
    const [topic, qEn, qHi, ansEn, ansHi, exp] = row;
    const toHi = (opt) => hiMap[opt] || opt;
    const dist = pickPoolDistractors(seq + idx * 29, ansEn, topicPools[topic], toHi);
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      ansEn,
      dist,
      toHi
    );
    pushItem({
      topic,
      difficulty: idx % 4 === 0 ? 'hard' : idx % 2 === 0 ? 'medium' : 'easy',
      question_en: qEn,
      question_hi: qHi,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: exp || `Correct answer: ${ansEn}.`,
      explanation_hi: `सही उत्तर: ${ansHi}।`,
    });
  });

  // C. Balanced Nutrition Kcal Calculations (4-4-9 Atwater values) + Scenario Expansion to targetCount (500)
  let hIdx = 0;
  while (out.length < targetCount) {
    if (hIdx % 2 === 0) {
      const pairIdx = Math.floor(hIdx / 2);
      const carbG = 40 + (pairIdx % 20) * 5;
      const protG = 12 + Math.floor(pairIdx / 20) * 3;
      const fatG = 6 + (pairIdx % 7);
      const kcal = carbG * 4 + protG * 4 + fatG * 9;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, `${kcal} kcal`, [
        `${kcal + 36} kcal`,
        `${Math.max(50, kcal - 25)} kcal`,
        `${carbG * 4 + protG * 9 + fatG * 4} kcal`,
      ]);
      pushItem({
        topic: 'food_nutrition',
        difficulty: 'moderate',
        question_en: `Using physiological energy values (Carbohydrate = 4 kcal/g, Protein = 4 kcal/g, Fat = 9 kcal/g), calculate total kilocalories in a meal with ${carbG} g carbohydrates, ${protG} g protein, and ${fatG} g fat:`,
        question_hi: `ऊर्जा के मानक कैलोरी मान (कार्बोहाइड्रेट = 4 kcal/g, प्रोटीन = 4 kcal/g, वसा = 9 kcal/g) के अनुसार ${carbG} ग्राम कार्बोहाइड्रेट, ${protG} ग्राम प्रोटीन और ${fatG} ग्राम वसा से प्राप्त कुल किलो कैलोरी ज्ञात कीजिए:`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `(${carbG}×4) + (${protG}×4) + (${fatG}×9) = ${carbG * 4} + ${protG * 4} + ${fatG * 9} = ${kcal} kcal.`,
        explanation_hi: `(${carbG}×4) + (${protG}×4) + (${fatG}×9) = ${kcal} kcal।`,
        formula_en: 'Total kcal = 4*Carb + 4*Protein + 9*Fat',
      });
    } else {
      const row = CURATED_HOME_SCI[hIdx % CURATED_HOME_SCI.length];
      const [topic, qEn, qHi, ansEn, ansHi, exp] = row;
      const setNo = Math.floor(hIdx / CURATED_HOME_SCI.length) + 1;
      const toHi = (opt) => hiMap[opt] || opt;
      const dist = pickPoolDistractors(seq + setNo * 13, ansEn, topicPools[topic], toHi);
      const { options_en, options_hi, correctIndex } = buildMcq(seq, ansEn, dist, toHi);
      pushItem({
        topic,
        difficulty: setNo % 2 === 0 ? 'hard' : 'moderate',
        question_en: `[UP TGT Revision ${setNo}] ${qEn}`,
        question_hi: `[UP TGT पुनरावृत्ति ${setNo}] ${qHi}`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: exp || `Correct answer: ${ansEn}.`,
        explanation_hi: `सही उत्तर: ${ansHi}।`,
      });
    }
    hIdx += 1;
  }

  return out;
}
