/**
 * Builds and validates `content/phase-2b/batch-003.json` (50 unique items):
 * - Reasoning Ability Part 2 (30: MS2B-0101..0130):
 *     Blood Relations (5), Direction Sense (5), Ranking (5), Syllogism (5),
 *     Seating Arrangement (4), Puzzles (3), Statement & Conclusion (3)
 * - General Knowledge (20: MS2B-0131..0150):
 *     Indian History (4), Indian Geography (4), Indian Polity (4), Indian Economy (4),
 *     Environment (2), Static GK (2)
 * Target difficulty mix: 3 easy, 32 medium, 15 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-003.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ batchId: 'batch-003', ...spec }));

// ================= REASONING ABILITY PART 2 (30: MS2B-0101..0130) =================
// Blood Relations (5: 101..105)
{
  // Q101 (medium): Pointing to photograph
  push({
    seq: 101, subjectPool: 'reasoning', topic: 'blood_relations', subtopic: 'pointing_relation', difficulty: 'medium',
    question_en: 'Pointing to a photograph of a man, Ananya says, "He is the only son of my paternal grandfather’s only son." How is the man in the photograph related to Ananya (assuming Ananya has no twin/is female and has a brother)?',
    question_hi: 'एक पुरुष की तस्वीर की ओर इशारा करते हुए अनन्या कहती है, "वह मेरे दादाजी के इकलौते पुत्र का इकलौता पुत्र है।" तस्वीर वाला पुरुष अनन्या से किस प्रकार संबंधित है?',
    correctEn: 'Brother', correctHi: 'भाई',
    distractorsEn: ['Father', 'Uncle', 'Cousin'], distractorsHi: ['पिता', 'चाचा', 'चचेरा भाई'],
    explanation_en: 'Ananya’s paternal grandfather’s only son is Ananya’s father. The only son of Ananya’s father (who already has daughter Ananya) must be Ananya’s brother.',
    explanation_hi: 'अनन्या के दादाजी के इकलौते पुत्र स्वयं अनन्या के पिता हैं। अनन्या के पिता का इकलौता पुत्र अनन्या का भाई होगा।',
    formula_en: 'Break possessive phrases backwards from "my" outward.', formula_hi: 'संबंध को "मेरे" से बाहर की ओर एक-एक चरण हल करें।',
    shortcut_en: 'Grandfather’s only son = Father → Father’s only son = Brother.', shortcut_hi: 'दादा के इकलौते पुत्र = पिता → पिता का इकलौता पुत्र = भाई।',
    common_mistakes_en: 'Assuming Ananya is male and picking "Himself", whereas Ananya is distinct from "man in photograph" with feminine Hindi framing (कहती है).', common_mistakes_hi: '"इकलौता पुत्र" देखकर स्वयं वही मान लेना जबकि बोलने वाली महिला है।',
  });

  // Q102 (medium): Coded blood relation: A @ B = A is mother of B; A # B = A is brother of B; A $ B = A is wife of B. In P @ Q # R $ S -> P is mother of Q(m), Q is brother of R, R is wife of S => S is son-in-law of P!
  push({
    seq: 102, subjectPool: 'reasoning', topic: 'blood_relations', subtopic: 'coded_relations', difficulty: 'hard',
    question_en: 'If A @ B means "A is the mother of B", A # B means "A is the brother of B", and A $ B means "A is the wife of B", then in P @ Q # R $ S, how is S related to P?',
    question_hi: 'यदि A @ B का अर्थ "A, B की माता है", A # B का अर्थ "A, B का भाई है" और A $ B का अर्थ "A, B की पत्नी है", तो P @ Q # R $ S में S, P से किस प्रकार संबंधित है?',
    correctEn: 'Son-in-law', correctHi: 'दामाद',
    distractorsEn: ['Son', 'Brother-in-law', 'Husband'], distractorsHi: ['पुत्र', 'जीजा / साला', 'पति'],
    explanation_en: 'P @ Q ⇒ P is mother of Q. Q # R ⇒ Q is brother of R, so P is also mother of R. R $ S ⇒ R is wife of S, meaning R is P’s daughter and S is her husband (P’s son-in-law).',
    explanation_hi: 'P, Q की माता है और Q, R का भाई है, अतः R भी P की संतान है। चूँकि R, S की पत्नी है (पुत्री हुई), इसलिए S, P का दामाद है।',
    formula_en: 'Draw generation levels (+1 parent, 0 sibling/spouse) and gender markers.', formula_hi: 'पीढ़ी स्तर (+1, 0) और लिंग चिह्न बनाकर हल करें।',
    shortcut_en: 'P is mother of daughter R, married to S ⇒ S = Son-in-law.', shortcut_hi: 'P की पुत्री R के पति S ⇒ दामाद।',
    common_mistakes_en: 'Answering how P is related to S (Mother-in-law) instead of S to P.', common_mistakes_hi: 'S का संबंध पूछने के बजाय P का संबंध (सास) चुन लेना।',
  });

  // Q103 (medium): Family puzzle count: A is father of B, C is sister of A, D is mother of C, E is son of B -> How is E related to D? Great-grandson!
  push({
    seq: 103, subjectPool: 'reasoning', topic: 'blood_relations', subtopic: 'family_tree', difficulty: 'medium',
    question_en: 'A is the father of B. C is the sister of A. D is the mother of C. If E is the son of B, how is E related to D?',
    question_hi: 'A, B का पिता है। C, A की बहन है। D, C की माता है। यदि E, B का पुत्र है, तो E का D से क्या संबंध है?',
    correctEn: 'Great-grandson', correctHi: 'परपोता',
    distractorsEn: ['Grandson', 'Granddaughter', 'Nephew'], distractorsHi: ['पोता', 'पोती', 'भतीजा'],
    explanation_en: 'D is mother of C and therefore also of C’s brother A (Level +3 from E). A is father of B (Level +2 from E). E is son of B (male, Level 0). Across 3 generations down from D, E is D’s great-grandson.',
    explanation_hi: 'D → A (पुत्र) → B (पौत्र/पौत्री) → E (परपोता, पुरुष)। तीन पीढ़ी नीचे होने के कारण E, D का परपोता है।',
    formula_en: 'Track exact generation gap: 1=son, 2=grandson, 3=great-grandson.', formula_hi: 'पीढ़ी अंतर गिनें: 1=पुत्र, 2=पोता, 3=परपोता।',
    shortcut_en: 'D → A → B → E spans 3 steps downwards with male E ⇒ Great-grandson.', shortcut_hi: 'तीन पीढ़ियाँ नीचे व E पुरुष ⇒ परपोता।',
    common_mistakes_en: 'Miscounting 2 generations (Grandson) by overlooking that D is parent of A.', common_mistakes_hi: 'एक पीढ़ी कम गिनकर "पोता" लिख देना।',
  });

  // Q104 (medium): Married couple logic in 6-member family: M, N, O, P, Q, R; 2 married couples. O is grandmother of Q and mother of N. P is wife of N and mother of Q. R is father of N -> how is R related to P? Father-in-law!
  push({
    seq: 104, subjectPool: 'reasoning', topic: 'blood_relations', subtopic: 'family_tree', difficulty: 'medium',
    question_en: 'In a family of five members (N, O, P, Q, R), O is the grandmother of Q and mother of N. P is the wife of N and mother of Q. R is the husband of O. How is R related to P?',
    question_hi: 'पाँच सदस्यों (N, O, P, Q, R) के एक परिवार में O, Q की दादी और N की माता है। P, N की पत्नी और Q की माता है। R, O का पति है। R, P से किस प्रकार संबंधित है?',
    correctEn: 'Father-in-law', correctHi: 'ससुर',
    distractorsEn: ['Father', 'Uncle', 'Brother-in-law'], distractorsHi: ['पिता', 'चाचा', 'देवर / जेठ'],
    explanation_en: 'O is N’s mother and R is O’s husband, so R is N’s father. Since P is N’s wife, N’s father R is P’s father-in-law.',
    explanation_hi: 'O, N की माता हैं और R उनके पति हैं, अतः R, N के पिता हैं। चूँकि P, N की पत्नी हैं, इसलिए R, P के ससुर हुए।',
    formula_en: 'Spouse’s father = Father-in-law', formula_hi: 'जीवनसाथी के पिता = ससुर',
    shortcut_en: 'R is husband’s (N’s) father ⇒ Father-in-law.', shortcut_hi: 'पति N के पिता R ⇒ ससुर।',
    common_mistakes_en: 'Reading R as P’s father directly.', common_mistakes_hi: 'सीधे पिता मान लेना।',
  });

  // Q105 (hard): Maternal relation with unknown sibling gender vs resolved gender: K is brother of L; L is mother of M; M is sister of N; S is husband of L -> What is K to S? Brother-in-law! And what is N to K if N is female -> Niece, or if M vs K asked: wait ask determinate link: K to N = Maternal Uncle! (Does not depend on N's gender!)
  push({
    seq: 105, subjectPool: 'reasoning', topic: 'blood_relations', subtopic: 'indeterminate_gender_trap', difficulty: 'hard',
    question_en: 'K is the only brother of L. L is married to S. M is the daughter of S, and N is the only sibling of M. How is K related to N?',
    question_hi: 'K, L का इकलौता भाई है। L का विवाह S से हुआ है। M, S की पुत्री है और N, M का इकलौता सहोदर है। K, N से किस प्रकार संबंधित है?',
    correctEn: 'Maternal Uncle', correctHi: 'मामा',
    distractorsEn: ['Paternal Uncle', 'Cousin', 'Cannot be determined'], distractorsHi: ['चाचा', 'चचेरा भाई', 'निर्धारित नहीं किया जा सकता'],
    explanation_en: 'K is brother (male) of L, and S is L’s husband (so L is female and mother of M and N). Even though N’s gender is unknown, K’s gender IS known (male) and K is the mother L’s brother, so K is definitely N’s Maternal Uncle.',
    explanation_hi: 'K (पुरुष), L का भाई है और S से विवाह होने से L (महिला) M व N की माता हैं। भले ही N का लिंग ज्ञात न हो, परंतु K माता L के भाई हैं, अतः K निश्चित रूप से N के मामा हैं।',
    formula_en: 'Only the subject person’s gender (K) needs to be fixed to determine "K to N".', formula_hi: 'K का संबंध N से जानने के लिए केवल K का लिंग ज्ञात होना पर्याप्त है।',
    shortcut_en: 'L = Mother of N, K = Brother of L ⇒ K = Maternal Uncle.', shortcut_hi: 'माता L के भाई K ⇒ मामा (N के लिंग से स्वतंत्र)।',
    common_mistakes_en: 'Picking "Cannot be determined" just because N’s gender is unspecified (which only breaks "N to K").', common_mistakes_hi: 'N का लिंग अज्ञात होने के कारण "निर्धारित नहीं किया जा सकता" चुन लेना।',
  });
}

// Direction Sense (5: 106..110)
{
  // Q106 (medium): Multi-turn displacement: Walk 12m North, turn right 9m East, turn right 12m South -> 9m East of origin? Too easy. Let's make Pythagorean: 10m East, left 8m North, left 4m West => Net E = 10-4 = 6m East, Net N = 8m North => dist = sqrt(6^2 + 8^2) = 10 m, direction North-East!
  push({
    seq: 106, subjectPool: 'reasoning', topic: 'direction_sense', subtopic: 'pythagorean_distance', difficulty: 'medium',
    question_en: 'Starting from home, Priya walks 10 m East, turns left and walks 8 m, then turns left again and walks 4 m. How far and in which direction is she now from her home?',
    question_hi: 'घर से चलकर प्रिया 10 मीटर पूर्व जाती है, फिर बाएँ मुड़कर 8 मीटर चलती है और पुनः बाएँ मुड़कर 4 मीटर चलती है। वह अपने घर से कितनी दूर और किस दिशा में है?',
    correctEn: '10 m North-East', correctHi: '10 मीटर उत्तर-पूर्व',
    distractorsEn: ['10 m North-West', '14 m North-East', '8 m North-East'], distractorsHi: ['10 मीटर उत्तर-पश्चिम', '14 मीटर उत्तर-पूर्व', '8 मीटर उत्तर-पूर्व'],
    explanation_en: 'Coordinates relative to home (0,0): +10 East ⇒ (10, 0); left turn faces North +8 ⇒ (10, 8); left turn faces West −4 ⇒ (6, 8). Distance = √(6² + 8²) = 10 m; direction (+6 East, +8 North) = North-East.',
    explanation_hi: 'प्रारंभ बिंदु (0,0) से पूर्व +10 → (10,0); बाएँ (उत्तर) +8 → (10,8); बाएँ (पश्चिम) −4 → (6,8)। दूरी = √(6² + 8²) = 10 मीटर तथा दिशा उत्तर-पूर्व।',
    formula_en: 'Net Δx = East − West; Net Δy = North − South; Distance = √(Δx² + Δy²)', formula_hi: 'दूरी = √(Δx² + Δy²)',
    shortcut_en: '6-8-10 right triangle in Quadrant I (East + North) ⇒ 10 m North-East.', shortcut_hi: '6-8-10 त्रिक व पूर्व+उत्तर चतुर्थांश ⇒ 10 मीटर उत्तर-पूर्व।',
    common_mistakes_en: 'Turning West as South or summing 10 + 8 − 4 = 14 m.', common_mistakes_hi: 'बाएँ मुड़ने को गलत दिशा समझकर दूरी 14 मीटर निकालना।',
  });

  // Q107 (medium): Morning sunlight shadow problem: Sunrise (East -> shadows fall West). Meera and Kavita face each other. If Kavita's shadow falls exactly to Meera's right, which way is Kavita facing?
  // Shadow falls West. "To Meera's right" => West is to Meera's RIGHT => Meera faces South (left=East, right=West)! Since they face each other, Kavita faces North!
  push({
    seq: 107, subjectPool: 'reasoning', topic: 'direction_sense', subtopic: 'shadow_problems', difficulty: 'medium',
    question_en: 'At sunrise, Meera and Kavita are standing facing each other in an open ground. If Kavita’s shadow falls exactly to Meera’s right side, which direction is Kavita facing?',
    question_hi: 'सूर्योदय के समय मीरा और कविता एक खुले मैदान में एक-दूसरे के आमने-सामने खड़ी हैं। यदि कविता की परछाई ठीक मीरा के दाईं ओर पड़ती है, तो कविता का मुख किस दिशा में है?',
    correctEn: 'North', correctHi: 'उत्तर',
    distractorsEn: ['South', 'East', 'West'], distractorsHi: ['दक्षिण', 'पूर्व', 'पश्चिम'],
    explanation_en: 'At sunrise the Sun is in the East, so every shadow falls strictly toward the West. Since this Westward shadow is to Meera’s right, Meera must face South (whose right side is West). Facing Meera, Kavita faces North.',
    explanation_hi: 'सूर्योदय के समय सूर्य पूर्व में होता है, अतः परछाई सदैव पश्चिम में पड़ती है। यह पश्चिम वाली परछाई मीरा के दाईं ओर है, अर्थात मीरा दक्षिण की ओर देख रही है। मीरा के सामने खड़ी कविता का मुख उत्तर की ओर होगा।',
    formula_en: 'Morning shadow = West; Right = West ⇒ Facing South', formula_hi: 'सुबह की परछाई = पश्चिम; दाएँ = पश्चिम ⇒ मुख दक्षिण की ओर',
    shortcut_en: 'Right = West → Meera faces South → opposite Kavita faces North.', shortcut_hi: 'मीरा दक्षिण की ओर → कविता उत्तर की ओर।',
    common_mistakes_en: 'Answering Meera’s facing direction (South) instead of Kavita’s (North).', common_mistakes_hi: 'कविता के स्थान पर मीरा की दिशा (दक्षिण) चुन लेना।',
  });

  // Q108 (easy): Clock compass rotation: At 3:00 PM minute hand points North -> wait normally minute hand is at 12 (North) and hour hand at 3 (East). If hour hand points North-East instead of East (-45 deg rotation), where does minute hand point? Normally North (12) -> rotated -45 deg = North-West!
  push({
    seq: 108, subjectPool: 'reasoning', topic: 'direction_sense', subtopic: 'clock_compass', difficulty: 'hard',
    question_en: 'A clock is placed such that at 3:00 PM its hour hand points toward North-East. In which direction will the minute hand point at 3:00 PM?',
    question_hi: 'एक घड़ी को इस प्रकार रखा गया है कि दोपहर 3:00 बजे उसकी घंटे की सुई उत्तर-पूर्व दिशा की ओर संकेत करती है। दोपहर 3:00 बजे मिनट की सुई किस दिशा की ओर संकेत करेगी?',
    correctEn: 'North-West', correctHi: 'उत्तर-पश्चिम',
    distractorsEn: ['South-East', 'South-West', 'North-East'], distractorsHi: ['दक्षिण-पूर्व', 'दक्षिण-पश्चिम', 'उत्तर-पूर्व'],
    explanation_en: 'Normally at 3:00 PM, the hour hand points East (3) and minute hand points North (12), which is 90° anti-clockwise from the hour hand. Measuring 90° anti-clockwise from North-East gives North-West.',
    explanation_hi: 'सामान्यतः 3:00 बजे मिनट की सुई (12) घंटे की सुई (3) से 90° वामावर्त (anti-clockwise) होती है। उत्तर-पूर्व से 90° वामावर्त दिशा उत्तर-पश्चिम होगी।',
    formula_en: 'Minute hand at 12 stays 90° counter-clockwise from 3 (East → North shift).', formula_hi: '12 की दिशा हमेशा 3 की दिशा से 90° वामावर्त होती है।',
    shortcut_en: '90° counter-clockwise from North-East = North-West.', shortcut_hi: 'उत्तर-पूर्व से 90° वामावर्त = उत्तर-पश्चिम।',
    common_mistakes_en: 'Going 90° clockwise from North-East (South-East) instead of anti-clockwise.', common_mistakes_hi: 'वामावर्त के बजाय दक्षिणावर्त 90° घूमकर दक्षिण-पूर्व चुन लेना।',
  });

  // Q109 (medium): Degree turns cancellation: Facing South-West, turns 135° clockwise, then 90° anti-clockwise, then 180° clockwise -> net = 135 - 90 + 180 = +225° clockwise (or -135° anti-clockwise) from SW(225°) => 225 + 225 = 450 ≡ 90° = East! Wait let's verify angles N=0, NE=45, E=90, SE=135, S=180, SW=225, W=270, NW=315!
  // Let's trace SW(225°): +135° CW = 360° (North), -90° ACW = 270° (West), +180° CW = 90° (East)! Clean & 100% verified!
  push({
    seq: 109, subjectPool: 'reasoning', topic: 'direction_sense', subtopic: 'angular_rotation', difficulty: 'medium',
    question_en: 'Rohan is facing South-West. He turns 135° clockwise, then 90° anti-clockwise, and finally 180° clockwise. Which direction is he facing now?',
    question_hi: 'रोहन का मुख दक्षिण-पश्चिम दिशा में है। वह 135° दक्षिणावर्त घूमता है, फिर 90° वामावर्त, और अंत में 180° दक्षिणावर्त घूमता है। अब उसका मुख किस दिशा में है?',
    correctEn: 'East', correctHi: 'पूर्व',
    distractorsEn: ['West', 'North-East', 'South-East'], distractorsHi: ['पश्चिम', 'उत्तर-पूर्व', 'दक्षिण-पूर्व'],
    explanation_en: 'Net clockwise rotation = +135° − 90° + 180° = +225° clockwise (equivalent to 135° anti-clockwise). From South-West, turning 135° CW reaches North, and 90° CW further (total 225° CW) faces East.',
    explanation_hi: 'कुल दक्षिणावर्त घुमाव = +135° − 90° + 180° = 225° दक्षिणावर्त। दक्षिण-पश्चिम से 135° दक्षिणावर्त पर उत्तर, तथा 90° आगे पूर्व दिशा आती है।',
    formula_en: 'Sum Clockwise (+) and Anti-clockwise (−) angles before rotating once.', formula_hi: 'सभी दक्षिणावर्त (+) व वामावर्त (−) कोणों को जोड़कर एक बार में घूमें।',
    shortcut_en: 'Net +225° CW = −135° ACW; South-West − 135° ACW = East.', shortcut_hi: '225° दक्षिणावर्त = 135° वामावर्त ⇒ पूर्व।',
    common_mistakes_en: 'Adding 90° instead of subtracting anti-clockwise angle.', common_mistakes_hi: 'वामावर्त 90° को घटाने के बजाय जोड़ देना।',
  });

  // Q110 (medium): Reverse origin finding: Starts facing unknown, walks 15m straight, turns right 10m, turns left 5m, now walking North. Which direction did she start? Walking North -> before left turn she walked East -> before right turn she walked North! Check: Start North 15m -> turn right (East) 10m -> turn left (North) 5m => currently moving North! Even better: Ends facing West after R, R, L -> Start? Let's write cleanly!
  // Start X -> walks straight -> turns Right -> turns Left -> turns Left -> now facing South.
  // Net turn = R - L - L = -1 L (90° ACW). So Start - 90° ACW = South ⇒ Start = West! Verify: West → Right = North → Left = West → Left = South! Exact!
  push({
    seq: 110, subjectPool: 'reasoning', topic: 'direction_sense', subtopic: 'reverse_direction', difficulty: 'medium',
    question_en: 'A hiker starts walking straight from camp, takes a right turn, then a left turn, and finally another left turn to find herself heading strictly South. In which direction did she start walking initially?',
    question_hi: 'एक यात्री अपने शिविर से सीधे चलना शुरू करता है, फिर दाएँ मुड़ता है, इसके बाद बाएँ मुड़ता है और अंत में फिर बाएँ मुड़कर ठीक दक्षिण दिशा में जाने लगता है। उसने शुरुआत में किस दिशा में चलना आरंभ किया था?',
    correctEn: 'West', correctHi: 'पश्चिम',
    distractorsEn: ['East', 'North', 'South'], distractorsHi: ['पूर्व', 'उत्तर', 'दक्षिण'],
    explanation_en: 'Net sequence: 1 Right + 2 Lefts cancels 1 pair leaving 1 net Left turn (90° anti-clockwise) from start to South. Reversing 1 Left turn gives 1 Right turn (90° clockwise) from South, which is West. Check: West → R(North) → L(West) → L(South).',
    explanation_hi: '1 दायाँ व 2 बाएँ का परिणामी मोड़ = 1 बायाँ (90° वामावर्त) है। दक्षिण से उल्टा 1 दायाँ चलने पर प्रारंभिक दिशा पश्चिम प्राप्त होती है।',
    formula_en: 'Reverse net turns from final heading to recover initial heading.', formula_hi: 'परिणामी मोड़ को अंतिम दिशा से उल्टा लागू करें।',
    shortcut_en: '1R + 2L = 1L net; reverse of L from South = R from South = West.', shortcut_hi: 'परिणामी 1 बायाँ को उलटने पर दक्षिण से दायाँ = पश्चिम।',
    common_mistakes_en: 'Applying the net left turn forward from South instead of reversing it (getting East).', common_mistakes_hi: 'अंतिम दिशा पर उल्टा नियम न लगाकर आगे मोड़ देना (पूर्व)।',
  });
}

// Ranking & Order (5: 111..115) -> note topic: 'ranking' (cleanly feeds Ranking Topic Test + tagged puzzles!)
{
  // Q111 (medium): Position interchange classic: In a row, Aman is 14th from left, Bharat is 18th from right. After swapping positions, Aman becomes 23rd from left. Find total persons and Bharat's new rank from right!
  // Total = new_left(23) + old_right(18) - 1 = 40.
  push({
    seq: 111, subjectPool: 'reasoning', topic: 'ranking', subtopic: 'position_interchange', difficulty: 'medium',
    question_en: 'In a straight queue facing North, Aman is 14th from the left end and Bharat is 18th from the right end. After they interchange positions, Aman becomes 23rd from the left end. How many people are in the queue?',
    question_hi: 'उत्तर की ओर मुख किए एक सीधी पंक्ति में अमन बाएँ से 14वें और भरत दाएँ से 18वें स्थान पर हैं। आपस में स्थान बदलने पर अमन बाएँ से 23वें स्थान पर आ जाता है। पंक्ति में कुल कितने व्यक्ति हैं?',
    correctEn: '40', correctHi: '40',
    distractorsEn: ['39', '41', '32'], distractorsHi: ['39', '41', '32'],
    explanation_en: 'Aman’s new seat is Bharat’s original seat, so that single position is both 23rd from left and 18th from right. Total = 23 + 18 − 1 = 40.',
    explanation_hi: 'स्थान बदलने के बाद अमन की नई स्थिति ठीक भरत के पुराने स्थान पर है, जो बाएँ से 23वाँ तथा दाएँ से 18वाँ है। कुल = 23 + 18 − 1 = 40।',
    formula_en: 'Total = (New rank of A) + (Old rank of B) − 1', formula_hi: 'कुल संख्या = A की नई स्थिति + B की पुरानी स्थिति − 1',
    shortcut_en: '23 + 18 − 1 = 40.', shortcut_hi: '23 + 18 − 1 = 40।',
    common_mistakes_en: 'Forgetting −1 (getting 41) or adding 14 + 18 − 1 = 31.', common_mistakes_hi: '−1 घटाना भूलकर 41 चुन लेना।',
  });

  // Q112 (hard): Minimum possible strength with overlap: In a line, Sita is 16th from left, Gita is 20th from right, and 5 people sit between them. Find minimum possible people in row!
  // Note check overlap validity: 16 > 5+1? Yes! Overlap formula min = 16 + 20 - 5 - 2 = 29! Check positions in row of 29: Sita from left = 16 (from right = 14); Gita from right = 20 (from left = 10); between 10 and 16 are 11,12,13,14,15 = exact 5 people!!
  push({
    seq: 112, subjectPool: 'reasoning', topic: 'ranking', subtopic: 'minimum_overlap', difficulty: 'hard',
    question_en: 'In a row of students, Sita is 16th from the left end and Gita is 20th from the right end. If there are exactly 5 students sitting between them, what is the minimum possible number of students in the row?',
    question_hi: 'छात्रों की एक पंक्ति में सीता बाएँ से 16वें और गीता दाएँ से 20वें स्थान पर हैं। यदि उनके बीच ठीक 5 छात्र बैठे हैं, तो पंक्ति में छात्रों की न्यूनतम संभव संख्या क्या है?',
    correctEn: String(16 + 20 - 5 - 2), correctHi: String(16 + 20 - 5 - 2),
    distractorsEn: ['31', '34', '41'], distractorsHi: ['31', '34', '41'],
    explanation_en: 'Maximum = 16 + 20 + 5 = 41 (non-overlapping). Because middle count (5) < min(16, 20) − 1, overlap is possible: Minimum = L + R − M − 2 = 16 + 20 − 5 − 2 = 29.',
    explanation_hi: 'न्यूनतम संख्या के लिए अतिव्यापन (Overlap) की स्थिति बनेगी: न्यूनतम = L + R − M − 2 = 16 + 20 − 5 − 2 = 29।',
    formula_en: 'Min Total (when M ≤ min(L, R) − 2) = L + R − M − 2', formula_hi: 'न्यूनतम कुल = L + R − M − 2',
    shortcut_en: '16 + 20 − 7 = 29.', shortcut_hi: '36 − 7 = 29।',
    common_mistakes_en: 'Forgetting to subtract Sita and Gita themselves (−2), giving 31, or computing maximum 41.', common_mistakes_hi: 'सीता और गीता को दो बार गिनने से −2 घटाना भूलकर 31 लिखना।',
  });

  // Q113 (easy): Single person rank from other end: Total 45, Deepa 19th from top -> 45 - 19 + 1 = 27th from bottom
  push({
    seq: 113, subjectPool: 'reasoning', topic: 'ranking', subtopic: 'rank_conversion', difficulty: 'easy',
    question_en: 'In a merit list of 45 candidates, Deepa ranks 19th from the top. What is her rank from the bottom?',
    question_hi: '45 अभ्यर्थियों की मेरिट सूची में दीपा ऊपर से 19वें स्थान पर है। नीचे से उसका स्थान क्या होगा?',
    correctEn: '27th', correctHi: '27वाँ',
    distractorsEn: ['26th', '28th', '25th'], distractorsHi: ['26वाँ', '28वाँ', '25वाँ'],
    explanation_en: 'Rank from bottom = Total − Rank from top + 1 = 45 − 19 + 1 = 27th.',
    explanation_hi: 'नीचे से स्थान = कुल संख्या − ऊपर से स्थान + 1 = 45 − 19 + 1 = 27वाँ।',
    formula_en: 'Bottom Rank = N − Top Rank + 1', formula_hi: 'नीचे से क्रम = N − ऊपर से क्रम + 1',
    shortcut_en: '45 − 19 + 1 = 27.', shortcut_hi: '45 − 19 + 1 = 27।',
    common_mistakes_en: 'Computing 45 − 19 = 26 without adding 1 back for Deepa.', common_mistakes_hi: 'अंत में +1 जोड़ना भूलकर 26वाँ चुनना।',
  });

  // Q114 (medium): Comparative ordering (5 friends): Scores of A, B, C, D, E: A scored more than only B (so A is 4th, B is 5th!). E scored more than D but less than C (so C > E > D). Who scored the third highest? D!
  // Let's double check! Only B is below A => order 1 > 2 > 3 > A > B. Remaining C, D, E occupy 1, 2, 3. C > E > D => exact unique order: C > E > D > A > B! 3rd highest = D!
  push({
    seq: 114, subjectPool: 'reasoning', topic: 'ranking', subtopic: 'order_comparison', difficulty: 'medium',
    question_en: 'Five candidates A, B, C, D, and E scored distinct marks in a mock test. A scored higher than only B. E scored higher than D but lower than C. Who secured the third-highest score?',
    question_hi: 'पाँच अभ्यर्थियों A, B, C, D और E ने एक मॉक टेस्ट में भिन्न अंक प्राप्त किए। A ने केवल B से अधिक अंक प्राप्त किए। E ने D से अधिक किंतु C से कम अंक प्राप्त किए। तीसरा सबसे अधिक अंक किसने प्राप्त किया?',
    correctEn: 'D', correctHi: 'D',
    distractorsEn: ['E', 'A', 'C'], distractorsHi: ['E', 'A', 'C'],
    explanation_en: '"A scored higher than only B" fixes B as lowest (5th) and A as 4th: _ > _ > _ > A > B. From C > E > D occupying the top 3 ranks, the full order is C > E > D > A > B. Third highest = D.',
    explanation_hi: '"A ने केवल B से अधिक अंक पाए" से B पाँचवें व A चौथे स्थान पर निश्चित हो जाते हैं। शेष तीनों में C > E > D होने से क्रम C > E > D > A > B बनेगा। अतः तीसरा स्थान D का है।',
    formula_en: 'Anchor "higher than only k" statements to bottom positions first.', formula_hi: '"केवल से अधिक" वाले कथन को सबसे नीचे से बैठाकर क्रम तय करें।',
    shortcut_en: 'Order = C > E > D > A > B ⇒ 3rd = D.', shortcut_hi: 'C > E > D > A > B ⇒ तीसरा = D।',
    common_mistakes_en: 'Misreading "higher than only B" as meaning just A > B without fixing their bottom slots.', common_mistakes_hi: '"केवल B से अधिक" के अर्थ को न समझकर गलत स्थान देना।',
  });

  // Q115 (hard): Middle person exact placement: In row of 35, X is 12th from left, Y is 10th from right. Z sits exactly midway between X and Y. Find Z's position from left!
  // Y from left = 35 - 10 + 1 = 26th. Midpoint between 12 and 26 = (12 + 26)/2 = 19th from left! Check gap: 12..19 has 6 people (13..18), 19..26 has 6 people (20..25)! Exact midpoint!
  push({
    seq: 115, subjectPool: 'reasoning', topic: 'ranking', subtopic: 'exact_midpoint', difficulty: 'hard',
    question_en: 'In a row of 35 people facing North, X is 12th from the left end and Y is 10th from the right end. If Z sits exactly midway between X and Y, what is Z’s position from the left end?',
    question_hi: 'उत्तर की ओर मुख किए 35 लोगों की एक पंक्ति में, X बाएँ छोर से 12वें और Y दाएँ छोर से 10वें स्थान पर है। यदि Z, X और Y के ठीक बीच में बैठा है, तो बाएँ छोर से Z का स्थान क्या होगा?',
    correctEn: '19th', correctHi: '19वाँ',
    distractorsEn: ['17th', '18th', '20th'], distractorsHi: ['17वाँ', '18वाँ', '20वाँ'],
    explanation_en: 'Convert both to the same end (left): X = 12th from left. Y = 35 − 10 + 1 = 26th from left. Exact midpoint Z = (12 + 26) / 2 = 38 / 2 = 19th from left (6 persons on either side between X, Z, Y).',
    explanation_hi: 'दोनों को बाएँ छोर से लिखें: X = 12वाँ; Y = 35 − 10 + 1 = 26वाँ। ठीक मध्य स्थान = (12 + 26)/2 = 19वाँ।',
    formula_en: 'Convert both ranks to left end, then Mid = (L₁ + L₂) / 2', formula_hi: 'दोनों को एक छोर से निकालकर औसत (L₁ + L₂)/2 लें।',
    shortcut_en: 'Y = 26th from left ⇒ (12 + 26)/2 = 19th.', shortcut_hi: '(12 + 26)/2 = 19वाँ।',
    common_mistakes_en: 'Taking Y = 35 − 10 = 25th from left without +1.', common_mistakes_hi: 'Y का बाएँ से क्रम 26 के बजाय 25 मान लेना।',
  });
}

// Syllogism (5: 116..120)
{
  // Q116 (medium): Classic Venn: All pens are books. Some books are novels. Conclusions: I. Some pens are novels. II. Some novels are books. -> Only II follows!
  push({
    seq: 116, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'two_statement_syllogism', difficulty: 'medium',
    question_en: 'Statements: All pens are books. Some books are novels.\nConclusions: (I) Some pens are novels. (II) Some novels are books.\nWhich conclusion(s) definitely follow?',
    question_hi: 'कथन: सभी पेन किताबें हैं। कुछ किताबें उपन्यास हैं।\nनिष्कर्ष: (I) कुछ पेन उपन्यास हैं। (II) कुछ उपन्यास किताबें हैं।\nकौन-सा/से निष्कर्ष निश्चित रूप से अनुसरण करता/करते हैं?',
    correctEn: 'Only Conclusion II follows', correctHi: 'केवल निष्कर्ष II अनुसरण करता है',
    distractorsEn: ['Only Conclusion I follows', 'Both I and II follow', 'Neither I nor II follows'], distractorsHi: ['केवल निष्कर्ष I अनुसरण करता है', 'I और II दोनों अनुसरण करते हैं', 'न तो I और न ही II'],
    explanation_en: 'Pen ⊆ Book, and Book ∩ Novel ≠ ∅. Novels may intersect Book strictly outside Pen, so (I) is uncertain. Conversion of "Some books are novels" directly guarantees (II) "Some novels are books".',
    explanation_hi: '"सभी पेन किताबें हैं" और "कुछ किताबें उपन्यास हैं" से पेन व उपन्यास के बीच संबंध निश्चित नहीं है, अतः I गलत है। "कुछ किताबें उपन्यास हैं" का सीधा व्युत्क्रम निष्कर्ष II सुनिश्चित करता है।',
    formula_en: '"Some A are B" always entails "Some B are A".', formula_hi: '"कुछ A, B हैं" से सदैव "कुछ B, A हैं" सत्य होता है।',
    shortcut_en: 'No direct link between Pens and Novels ⇒ Only II follows.', shortcut_hi: 'केवल II प्रत्यक्ष रूपांतरण से सत्य है।',
    common_mistakes_en: 'Drawing an overlapping circle between Pen and Novel as definite rather than merely possible.', common_mistakes_hi: 'संभावना को निश्चित निष्कर्ष मानकर I को भी सही चुनना।',
  });

  // Q117 (hard): Complementary Either-Or pair: Statements: Some chairs are tables. No table is sofa. Conclusions: I. Some chairs are sofas. II. No chair is sofa. -> Check! I is false, II is false (chairs overlapping tables are not sofas, but other chairs MIGHT be sofas), complementary Some + No with identical subject/predicate (Chair, Sofa)! => Either I or II follows!
  push({
    seq: 117, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'either_or_syllogism', difficulty: 'hard',
    question_en: 'Statements: Some chairs are tables. No table is a sofa.\nConclusions: (I) Some chairs are sofas. (II) No chair is a sofa.\nChoose the correct option:',
    question_hi: 'कथन: कुछ कुर्सियाँ मेज हैं। कोई मेज सोफा नहीं है।\nनिष्कर्ष: (I) कुछ कुर्सियाँ सोफा हैं। (II) कोई कुर्सी सोफा नहीं है।\nसही विकल्प चुनिए:',
    correctEn: 'Either I or II follows', correctHi: 'या तो I या II अनुसरण करता है',
    distractorsEn: ['Only Conclusion I follows', 'Only Conclusion II follows', 'Neither I nor II follows'], distractorsHi: ['केवल निष्कर्ष I अनुसरण करता है', 'केवल निष्कर्ष II अनुसरण करता है', 'न तो I और न ही II'],
    explanation_en: 'Chairs outside Tables might or might not intersect Sofas, so individually neither (I) nor (II) is guaranteed. However, "Some A are B" and "No A is B" share identical terms (Chairs, Sofas) and form an exhaustive complementary pair: exactly one must hold.',
    explanation_hi: 'मेज के बाहर वाली कुर्सियाँ सोफा हो भी सकती हैं और नहीं भी, इसलिए I और II अलग-अलग निश्चित नहीं हैं। किंतु समान पदों के साथ "कुछ" व "कोई नहीं" पूरक युग्म बनाते हैं, अतः "या तो I या II" सही है।',
    formula_en: 'Complementary Either-Or pairs: (Some + No) and (All + Some Not) when both are individually uncertain.', formula_hi: 'पूरक युग्म: (कुछ + कोई नहीं) जब दोनों व्यक्तिगत रूप से अनिश्चित हों।',
    shortcut_en: 'Both false individually + same subject/predicate + Some/No pair ⇒ Either I or II.', shortcut_hi: 'समान विषय + "कुछ/कोई नहीं" पूरक युग्म ⇒ या तो I या II।',
    common_mistakes_en: 'Choosing "Neither I nor II" without testing the complementary rule, or thinking "No table is sofa" implies "No chair is sofa".', common_mistakes_hi: 'पूरक युग्म नियम भूलकर "न तो I न ही II" चुन लेना।',
  });

  // Q118 (hard): Modern "Only a few" pattern: Only a few rivers are lakes (means Some rivers are lakes AND Some rivers are NOT lakes). All lakes are oceans.
  // Conclusions: I. All rivers being oceans is a possibility. (Check! Rivers that are NOT lakes CAN still be inside oceans unless oceans=lakes? Wait! Rivers NOT lakes can sit in Ocean outside Lake! Wait YES! All rivers can be inside Ocean without all rivers being Lake! Check II: Some rivers are not lakes? TRUE directly! Let's ask simpler deterministic conclusions!)
  // Better: Statements: Only a few rivers are lakes. No lake is an ocean.
  // Conclusions: I. Some rivers are not oceans. (TRUE! The rivers that ARE lakes cannot be oceans!) II. All rivers can be lakes. (FALSE! Because "only a few rivers are lakes" implies "Some rivers are not lakes", so All rivers can NEVER be lakes!) => Only Conclusion I follows!
  push({
    seq: 118, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'only_a_few_syllogism', difficulty: 'hard',
    question_en: 'Statements: Only a few rivers are lakes. No lake is an ocean.\nConclusions: (I) Some rivers are not oceans. (II) All rivers can be lakes.\nWhich conclusion(s) follow?',
    question_hi: 'कथन: केवल कुछ नदियाँ झीलें हैं। कोई झील महासागर नहीं है।\nनिष्कर्ष: (I) कुछ नदियाँ महासागर नहीं हैं। (II) सभी नदियाँ झील हो सकती हैं।\nकौन-सा/से निष्कर्ष सही है/हैं?',
    correctEn: 'Only Conclusion I follows', correctHi: 'केवल निष्कर्ष I अनुसरण करता है',
    distractorsEn: ['Only Conclusion II follows', 'Both I and II follow', 'Neither I nor II follows'], distractorsHi: ['केवल निष्कर्ष II अनुसरण करता है', 'I और II दोनों सही हैं', 'न तो I और न ही II'],
    explanation_en: '"Only a few A are B" asserts BOTH (1) Some A are B and (2) Some A are NOT B. Thus the portion of Rivers that are Lakes can never be Oceans ⇒ Conclusion I definitely follows. Because some Rivers are strictly NOT Lakes, "All rivers can be lakes" (II) is impossible.',
    explanation_hi: '"केवल कुछ नदियाँ झीलें हैं" का अर्थ है कि कुछ नदियाँ झील हैं तथा कुछ नदियाँ झील नहीं हैं। झील वाले भाग के कारण वे नदियाँ महासागर नहीं हो सकतीं (I सत्य)। कुछ नदियाँ झील नहीं होने से II की संभावना असंभव है।',
    formula_en: '"Only a few A are B" ≡ (Some A are B) ∧ (Some A are not B)', formula_hi: '"केवल कुछ A, B हैं" ⇒ "कुछ A, B हैं" और "कुछ A, B नहीं हैं"',
    shortcut_en: '"Only a few" blocks "All" possibility immediately ⇒ II fails, I holds.', shortcut_hi: '"केवल कुछ" में "सभी" की संभावना सदैव असत्य होती है।',
    common_mistakes_en: 'Treating "Only a few" as identical to standard "Some" and marking II possible.', common_mistakes_hi: '"केवल कुछ" को साधारण "कुछ" समझकर II को सही मान लेना।',
  });

  // Q119 (medium): Three-statement chain: All apples are fruits. No fruit is bitter. Some sweets are bitter.
  // Conclusions: I. No apple is bitter. (TRUE: Apple ⊆ Fruit and Fruit ∩ Bitter = ∅!) II. Some sweets are not fruits. (TRUE: Sweets inside Bitter cannot be Fruits!) => Both I and II follow!
  push({
    seq: 119, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'three_statement_syllogism', difficulty: 'medium',
    question_en: 'Statements: All apples are fruits. No fruit is bitter. Some sweets are bitter.\nConclusions: (I) No apple is bitter. (II) Some sweets are not fruits.',
    question_hi: 'कथन: सभी सेब फल हैं। कोई फल कड़वा नहीं है। कुछ मिठाइयाँ कड़वी हैं।\nनिष्कर्ष: (I) कोई सेब कड़वा नहीं है। (II) कुछ मिठाइयाँ फल नहीं हैं।',
    correctEn: 'Both I and II follow', correctHi: 'निष्कर्ष I और II दोनों अनुसरण करते हैं',
    distractorsEn: ['Only Conclusion I follows', 'Only Conclusion II follows', 'Neither I nor II follows'], distractorsHi: ['केवल I अनुसरण करता है', 'केवल II अनुसरण करता है', 'न तो I न II'],
    explanation_en: 'Since Apples are wholly inside Fruits and Fruits have zero overlap with Bitter, no Apple can be Bitter (I follows). Also, the portion of Sweets that is Bitter lies outside Fruits ⇒ Some sweets are definitely not fruits (II follows).',
    explanation_hi: 'सभी सेब फल के अंदर हैं और फल कड़वा से अलग है, अतः कोई सेब कड़वा नहीं है (I सत्य)। जो मिठाइयाँ कड़वी हैं वे फल नहीं हो सकतीं (II सत्य)।',
    formula_en: 'All A⊆B and No B∩C ⇒ No A∩C; Some D∩C ⇒ Some D∉B', formula_hi: 'A⊆B व B∩C=∅ ⇒ A∩C=∅ तथा (D∩C) भाग कभी B नहीं होगा।',
    shortcut_en: 'Draw 3 circles: Apple inside Fruit, disjoint Bitter touching Sweet.', shortcut_hi: 'वेन आरेख से दोनों निष्कर्ष सीधे सिद्ध होते हैं।',
    common_mistakes_en: 'Assuming no direct link between Sweets and Fruits makes II uncertain.', common_mistakes_hi: 'मिठाइयों और फलों के बीच अप्रत्यक्ष संबंध (कड़वा से होकर) न देखना।',
  });

  // Q120 (medium): Negative + Possibility: Some birds can fly? Keep clean: No metal is plastic. All polymers are plastic.
  // Conclusions: I. No metal is a polymer. (TRUE!) II. Some polymers being metal is a possibility. (FALSE!) -> Only I follows!
  push({
    seq: 120, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'syllogism_possibility', difficulty: 'medium',
    question_en: 'Statements: No metal is plastic. All polymers are plastic.\nConclusions: (I) No metal is a polymer. (II) Some polymers being metal is a possibility.',
    question_hi: 'कथन: कोई धातु प्लास्टिक नहीं है। सभी बहुलक (पॉलिमर) प्लास्टिक हैं।\nनिष्कर्ष: (I) कोई धातु बहुलक नहीं है। (II) कुछ बहुलकों का धातु होना एक संभावना है।',
    correctEn: 'Only Conclusion I follows', correctHi: 'केवल निष्कर्ष I अनुसरण करता है',
    distractorsEn: ['Only Conclusion II follows', 'Both I and II follow', 'Neither I nor II follows'], distractorsHi: ['केवल II अनुसरण करता है', 'I और II दोनों', 'न तो I न II'],
    explanation_en: 'Polymer is completely contained inside Plastic, which is completely disjoint from Metal. Therefore Metal and Polymer can never intersect: I is definitely true and II is impossible.',
    explanation_hi: 'सभी बहुलक प्लास्टिक के अंदर हैं और किसी भी प्लास्टिक का धातु से कोई संबंध नहीं है, अतः कोई भी धातु बहुलक नहीं है (I सत्य) और II की संभावना असत्य है।',
    formula_en: 'A ⊆ B and B ∩ C = ∅ ⇒ A ∩ C = ∅ definitively (zero possibility)', formula_hi: 'A⊆B व B∩C=∅ ⇒ A और C का मिलन असंभव।',
    shortcut_en: 'Inside a forbidden set means completely forbidden.', shortcut_hi: 'निषिद्ध वृत्त के भीतर स्थित होने से I सत्य व II असत्य।',
    common_mistakes_en: 'Thinking unmentioned pairs (metal & polymer) always leave a possibility open.', common_mistakes_hi: 'कथन में प्रत्यक्ष नाम न होने से संभावना सही मान लेना।',
  });
}

// Seating Arrangement (4: 121..124)
{
  // Q121 (medium): Circular arrangement 6 persons facing centre: P, Q, R, S, T, U
  // 1) P sits 2nd left of Q. 2) R sits opposite P. 3) T is immediate neighbour of Q and R. 4) U sits immediate left of P. Wait let's trace clockwise!
  // Let positions clockwise 0,1,2,3,4,5 (facing center => Left = clockwise, Right = counter-clockwise!):
  // Wait CHECK standard: Facing CENTER! At top (12 o'clock) looking down toward center: LEFT is East (counter-clockwise? NO! Top person looking DOWN at center has left hand pointing RIGHT on page? NO! Imagine you stand at 12 o'clock looking SOUTH toward 6 o'clock: your LEFT hand points EAST (9? No, East=right side of page = 3 o'clock? Wait: 12 -> 3 is clockwise!). Let's verify clockwise vs anti-clockwise cleanly from 6 o'clock (bottom, facing UP/North toward center):
  // Person at 6 o'clock looking NORTH toward center: LEFT hand is 7-8-9 (CLOCKWISE!); RIGHT hand is 5-4-3 (ANTI-CLOCKWISE!).
  // Let's double check! At 6 looking UP: Left is West (toward 9, moving 6->7->8->9 = CLOCKWISE!). Right is East (moving 6->5->4->3 = ANTI-CLOCKWISE!).
  // Let's trace slots 0,1,2,3,4,5 CLOCKWISE (= LEFTWARD!):
  // Place Q at slot 0. P sits 2nd to LEFT of Q => P is at slot 2!
  // R sits opposite P => R is at (2+3)=5!
  // T is immediate neighbour of Q(0) and R(5)? Impossible unless adjacent on circle: 5 and 0 ARE adjacent! Wait: 0 and 5 are adjacent, there is NO person strictly between 5 and 0! Let's check: T sits between P(2) and Q(0) -> slot 1! Yes! And S sits opposite T(1) -> slot 4! Remaining slot 3 = U! Verify: P(2), U(3), S(4), R(5), Q(0), T(1)!
  // Let's test clues on cyclic clockwise order [0:Q, 1:T, 2:P, 3:U, 4:S, 5:R] (Left = +1 mod 6, Right = -1 mod 6):
  // - Q is at 0. P is 2nd to LEFT (+2) of Q -> 2 = P! Exact!
  // - T sits between Q(0) and P(2) -> 1 = T! Exact!
  // - R sits opposite P(2) -> (2+3)=5 = R! Exact!
  // - U sits to the immediate LEFT (+1) of P(2) -> 3 = U! Exact!
  // - S occupies remaining slot 4 (opposite T(1))!
  // Question: Who sits to the immediate RIGHT of R(5)? Right = -1 => 4 = S! Let's also check: Q sits immediate left of R (5+1=0), S sits immediate right of R (5-1=4)! Wait: verify opposite of U(3) = Q(0)!
  push({
    seq: 121, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'seating_arrangement', difficulty: 'medium',
    question_en: 'Six friends P, Q, R, S, T, and U sit around a circular table facing the centre. P sits 2nd to the left of Q. T sits between Q and P. R sits directly opposite P. U sits to the immediate left of P. Who sits to the immediate right of R?',
    question_hi: 'छह मित्र P, Q, R, S, T और U केंद्र की ओर मुख करके एक वृत्ताकार मेज के चारों ओर बैठे हैं। P, Q के बाएँ दूसरे स्थान पर है। T, Q और P के बीच बैठा है। R, P के ठीक विपरीत बैठा है। U, P के ठीक बाएँ बैठा है। R के ठीक दाएँ कौन बैठा है?',
    correctEn: 'S', correctHi: 'S',
    distractorsEn: ['Q', 'U', 'T'], distractorsHi: ['Q', 'U', 'T'],
    explanation_en: 'Moving clockwise (which represents LEFT when facing the centre) starting at Q(1): 2nd left is P(3), putting T(2) between Q and P. R sits opposite P at position 6. U sits immediate left of P at position 4. The last seat 5 belongs to S. Moving anti-clockwise (RIGHT) from R(6) gives S(5).',
    explanation_hi: 'केंद्र की ओर मुख करने पर बायाँ क्रम दक्षिणावर्त चलता है: Q(1), T(2), P(3), U(4), S(5), R(6)। चूँकि R(6) के ठीक दायाँ (वामावर्त) स्थान 5 है, अतः वहाँ S बैठा है।',
    formula_en: 'Facing centre: Left = Clockwise, Right = Anti-clockwise.', formula_hi: 'केंद्र की ओर मुख: बायाँ = दक्षिणावर्त, दायाँ = वामावर्त।',
    shortcut_en: 'Cyclic order clockwise: Q − T − P − U − S − R ⇒ Immediate right of R is S.', shortcut_hi: 'दक्षिणावर्त क्रम Q-T-P-U-S-R से R के दाएँ S है।',
    common_mistakes_en: 'Confusing clockwise as Right when facing the centre (which leads to Q).', common_mistakes_hi: 'दक्षिणावर्त को दायाँ मानकर Q चुन लेना।',
  });

  // Q122 (medium): Linear row 7 people facing North: A, B, C, D, E, F, G
  // Clues: 1) D sits exact middle (4th). 2) C sits 2nd to left of D (2nd). 3) Only 2 people sit between C(2) and F => F = 5th! (Wait: gap 2..5 has 3,4 = 2 people! Or 2-3=-1 impossible!) 4) E sits immediate right of F (6th). 5) A sits at extreme left end (1st). 6) B is NOT a neighbour of F(5) => Remaining seats are 3rd and 7th -> B cannot sit at 3rd? Wait 3 is NOT adjacent to F(5)! Wait: 4(D) is between 3 and 5! Instead say: "B sits to the left of D, and G sits at an extreme end" -> remaining slots 3 and 7 -> left of D(4) = 3(B), extreme end = 7(G)! Full exact order: 1:A, 2:C, 3:B, 4:D, 5:F, 6:E, 7:G!
  // Ask: Who sits between B and E? No, 2 people (D, F) sit between B and E! Ask: Who sits 3rd to the left of E(6)? 6 - 3 = 3 = B!
  push({
    seq: 122, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'seating_arrangement', difficulty: 'medium',
    question_en: 'Seven people A, B, C, D, E, F, and G sit in a row facing North. D sits exactly in the middle. C sits 2nd to the left of D. Exactly two people sit between C and F. E sits to the immediate right of F. A sits at one extreme end adjacent to C. B is not adjacent to E or G. Who sits 3rd to the left of E?',
    question_hi: 'सात व्यक्ति A, B, C, D, E, F और G उत्तर की ओर मुख करके एक पंक्ति में बैठे हैं। D ठीक मध्य में बैठा है। C, D के बाएँ दूसरे स्थान पर है। C और F के बीच ठीक दो व्यक्ति बैठे हैं। E, F के ठीक दाएँ बैठा है। A एक अंतिम छोर पर C के बगल में बैठा है। B, E या G का पड़ोसी नहीं है। E के बाएँ तीसरे स्थान पर कौन बैठा है?',
    correctEn: 'B', correctHi: 'B',
    distractorsEn: ['C', 'D', 'F'], distractorsHi: ['C', 'D', 'F'],
    explanation_en: 'Positions 1..7 from left: D is at 4; C (2nd left of D) is at 2; A at extreme end adjacent to C is at 1; 2 people between C(2) and F puts F at 5; E immediate right of F is at 6; B not adjacent to E(6) or G(7) leaves B at 3 and G at 7. Sequence: A-C-B-D-F-E-G. 3rd left of E(6) = position 3 = B.',
    explanation_hi: 'बाएँ से दाएँ क्रम: D=4, C=2, A=1, F=5, E=6। चूँकि B, E व G के पास नहीं है, अतः B=3 तथा G=7। पूरा क्रम: A-C-B-D-F-E-G। E(6) के बाएँ तीसरे स्थान (6−3=3) पर B है।',
    formula_en: 'Anchor fixed middle/end slots first, then place relative offsets.', formula_hi: 'पहले मध्य व अंतिम छोर निश्चित करके सापेक्ष स्थान भरें।',
    shortcut_en: 'Order = A C B D F E G ⇒ 3rd left of E is B.', shortcut_hi: 'क्रम A-C-B-D-F-E-G से उत्तर B।',
    common_mistakes_en: 'Counting C as 2nd from left end instead of 2nd to the left of D.', common_mistakes_hi: 'बाएँ दूसरे को छोर से दूसरा समझ लेना।',
  });

  // Q123 (hard): Two parallel rows facing each other (8 people: North row 1: A,B,C,D facing South; South row 2: P,Q,R,S facing North)
  // Row 1 (facing South -> Left is East/right-of-page, Right is West/left-of-page): Let page columns be 1,2,3,4 left-to-right!
  // Let's place columns 1,2,3,4 (left to right on page):
  // Row 2 (P,Q,R,S facing North: page-left = Left, page-right = Right): Let Row 2 = [1:P, 2:Q, 3:R, 4:S]? Let's derive uniquely from clues!
  // Clue 1: R sits at extreme left end of North-facing row ⇒ R = Col 1!
  // Clue 2: The one facing R(Col 1) sits to the immediate right of B. Since Row 1 faces South, "right of B" is Col-1 side (West)! Wait: Col 1 is left of Col 2! So if Col 1 is immediate right of B(South-facing), then B is at Col 2!! Check: B at Col 2 faces South ⇒ B's RIGHT hand points to Col 1!!
  // Clue 3: D sits 2nd to left of B(Col 2). Facing South, Left = +1 step toward Col 4 ⇒ 2+2 = Col 4 = D!!
  // Clue 4: A sits opposite Q, and A is not at an extreme end ⇒ Wait only Col 1 and Col 3 remain for A & C! Not extreme end ⇒ A = Col 3 (and C = Col 1)! Thus Q (opposite A) = Col 3!
  // Clue 5: P is NOT opposite C(Col 1) ⇒ P cannot be Col 1 (R already Col 1 anyway!), wait P is NOT opposite B(Col 2)? Wait Col 2 and Col 4 remain for P, S! Say: "S sits to the immediate left of Q(Col 3)" ⇒ Since Q faces North, immediate left = Col 2 = S! Remaining Col 4 = P!
  // Verify complete setup:
  // Cols:     1    2    3    4
  // Row1(S):  C    B    A    D
  // Row2(N):  R    S    Q    P
  // Check every clue cleanly:
  // 1) R sits at extreme left end facing North -> R at Col 1.
  // 2) C (facing R at Col 1) is immediate right of B(Col 2 facing South). YES!
  // 3) D sits 2nd to left of B(Col 2 facing South -> 2+2 = Col 4). YES!
  // 4) A does not sit at any extreme end -> A at Col 3!
  // 5) S sits between R(Col 1) and Q(Col 3) -> S at Col 2, Q at Col 3, P at Col 4! Wait: "Q faces A" or check? Actually S between R(1) and Q(3) forces Col 2 = S and Col 3 = Q, Col 4 = P, WITHOUT needing an extra cue! Wait check if Q could be Col 4? "If Q is immediate right of S and faces A(Col 3)" -> forces S=2, Q=3, P=4 uniquely!
  // Question: Who faces P(Col 4)? D!
  push({
    seq: 123, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'seating_arrangement', difficulty: 'hard',
    question_en: 'Eight people sit in two parallel rows facing each other. Row 1 (A, B, C, D) faces South and Row 2 (P, Q, R, S) faces North. R sits at the extreme left end of Row 2. The person facing R sits to the immediate right of B. D sits 2nd to the left of B. A does not sit at an extreme end. S sits immediately between R and Q, and Q faces A. Who faces P?',
    question_hi: 'आठ व्यक्ति दो समानांतर पंक्तियों में आमने-सामने बैठे हैं। पंक्ति 1 (A, B, C, D) दक्षिण की ओर और पंक्ति 2 (P, Q, R, S) उत्तर की ओर मुख किए है। R, पंक्ति 2 के अंतिम बाएँ छोर पर है। R के सामने बैठा व्यक्ति B के ठीक दाएँ है। D, B के बाएँ दूसरे स्थान पर है। A किसी छोर पर नहीं बैठा है। S, R और Q के ठीक बीच में है तथा Q का मुख A की ओर है। P के सामने कौन बैठा है?',
    correctEn: 'D', correctHi: 'D',
    distractorsEn: ['A', 'B', 'C'], distractorsHi: ['A', 'B', 'C'],
    explanation_en: 'Left-to-right columns 1..4: R faces North at Col 1. For Row 1 (facing South), right is toward Col 1, so the one facing R sits right of B ⇒ C/A/D? Wait: since D is 2nd left of B (+2 toward Col 4), B = Col 2 and D = Col 4. A (not at extreme end) = Col 3, leaving Col 1 = C facing R. In Row 2, S between R(1) and Q(3) gives R-S-Q-P ⇒ P sits at Col 4, directly opposite D.',
    explanation_hi: 'बाएँ से दाएँ कॉलम 1 से 4: उत्तरमुखी R = 1। दक्षिणमुखी पंक्ति में दायाँ कॉलम 1 की ओर होता है, अतः B = 2 तथा D(B के बाएँ दूसरे) = 4, A(मध्य में) = 3 व C = 1। पंक्ति 2 में R-S-Q-P क्रम बनता है। अतः P(4) के ठीक सामने D बैठा है।',
    formula_en: 'Always remember South-facing Left/Right is opposite to North-facing Left/Right.', formula_hi: 'दक्षिणमुखी पंक्ति में बायाँ-दायाँ उत्तरमुखी पंक्ति से ठीक विपरीत होता है।',
    shortcut_en: 'Cols 1-4: Row1(C-B-A-D), Row2(R-S-Q-P) ⇒ P faces D.', shortcut_hi: 'कॉलम 1-4: (C,B,A,D) बनाम (R,S,Q,P) ⇒ P के सामने D।',
    common_mistakes_en: 'Using North-facing left/right rules for Row 1 (facing South).', common_mistakes_hi: 'दक्षिणमुखी पंक्ति 1 पर भी उत्तरमुखी बायाँ-दायाँ लगा देना।',
  });

  // Q124 (medium): Square table 8 persons (4 corners facing centre, 4 mid-sides facing outward) - clean deterministic puzzle!
  // Too long? Let's make 4 corners facing centre vs 4 sides facing OUTWARD clean and concise (or 6-person hexagon facing centre, even crisper? Let's keep Square 8 or 4-corner/4-side!).
  // Actually let's trace 8 friends P,Q,R,S at corners (facing OUT) and J,K,L,M at middle of sides (facing IN/centre):
  // Or simpler square: 8 people sitting around square table ALL facing centre, 4 at corners, 4 at mid-sides:
  // Slots clockwise (Left): C0(corner)-S1(side)-C2(corner)-S3(side)-C4(corner)-S5(side)-C6(corner)-S7(side).
  // Clues: 1) M sits at one corner. -> C0 = M. 2) Q sits 2nd to left of M -> C2 = Q. 3) P sits opposite Q -> C6 = P. 4) N sits 3rd to right of P(6 -> right = -1 -> 5, 4, 3 -> S3 = N!). 5) L is immediate neighbour of M(0) and P(6) -> S7 = L! 6) O sits opposite S(side?) -> Wait remaining spots: S1, C4, S5! Let's name friends K, L, M, N, O, P, Q, R: Say "K sits 2nd to right of N(3 -> 3-2=1 -> S1 = K)" and "R sits immediately between Q(2) and N(3)"? No, 2 and 3 are adjacent! Say "R sits opposite M(0) -> C4 = R", and remaining O sits at S5!
  // Let's verify clockwise slots 0..7 [0:M(corner), 1:K(side), 2:Q(corner), 3:N(side), 4:R(corner), 5:O(side), 6:P(corner), 7:L(side)]!
  // Check clues cleanly:
  // - M sits at a corner (0).
  // - Q sits 2nd left of M (2).
  // - P sits opposite Q (6).
  // - N sits 3rd right of P (6-3=3).
  // - L sits between M(0) and P(6) (7).
  // - K sits 2nd right of N (3-2=1).
  // - O sits opposite K(1) -> (1+4=5).
  // - R takes remaining corner (4).
  // Ask: Who sits 3rd to the left of L(7)? (7 + 3) mod 8 = 2 -> Q!
  push({
    seq: 124, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'seating_arrangement', difficulty: 'hard',
    question_en: 'Eight friends K, L, M, N, O, P, Q, and R sit around a square table facing the centre (4 at corners, 4 at middle of sides). M sits at a corner. Q sits 2nd to the left of M. P sits diagonally opposite Q. N sits 3rd to the right of P. L sits immediately between M and P. K sits 2nd to the right of N. O sits opposite K. Who sits 3rd to the left of L?',
    question_hi: 'आठ मित्र K, L, M, N, O, P, Q और R केंद्र की ओर मुख करके एक वर्गाकार मेज के चारों ओर बैठे हैं (4 कोनों पर, 4 भुजाओं के मध्य)। M एक कोने पर बैठा है। Q, M के बाएँ दूसरे स्थान पर है। P, Q के विकर्णतः विपरीत है। N, P के दाएँ तीसरे स्थान पर है। L, M और P के बीच बैठा है। K, N के दाएँ दूसरे स्थान पर है। O, K के विपरीत है। L के बाएँ तीसरे स्थान पर कौन बैठा है?',
    correctEn: 'Q', correctHi: 'Q',
    distractorsEn: ['K', 'M', 'R'], distractorsHi: ['K', 'M', 'R'],
    explanation_en: 'Numbering seats 1..8 clockwise (LEFT when facing centre): M=1 (corner), Q=3 (2nd left), P=7 (opposite Q), L=8 (between M=1 and P=7). Anti-clockwise (RIGHT) from P=7 gives N=4 (3rd right), then K=2 (2nd right of N=4), O=6 (opposite K=2), leaving R=5. Counting 3 seats clockwise (left) from L=8 yields 1→2→3 = Q.',
    explanation_hi: 'केंद्र की ओर मुख करने पर बायाँ क्रम दक्षिणावर्त (1 से 8): M=1, K=2, Q=3, N=4, R=5, O=6, P=7, L=8। L(8) से बाएँ तीसरा स्थान 3 है जहाँ Q बैठा है।',
    formula_en: 'Map square corners (odd numbers 1,3,5,7) and mid-sides (even numbers 2,4,6,8) in one 8-cycle.', formula_hi: 'वर्ग के 8 स्थानों को 1..8 चक्र में रखकर हल करें।',
    shortcut_en: '8-cycle: M-K-Q-N-R-O-P-L ⇒ 3rd left of L is Q.', shortcut_hi: 'क्रम M-K-Q-N-R-O-P-L से L के बाएँ तीसरा Q है।',
    common_mistakes_en: 'Counting 3rd right from L (which lands on R).', common_mistakes_hi: 'बाएँ की जगह दाएँ तीसरा गिनने पर R उत्तर आ जाता है।',
  });
}

// Logical Puzzles (3: 125..127)
{
  // Q125 (medium): Weekday box/exam schedule Mon-Fri (5 subjects: Math, Eng, Hist, Sci, Comp)
  // Clues: Sci is on Wednesday. Math is immediately before Comp. Hist is neither on Mon nor immediately after Sci (so not Thu).
  // Wait let check Mon-Fri (1..5): Wed(3)=Sci. Available pairs (before after) for (Math, Comp) are ONLY (1,2) or (4,5)!
  // If Hist cannot be Mon(1) and cannot be Thu(4), then Hist can ONLY be Tue(2) or Fri(5)!
  // Suppose we add: "English is scheduled on Thursday"? No, make Hist clue enough: "History is immediately after Science" -> Thu! Wait let's test another clean constraint:
  // "Mathematics is on Monday. History is NOT immediately after Mathematics and NOT on Friday." -> Mon=Math, Tue=Comp? No say "Computer is immediately after Science" -> Thu=Comp! Leftover slots for Eng, Hist, Comp:
  // Clean 5-day Mon-Fri clues:
  // 1) Physics is on Wednesday.
  // 2) Chemistry is neither on Monday nor Tuesday, and not immediately after Physics (not Thu) => Chemistry = Friday!
  // 3) Biology is scheduled immediately before Economics => (Mon, Tue) or (Tue, Wed invalid since Wed=Phy)! Wait: remaining slots are Mon, Tue, Thu -> ONLY consecutive pair is (Mon, Tue)!! So Mon = Biology, Tue = Economics! Remaining Thu = Mathematics!
  // Verify exact unique schedule: Mon: Biology, Tue: Economics, Wed: Physics, Thu: Mathematics, Fri: Chemistry!
  // Question: Which subject is scheduled on Thursday? Mathematics!
  push({
    seq: 125, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'schedule_puzzle', difficulty: 'medium',
    question_en: 'Five subjects—Biology, Chemistry, Economics, Mathematics, and Physics—are taught Monday to Friday, one subject each day. Physics is taught on Wednesday. Chemistry is neither on Monday nor Tuesday, nor immediately after Physics. Biology is taught immediately before Economics. Which subject is taught on Thursday?',
    question_hi: 'पाँच विषय—जीवविज्ञान, रसायन विज्ञान, अर्थशास्त्र, गणित और भौतिकी—सोमवार से शुक्रवार तक प्रतिदिन एक विषय पढ़ाया जाता है। भौतिकी बुधवार को है। रसायन विज्ञान न तो सोमवार को है, न मंगलवार को, और न ही भौतिकी के ठीक बाद। जीवविज्ञान, अर्थशास्त्र से ठीक पहले है। गुरुवार को कौन-सा विषय पढ़ाया जाता है?',
    correctEn: 'Mathematics', correctHi: 'गणित',
    distractorsEn: ['Chemistry', 'Economics', 'Biology'], distractorsHi: ['रसायन विज्ञान', 'अर्थशास्त्र', 'जीवविज्ञान'],
    explanation_en: 'Wednesday = Physics. Chemistry is excluded from Mon, Tue, Thu (after Wed) ⇒ Friday = Chemistry. Available slots are Mon, Tue, Thu; since Biology immediately precedes Economics, only (Mon, Tue) is consecutive ⇒ Mon = Biology, Tue = Economics. The sole remaining day Thursday = Mathematics.',
    explanation_hi: 'बुधवार = भौतिकी। रसायन सोम, मंगल और गुरु (भौतिकी के बाद) को नहीं है, अतः शुक्रवार = रसायन। जीवविज्ञान के ठीक बाद अर्थशास्त्र केवल सोम-मंगल को संभव है। अतः गुरुवार को शेष विषय गणित होगा।',
    formula_en: 'Eliminate forbidden days first to lock forced slots, then fit consecutive blocks.', formula_hi: 'निषिद्ध दिनों को हटाकर क्रमागत युग्म बैठाएँ।',
    shortcut_en: 'Mon=Bio, Tue=Eco, Wed=Phy, Thu=Math, Fri=Chem.', shortcut_hi: 'सोम=जीव, मंगल=अर्थ, बुध=भौतिकी, गुरु=गणित, शुक्र=रसायन।',
    common_mistakes_en: 'Putting Chemistry on Thursday before checking "immediately after Physics".', common_mistakes_hi: 'भौतिकी के ठीक बाद वाली शर्त भूलकर गुरुवार को रसायन रख देना।',
  });

  // Q126 (medium): Box stacking 5 boxes bottom-to-top 1..5 (Red, Blue, Green, Yellow, White)
  // 1) Exactly 2 boxes between Blue and Green.
  // 2) Yellow is immediately above Red.
  // 3) White is at the topmost position (5) and is NOT adjacent to Blue? Wait if 5=White, gap 2 between Blue & Green in {1..4} means {1,4} only!
  // If White is NOT adjacent to Blue => Blue ≠ 4 ⇒ Blue = 1, Green = 4!
  // Then slots 2, 3 remain for (Red, Yellow) where Yellow is immediately above Red => 2=Red, 3=Yellow!
  // Unique stack 1..5 (bottom to top): 1:Blue, 2:Red, 3:Yellow, 4:Green, 5:White!
  // Check all 4 conditions:
  // - White at top (5)
  // - Two boxes (2, 3) between Blue (1) and Green (4)
  // - Blue is not adjacent to White
  // - Yellow (3) immediately above Red (2)
  // Question: Which box sits directly below Green? Yellow!
  push({
    seq: 126, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'box_stacking', difficulty: 'hard',
    question_en: 'Five coloured boxes—Red, Blue, Green, Yellow, and White—are stacked vertically 1 (bottom) to 5 (top). White is at the topmost position. Exactly two boxes sit between Blue and Green. Blue is not adjacent to White. Yellow sits immediately above Red. Which box sits immediately below Green?',
    question_hi: 'पाँच रंगीन बक्से—लाल, नीला, हरा, पीला और सफेद—नीचे (1) से ऊपर (5) तक रखे हैं। सफेद सबसे ऊपर है। नीले और हरे बक्से के बीच ठीक दो बक्से हैं। नीला, सफेद के बगल में नहीं है। पीला, लाल के ठीक ऊपर है। हरे बक्से के ठीक नीचे कौन-सा बक्सा है?',
    correctEn: 'Yellow', correctHi: 'पीला',
    distractorsEn: ['Red', 'Blue', 'White'], distractorsHi: ['लाल', 'नीला', 'सफेद'],
    explanation_en: 'Top = 5 (White). Inside positions 1..4, a gap of two boxes only fits positions 1 and 4. Since Blue is not adjacent to White(5), Blue = 1 and Green = 4. For Yellow immediately above Red in remaining 2 and 3: Red = 2, Yellow = 3. Hence Yellow is directly below Green(4).',
    explanation_hi: 'स्थान 5 = सफेद। 1 से 4 के बीच दो बक्सों का अंतर केवल 1 व 4 पर संभव है। चूँकि नीला, सफेद(5) के पास नहीं है, अतः नीला = 1 और हरा = 4। शेष 2 व 3 में पीला, लाल के ऊपर ⇒ लाल = 2, पीला = 3। हरे(4) के ठीक नीचे पीला है।',
    formula_en: 'For a gap of k items between positions a and b, |a − b| = k + 1.', formula_hi: 'k बक्सों के अंतर के लिए स्थिति अंतर = k + 1 रखें।',
    shortcut_en: 'Bottom→Top: Blue, Red, Yellow, Green, White ⇒ below Green is Yellow.', shortcut_hi: 'नीचे→ऊपर: नीला, लाल, पीला, हरा, सफेद ⇒ उत्तर पीला।',
    common_mistakes_en: 'Swapping Green=1 and Blue=4 without respecting "Blue is not adjacent to White".', common_mistakes_hi: 'नीला=4 रख देने से सफेद के साथ पड़ोसी नियम टूट जाता है।',
  });

  // Q127 (easy): Ages comparison / 4 persons: Who is oldest? Wait keep crisp 4-person logic: P, Q, R, S play Cricket, Hockey, Tennis, Football and belong to 4 cities? Even crisper: P, Q, R, S have distinct weights. Q is heavier than only R. P is lighter than S only if? Say: P is lighter than only S. Wait: Check full order: 4 weights: "Q is heavier than only R" => Q(3) > R(4). "S is heavier than P" => S(1) > P(2). Unique order: S > P > Q > R! Who is 2nd heaviest? P!
  // Let's make a slightly richer profession/age puzzle for medium: "Four graduates A, B, C, D are Doctor, Engineer, Lawyer, Architect (not in order). A is neither Doctor nor Architect. C is Lawyer. B is not Doctor. Who is Doctor?" -> C=Lawyer; A, B not Doctor => D = Doctor! Wait make it 2-level clean logic (adding ages or cities):
  // Let's do: P, Q, R, S study Physics, Maths, History, Economics. Neither P nor Q studies Maths. R does not study History or Economics. The Economics student sits between P and R? Even better pure deduction:
  // "Four officers P, Q, R, S are posted in Delhi, Mumbai, Kolkata, Chennai. P is neither in Delhi nor Chennai. Q is posted in Kolkata. R is not in Delhi. S is not in Mumbai." -> Kolkata=Q; remaining {Delhi, Mumbai, Chennai} for {P, R, S}. Neither P nor R is in Delhi ⇒ S = Delhi! Remaining {Mumbai, Chennai} for {P, R}; if "P is not in Mumbai" (already we said P is not in Chennai above, so P MUST be Mumbai, leaving R = Chennai!). Verify: Q=Kolkata, S=Delhi, P=Mumbai, R=Chennai!
  push({
    seq: 127, subjectPool: 'reasoning', topic: 'puzzles', subtopic: 'attribute_matching', difficulty: 'medium',
    question_en: 'Four officers P, Q, R, and S are posted across four cities—Delhi, Mumbai, Kolkata, and Chennai—one in each city. Q is posted in Kolkata. Neither P nor R is posted in Delhi. P is not posted in Chennai. Where is R posted?',
    question_hi: 'चार अधिकारी P, Q, R और S चार शहरों—दिल्ली, मुंबई, कोलकाता और चेन्नई—में अलग-अलग तैनात हैं। Q कोलकाता में तैनात है। न तो P और न ही R दिल्ली में तैनात है। P चेन्नई में तैनात नहीं है। R कहाँ तैनात है?',
    correctEn: 'Chennai', correctHi: 'चेन्नई',
    distractorsEn: ['Mumbai', 'Delhi', 'Kolkata'], distractorsHi: ['मुंबई', 'दिल्ली', 'कोलकाता'],
    explanation_en: 'Q = Kolkata. Delhi cannot go to Q, P, or R, forcing S = Delhi. Between the remaining cities (Mumbai and Chennai) for P and R, P is excluded from Chennai ⇒ P = Mumbai, leaving R = Chennai.',
    explanation_hi: 'Q = कोलकाता। चूँकि P और R दिल्ली में नहीं हैं, दिल्ली = S। शेष मुंबई व चेन्नई में से P चेन्नई में नहीं है ⇒ P = मुंबई और R = चेन्नई।',
    formula_en: 'Use negative-elimination matrix: find the row/column with only one remaining valid option.', formula_hi: 'निषेध तालिका (Elimination Matrix) बनाकर एकमात्र शेष विकल्प पहचानें।',
    shortcut_en: 'Q=Kol, S=Del (only left), P=Mum (not Chn) ⇒ R = Chennai.', shortcut_hi: 'S=दिल्ली, P=मुंबई ⇒ R = चेन्नई।',
    common_mistakes_en: 'Missing the forced assignment S = Delhi before resolving P and R.', common_mistakes_hi: 'S को दिल्ली निश्चित किए बिना विकल्प खोजना।',
  });
}

// Statement & Conclusion / Course of Action (3: 128..130)
{
  // Q128 (medium): Direct logical inference (never outside assumptions):
  push({
    seq: 128, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'statement_conclusion', difficulty: 'medium',
    question_en: 'Statement: "To reduce traffic congestion near schools during peak morning hours, the city municipal board has introduced staggered school start timings starting next month."\nConclusions: (I) Staggered school timings are expected to reduce simultaneous peak-hour road traffic. (II) All private offices in the city will also shift their timings next month.\nWhich conclusion is logically valid?',
    question_hi: 'कथन: "सुबह के व्यस्त समय में स्कूलों के पास यातायात भीड़ कम करने के लिए नगर निगम ने अगले माह से अलग-अलग स्कूल आरंभ समय लागू करने का निर्णय लिया है।"\nनिष्कर्ष: (I) अलग-अलग स्कूल समय से एक साथ होने वाले व्यस्त ट्रैफिक में कमी आने की उम्मीद है। (II) शहर के सभी निजी कार्यालय भी अगले माह अपना समय बदलेंगे।\nकौन-सा निष्कर्ष तार्किक रूप से सही है?',
    correctEn: 'Only Conclusion I follows', correctHi: 'केवल निष्कर्ष I अनुसरण करता है',
    distractorsEn: ['Only Conclusion II follows', 'Both I and II follow', 'Neither I nor II follows'], distractorsHi: ['केवल II अनुसरण करता है', 'I और II दोनों', 'न तो I न II'],
    explanation_en: 'The stated purpose ("to reduce traffic congestion") directly implies Conclusion I. The statement makes zero mention of private offices (and "all" is unwarranted), so Conclusion II does not follow.',
    explanation_hi: 'कथन में उद्देश्य स्पष्ट रूप से यातायात भीड़ कम करना बताया गया है (I सही)। निजी कार्यालयों या "सभी" शब्द का कोई उल्लेख नहीं है, अतः II गलत है।',
    formula_en: 'Accept only strict textual entailments; reject extreme words like "all" unless explicitly stated.', formula_hi: 'केवल कथन में निहित तथ्य स्वीकार करें; "सभी" जैसे अतिरिक्त दावों को अस्वीकार करें।',
    shortcut_en: 'II introduces unrelated "all private offices" ⇒ Only I follows.', shortcut_hi: '"सभी निजी कार्यालय" कथन से बाहर है ⇒ केवल I।',
    common_mistakes_en: 'Applying real-world speculation to approve Conclusion II.', common_mistakes_hi: 'बाहरी अनुमान लगाकर II को सही मान लेना।',
  });

  // Q129 (medium): Statement & Conclusion inequality/comparative logic OR policy cause-effect: Wait: symbolic inequality statement-conclusion (`A > B = C >= D`) is heavily tested in RRB/SSC/Banking! Let's include ONE crisp inequality + ONE verbal inference!
  // Let's do Q129 = verbal "Neither I nor II" on extreme claim, and Q130 = symbolic inequality S&C!
  push({
    seq: 129, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'statement_conclusion', difficulty: 'medium',
    question_en: 'Statement: "Regular morning brisk walking improves cardiovascular fitness and helps regulate resting blood pressure in adults."\nConclusions: (I) Morning brisk walking completely cures all heart diseases without medical treatment. (II) Evening exercise has no health benefit whatsoever.',
    question_hi: 'कथन: "नियमित सुबह की तेज सैर वयस्कों में हृदय-संवहनी फिटनेस सुधारती है और विश्राम रक्तचाप नियंत्रित करने में सहायक है।"\nनिष्कर्ष: (I) सुबह की सैर बिना चिकित्सा के सभी हृदय रोगों को पूरी तरह ठीक कर देती है। (II) शाम के व्यायाम का कोई भी स्वास्थ्य लाभ नहीं होता।',
    correctEn: 'Neither I nor II follows', correctHi: 'न तो I और न ही II अनुसरण करता है',
    distractorsEn: ['Only Conclusion I follows', 'Only Conclusion II follows', 'Both I and II follow'], distractorsHi: ['केवल I', 'केवल II', 'I और II दोनों'],
    explanation_en: 'Conclusion I exaggerates "improves fitness" into "completely cures all diseases without treatment". Conclusion II draws an unsupported negative claim about evening exercise (which is unmentioned). Hence neither follows.',
    explanation_hi: 'निष्कर्ष I "सहायक" को "पूर्ण इलाज" कहकर अतिशयोक्ति करता है, और II अलिखित "शाम के व्यायाम" पर अनुचित निषेध लगाता है। अतः दोनों गलत हैं।',
    formula_en: 'Reject absolutes ("completely", "all", "no... whatsoever") not supported by the premise.', formula_hi: '"पूरी तरह", "सभी", "कोई भी नहीं" जैसे अतिवादी निष्कर्ष अमान्य होते हैं।',
    shortcut_en: 'Both contain unsupported absolutes ⇒ Neither follows.', shortcut_hi: 'दोनों कथन-सीमा से बाहर अतिवादी हैं ⇒ न तो I न II।',
    common_mistakes_en: 'Accepting Conclusion I based on broad positivity toward walking.', common_mistakes_hi: 'टहलने के लाभ देखकर अतिवादी निष्कर्ष I को सही मान लेना।',
  });

  // Q130 (hard): Coded/Symbolic Statement & Conclusion: Statements: P > Q ≥ R = S < T. Conclusions: I. P > S (TRUE: P > Q >= R = S!). II. R < T (TRUE: R = S < T!). -> Both follow!
  push({
    seq: 130, subjectPool: 'reasoning', topic: 'syllogism', subtopic: 'inequality_conclusions', difficulty: 'hard',
    question_en: 'Statements: P > Q ≥ R = S < T\nConclusions: (I) P > S   (II) R < T\nWhich conclusion(s) definitely follow?',
    question_hi: 'कथन: P > Q ≥ R = S < T\nनिष्कर्ष: (I) P > S   (II) R < T\nकौन-सा/से निष्कर्ष निश्चित रूप से सत्य है/हैं?',
    correctEn: 'Both I and II follow', correctHi: 'I और II दोनों अनुसरण करते हैं',
    distractorsEn: ['Only Conclusion I follows', 'Only Conclusion II follows', 'Neither I nor II follows'], distractorsHi: ['केवल I', 'केवल II', 'न तो I न II'],
    explanation_en: 'From P > Q ≥ R = S, strict inequality (>) overrides ≥ and =, giving P > S cleanly (I follows). From R = S < T, replacing S by R yields R < T (II follows).',
    explanation_hi: 'P > Q ≥ R = S में कम से कम एक ">" चिह्न होने से P > S सत्य है (I सही)। साथ ही R = S < T से R < T भी निश्चित है (II सही)।',
    formula_en: 'Along a unidirectional chain, strict priority holds: > beats ≥ and =.', formula_hi: 'एक ही दिशा की श्रृंखला में > की प्राथमिकता ≥ व = से अधिक होती है।',
    shortcut_en: 'No opposite signs along P..S (has >) or R..T (has <) ⇒ Both true.', shortcut_hi: 'दोनों मार्गों में समान दिशा व सख्त चिह्न हैं ⇒ दोनों सत्य।',
    common_mistakes_en: 'Thinking Q ≥ R = S weakens P > Q.', common_mistakes_hi: 'बीच में ≥ या = देखकर > संबंध पर संदेह करना।',
  });
}

// ================= GENERAL KNOWLEDGE (20: MS2B-0131..0150) =================
// Indian History (4: 131..134)
{
  push({
    seq: 131, subjectPool: 'ga', topic: 'history', subtopic: 'ancient_india', difficulty: 'medium',
    question_en: 'Who first successfully deciphered the Brahmi and Kharosthi scripts used in Emperor Ashoka’s inscriptions in 1837?',
    question_hi: '1837 में सम्राट अशोक के अभिलेखों की ब्राह्मी और खरोष्ठी लिपियों को सर्वप्रथम किसने सफलतापूर्वक पढ़ा था?',
    correctEn: 'James Prinsep', correctHi: 'जेम्स प्रिंसेप',
    distractorsEn: ['Alexander Cunningham', 'William Jones', 'John Marshall'], distractorsHi: ['अलेक्जेंडर कनिंघम', 'विलियम जोन्स', 'जॉन मार्शल'],
    explanation_en: 'James Prinsep, an East India Company official and epigraphist, deciphered Ashokan Brahmi and Kharosthi inscriptions in 1837, identifying "Devanampiya Piyadassi" as Emperor Ashoka.',
    explanation_hi: 'ईस्ट इंडिया कंपनी के अधिकारी जेम्स प्रिंसेप ने 1837 में ब्राह्मी व खरोष्ठी लिपियों को पढ़ा और "देवानामपिय पियदस्सी" की पहचान सम्राट अशोक के रूप में की।',
    formula_en: 'Ashokan Edicts decipherment (1837) = James Prinsep; ASI founder = Cunningham.', formula_hi: 'लिपि पाठन (1837) = जेम्स प्रिंसेप।',
    shortcut_en: 'Prinsep deciphered scripts; Jones founded Asiatic Society; Marshall led Harappa excavations.', shortcut_hi: 'जेम्स प्रिंसेप (1837) — ब्राह्मी/खरोष्ठी।',
    common_mistakes_en: 'Confusing James Prinsep with ASI Director-General Alexander Cunningham or John Marshall.', common_mistakes_hi: 'जेम्स प्रिंसेप के स्थान पर कनिंघम या जॉन मार्शल चुन लेना।',
  });

  push({
    seq: 132, subjectPool: 'ga', topic: 'history', subtopic: 'modern_india', difficulty: 'medium',
    question_en: 'Following the Battle of Buxar (1764), the Treaty of Allahabad (1765) granted the British East India Company the Diwani rights (revenue collection) of:',
    question_hi: 'बक्सर के युद्ध (1764) के बाद इलाहाबाद की संधि (1765) द्वारा ब्रिटिश ईस्ट इंडिया कंपनी को कहाँ के दीवानी अधिकार (राजस्व वसूली) प्राप्त हुए?',
    correctEn: 'Bengal, Bihar, and Orissa', correctHi: 'बंगाल, बिहार और उड़ीसा',
    distractorsEn: ['Awadh, Delhi, and Agra', 'Madras, Mysore, and Carnatic', 'Bombay, Surat, and Poona'], distractorsHi: ['अवध, दिल्ली और आगरा', 'मद्रास, मैसूर और कर्नाटक', 'बॉम्बे, सूरत और पूना'],
    explanation_en: 'After defeating the combined forces of Mir Qasim, Shuja-ud-Daulah, and Mughal Emperor Shah Alam II at Buxar (1764), Robert Clive concluded the Treaty of Allahabad (1765), securing Diwani of Bengal, Bihar, and Orissa from Shah Alam II.',
    explanation_hi: '1764 में बक्सर युद्ध की विजय के पश्चात 1765 की इलाहाबाद संधि में मुगल सम्राट शाह आलम द्वितीय ने कंपनी को बंगाल, बिहार और उड़ीसा की दीवानी प्रदान की।',
    formula_en: 'Treaty of Allahabad (1765) = Diwani of Bengal + Bihar + Orissa', formula_hi: 'इलाहाबाद की संधि (1765) = बंगाल, बिहार व उड़ीसा की दीवानी',
    shortcut_en: 'Dual Government in Bengal started right after 1765 Diwani grant.', shortcut_hi: 'बंगाल-बिहार-उड़ीसा की दीवानी से द्वैध शासन शुरू हुआ।',
    common_mistakes_en: 'Confusing 1757 Plassey (Mir Jafar) with 1765 Treaty of Allahabad Diwani.', common_mistakes_hi: 'प्लासी (1757) और बक्सर (1764)/इलाहाबाद संधि को मिला देना।',
  });

  push({
    seq: 133, subjectPool: 'ga', topic: 'history', subtopic: 'medieval_india', difficulty: 'hard',
    question_en: 'During the Delhi Sultanate, which ruler established the Diwan-i-Amir-i-Kohi (separate agricultural department) to improve cultivation?',
    question_hi: 'दिल्ली सल्तनत के किस शासक ने कृषि सुधार के लिए "दीवान-ए-अमीर-ए-कोही" (पृथक कृषि विभाग) की स्थापना की थी?',
    correctEn: 'Muhammad bin Tughluq', correctHi: 'मुहम्मद बिन तुगलक',
    distractorsEn: ['Alauddin Khalji', 'Firoz Shah Tughluq', 'Ghiyasuddin Balban'], distractorsHi: ['अलाउद्दीन खिलजी', 'फिरोज शाह तुगलक', 'गयासुद्दीन बलबन'],
    explanation_en: 'Muhammad bin Tughluq created the Diwan-i-Amir-i-Kohi department to bring barren land under cultivation and extend Sondhar (taccavi) agricultural loans to peasants.',
    explanation_hi: 'मुहम्मद बिन तुगलक ने खेती का विस्तार करने और किसानों को तकावी/सोनधर ऋण देने के लिए "दीवान-ए-अमीर-ए-कोही" की स्थापना की।',
    formula_en: 'Amir-i-Kohi (Agriculture) = Muhammad bin Tughluq; Diwan-i-Mustakhraj = Alauddin Khalji', formula_hi: 'दीवान-ए-अमीर-ए-कोही = मुहम्मद बिन तुगलक',
    shortcut_en: 'Kohi (Agricultural land/mountain) → MBT; Khairat/Bandagan → Firoz Tughluq.', shortcut_hi: 'अमीर-ए-कोही (कृषि) → मुहम्मद बिन तुगलक।',
    common_mistakes_en: 'Attributing Amir-i-Kohi to Firoz Shah Tughluq (famous for canals) or Alauddin Khalji (market control).', common_mistakes_hi: 'नहरों के लिए प्रसिद्ध फिरोज तुगलक या अलाउद्दीन खिलजी से भ्रमित होना।',
  });

  push({
    seq: 134, subjectPool: 'ga', topic: 'history', subtopic: 'freedom_struggle', difficulty: 'medium',
    question_en: 'Who introduced the controversial Ilbert Bill in 1883 seeking to empower senior Indian judges to try European British subjects?',
    question_hi: '1883 में वरिष्ठ भारतीय न्यायाधीशों को यूरोपीय ब्रिटिश नागरिकों के मुकदमों की सुनवाई का अधिकार देने वाला विवादास्पद इल्बर्ट बिल किस वायसराय के काल में लाया गया?',
    correctEn: 'Lord Ripon', correctHi: 'लॉर्ड रिपन',
    distractorsEn: ['Lord Lytton', 'Lord Dufferin', 'Lord Mayo'], distractorsHi: ['लॉर्ड लिटन', 'लॉर्ड डफरिन', 'लॉर्ड मेयो'],
    explanation_en: 'Viceroy Lord Ripon (1880–1884) introduced the Ilbert Bill (drafted by Law Member C.P. Ilbert) in 1883 to abolish judicial racial disqualification, and also enacted the first Factory Act (1881) and Local Self-Government resolution (1882).',
    explanation_hi: 'वायसराय लॉर्ड रिपन के कार्यकाल (1883) में कानून सदस्य सी.पी. इल्बर्ट द्वारा इल्बर्ट बिल पेश किया गया। रिपन को भारत में स्थानीय स्वशासन का जनक भी कहा जाता है।',
    formula_en: 'Lord Ripon = Ilbert Bill (1883) + Local Self-Government (1882) + Repealed Vernacular Press Act', formula_hi: 'लॉर्ड रिपन = इल्बर्ट बिल (1883) + स्थानीय स्वशासन',
    shortcut_en: 'Ripon = Liberal reforms; Lytton = Vernacular Press Act (1878).', shortcut_hi: 'रिपन (सुधारवादी) → इल्बर्ट बिल 1883।',
    common_mistakes_en: 'Confusing Lord Ripon with predecessor Lord Lytton or successor Lord Dufferin.', common_mistakes_hi: 'रिपन के स्थान पर लिटन या डफरिन चुन लेना।',
  });
}

// Indian Geography (4: 135..138)
{
  push({
    seq: 135, subjectPool: 'ga', topic: 'geography', subtopic: 'indian_islands_channels', difficulty: 'medium',
    question_en: 'The Ten Degree Channel (10° N latitude) geographically separates which two island groups of India?',
    question_hi: 'दस डिग्री चैनल (10° उत्तरी अक्षांश) भारत के किन दो द्वीप समूहों को भौगोलिक रूप से अलग करता है?',
    correctEn: 'Little Andaman and Car Nicobar', correctHi: 'लिटिल अंडमान और कार निकोबार',
    distractorsEn: ['Minicoy and Lakshadweep main group', 'North Andaman and Coco Islands', 'Great Nicobar and Sumatra'], distractorsHi: ['मिनिकॉय और लक्षद्वीप', 'उत्तरी अंडमान और कोको द्वीप', 'ग्रेट निकोबार और सुमात्रा'],
    explanation_en: 'The Ten Degree Channel separates the Andaman group (Little Andaman) to the north from the Nicobar group (Car Nicobar) to the south. (Nine Degree separates Minicoy from Lakshadweep; Eight Degree separates Minicoy from Maldives.)',
    explanation_hi: 'दस डिग्री चैनल उत्तर में अंडमान (लिटिल अंडमान) को दक्षिण में निकोबार (कार निकोबार) द्वीप समूह से अलग करता है।',
    formula_en: '8°: Minicoy–Maldives | 9°: Minicoy–Lakshadweep | 10°: Andaman–Nicobar', formula_hi: '8°: मिनिकॉय-मालदीव | 9°: मिनिकॉय-लक्षद्वीप | 10°: अंडमान-निकोबार',
    shortcut_en: 'South to North increases latitude: 8° → 9° → 10° (Andaman–Nicobar).', shortcut_hi: '10° चैनल = अंडमान व निकोबार।',
    common_mistakes_en: 'Mixing 9° Channel (Lakshadweep–Minicoy) with 10° Channel.', common_mistakes_hi: '9° चैनल (मिनिकॉय-लक्षद्वीप) और 10° चैनल में भ्रम होना।',
  });

  push({
    seq: 136, subjectPool: 'ga', topic: 'geography', subtopic: 'indian_rivers', difficulty: 'medium',
    question_en: 'Which pair of major Indian peninsular rivers flows westward through structural rift valleys into the Arabian Sea without forming large deltas?',
    question_hi: 'प्रायद्वीपीय भारत की कौन-सी दो प्रमुख नदियाँ भ्रंश घाटियों (Rift Valleys) से होकर पश्चिम दिशा में अरब सागर में गिरती हैं और बड़े डेल्टा के बजाय ज्वारनदमुख (Estuary) बनाती हैं?',
    correctEn: 'Narmada and Tapi', correctHi: 'नर्मदा और तापी',
    distractorsEn: ['Godavari and Krishna', 'Mahanadi and Brahmani', 'Kaveri and Vaigai'], distractorsHi: ['गोदावरी और कृष्णा', 'महानदी और ब्राह्मणी', 'कावेरी और वैगई'],
    explanation_en: 'Unlike east-flowing peninsular rivers (Godavari, Krishna, Mahanadi, Kaveri) that form deltas in the Bay of Bengal, Narmada and Tapi flow westward through Vindhya–Satpura rift valleys into the Gulf of Khambhat (Arabian Sea), forming estuaries.',
    explanation_hi: 'गोदावरी, कृष्णा, महानदी व कावेरी पूर्व की ओर बंगाल की खाड़ी में डेल्टा बनाती हैं, जबकि नर्मदा व तापी भ्रंश घाटियों से पश्चिम में अरब सागर में बहकर एश्चुअरी (ज्वारनदमुख) बनाती हैं।',
    formula_en: 'West-flowing rift rivers = Narmada & Tapi (form estuaries, not deltas)', formula_hi: 'पश्चिमवाहिनी भ्रंश घाटी नदियाँ = नर्मदा व तापी (ज्वारनदमुख निर्माण)',
    shortcut_en: 'Only Narmada and Tapi among the choices flow into Arabian Sea.', shortcut_hi: 'नर्मदा व तापी पश्चिम दिशा में अरब सागर में गिरती हैं।',
    common_mistakes_en: 'Confusing Godavari or Mahanadi as westward rivers.', common_mistakes_hi: 'महानदी या गोदावरी को पश्चिमवाहिनी समझ लेना।',
  });

  push({
    seq: 137, subjectPool: 'ga', topic: 'geography', subtopic: 'physiography', difficulty: 'easy',
    question_en: 'Which is the highest mountain peak in the Peninsular Plateau / Western Ghats of India?',
    question_hi: 'भारत के प्रायद्वीपीय पठार / पश्चिमी घाट की सबसे ऊँची पर्वत चोटी कौन-सी है?',
    correctEn: 'Anamudi (2,695 m)', correctHi: 'अनामुडी (2,695 मी)',
    distractorsEn: ['Doddabetta (2,637 m)', 'Guru Shikhar (1,722 m)', 'Mahendragiri (1,501 m)'], distractorsHi: ['डोडाबेट्टा (2,637 मी)', 'गुरु शिखर (1,722 मी)', 'महेंद्रगिरि (1,501 मी)'],
    explanation_en: 'Anamudi (2,695 m) in the Anaimalai Hills (Idukki, Kerala) is the highest peak of the Western Ghats and entire Peninsular India. Doddabetta (2,637 m) is the highest peak of the Nilgiri Hills; Guru Shikhar leads Aravallis.',
    explanation_hi: 'केरल की अन्नामलाई पहाड़ियों में स्थित अनामुडी (2,695 मी) पश्चिमी घाट व संपूर्ण प्रायद्वीपीय भारत की सर्वोच्च चोटी है। डोडाबेट्टा नीलगिरि की और गुरु शिखर अरावली की सर्वोच्च चोटी है।',
    formula_en: 'Peninsular/Western Ghats highest = Anamudi; Nilgiri highest = Doddabetta', formula_hi: 'पश्चिमी घाट सर्वोच्च = अनामुडी; नीलगिरि = डोडाबेट्टा',
    shortcut_en: 'Anamudi (2,695 m) > Doddabetta (2,637 m).', shortcut_hi: 'अनामुडी > डोडाबेट्टा।',
    common_mistakes_en: 'Picking Doddabetta (highest of Nilgiris, second overall in South India).', common_mistakes_hi: 'नीलगिरि की सर्वोच्च चोटी डोडाबेट्टा को पूरे दक्षिण भारत की सर्वोच्च चोटी मान लेना।',
  });

  push({
    seq: 138, subjectPool: 'ga', topic: 'geography', subtopic: 'climatology_soils', difficulty: 'hard',
    question_en: 'Black soil (Regur) in the Deccan Trap region of India is particularly rich in clay content and famous for retaining moisture during the cultivation of:',
    question_hi: 'दक्कन ट्रैप क्षेत्र की काली मिट्टी (रेगुर) अपनी उच्च नमी धारण क्षमता के लिए प्रसिद्ध है और किस फसल की खेती के लिए सर्वाधिक उपयुक्त मानी जाती है?',
    correctEn: 'Cotton', correctHi: 'कपास',
    distractorsEn: ['Jute', 'Tea', 'Saffron'], distractorsHi: ['जूट (पटसन)', 'चाय', 'केसर'],
    explanation_en: 'Regur (Black Cotton Soil) derived from weathered Deccan basalt lava swells when wet, retains moisture tightly, and develops deep cracks when dry (self-ploughing property), making it ideal for cotton across Maharashtra, Gujarat, and MP.',
    explanation_hi: 'दक्कन के बेसाल्ट लावा से निर्मित काली रेगुर मिट्टी में नमी धारण की अद्भुत क्षमता व सूखने पर दरारों से स्वतः जुताई का गुण होता है, जो कपास की खेती के लिए सर्वोत्तम है।',
    formula_en: 'Regur = Black Cotton Soil (Deccan basalt); Karewa = Saffron (Kashmir); Laterite = Tea/Coffee', formula_hi: 'रेगुर = काली कपास मिट्टी; करेवा = केसर',
    shortcut_en: 'Black soil is nicknamed Black Cotton Soil.', shortcut_hi: 'रेगुर मिट्टी को कपासी मिट्टी भी कहते हैं।',
    common_mistakes_en: 'Confusing Regur with Karewa soil (saffron) or alluvial delta soils (jute).', common_mistakes_hi: 'केसर (करेवा मिट्टी) या जूट (जलोढ़ मिट्टी) से भ्रमित होना।',
  });
}

// Indian Polity (4: 139..142)
{
  push({
    seq: 139, subjectPool: 'ga', topic: 'polity', subtopic: 'constitutional_writs', difficulty: 'hard',
    question_en: 'Which constitutional writ issued by the Supreme Court or High Courts specifically questions the legal authority of a person holding a public office?',
    question_hi: 'सर्वोच्च न्यायालय या उच्च न्यायालय द्वारा जारी कौन-सी संवैधानिक रिट किसी व्यक्ति के सार्वजनिक पद धारण करने के कानूनी अधिकार की वैधता की जाँच करती है?',
    correctEn: 'Quo Warranto', correctHi: 'अधिकार पृच्छा (Quo Warranto)',
    distractorsEn: ['Habeas Corpus', 'Mandamus', 'Certiorari'], distractorsHi: ['बंदी प्रत्यक्षीकरण (Habeas Corpus)', 'परमादेश (Mandamus)', 'उत्प्रेषण (Certiorari)'],
    explanation_en: 'Quo Warranto ("by what authority") checks whether a holder of a substantive public office is legally entitled to hold it. Mandamus commands performance of public duty; Habeas Corpus produces a detained person; Certiorari quashes lower judicial orders.',
    explanation_hi: 'अधिकार पृच्छा (Quo Warranto — "किस अधिकार से") किसी सार्वजनिक पद पर आसीन व्यक्ति की कानूनी पात्रता की जाँच करती है।',
    formula_en: 'Art. 32 / 226 Writs: Quo Warranto = "By what warrant/authority?"', formula_hi: 'अधिकार पृच्छा = पद धारण करने का वैध अधिकार पूछना',
    shortcut_en: 'Quo Warranto = public office legitimacy.', shortcut_hi: 'अधिकार पृच्छा → सार्वजनिक पद की वैधता।',
    common_mistakes_en: 'Picking Mandamus (command to perform an official duty) instead of Quo Warranto.', common_mistakes_hi: 'परमादेश (कर्तव्य पालन आदेश) और अधिकार पृच्छा में भ्रम होना।',
  });

  push({
    seq: 140, subjectPool: 'ga', topic: 'polity', subtopic: 'parliament_procedures', difficulty: 'medium',
    question_en: 'Under the Indian Constitution, within what maximum time period must the Rajya Sabha return a Money Bill to the Lok Sabha after receiving it?',
    question_hi: 'भारतीय संविधान के अंतर्गत राज्यसभा को लोकसभा से धन विधेयक (Money Bill) प्राप्त होने के अधिकतम कितने दिनों के भीतर उसे लौटाना अनिवार्य है?',
    correctEn: '14 days', correctHi: '14 दिन',
    distractorsEn: ['30 days', '45 days', '6 months'], distractorsHi: ['30 दिन', '45 दिन', '6 महीने'],
    explanation_en: 'Under Article 109 of the Constitution, the Rajya Sabha cannot amend or reject a Money Bill; it must return the bill with or without recommendations within 14 days, failing which it is deemed passed by both Houses.',
    explanation_hi: 'संविधान के अनुच्छेद 109 के अनुसार राज्यसभा धन विधेयक को अस्वीकार या संशोधित नहीं कर सकती और उसे 14 दिनों के भीतर लौटाना होता है, अन्यथा वह पारित मान लिया जाता है।',
    formula_en: 'Article 109 (Money Bill): Rajya Sabha window = 14 days max', formula_hi: 'अनुच्छेद 109: राज्यसभा द्वारा धन विधेयक लौटाने की सीमा = 14 दिन',
    shortcut_en: 'Money Bill limit = 14 days; Ordinary Bill = 6 months.', shortcut_hi: 'धन विधेयक = 14 दिन; साधारण विधेयक = 6 माह।',
    common_mistakes_en: 'Confusing 14 days with 6 months (applicable to ordinary bills under Art. 108).', common_mistakes_hi: 'साधारण विधेयक की 6 माह अवधि से भ्रमित होना।',
  });

  push({
    seq: 141, subjectPool: 'ga', topic: 'polity', subtopic: 'constitutional_bodies', difficulty: 'medium',
    question_en: 'Which Constitutional Amendment Act made the Right to Form Co-operative Societies a Fundamental Right under Article 19(1)(c) and inserted Part IX-B?',
    question_hi: 'किस संवैधानिक संशोधन अधिनियम द्वारा सहकारी समितियाँ बनाने के अधिकार को अनुच्छेद 19(1)(c) के तहत मौलिक अधिकार बनाया गया और भाग IX-B जोड़ा गया?',
    correctEn: '97th Constitutional Amendment Act, 2011', correctHi: '97वाँ संविधान संशोधन अधिनियम, 2011',
    distractorsEn: ['86th Amendment Act, 2002', '91st Amendment Act, 2003', '102nd Amendment Act, 2018'], distractorsHi: ['86वाँ संशोधन, 2002', '91वाँ संशोधन, 2003', '102वाँ संशोधन, 2018'],
    explanation_en: 'The 97th Constitutional Amendment Act (2011) added Co-operative Societies to Art. 19(1)(c), added Art. 43B (DPSP), and inserted Part IX-B.',
    explanation_hi: '97वें संविधान संशोधन अधिनियम (2011) ने सहकारी समितियों को अनुच्छेद 19(1)(c), नीति निर्देशक अनुच्छेद 43B तथा भाग IX-B में स्थान दिया।',
    formula_en: '97th Amendment = Co-operative Societies (Art. 19(1)(c), Art. 43B, Part IX-B)', formula_hi: '97वाँ संशोधन = सहकारी समितियाँ',
    shortcut_en: '86th=Education (21A), 91st=15% Council of Ministers cap, 97th=Co-operatives.', shortcut_hi: '97वाँ = सहकारी समितियाँ; 91वाँ = मंत्रिपरिषद सीमा।',
    common_mistakes_en: 'Confusing 97th Amendment with 102nd Amendment (NCBC constitutional status).', common_mistakes_hi: '97वें संशोधन को 91वें या 102वें संशोधन से मिला देना।',
  });

  push({
    seq: 142, subjectPool: 'ga', topic: 'polity', subtopic: 'federalism', difficulty: 'medium',
    question_en: 'Which landmark Supreme Court judgment (1973) enunciated the "Basic Structure" doctrine limiting Parliament’s amending power under Article 368?',
    question_hi: 'सर्वोच्च न्यायालय के किस ऐतिहासिक निर्णय (1973) में संविधान की "मूल संरचना" (Basic Structure) का सिद्धांत प्रतिपादित किया गया?',
    correctEn: 'Kesavananda Bharati v. State of Kerala', correctHi: 'केशवानंद भारती बनाम केरल राज्य',
    distractorsEn: ['Golaknath v. State of Punjab', 'Minerva Mills v. Union of India', 'S.R. Bommai v. Union of India'], distractorsHi: ['गोलकनाथ बनाम पंजाब राज्य', 'मिनर्वा मिल्स बनाम भारत संघ', 'एस.आर. बोम्मई बनाम भारत संघ'],
    explanation_en: 'A 13-judge Constitution Bench in Kesavananda Bharati v. State of Kerala (1973) ruled (7–6) that Parliament can amend any part of the Constitution under Article 368 provided the "Basic Structure" is not destroyed.',
    explanation_hi: 'केशवानंद भारती बनाम केरल राज्य (1973) में 13 न्यायाधीशों की पीठ ने निर्णय दिया कि संसद अनुच्छेद 368 से संविधान में संशोधन कर सकती है किंतु "मूल संरचना" को नष्ट नहीं कर सकती।',
    formula_en: '1973 Kesavananda Bharati = Basic Structure Doctrine', formula_hi: '1973 केशवानंद भारती वाद = मूल ढाँचा सिद्धांत',
    shortcut_en: 'Kesavananda (1973) established it; Minerva Mills (1980) reaffirmed it.', shortcut_hi: 'स्थापना: केशवानंद भारती (1973); बोम्मई (1994) अनुच्छेद 356 से संबंधित।',
    common_mistakes_en: 'Picking Golaknath (1967, barred FR amendment) or Bommai (Art. 356 President’s Rule).', common_mistakes_hi: 'गोलकनाथ (1967) या मिनर्वा मिल्स (1980) चुन लेना।',
  });
}

// Indian Economy (4: 143..146)
{
  push({
    seq: 143, subjectPool: 'ga', topic: 'economics', subtopic: 'monetary_policy', difficulty: 'medium',
    question_en: 'In Indian monetary policy, what does the Reserve Bank of India’s "Repo Rate" denote?',
    question_hi: 'भारतीय मौद्रिक नीति में भारतीय रिज़र्व बैंक की "रेपो दर" (Repo Rate) से क्या तात्पर्य है?',
    correctEn: 'The interest rate at which RBI lends short-term funds to commercial banks against approved securities',
    question_en_unused: undefined,
    correctHi: 'वह ब्याज दर जिस पर RBI वाणिज्यिक बैंकों को प्रतिभूतियों के बदले अल्पकालिक ऋण देता है',
    distractorsEn: [
      'The interest rate at which commercial banks lend long-term loans to corporate borrowers',
      'The minimum fraction of deposits commercial banks must hold in cash with RBI',
      'The rate at which commercial banks park surplus funds overnight with RBI without collateral',
    ],
    distractorsHi: [
      'वह दर जिस पर वाणिज्यिक बैंक कंपनियों को दीर्घकालिक ऋण देते हैं',
      'वह न्यूनतम जमा अनुपात जिसे बैंकों को RBI के पास नकद रखना पड़ता है',
      'वह दर जिस पर बैंक बिना प्रतिभूति के RBI के पास अधिशेष धन जमा करते हैं',
    ],
    explanation_en: 'Repo Rate (Repurchase Option Rate) is the policy rate at which RBI injects short-term liquidity into commercial banks against government securities. Reverse Repo / SDF absorbs liquidity; CRR mandates cash reserves.',
    explanation_hi: 'रेपो दर वह नीतिगत दर है जिस पर RBI सरकारी प्रतिभूतियों के बदले बैंकों को अल्पकालिक धन उधार देता है। CRR नकद आरक्षित अनुपात है।',
    formula_en: 'RBI → Banks (Short-term lending with G-Sec) = Repo; Mandated cash reserve = CRR', formula_hi: 'RBI से बैंकों को अल्पकालिक ऋण = रेपो दर',
    shortcut_en: 'Higher Repo makes bank borrowing costlier → curbs inflation.', shortcut_hi: 'बैंकों द्वारा RBI से कर्ज = रेपो दर।',
    common_mistakes_en: 'Confusing Repo Rate with Cash Reserve Ratio (CRR) or Reverse Repo.', common_mistakes_hi: 'रेपो दर को नकद आरक्षित अनुपात (CRR) से मिला देना।',
  });

  push({
    seq: 144, subjectPool: 'ga', topic: 'economics', subtopic: 'fiscal_policy', difficulty: 'hard',
    question_en: 'In Union Budget accounting, how is "Primary Deficit" defined mathematically?',
    question_hi: 'केंद्रीय बजट लेखांकन में "प्राथमिक घाटा" (Primary Deficit) को गणितीय रूप से कैसे परिभाषित किया जाता है?',
    correctEn: 'Fiscal Deficit minus Interest Payments',
    correctHi: 'राजकोषीय घाटा minus ब्याज भुगतान',
    distractorsEn: [
      'Revenue Deficit minus Capital Expenditure',
      'Total Expenditure minus Total Receipts including borrowings',
      'Fiscal Deficit plus Interest Payments on public debt',
    ],
    distractorsHi: [
      'राजस्व घाटा minus पूँजीगत व्यय',
      'कुल व्यय minus उधारी सहित कुल प्राप्तियाँ',
      'राजकोषीय घाटा plus ऋण पर ब्याज भुगतान',
    ],
    explanation_en: 'Primary Deficit = Fiscal Deficit − Interest Payments on previous borrowings. It isolates current-year fiscal borrowing net of past debt-servicing obligations.',
    explanation_hi: 'प्राथमिक घाटा = राजकोषीय घाटा − पिछले ऋणों पर ब्याज भुगतान। यह वर्तमान वर्ष के वास्तविक गैर-ब्याज घाटे को दर्शाता है।',
    formula_en: 'Primary Deficit = Fiscal Deficit − Interest Payments', formula_hi: 'प्राथमिक घाटा = राजकोषीय घाटा − ब्याज भुगतान',
    shortcut_en: 'Subtract interest to see primary current deficit.', shortcut_hi: 'राजकोषीय घाटे में से ब्याज घटाने पर प्राथमिक घाटा मिलता है।',
    common_mistakes_en: 'Subtracting interest from Revenue Deficit instead of Fiscal Deficit.', common_mistakes_hi: 'राजकोषीय घाटे के बजाय राजस्व घाटे से ब्याज घटाना।',
  });

  push({
    seq: 145, subjectPool: 'ga', topic: 'economics', subtopic: 'inequality_curves', difficulty: 'hard',
    question_en: 'Which economic curve graphically plots the cumulative share of total income against the cumulative percentage of population to measure income inequality?',
    question_hi: 'कौन-सा आर्थिक वक्र आय असमानता को मापने के लिए कुल जनसंख्या के संचयी प्रतिशत के सापेक्ष कुल आय के संचयी हिस्से को दर्शाता है?',
    correctEn: 'Lorenz Curve', correctHi: 'लॉरेंज वक्र (Lorenz Curve)',
    distractorsEn: ['Phillips Curve', 'Laffer Curve', 'Kuznets Curve'], distractorsHi: ['फिलिप्स वक्र', 'लैफर वक्र', 'कुजनेट्स वक्र'],
    explanation_en: 'Max O. Lorenz (1905) developed the Lorenz Curve to depict wealth/income inequality (from which Gini coefficient is computed). Phillips relates inflation vs unemployment; Laffer relates tax rate vs tax revenue.',
    explanation_hi: 'लॉरेंज वक्र आय/संपत्ति असमानता दर्शाता है (जिससे गिनी गुणांक निकलता है)। फिलिप्स वक्र मुद्रास्फीति-बेरोजगारी और लैफर वक्र कर दर-कर राजस्व को दर्शाते हैं।',
    formula_en: 'Inequality = Lorenz Curve (and Gini Index); Tax Revenue = Laffer Curve; Inflation-Unemployment = Phillips Curve', formula_hi: 'आय असमानता = लॉरेंज वक्र / गिनी गुणांक',
    shortcut_en: 'Lorenz ↔ Gini inequality.', shortcut_hi: 'लॉरेंज वक्र = आय असमानता।',
    common_mistakes_en: 'Confusing Lorenz Curve with Laffer Curve (taxation) or Kuznets Curve (growth vs inequality hypothesis).', common_mistakes_hi: 'लॉरेंज वक्र को लैफर या फिलिप्स वक्र से मिला देना।',
  });

  push({
    seq: 146, subjectPool: 'ga', topic: 'economics', subtopic: 'banking_institutions', difficulty: 'easy',
    question_en: 'Which statutory apex institution in India refinances Regional Rural Banks (RRBs), rural cooperatives, and agricultural infrastructure development?',
    question_hi: 'भारत में क्षेत्रीय ग्रामीण बैंकों (RRBs), ग्रामीण सहकारी समितियों और कृषि बुनियादी ढाँचे को पुनर्वित्त प्रदान करने वाली शीर्ष वैधानिक संस्था कौन-सी है?',
    correctEn: 'NABARD', correctHi: 'नाबार्ड (NABARD)',
    distractorsEn: ['SIDBI', 'EXIM Bank', 'SEBI'], distractorsHi: ['सिडबी (SIDBI)', 'एक्ज़िम बैंक', 'सेबी (SEBI)'],
    explanation_en: 'NABARD (National Bank for Agriculture and Rural Development), established on 12 July 1982 on B. Sivaraman Committee’s recommendation, is India’s apex institution for rural and agricultural credit refinancing.',
    explanation_hi: 'नाबार्ड (स्थापना 12 जुलाई 1982, शिवरामन समिति की अनुशंसा पर) भारत में कृषि और ग्रामीण विकास ऋण का शीर्ष संस्थान है।',
    formula_en: 'NABARD (1982) → Rural/Agriculture; SIDBI → MSMEs; SEBI → Capital Markets', formula_hi: 'नाबार्ड → कृषि व ग्रामीण; सिडबी → MSME',
    shortcut_en: 'Rural & Agriculture = NABARD.', shortcut_hi: 'ग्रामीण एवं कृषि पुनर्वित्त = नाबार्ड।',
    common_mistakes_en: 'Confusing NABARD with SIDBI (which serves MSMEs).', common_mistakes_hi: 'MSME बैंक सिडबी (SIDBI) चुन लेना।',
  });
}

// Environment & Static GK (4: 147..150)
{
  push({
    seq: 147, subjectPool: 'ga', topic: 'environment', subtopic: 'biodiversity_treaties', difficulty: 'medium',
    question_en: 'The international Ramsar Convention (adopted in 1971 in Iran) specifically promotes the conservation and wise use of:',
    question_hi: '1971 में ईरान में अपनाया गया अंतर्राष्ट्रीय "रामसर कन्वेंशन" मुख्य रूप से किसके संरक्षण और सतत उपयोग से संबंधित है?',
    correctEn: 'Wetlands of international importance', correctHi: 'अंतर्राष्ट्रीय महत्व की आर्द्रभूमियाँ (Wetlands)',
    distractorsEn: ['Ozone-depleting substances', 'Migratory terrestrial mammals only', 'Endangered marine coral reefs exclusively'], distractorsHi: ['ओजोन क्षरणकारी पदार्थ', 'केवल प्रवासी स्थलीय स्तनधारी', 'केवल प्रवाल भित्तियाँ'],
    explanation_en: 'Signed on 2 February 1971 in Ramsar (Iran), the Ramsar Convention provides the global framework for conserving wetlands. World Wetlands Day is observed annually on 2 February. Chilika Lake and Keoladeo National Park were India’s first Ramsar sites (1981).',
    explanation_hi: '2 फरवरी 1971 को ईरान के रामसर शहर में आर्द्रभूमियों (Wetlands) के संरक्षण हेतु संधि हुई। भारत में 1981 में चिल्का झील व केवलादेव उद्यान पहले रामसर स्थल बने।',
    formula_en: 'Ramsar = Wetlands (2 Feb); Montreal Protocol = Ozone; Kyoto/Paris = Greenhouse Climate', formula_hi: 'रामसर = आर्द्रभूमि संरक्षण; मॉन्ट्रियल = ओजोन परत',
    shortcut_en: '2 February = World Wetlands Day (Ramsar).', shortcut_hi: 'रामसर = आर्द्रभूमियाँ (Wetlands)।',
    common_mistakes_en: 'Mixing Ramsar (Wetlands) with Montreal Protocol (Ozone layer).', common_mistakes_hi: 'मॉन्ट्रियल प्रोटोकॉल (ओजोन) से भ्रमित होना।',
  });

  push({
    seq: 148, subjectPool: 'ga', topic: 'environment', subtopic: 'ecological_pyramids', difficulty: 'hard',
    question_en: 'In an open marine ecosystem (phytoplankton supporting zooplankton and larger fish), what shape does the ecological "Pyramid of Biomass" typically take?',
    question_hi: 'किसी खुले समुद्री पारिस्थितिकी तंत्र (फाइटोप्लैंकटन → ज़ूप्लैंकटन → बड़ी मछलियाँ) में "जैव-भार का पिरामिड" (Pyramid of Biomass) सामान्यतः किस आकार का होता है?',
    correctEn: 'Inverted', correctHi: 'उल्टा (Inverted)',
    distractorsEn: ['Always strictly upright', 'Spindle-shaped', 'Horizontally flat'], distractorsHi: ['सदैव सीधा', 'तर्कु-आकार (Spindle)', 'क्षैतिज समतल'],
    explanation_en: 'While the Pyramid of Energy is ALWAYS upright in every ecosystem, the marine Pyramid of Biomass is often inverted because short-lived phytoplankton reproduce rapidly yet possess lower standing-crop biomass at any instant than long-lived consumers (fish).',
    explanation_hi: 'ऊर्जा का पिरामिड सदैव सीधा होता है, किंतु समुद्री पारिस्थितिकी तंत्र में जैव-भार (Biomass) का पिरामिड उल्टा होता है क्योंकि सूक्ष्म पादप प्लवकों का तात्कालिक भार मछलियों से कम होता है।',
    formula_en: 'Energy pyramid = ALWAYS upright; Aquatic Biomass pyramid = Often Inverted', formula_hi: 'ऊर्जा पिरामिड = सदैव सीधा; जलीय जैव-भार पिरामिड = उल्टा',
    shortcut_en: 'Standing phytoplankton weight < fish weight ⇒ Inverted biomass pyramid.', shortcut_hi: 'समुद्री जैव-भार पिरामिड उल्टा होता है।',
    common_mistakes_en: 'Confusing Biomass pyramid with the Pyramid of Energy (which is always upright).', common_mistakes_hi: 'ऊर्जा पिरामिड की तरह जैव-भार को भी सदैव सीधा मान लेना।',
  });

  push({
    seq: 149, subjectPool: 'ga', topic: 'static_gk', subtopic: 'indian_culture_dances', difficulty: 'medium',
    question_en: 'Which Indian classical dance form, originating in the Vaishnava monasteries (Sattras) of Assam and championed by Srimanta Sankardev, was formally recognized by Sangeet Natak Akademi in 2000?',
    question_hi: 'असम के वैष्णव मठों (सत्रों) में उत्पन्न और श्रीमंत शंकरदेव से संबंधित किस शास्त्रीय नृत्य को संगीत नाटक अकादमी द्वारा वर्ष 2000 में शास्त्रीय नृत्य की मान्यता दी गई?',
    correctEn: 'Sattriya', correctHi: 'सत्रिया (Sattriya)',
    distractorsEn: ['Manipuri', 'Mohiniyattam', 'Kuchipudi'], distractorsHi: ['मणिपुरी', 'मोहिनीअट्टम', 'कुचिपुड़ी'],
    explanation_en: 'Sattriya developed in 15th-century Assamese Sattras (monasteries) established by Vaishnava saint-reformer Srimanta Sankardev as part of Ankia Naat theatre and received Sangeet Natak Akademi classical status in 2000.',
    explanation_hi: 'सत्रिया नृत्य असम के वैष्णव मठों (सत्रों) में 15वीं शताब्दी में श्रीमंत शंकरदेव द्वारा विकसित हुआ और वर्ष 2000 में इसे आठवाँ शास्त्रीय नृत्य घोषित किया गया।',
    formula_en: 'Sattriya = Assam (Sankardev); Kuchipudi = Andhra Pradesh; Mohiniyattam = Kerala', formula_hi: 'सत्रिया = असम; मोहिनीअट्टम = केरल; कुचिपुड़ी = आंध्र प्रदेश',
    shortcut_en: 'Sattras (monasteries) in Assam ↔ Sattriya.', shortcut_hi: '"सत्र" शब्द से असम का सत्रिया नृत्य पहचानें।',
    common_mistakes_en: 'Picking Manipuri (from neighbouring Manipur state).', common_mistakes_hi: 'मणिपुरी (मणिपुर) और असम के सत्रिया में भ्रम होना।',
  });

  push({
    seq: 150, subjectPool: 'ga', topic: 'static_gk', subtopic: 'awards_honours', difficulty: 'easy',
    question_en: 'Who became the very first recipient of the Dadasaheb Phalke Award, India’s highest honour in cinema, in 1969?',
    question_hi: 'वर्ष 1969 में भारतीय सिनेमा के सर्वोच्च सम्मान "दादासाहेब फाल्के पुरस्कार" की प्रथम प्राप्तकर्ता कौन बनीं?',
    correctEn: 'Devika Rani', correctHi: 'देविका रानी',
    distractorsEn: ['Satyajit Ray', 'Prithviraj Kapoor', 'Birendranath Sircar'], distractorsHi: ['सत्यजीत रे', 'पृथ्वीराज कपूर', 'बीरेंद्रनाथ सरकार'],
    explanation_en: 'Actress Devika Rani Roerich ("First Lady of Indian Cinema") received the inaugural Dadasaheb Phalke Award at the 17th National Film Awards in 1969. Birendranath Sircar received it second (1970); Prithviraj Kapoor posthumously in 1971.',
    explanation_hi: 'अभिनेत्री देविका रानी को 1969 में 17वें राष्ट्रीय फिल्म पुरस्कार के अवसर पर प्रथम दादासाहेब फाल्के पुरस्कार से सम्मानित किया गया था।',
    formula_en: '1st Dadasaheb Phalke Award (1969) = Devika Rani', formula_hi: 'प्रथम दादासाहेब फाल्के पुरस्कार (1969) = देविका रानी',
    shortcut_en: 'Devika Rani (1969 inaugural awardee).', shortcut_hi: 'देविका रानी — 1969 की प्रथम विजेता।',
    common_mistakes_en: 'Assuming Satyajit Ray or Prithviraj Kapoor was first.', common_mistakes_hi: 'सत्यजीत रे या पृथ्वीराज कपूर को प्रथम विजेता मान लेना।',
  });
}

if (items.length !== 50) throw new Error(`Expected 50 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
const byPool = items.reduce((a, q) => { a[q.subjectPool] = (a[q.subjectPool] || 0) + 1; return a; }, {});
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-003', subjectBreakdown: byPool, count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-003.json:', items.length, byPool, diffCounts);
