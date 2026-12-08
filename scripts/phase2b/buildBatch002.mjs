/**
 * Builds and validates `content/phase-2b/batch-002.json` (50 unique items):
 * - Quant Part 2 (20): Algebra (4), Geometry (6), Mensuration (6), Data Interpretation (4) -> 100 cumulative Quant!
 * - Reasoning Part 1 (30): Number Series (6), Alphabet Series (5), Analogy (6), Classification (5), Coding-Decoding (8)
 * Target difficulty mix: 3 easy, 32 medium, 15 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-002.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ batchId: 'batch-002', ...spec }));

// ================= QUANTITATIVE APTITUDE (20: MS2B-0051..0070) =================
// Algebra Part 2 (4: 51..54)
{
  // Q51 (medium): a + b + c = 12, a^2 + b^2 + c^2 = 64 => ab + bc + ca = (144 - 64)/2 = 40
  const abSum = (12 * 12 - 64) / 2;
  push({
    seq: 51, subjectPool: 'quant', topic: 'algebra', subtopic: 'trinomial_identities', difficulty: 'medium',
    question_en: 'If a + b + c = 12 and a² + b² + c² = 64, find the value of (ab + bc + ca).',
    question_hi: 'यदि a + b + c = 12 और a² + b² + c² = 64 है, तो (ab + bc + ca) का मान ज्ञात कीजिए।',
    correctEn: String(abSum), correctHi: String(abSum),
    distractorsEn: ['32', '48', '80'], distractorsHi: ['32', '48', '80'],
    explanation_en: 'Using (a + b + c)² = (a² + b² + c²) + 2(ab + bc + ca): 144 = 64 + 2(ab + bc + ca) ⇒ 2(ab + bc + ca) = 80 ⇒ ab + bc + ca = 40.',
    explanation_hi: '(a + b + c)² = a² + b² + c² + 2(ab + bc + ca) सूत्र से 144 = 64 + 2(ab + bc + ca) ⇒ ab + bc + ca = 80 ÷ 2 = 40।',
    formula_en: 'ab + bc + ca = [(a + b + c)² − (a² + b² + c²)] / 2', formula_hi: 'ab + bc + ca = [(a + b + c)² − (a² + b² + c²)] / 2',
    shortcut_en: '(144 − 64) / 2 = 40.', shortcut_hi: '(144 − 64)/2 = 40।',
    common_mistakes_en: 'Forgetting to divide by 2 gives 80.', common_mistakes_hi: 'अंत में 2 से भाग देना भूलकर 80 चुन लेना।',
  });

  // Q52 (hard): x = 7 + 4*sqrt(3) => 1/x = 7 - 4*sqrt(3) => x + 1/x = 14 => sqrt(x) + 1/sqrt(x) = sqrt(14 + 2) = 4
  push({
    seq: 52, subjectPool: 'quant', topic: 'algebra', subtopic: 'surds_reciprocals', difficulty: 'hard',
    question_en: 'If x = 7 + 4√3, what is the value of (√x + 1/√x)?',
    question_hi: 'यदि x = 7 + 4√3 है, तो (√x + 1/√x) का मान क्या है?',
    correctEn: '4', correctHi: '4',
    distractorsEn: ['2√3', '2√2', '14'], distractorsHi: ['2√3', '2√2', '14'],
    explanation_en: 'Since 7² − (4√3)² = 49 − 48 = 1, 1/x = 7 − 4√3, so x + 1/x = 14. Then (√x + 1/√x)² = x + 1/x + 2 = 16 ⇒ √x + 1/√x = 4.',
    explanation_hi: 'चूँकि 7² − (4√3)² = 49 − 48 = 1, अतः 1/x = 7 − 4√3 व x + 1/x = 14। अब (√x + 1/√x)² = 14 + 2 = 16 ⇒ √x + 1/√x = 4।',
    formula_en: 'If a² − b = 1 for x = a + √b, then 1/x = a − √b and (√x + 1/√x)² = x + 1/x + 2', formula_hi: '(√x + 1/√x)² = x + 1/x + 2',
    shortcut_en: 'Notice 7 = 4 + 3 = 2² + (√3)², so √x = 2 + √3 and 1/√x = 2 − √3 ⇒ Sum = 4.', shortcut_hi: '√x = 2 + √3 और 1/√x = 2 − √3 ⇒ योग = 4।',
    common_mistakes_en: 'Calculating √(14 − 2) = 2√3 instead of √(14 + 2).', common_mistakes_hi: '+2 के स्थान पर −2 लेने से 2√3 प्राप्त होता है।',
  });

  // Q53 (hard): If a^3 + b^3 = 91 and a + b = 7 -> ab = (7^2 - 91/7)/3 = (49 - 13)/3 = 12 -> a^2 + b^2 = 49 - 24 = 25
  push({
    seq: 53, subjectPool: 'quant', topic: 'algebra', subtopic: 'cubic_identities', difficulty: 'hard',
    question_en: 'If a + b = 7 and a³ + b³ = 91, determine the value of (a² + b²).',
    question_hi: 'यदि a + b = 7 और a³ + b³ = 91 है, तो (a² + b²) का मान ज्ञात कीजिए।',
    correctEn: '25', correctHi: '25',
    distractorsEn: ['21', '29', '37'], distractorsHi: ['21', '29', '37'],
    explanation_en: '91 = a³ + b³ = (a + b)(a² − ab + b²) = 7[(a + b)² − 3ab] ⇒ 13 = 49 − 3ab ⇒ 3ab = 36 ⇒ ab = 12. Hence a² + b² = 7² − 2(12) = 49 − 24 = 25.',
    explanation_hi: '91 = 7(49 − 3ab) ⇒ 13 = 49 − 3ab ⇒ ab = 12। अतः a² + b² = 7² − 2(12) = 49 − 24 = 25।',
    formula_en: 'a³ + b³ = (a + b)[(a + b)² − 3ab]', formula_hi: 'a³ + b³ = (a + b)[(a + b)² − 3ab]',
    shortcut_en: 'Try integers summing to 7: 3 + 4 = 7 and 3³ + 4³ = 27 + 64 = 91 ⇒ 3² + 4² = 25.', shortcut_hi: '3 + 4 = 7 और 27 + 64 = 91 ⇒ 3² + 4² = 25।',
    common_mistakes_en: 'Treating 91/7 = 13 directly as a² + b² instead of a² − ab + b².', common_mistakes_hi: '91/7 = 13 को ही सीधे (a² + b²) मान लेना।',
  });

  // Q54 (medium): Remainder theorem: If polynomial P(x) = 2x^3 - 3x^2 + kx - 6 is exactly divisible by (x - 2), find k
  // 2(8) - 3(4) + 2k - 6 = 0 => 16 - 12 - 6 + 2k = 0 => 2k = 2 => k = 1! Check: (2x^3 - 3x^2 + x - 6) at x=2 -> 16 - 12 + 2 - 6 = 0
  push({
    seq: 54, subjectPool: 'quant', topic: 'algebra', subtopic: 'polynomials', difficulty: 'medium',
    question_en: 'If the polynomial P(x) = 2x³ − 3x² + kx − 6 is exactly divisible by (x − 2), what is the value of k?',
    question_hi: 'यदि बहुपद P(x) = 2x³ − 3x² + kx − 6, (x − 2) से पूर्णतः विभाज्य है, तो k का मान क्या होगा?',
    correctEn: '1', correctHi: '1',
    distractorsEn: ['-1', '2', '3'], distractorsHi: ['-1', '2', '3'],
    explanation_en: 'By Factor Theorem, P(2) = 0 ⇒ 2(2³) − 3(2²) + k(2) − 6 = 0 ⇒ 16 − 12 + 2k − 6 = 0 ⇒ 2k = 2 ⇒ k = 1.',
    explanation_hi: 'गुणनखंड प्रमेय से P(2) = 0 रखने पर 16 − 12 + 2k − 6 = 0 ⇒ 2k = 2 ⇒ k = 1।',
    formula_en: 'Factor Theorem: (x − a) divides P(x) iff P(a) = 0', formula_hi: 'गुणनखंड प्रमेय: P(a) = 0',
    shortcut_en: 'Plug x = 2: 16 − 12 − 6 + 2k = 0 ⇒ k = 1.', shortcut_hi: 'x = 2 रखें: 2k − 2 = 0 ⇒ k = 1।',
    common_mistakes_en: 'Substituting x = −2 instead of x = +2.', common_mistakes_hi: 'x = +2 की जगह x = −2 रख देना।',
  });
}

// Geometry (6: 55..60)
{
  // Q55 (medium): Triangle interior/exterior or cyclic quad: Sum of interior angles of regular polygon = 1440 deg -> (n-2)*180 = 1440 -> n = 10; number of diagonals = 10*7/2 = 35!
  push({
    seq: 55, subjectPool: 'quant', topic: 'geometry', subtopic: 'polygons', difficulty: 'medium',
    question_en: 'The sum of all interior angles of a convex polygon is 1440°. How many diagonals does this polygon have?',
    question_hi: 'किसी उत्तल बहुभुज के सभी अंतःकोणों का योग 1440° है। इस बहुभुज में कितने विकर्ण होंगे?',
    correctEn: '35', correctHi: '35',
    distractorsEn: ['27', '30', '44'], distractorsHi: ['27', '30', '44'],
    explanation_en: '(n − 2) × 180° = 1440° ⇒ n − 2 = 8 ⇒ n = 10 sides. Number of diagonals = n(n − 3)/2 = 10 × 7 / 2 = 35.',
    explanation_hi: '(n − 2) × 180° = 1440° ⇒ n = 10 भुजाएँ। विकर्णों की संख्या = n(n − 3)/2 = (10 × 7)/2 = 35।',
    formula_en: 'Interior angle sum = (n − 2)×180°; Diagonals = n(n − 3)/2', formula_hi: 'अंतःकोण योग = (n − 2)×180°; विकर्ण = n(n − 3)/2',
    shortcut_en: '1440/180 + 2 = 10; diagonals = 10 × 7 / 2 = 35.', shortcut_hi: 'n = 10 ⇒ (10 × 7)/2 = 35।',
    common_mistakes_en: 'Computing n(n−1)/2 = 45 (which counts sides plus diagonals).', common_mistakes_hi: 'विकर्ण के स्थान पर कुल रेखाखंड n(n−1)/2 = 45 निकाल लेना।',
  });

  // Q56 (medium): Circle chord perpendicular distance: radius = 13 cm, distance from centre = 5 cm -> half chord = sqrt(169 - 25) = 12 -> chord length = 24 cm
  push({
    seq: 56, subjectPool: 'quant', topic: 'geometry', subtopic: 'circles_chords', difficulty: 'medium',
    question_en: 'In a circle of radius 13 cm, a chord is at a perpendicular distance of 5 cm from the centre. What is the total length of the chord?',
    question_hi: '13 सेमी त्रिज्या वाले एक वृत्त में, एक जीवा केंद्र से 5 सेमी की लंबवत दूरी पर है। जीवा की कुल लंबाई क्या है?',
    correctEn: '24 cm', correctHi: '24 सेमी',
    distractorsEn: ['12 cm', '18 cm', '26 cm'], distractorsHi: ['12 सेमी', '18 सेमी', '26 सेमी'],
    explanation_en: 'Perpendicular from centre bisects the chord. By Pythagoras theorem, half-chord = √(13² − 5²) = √144 = 12 cm. Full chord = 2 × 12 = 24 cm.',
    explanation_hi: 'केंद्र से डाला गया लंब जीवा को समद्विभाजित करता है। पाइथागोरस त्रिक (5, 12, 13) से आधी जीवा = 12 सेमी ⇒ पूरी जीवा = 2 × 12 = 24 सेमी।',
    formula_en: 'Chord length = 2 × √(r² − d²)', formula_hi: 'जीवा की लंबाई = 2 × √(r² − d²)',
    shortcut_en: '5-12-13 Pythagorean triple ⇒ 2 × 12 = 24 cm.', shortcut_hi: '5-12-13 त्रिक से आधी जीवा 12 ⇒ पूरी जीवा 24 सेमी।',
    common_mistakes_en: 'Returning half-chord 12 cm instead of full chord 24 cm.', common_mistakes_hi: '2 से गुणा करना भूलकर केवल आधी जीवा 12 सेमी चुनना।',
  });

  // Q57 (hard): Tangent-secant / Alternate angles / Two tangents from external point: PA, PB tangents, angle APB = 56 deg => centre O, angle AOB = 124 deg => triangle OAB isosceles => angle OAB = (180-124)/2 = 28 deg (= angle APB / 2)!
  push({
    seq: 57, subjectPool: 'quant', topic: 'geometry', subtopic: 'circle_tangents', difficulty: 'hard',
    question_en: 'PA and PB are two tangents drawn from an external point P to a circle with centre O. If ∠APB = 56°, what is the measure of ∠OAB?',
    question_hi: 'केंद्र O वाले वृत्त के बाह्य बिंदु P से दो स्पर्श रेखाएँ PA और PB खींची गई हैं। यदि ∠APB = 56° है, तो ∠OAB का माप क्या होगा?',
    correctEn: '28°', correctHi: '28°',
    distractorsEn: ['34°', '56°', '62°'], distractorsHi: ['34°', '56°', '62°'],
    explanation_en: 'In quadrilateral OAPB, ∠OAP = ∠OBP = 90°, so ∠AOB = 180° − 56° = 124°. Since OA = OB (radii), △OAB is isosceles: ∠OAB = (180° − 124°)/2 = 28°.',
    explanation_hi: 'चतुर्भुज OAPB में ∠AOB = 180° − 56° = 124°। चूँकि OA = OB (त्रिज्याएँ), △OAB में ∠OAB = (180° − 124°)/2 = 28°।',
    formula_en: 'In circle tangent kite OAPB: ∠OAB = ∠OBA = ∠APB / 2', formula_hi: 'स्पर्श चतुर्भुज में ∠OAB = ∠APB / 2',
    shortcut_en: '∠OAB = ∠APB / 2 = 56° / 2 = 28°.', shortcut_hi: '∠OAB = 56° / 2 = 28°।',
    common_mistakes_en: 'Taking (90° − 56°) = 34° by forgetting ∠OBP = 90° affects ∠AOB.', common_mistakes_hi: 'सीधे 90° − 56° = 34° घटा देना।',
  });

  // Q58 (medium): Incircle / Angle bisector in triangle: In △ABC, internal bisectors of ∠B and ∠C meet at I. If ∠BIC = 122°, find ∠A -> 122 = 90 + A/2 -> A = 64°
  push({
    seq: 58, subjectPool: 'quant', topic: 'geometry', subtopic: 'triangle_centres', difficulty: 'medium',
    question_en: 'In △ABC, the internal angle bisectors of ∠B and ∠C intersect at the incentre I. If ∠BIC = 122°, find the measure of ∠BAC.',
    question_hi: '△ABC में ∠B और ∠C के आंतरिक कोण समद्विभाजक अंतःकेंद्र I पर मिलते हैं। यदि ∠BIC = 122° है, तो ∠BAC का माप ज्ञात कीजिए।',
    correctEn: '64°', correctHi: '64°',
    distractorsEn: ['58°', '61°', '74°'], distractorsHi: ['58°', '61°', '74°'],
    explanation_en: 'At the incentre I, ∠BIC = 90° + ∠A/2. Setting 122° = 90° + ∠A/2 gives ∠A/2 = 32° ⇒ ∠BAC = 64°.',
    explanation_hi: 'अंतःकेंद्र I पर ∠BIC = 90° + ∠A/2 होता है। अतः 122° = 90° + ∠A/2 ⇒ ∠A/2 = 32° ⇒ ∠BAC = 64°।',
    formula_en: '∠BIC = 90° + ∠A / 2 (for internal bisectors)', formula_hi: '∠BIC = 90° + ∠A / 2',
    shortcut_en: '∠A = 2 × (122° − 90°) = 64°.', shortcut_hi: '2 × (122° − 90°) = 64°।',
    common_mistakes_en: 'Subtracting 180° − 122° = 58° (confusing with orthocentre).', common_mistakes_hi: 'लंबकेंद्र समझकर 180° − 122° = 58° उत्तर दे देना।',
  });

  // Q59 (hard): Similarity area ratio: DE || BC in △ABC divides triangle with AD:DB = 2:3 -> AD:AB = 2:5 -> area(△ADE) : area(△ABC) = 4:25 -> area(trap DECB) = 21 parts! If area(trap DECB) = 63 cm², find area(△ADE) = 4*3 = 12 cm²!
  push({
    seq: 59, subjectPool: 'quant', topic: 'geometry', subtopic: 'similar_triangles', difficulty: 'hard',
    question_en: 'In △ABC, segment DE is drawn parallel to BC intersecting AB at D and AC at E such that AD : DB = 2 : 3. If the area of trapezium DECB is 63 cm², find the area of △ADE.',
    question_hi: '△ABC में भुजा BC के समानांतर रेखा DE खींची गई है जो AB और AC को क्रमशः D और E पर इस प्रकार काटती है कि AD : DB = 2 : 3 है। यदि समलंब चतुर्भुज DECB का क्षेत्रफल 63 सेमी² है, तो △ADE का क्षेत्रफल ज्ञात कीजिए।',
    correctEn: '12 cm²', correctHi: '12 सेमी²',
    distractorsEn: ['18 cm²', '24 cm²', '28 cm²'], distractorsHi: ['18 सेमी²', '24 सेमी²', '28 सेमी²'],
    explanation_en: 'Since AD : DB = 2 : 3, AD : AB = 2 : 5. As △ADE ~ △ABC, Area(△ADE) : Area(△ABC) = 2² : 5² = 4 : 25. Area(trapezium DECB) = 25 − 4 = 21 units. Here 21 units = 63 cm² ⇒ 1 unit = 3 cm² ⇒ Area(△ADE) = 4 × 3 = 12 cm².',
    explanation_hi: 'AD : DB = 2 : 3 ⇒ AD : AB = 2 : 5। समरूप त्रिभुज △ADE व △ABC के क्षेत्रफलों का अनुपात 4 : 25 होगा। समलंब DECB = 25 − 4 = 21 इकाई = 63 सेमी² ⇒ 1 इकाई = 3 सेमी² ⇒ △ADE = 4 × 3 = 12 सेमी²।',
    formula_en: 'Area(△ADE) / Area(△ABC) = (AD / AB)²', formula_hi: 'समरूप त्रिभुजों के क्षेत्रफल का अनुपात संगत भुजाओं के वर्ग के अनुपात में होता है।',
    shortcut_en: '4 : (25 − 4 = 21) = 4 : 21; 21 parts = 63 ⇒ 4 parts = 12.', shortcut_hi: '21 भाग = 63 ⇒ 4 भाग = 12 सेमी²।',
    common_mistakes_en: 'Taking side ratio (2:5) without squaring, or taking AD:DB directly as 2²:3² = 4:9.', common_mistakes_hi: 'AD : DB का वर्ग (4:9) सीधे क्षेत्रफल मान लेना।',
  });

  // Q60 (medium): Intersecting chords inside circle: chords AB and CD intersect internally at P; AP = 6 cm, PB = 4 cm, CP = 3 cm -> PD = (6*4)/3 = 8 cm -> CD = 11 cm!
  push({
    seq: 60, subjectPool: 'quant', topic: 'geometry', subtopic: 'chord_power', difficulty: 'medium',
    question_en: 'Two chords AB and CD of a circle intersect internally at point P. If AP = 6 cm, PB = 4 cm, and CP = 3 cm, what is the total length of chord CD?',
    question_hi: 'एक वृत्त की दो जीवाएँ AB और CD वृत्त के भीतर बिंदु P पर प्रतिच्छेद करती हैं। यदि AP = 6 सेमी, PB = 4 सेमी और CP = 3 सेमी है, तो जीवा CD की कुल लंबाई क्या है?',
    correctEn: '11 cm', correctHi: '11 सेमी',
    distractorsEn: ['8 cm', '9 cm', '12 cm'], distractorsHi: ['8 सेमी', '9 सेमी', '12 सेमी'],
    explanation_en: 'By the intersecting chords theorem, AP × PB = CP × PD ⇒ 6 × 4 = 3 × PD ⇒ PD = 8 cm. Therefore full chord CD = CP + PD = 3 + 8 = 11 cm.',
    explanation_hi: 'वृत्त की प्रतिच्छेदी जीवा प्रमेय से AP × PB = CP × PD ⇒ 6 × 4 = 3 × PD ⇒ PD = 8 सेमी। अतः पूरी जीवा CD = 3 + 8 = 11 सेमी।',
    formula_en: 'AP × PB = CP × PD', formula_hi: 'AP × PB = CP × PD',
    shortcut_en: 'PD = 24/3 = 8; CD = 3 + 8 = 11 cm.', shortcut_hi: 'PD = 8 ⇒ CD = 3 + 8 = 11 सेमी।',
    common_mistakes_en: 'Stopping after calculating PD = 8 cm without adding CP = 3 cm.', common_mistakes_hi: 'केवल भाग PD (8 सेमी) को ही पूरी जीवा CD की लंबाई मान लेना।',
  });
}

// Mensuration (6: 61..66)
{
  // Q61 (medium): Percentage change in rectangle area: length +25%, breadth -20% -> net = 25 - 20 - 500/100 = 0% (unchanged)! Even better: +30%, -10% -> +17%! Let's ask: radius of cylinder +20%, height -25% -> Vol = (1.2)^2 * 0.75 = 1.44 * 0.75 = 1.08 => +8% increase!
  push({
    seq: 61, subjectPool: 'quant', topic: 'mensuration', subtopic: 'cylinder_volume_change', difficulty: 'medium',
    question_en: 'If the radius of a right circular cylinder is increased by 20% and its height is decreased by 25%, find the net percentage change in its volume.',
    question_hi: 'यदि एक लंब वृत्तीय बेलन की त्रिज्या 20% बढ़ा दी जाए और ऊँचाई 25% घटा दी जाए, तो उसके आयतन में शुद्ध प्रतिशत परिवर्तन क्या होगा?',
    correctEn: '8% increase', correctHi: '8% वृद्धि',
    distractorsEn: ['5% decrease', '5% increase', 'No change (0%)'], distractorsHi: ['5% कमी', '5% वृद्धि', 'कोई परिवर्तन नहीं (0%)'],
    explanation_en: 'Volume V = πr²h. Scaling factor = (1.20)² × (0.75) = 1.44 × 0.75 = 1.08, which equals an 8% increase.',
    explanation_hi: 'आयतन V = πr²h। नया गुणक = (1.20)² × 0.75 = 1.44 × 0.75 = 1.08, अर्थात 8% की वृद्धि होगी।',
    formula_en: 'V_new / V_old = (r_new / r_old)² × (h_new / h_old)', formula_hi: 'V_नया / V_पुराना = (r का अनुपात)² × (h का अनुपात)',
    shortcut_en: 'Base area 10 → 12 gives 100 → 144; height ×3/4 gives 144 × 3/4 = 108 (+8%).', shortcut_hi: '1.44 × 0.75 = 1.08 ⇒ +8%।',
    common_mistakes_en: 'Treating radius linearly (+20% − 25% = −5%) instead of squaring r.', common_mistakes_hi: 'त्रिज्या को वर्ग किए बिना +20% − 25% = −5% निकाल देना।',
  });

  // Q62 (medium): Sphere melted into small cones or small spheres: radius 6 cm sphere melted into spheres of radius 2 cm -> (6/2)^3 = 27 spheres
  push({
    seq: 62, subjectPool: 'quant', topic: 'mensuration', subtopic: 'recasting_solids', difficulty: 'medium',
    question_en: 'A solid metallic sphere of radius 6 cm is melted and recast into smaller solid spheres each of radius 2 cm. How many smaller spheres are formed?',
    question_hi: '6 सेमी त्रिज्या वाले एक ठोस धातु के गोले को पिघलाकर 2 सेमी त्रिज्या वाले छोटे ठोस गोले बनाए जाते हैं। ऐसे कितने छोटे गोले बनेंगे?',
    correctEn: '27', correctHi: '27',
    distractorsEn: ['9', '18', '36'], distractorsHi: ['9', '18', '36'],
    explanation_en: 'Volume of sphere = (4/3)πR³. Number of spheres n = R³ / r³ = (6 / 2)³ = 3³ = 27.',
    explanation_hi: 'गोलों की संख्या n = (बड़ी त्रिज्या / छोटी त्रिज्या)³ = (6/2)³ = 3³ = 27।',
    formula_en: 'Number of recast spheres = (R / r)³', formula_hi: 'छोटे गोलों की संख्या = (R / r)³',
    shortcut_en: '(6 ÷ 2)³ = 27.', shortcut_hi: '(6/2)³ = 27।',
    common_mistakes_en: 'Squaring (6/2)² = 9 or using ratio 6/2 = 3.', common_mistakes_hi: 'त्रिज्या के घन के स्थान पर वर्ग (9) कर देना।',
  });

  // Q63 (hard): Right circular cone TSA / slant height: radius 7 cm, height 24 cm -> l = 25 cm. Curved surface area = pi*r*l = (22/7)*7*25 = 550 cm²!
  push({
    seq: 63, subjectPool: 'quant', topic: 'mensuration', subtopic: 'cone_surface_area', difficulty: 'medium',
    question_en: 'A right circular cone has a base radius of 7 cm and a vertical height of 24 cm. Using π = 22/7, find its curved surface area.',
    question_hi: 'एक लंब वृत्तीय शंकु के आधार की त्रिज्या 7 सेमी और ऊर्ध्वाधर ऊँचाई 24 सेमी है। π = 22/7 का उपयोग करते हुए इसका वक्र पृष्ठीय क्षेत्रफल ज्ञात कीजिए।',
    correctEn: '550 cm²', correctHi: '550 सेमी²',
    distractorsEn: ['528 cm²', '616 cm²', '704 cm²'], distractorsHi: ['528 सेमी²', '616 सेमी²', '704 सेमी²'],
    explanation_en: 'Slant height l = √(r² + h²) = √(7² + 24²) = √625 = 25 cm. Curved Surface Area = πrl = (22/7) × 7 × 25 = 550 cm².',
    explanation_hi: 'तिर्यक ऊँचाई l = √(7² + 24²) = 25 सेमी। वक्र पृष्ठीय क्षेत्रफल = πrl = (22/7) × 7 × 25 = 550 सेमी²।',
    formula_en: 'CSA of cone = πr√(r² + h²)', formula_hi: 'शंकु का वक्र पृष्ठ = πrl',
    shortcut_en: '7-24-25 Pythagorean triple gives l = 25 ⇒ 22 × 25 = 550 cm².', shortcut_hi: '7-24-25 त्रिक से l = 25 ⇒ 22 × 25 = 550 सेमी²।',
    common_mistakes_en: 'Using vertical height 24 (528 cm²) or adding base πr² = 154 to get TSA (704 cm²).', common_mistakes_hi: 'तिर्यक ऊँचाई की जगह ऊँचाई 24 रखना (528) या संपूर्ण पृष्ठ 704 निकाल देना।',
  });

  // Q64 (medium): Rhombus perimeter = 52 cm, one diagonal = 24 cm -> side = 13 cm, half diag = 12 cm -> other half diag = 5 cm -> d2 = 10 cm -> area = 1/2 * 24 * 10 = 120 cm²
  push({
    seq: 64, subjectPool: 'quant', topic: 'mensuration', subtopic: 'rhombus_area', difficulty: 'medium',
    question_en: 'The perimeter of a rhombus is 52 cm and one of its diagonals measures 24 cm. Find the area of the rhombus.',
    question_hi: 'एक समचतुर्भुज का परिमाप 52 सेमी है और इसका एक विकर्ण 24 सेमी है। समचतुर्भुज का क्षेत्रफल ज्ञात कीजिए।',
    correctEn: '120 cm²', correctHi: '120 सेमी²',
    distractorsEn: ['60 cm²', '156 cm²', '240 cm²'], distractorsHi: ['60 सेमी²', '156 सेमी²', '240 सेमी²'],
    explanation_en: 'Side of rhombus = 52 / 4 = 13 cm. Diagonals bisect at 90°: (d₁/2) = 12 cm ⇒ (d₂/2) = √(13² − 12²) = 5 cm ⇒ d₂ = 10 cm. Area = ½ × d₁ × d₂ = ½ × 24 × 10 = 120 cm².',
    explanation_hi: 'भुजा = 52/4 = 13 सेमी। समचतुर्भुज के विकर्ण समकोण पर समद्विभाजित होते हैं: आधा विकर्ण 12 सेमी ⇒ दूसरा आधा विकर्ण = 5 सेमी ⇒ d₂ = 10 सेमी। क्षेत्रफल = ½ × 24 × 10 = 120 सेमी²।',
    formula_en: 'Area of rhombus = ½ × d₁ × d₂; (d₁/2)² + (d₂/2)² = side²', formula_hi: 'क्षेत्रफल = ½ × d₁ × d₂',
    shortcut_en: 'Side 13, half-diag 12 ⇒ 5-12-13 triple gives d₂ = 10 ⇒ Area = 120.', shortcut_hi: '5-12-13 त्रिक से d₂ = 10 ⇒ क्षेत्रफल = ½ × 24 × 10 = 120।',
    common_mistakes_en: 'Forgetting ½ in the area formula (240 cm²) or using side 13 instead of half-diagonal.', common_mistakes_hi: 'क्षेत्रफल सूत्र में ½ से गुणा करना भूलकर 240 चुन लेना।',
  });

  // Q65 (hard): Circular path width: Inner circumference of circular track = 264 m (r=42m), path width = 7m (R=49m) -> Area = 22/7 * (49^2 - 42^2) = 22/7 * 91 * 7 = 22 * 91 = 2002 m²
  push({
    seq: 65, subjectPool: 'quant', topic: 'mensuration', subtopic: 'circular_ring_area', difficulty: 'hard',
    question_en: 'The inner circumference of a circular running track is 264 m and the track has a uniform width of 7 m. Using π = 22/7, find the area of the track.',
    question_hi: 'एक वृत्ताकार दौड़ के ट्रैक की आंतरिक परिधि 264 मीटर है और ट्रैक की समान चौड़ाई 7 मीटर है। π = 22/7 लेकर ट्रैक का क्षेत्रफल ज्ञात कीजिए।',
    correctEn: '2,002 m²', correctHi: '2,002 मी²',
    distractorsEn: ['1,848 m²', '2,156 m²', '2,310 m²'], distractorsHi: ['1,848 मी²', '2,156 मी²', '2,310 मी²'],
    explanation_en: '2πr = 264 ⇒ 2 × (22/7) × r = 264 ⇒ r = 42 m. Outer radius R = 42 + 7 = 49 m. Ring area = π(R² − r²) = (22/7)(49 + 42)(49 − 42) = (22/7) × 91 × 7 = 22 × 91 = 2,002 m².',
    explanation_hi: '2 × (22/7) × r = 264 ⇒ आंतरिक त्रिज्या r = 42 मी। बाह्य त्रिज्या R = 42 + 7 = 49 मी। ट्रैक का क्षेत्रफल = π(R + r)(R − r) = (22/7) × 91 × 7 = 2,002 मी²।',
    formula_en: 'Area of ring = π(R + r)(R − r)', formula_hi: 'वलय क्षेत्रफल = π(R + r)(R − r)',
    shortcut_en: 'r = 42, R = 49 ⇒ Area = 22/7 × 91 × 7 = 22 × 91 = 2,002 m².', shortcut_hi: '22 × 91 = 2,002 मी²।',
    common_mistakes_en: 'Finding R = 42 or forgetting to multiply by 2 in circumference.', common_mistakes_hi: 'परिधि सूत्र से त्रिज्या r निकालते समय 2 से भाग न देना।',
  });

  // Q66 (hard): Largest cube inside/diagonal vs cuboid: Three cubes of side 4 cm each are joined end-to-end -> dimensions 12 × 4 × 4 cm -> Total Surface Area = 2(48 + 16 + 48) = 224 cm²
  push({
    seq: 66, subjectPool: 'quant', topic: 'mensuration', subtopic: 'cuboid_surface_area', difficulty: 'medium',
    question_en: 'Three identical cubes each of edge 4 cm are joined end-to-end in a row to form a cuboid. What is the total surface area of the resulting cuboid?',
    question_hi: '4 सेमी भुजा वाले तीन समान घनों को एक पंक्ति में सिरों से मिलाकर एक घनाभ बनाया जाता है। इस घनाभ का कुल पृष्ठीय क्षेत्रफल क्या होगा?',
    correctEn: '224 cm²', correctHi: '224 सेमी²',
    distractorsEn: ['192 cm²', '256 cm²', '288 cm²'], distractorsHi: ['192 सेमी²', '256 सेमी²', '288 सेमी²'],
    explanation_en: 'Resulting cuboid has dimensions l = 12 cm, b = 4 cm, h = 4 cm. TSA = 2(lb + bh + hl) = 2(12×4 + 4×4 + 4×12) = 2(48 + 16 + 48) = 2 × 112 = 224 cm².',
    explanation_hi: 'बने घनाभ की विमाएँ l = 12 सेमी, b = 4 सेमी, h = 4 सेमी होंगी। कुल पृष्ठीय क्षेत्रफल = 2(48 + 16 + 48) = 224 सेमी²।',
    formula_en: 'Joining k cubes removes 2(k − 1) faces; TSA = (6k − 2k + 2)a² = (4k + 2)a²', formula_hi: 'k घनों को जोड़ने पर TSA = (4k + 2)a²',
    shortcut_en: '3 cubes = 18 faces total minus 4 joined faces = 14 faces × 16 cm² = 224 cm².', shortcut_hi: '14 फलक × 4² = 14 × 16 = 224 सेमी²।',
    common_mistakes_en: 'Multiplying TSA of one cube by 3 (3 × 96 = 288 cm²) without subtracting hidden joined faces.', common_mistakes_hi: 'तीन घनों का कुल क्षेत्रफल 3 × 96 = 288 चुन लेना।',
  });
}

// Data Interpretation (4: 67..70) - Self-contained tabular/data vignettes!
{
  // Q67 (medium): Production table across years -> percentage increase
  push({
    seq: 67, subjectPool: 'quant', topic: 'data_interpretation', subtopic: 'table_percentage_growth', difficulty: 'medium',
    passage_en: 'Quarterly smartphone shipments (in thousand units) for Company X: Q1 = 48, Q2 = 60, Q3 = 75, Q4 = 57.',
    passage_hi: 'कंपनी X के तिमाही स्मार्टफोन शिपमेंट (हजार इकाइयों में): Q1 = 48, Q2 = 60, Q3 = 75, Q4 = 57।',
    question_en: 'By what percentage were combined Q2 and Q3 shipments higher than Q1 shipments?',
    question_hi: 'Q2 और Q3 के संयुक्त शिपमेंट, Q1 के शिपमेंट से कितने प्रतिशत अधिक थे?',
    correctEn: '181.25%', correctHi: '181.25%',
    distractorsEn: ['156.25%', '175%', '192.5%'], distractorsHi: ['156.25%', '175%', '192.5%'],
    explanation_en: 'Q2 + Q3 = 60 + 75 = 135 thousand. Excess over Q1 (48) = 135 − 48 = 87 thousand. Percentage more = (87 / 48) × 100 = (29 / 16) × 100 = 181.25%.',
    explanation_hi: 'Q2 + Q3 = 60 + 75 = 135। Q1 (48) से अधिक = 135 − 48 = 87। प्रतिशत वृद्धि = (87 / 48) × 100 = 181.25%।',
    formula_en: '% More = [(Target − Base) / Base] × 100', formula_hi: '% अधिक = [(लक्ष्य − आधार) / आधार] × 100',
    shortcut_en: '135/48 = 2.8125 ⇒ +181.25%.', shortcut_hi: '87/48 × 100 = 181.25%।',
    common_mistakes_en: 'Computing 135/48 = 281.25% (what % of Q1, rather than how much % MORE than Q1).', common_mistakes_hi: 'अंतर लेने के बजाय सीधे 135/48 = 281.25% निकाल देना।',
  });

  // Q68 (medium): Pie chart angular degree to percentage/value
  push({
    seq: 68, subjectPool: 'quant', topic: 'data_interpretation', subtopic: 'pie_chart_angles', difficulty: 'medium',
    passage_en: 'A municipal budget pie chart totaling Rs. 72 crore allocates central angles as: Education 90°, Healthcare 72°, Roads & Transit 108°, Water Supply 54°, Administration 36°.',
    passage_hi: '₹72 करोड़ के एक नगर निगम बजट के पाई चार्ट में केंद्रीय कोण हैं: शिक्षा 90°, स्वास्थ्य 72°, सड़क एवं परिवहन 108°, जल आपूर्ति 54°, प्रशासन 36°।',
    question_en: 'How much more expenditure (in Rs. crore) is allocated to Education and Water Supply combined than to Roads & Transit?',
    question_hi: 'शिक्षा और जल आपूर्ति पर संयुक्त व्यय, सड़क एवं परिवहन की तुलना में कितने करोड़ रुपये अधिक है?',
    correctEn: 'Rs. 7.2 crore', correctHi: '₹7.2 करोड़',
    distractorsEn: ['Rs. 3.6 crore', 'Rs. 6.4 crore', 'Rs. 10.8 crore'], distractorsHi: ['₹3.6 करोड़', '₹6.4 करोड़', '₹10.8 करोड़'],
    explanation_en: 'Education + Water Supply = 90° + 54° = 144°. Difference over Roads (108°) = 144° − 108° = 36°. Value = (36° / 360°) × Rs. 72 crore = Rs. 7.2 crore.',
    explanation_hi: 'शिक्षा + जल = 90° + 54° = 144°। सड़क (108°) से अंतर = 36°। धनराशि = (36/360) × 72 = ₹7.2 करोड़।',
    formula_en: 'Sector Value = (Angle° / 360°) × Total Budget', formula_hi: 'त्रिज्यखंड मान = (कोण / 360°) × कुल राशि',
    shortcut_en: '1° = 72/360 = Rs. 0.2 crore ⇒ 36° × 0.2 = Rs. 7.2 crore.', shortcut_hi: '1° = ₹0.2 करोड़ ⇒ 36° = ₹7.2 करोड़।',
    common_mistakes_en: 'Dividing degree difference directly by 100% instead of 360°.', common_mistakes_hi: '360° की जगह 100 से भाग दे देना।',
  });

  // Q69 (hard): Bar graph ratio & multi-store average
  push({
    seq: 69, subjectPool: 'quant', topic: 'data_interpretation', subtopic: 'bar_graph_comparison', difficulty: 'medium',
    passage_en: 'Monthly units sold by Stores A, B, C, D across Jan/Feb: Store A (Jan 220, Feb 260), Store B (Jan 180, Feb 240), Store C (Jan 300, Feb 280), Store D (Jan 260, Feb 300).',
    passage_hi: 'जनवरी/फरवरी में स्टोर A, B, C, D द्वारा बेची गई इकाइयाँ: A (जन 220, फर 260), B (जन 180, फर 240), C (जन 300, फर 280), D (जन 260, फर 300)।',
    question_en: 'What is the ratio of the average January sales per store to the average February sales across all four stores?',
    question_hi: 'सभी चार स्टोर की जनवरी की औसत बिक्री का फरवरी की औसत बिक्री से अनुपात क्या है?',
    correctEn: '8 : 9', correctHi: '8 : 9',
    distractorsEn: ['7 : 8', '9 : 10', '11 : 12'], distractorsHi: ['7 : 8', '9 : 10', '11 : 12'],
    explanation_en: 'Jan total = 220 + 180 + 300 + 260 = 960 (Avg = 240). Feb total = 260 + 240 + 280 + 300 = 1,080 (Avg = 270). Ratio = 240 : 270 = 8 : 9.',
    explanation_hi: 'जनवरी योग = 960 (औसत 240)। फरवरी योग = 1,080 (औसत 270)। अनुपात = 240 : 270 = 8 : 9।',
    formula_en: 'Ratio of averages (equal N) = Ratio of totals', formula_hi: 'समान संख्या होने पर औसत का अनुपात = कुल योग का अनुपात',
    shortcut_en: '960 : 1080 ÷ 120 = 8 : 9.', shortcut_hi: '960 : 1080 = 8 : 9।',
    common_mistakes_en: 'Rounding averages separately before simplifying ratios.', common_mistakes_hi: 'योग में जोड़ की गलती करना।',
  });

  // Q70 (medium): Line chart female/male ratio & pass count
  push({
    seq: 70, subjectPool: 'quant', topic: 'data_interpretation', subtopic: 'ratio_table', difficulty: 'medium',
    passage_en: 'In an institution, total registered candidates are 1,200 across Streams P (35%), Q (40%), and R (25%). The Male-to-Female ratios in Streams P, Q, and R are 4:3, 5:3, and 7:5 respectively.',
    passage_hi: 'एक संस्थान में कुल 1,200 पंजीकृत अभ्यर्थी तीन धाराओं में हैं: P (35%), Q (40%), R (25%)। P, Q और R में पुरुष-महिला अनुपात क्रमशः 4:3, 5:3 तथा 7:5 हैं।',
    question_en: 'Find the total number of female candidates enrolled across Stream Q and Stream R together.',
    question_hi: 'धारा Q और धारा R में मिलाकर कुल कितनी महिला अभ्यर्थी नामांकित हैं?',
    correctEn: '305', correctHi: '305',
    distractorsEn: ['285', '325', '340'], distractorsHi: ['285', '325', '340'],
    explanation_en: 'Stream Q total = 40% of 1,200 = 480; Females in Q = (3/8) × 480 = 180. Stream R total = 25% of 1,200 = 300; Females in R = (5/12) × 300 = 125. Combined females = 180 + 125 = 305.',
    explanation_hi: 'धारा Q = 1,200 का 40% = 480; महिलाएँ = (3/8) × 480 = 180। धारा R = 25% = 300; महिलाएँ = (5/12) × 300 = 125। कुल = 180 + 125 = 305।',
    formula_en: 'Females = Stream Total × [Female Ratio / (Male Ratio + Female Ratio)]', formula_hi: 'महिलाएँ = कुल × [महिला अनुपात / कुल अनुपात]',
    shortcut_en: '180 + 125 = 305.', shortcut_hi: '180 + 125 = 305।',
    common_mistakes_en: 'Taking male shares (300 + 175 = 475) instead of female shares.', common_mistakes_hi: 'महिलाओं की जगह पुरुषों की संख्या जोड़ देना।',
  });
}

// ================= REASONING ABILITY PART 1 (30: MS2B-0071..0100) =================
// Number Series (6: 71..76)
{
  // Q71 (medium): Alternating/n^3 - n or double difference: 5, 11, 23, 47, 95, ? -> *2 + 1 -> 95*2 + 1 = 191
  push({
    seq: 71, subjectPool: 'reasoning', topic: 'series', subtopic: 'number_series', difficulty: 'easy',
    question_en: 'Find the missing number in the series: 5, 11, 23, 47, 95, ?',
    question_hi: 'श्रृंखला में लुप्त संख्या ज्ञात कीजिए: 5, 11, 23, 47, 95, ?',
    correctEn: String(95 * 2 + 1), correctHi: String(95 * 2 + 1),
    distractorsEn: ['189', '190', '193'], distractorsHi: ['189', '190', '193'],
    explanation_en: 'Each term follows (previous term × 2) + 1: 5×2+1=11, 11×2+1=23, 23×2+1=47, 47×2+1=95 ⇒ 95×2+1 = 191.',
    explanation_hi: 'प्रत्येक पद पिछले पद के दुगुने से 1 अधिक है: 5×2+1=11, ..., 95×2+1 = 191।',
    formula_en: 'T_n = 2 × T_{n−1} + 1 (also differences double: +6, +12, +24, +48, +96)', formula_hi: 'T_n = 2 × T_{n−1} + 1',
    shortcut_en: '95 + 96 = 191.', shortcut_hi: '95 + 96 = 191।',
    common_mistakes_en: 'Adding 95 + 95 = 190 without +1.', common_mistakes_hi: '+1 जोड़ना भूलकर 190 लिख देना।',
  });

  // Q72 (medium): Square/cube difference: 4, 12, 39, 103, 228, ? -> diffs: +8 (2^3), +27 (3^3), +64 (4^3), +125 (5^3), +216 (6^3) => 228 + 216 = 444!
  push({
    seq: 72, subjectPool: 'reasoning', topic: 'series', subtopic: 'number_series', difficulty: 'medium',
    question_en: 'What comes next in the number series: 4, 12, 39, 103, 228, ?',
    question_hi: 'संख्या श्रृंखला में अगला पद क्या होगा: 4, 12, 39, 103, 228, ?',
    correctEn: String(228 + 6 ** 3), correctHi: String(228 + 6 ** 3),
    distractorsEn: ['372', '428', '456'], distractorsHi: ['372', '428', '456'],
    explanation_en: 'Consecutive differences are cubes of natural numbers: +8 (2³), +27 (3³), +64 (4³), +125 (5³). Next difference = 6³ = 216 ⇒ 228 + 216 = 444.',
    explanation_hi: 'क्रमिक अंतर क्रमशः प्राकृत संख्याओं के घन हैं: +2³, +3³, +4³, +5³। अगला अंतर = +6³ = 216 ⇒ 228 + 216 = 444।',
    formula_en: 'T_n = T_{n−1} + n³', formula_hi: 'अंतर श्रृंखला = 2³, 3³, 4³, 5³, 6³',
    shortcut_en: '228 + 216 = 444.', shortcut_hi: '228 + 216 = 444।',
    common_mistakes_en: 'Computing 6² = 36 instead of 6³ = 216.', common_mistakes_hi: 'घन (216) के बजाय वर्ग जोड़ देना।',
  });

  // Q73 (medium): Wrong term in series: 3, 7, 16, 35, 72, 153, 312 -> Pattern: *2+1=7, *2+2=16, *2+3=35, *2+4=74 (written 72!), *2+5=153, *2+6=312!
  push({
    seq: 73, subjectPool: 'reasoning', topic: 'series', subtopic: 'number_series', difficulty: 'hard',
    question_en: 'Identify the wrong number in the series: 3, 7, 16, 35, 72, 153, 312',
    question_hi: 'दी गई श्रृंखला में गलत संख्या पहचानिए: 3, 7, 16, 35, 72, 153, 312',
    correctEn: '72', correctHi: '72',
    distractorsEn: ['35', '153', '312'], distractorsHi: ['35', '153', '312'],
    explanation_en: 'Rule is ×2 + 1, ×2 + 2, ×2 + 3, ×2 + 4, ×2 + 5, ×2 + 6: 3→7→16→35, then 35×2+4 = 74 (not 72); checking forward: 74×2+5 = 153 and 153×2+6 = 312.',
    explanation_hi: 'नियम ×2+1, ×2+2, ×2+3, ×2+4, ... है। 35×2 + 4 = 74 होना चाहिए (72 गलत है); आगे 74×2+5 = 153 सही बैठता है।',
    formula_en: 'T_n = 2 × T_{n−1} + (n − 1)', formula_hi: 'T_n = 2 × T_{n−1} + (n − 1)',
    shortcut_en: 'Verify downstream 74×2 + 5 = 153 confirms 72 is faulty.', shortcut_hi: '74×2 + 5 = 153 की पुष्टि से 72 गलत है।',
    common_mistakes_en: 'Suspecting 153 because 72×2 + 5 = 149 instead of checking upstream.', common_mistakes_hi: '72 को सही मानकर 153 को गलत समझ लेना।',
  });

  // Q74 (hard): Prime square minus 1 or half-multiplier: 12, 6, 6, 9, 18, 45, ? -> *0.5, *1, *1.5, *2, *2.5, *3 -> 45*3 = 135
  push({
    seq: 74, subjectPool: 'reasoning', topic: 'series', subtopic: 'number_series', difficulty: 'hard',
    question_en: 'Find the missing term in the series: 12, 6, 6, 9, 18, 45, ?',
    question_hi: 'श्रृंखला में प्रश्नचिह्न (?) के स्थान पर क्या आएगा: 12, 6, 6, 9, 18, 45, ?',
    correctEn: '135', correctHi: '135',
    distractorsEn: ['90', '112.5', '180'], distractorsHi: ['90', '112.5', '180'],
    explanation_en: 'Successive multipliers increase by 0.5: 12×0.5 = 6, 6×1 = 6, 6×1.5 = 9, 9×2 = 18, 18×2.5 = 45 ⇒ 45 × 3 = 135.',
    explanation_hi: 'क्रमिक गुणज 0.5 बढ़ते जाते हैं: ×0.5, ×1, ×1.5, ×2, ×2.5, ×3 ⇒ 45 × 3 = 135।',
    formula_en: 'Geometric step multipliers: ×0.5k', formula_hi: 'क्रमिक दशमलव गुणक: ×0.5, ×1, ×1.5, ×2, ×2.5, ×3',
    shortcut_en: '45 × 3 = 135.', shortcut_hi: '45 × 3 = 135।',
    common_mistakes_en: 'Multiplying 45 × 2.5 again or × 3.5.', common_mistakes_hi: 'अगले गुणक 3 के बजाय 2.5 या 3.5 से गुणा करना।',
  });

  // Q75 (medium): Alternating two interleaved series: 19, 25, 22, 30, 26, 36, 31, ? -> odd positions (+3, +4, +5): 19,22,26,31; even positions (+5, +6, +7): 25,30,36,43!
  push({
    seq: 75, subjectPool: 'reasoning', topic: 'series', subtopic: 'number_series', difficulty: 'medium',
    question_en: 'Complete the alternating series: 19, 25, 22, 30, 26, 36, 31, ?',
    question_hi: 'एकांतर श्रृंखला को पूरा कीजिए: 19, 25, 22, 30, 26, 36, 31, ?',
    correctEn: '43', correctHi: '43',
    distractorsEn: ['37', '41', '42'], distractorsHi: ['37', '41', '42'],
    explanation_en: 'Two interleaved sequences: Odd-indexed terms 19 (+3) 22 (+4) 26 (+5) 31; Even-indexed terms 25 (+5) 30 (+6) 36 (+7) ⇒ 36 + 7 = 43.',
    explanation_hi: 'दो एकांतर श्रृंखलाएँ हैं: विषम पद (+3, +4, +5) तथा सम पद 25 (+5) 30 (+6) 36 (+7) ⇒ 43।',
    formula_en: 'Check odd and even positions separately whenever values oscillate.', formula_hi: 'उतार-चढ़ाव वाली श्रृंखला में सम और विषम स्थानों को अलग-अलग जाँचें।',
    shortcut_en: '25 → 30 (+5) → 36 (+6) → 43 (+7).', shortcut_hi: '36 + 7 = 43।',
    common_mistakes_en: 'Trying to continue single-step +6/−4 differences.', common_mistakes_hi: 'केवल एकल श्रृंखला अंतर निकालने का प्रयास करना।',
  });

  // Q76 (medium): Fibonacci-adjacent addition with offset: 2, 3, 6, 10, 17, 28, ? -> 2+3+1=6, 3+6+1=10, 6+10+1=17, 10+17+1=28 => 17+28+1 = 46!
  push({
    seq: 76, subjectPool: 'reasoning', topic: 'series', subtopic: 'number_series', difficulty: 'hard',
    question_en: 'Find the next number in the series: 2, 3, 6, 10, 17, 28, ?',
    question_hi: 'श्रृंखला में अगली संख्या ज्ञात कीजिए: 2, 3, 6, 10, 17, 28, ?',
    correctEn: '46', correctHi: '46',
    distractorsEn: ['43', '45', '47'], distractorsHi: ['43', '45', '47'],
    explanation_en: 'Each term from the 3rd equals sum of the two preceding terms plus 1: 2+3+1=6, 3+6+1=10, 6+10+1=17, 10+17+1=28 ⇒ 17+28+1 = 46.',
    explanation_hi: 'तीसरे पद से प्रत्येक पद पिछले दो पदों के योग + 1 के बराबर है: 17 + 28 + 1 = 46।',
    formula_en: 'T_n = T_{n−1} + T_{n−2} + 1 (shifted Fibonacci sum)', formula_hi: 'T_n = T_{n−1} + T_{n−2} + 1',
    shortcut_en: '17 + 28 + 1 = 46 (or second differences follow Fibonacci).', shortcut_hi: '17 + 28 + 1 = 46।',
    common_mistakes_en: 'Summing 17 + 28 = 45 without the +1 shift.', common_mistakes_hi: '+1 जोड़ना भूलकर सीधे 45 उत्तर चुन लेना।',
  });
}

// Alphabet Series (5: 77..81)
{
  // Q77 (easy): Single/double letter shift: B, E, I, N, T, ? -> +3, +4, +5, +6, +7 -> T(20)+7 = 27 -> A!
  push({
    seq: 77, subjectPool: 'reasoning', topic: 'series', subtopic: 'alphabet_series', difficulty: 'easy',
    question_en: 'Which letter replaces the question mark: B, E, I, N, T, ?',
    question_hi: 'प्रश्नचिह्न (?) के स्थान पर कौन-सा अक्षर आएगा: B, E, I, N, T, ?',
    correctEn: 'A', correctHi: 'A',
    distractorsEn: ['Z', 'B', 'Y'], distractorsHi: ['Z', 'B', 'Y'],
    explanation_en: 'Letter positions: B(2), E(5), I(9), N(14), T(20). Shifts are +3, +4, +5, +6. Next shift = +7 ⇒ 20 + 7 = 27 ⇒ wraps past Z(26) to A(1).',
    explanation_hi: 'अक्षर क्रम: B(2) +3→ E(5) +4→ I(9) +5→ N(14) +6→ T(20) +7→ 27 (अर्थात Z के बाद A)।',
    formula_en: 'Alphabetical wrap-around modulo 26: 27 ≡ 1 (A)', formula_hi: 'Z(26) के बाद पुनः A(1) से गणना करें।',
    shortcut_en: 'T(20) + 7 = 27 → A.', shortcut_hi: '20 + 7 = 27 → A।',
    common_mistakes_en: 'Stopping at Z(26) instead of wrapping +7 = 27 → A.', common_mistakes_hi: '26 = Z पर रुक जाना।',
  });

  // Q78 (medium): Triplet letter progression: ADG, DJP, GPY, ? Wait keep exact pattern: A(+3)D(+3)G(+3)J -> A(1), D(4), G(7), J(10); middle F(6), J(10), N(14), R(18); last Z(26), W(23), T(20), Q(17)!
  // Let's write: AFZ, DJW, GNT, ? -> Wait A(1), D(4), G(7), next J(10)! F(6), J(10), N(14), next R(18)! Z(26), W(23), T(20), next Q(17)! => JRQ!
  push({
    seq: 78, subjectPool: 'reasoning', topic: 'series', subtopic: 'alphabet_series', difficulty: 'medium',
    question_en: 'Select the next letter-cluster in the series: AFZ, DJW, GNT, ?',
    question_hi: 'निम्नलिखित अक्षर-समूह श्रृंखला में अगला पद चुनिए: AFZ, DJW, GNT, ?',
    correctEn: 'JRQ', correctHi: 'JRQ',
    distractorsEn: ['JQP', 'KRQ', 'JSQ'], distractorsHi: ['JQP', 'KRQ', 'JSQ'],
    explanation_en: 'Position-wise shifts: 1st letter +3 (A→D→G→J); 2nd letter +4 (F→J→N→R); 3rd letter −3 (Z→W→T→Q). Result: JRQ.',
    explanation_hi: 'प्रत्येक स्थान का क्रम: प्रथम अक्षर +3 (A→D→G→J), द्वितीय +4 (F→J→N→R), तृतीय −3 (Z→W→T→Q) ⇒ JRQ।',
    formula_en: 'Evaluate 1st, 2nd, and 3rd character streams independently.', formula_hi: 'तीनों अक्षर स्थानों की स्वतंत्र जाँच करें।',
    shortcut_en: 'G+3=J, N+4=R, T−3=Q ⇒ JRQ.', shortcut_hi: 'G+3=J, N+4=R, T−3=Q ⇒ JRQ।',
    common_mistakes_en: 'Adding +3 instead of −3 on the third letter.', common_mistakes_hi: 'तीसरे स्थान पर घटाने के बजाय जोड़ देना।',
  });

  // Q79 (medium): Continuous repeating group pattern (abc_dab_...)
  // Template: pqrs / qrsp / rspq / spqr? Or repeated block pqrsp | pqrsp | pqrsp? No, cyclic better: abca b_bc _bca b_bc -> check cyclic 4: a b c d | b c d a | c d a b | d a b c? Standard classic 16-char: a_bc_abc_ab_a_bc -> let block be aabbcc? Let block be `mnpq` repeated 4 times: m n p q | m n p q | m n p q | m n p q -> mask positions (2, 5, 11, 14) -> `m _ p q _ n p q m n _ q m _ p q` -> missing: n, m, p, n! Length 16, 4 blanks: `m _ p q _ n p q m n _ q m _ p q` -> check indices (0-based): 0:m, 1:_=n, 2:p, 3:q | 4:_=m, 5:n, 6:p, 7:q | 8:m, 9:n, 10:_=p, 11:q | 12:m, 13:_=n, 14:p, 15:q -> blanks = n, m, p, n -> nmpn!
  push({
    seq: 79, subjectPool: 'reasoning', topic: 'series', subtopic: 'alphabet_series', difficulty: 'medium',
    question_en: 'Which sequence of letters sequentially fills the blanks to complete the repeating pattern: m _ p q _ n p q m n _ q m _ p q',
    question_hi: 'रिक्त स्थानों को क्रमशः भरने पर कौन-सा अक्षर समूह पैटर्न को पूरा करेगा: m _ p q _ n p q m n _ q m _ p q',
    correctEn: 'n, m, p, n', correctHi: 'n, m, p, n',
    distractorsEn: ['n, p, m, n', 'm, n, p, n', 'n, m, q, p'], distractorsHi: ['n, p, m, n', 'm, n, p, n', 'n, m, q, p'],
    explanation_en: 'Total length is 16 characters, which splits cleanly into four identical groups of `m n p q`: [m n p q] [m n p q] [m n p q] [m n p q]. Filling the blanks gives n, m, p, n.',
    explanation_hi: 'कुल 16 स्थानों को 4-4 के समान समूहों `m n p q` में बाँटने पर: m[n]pq / [m]npq / mn[p]q / m[n]pq प्राप्त होता है। अतः रिक्त स्थान: n, m, p, n।',
    formula_en: 'Count total length (letters + blanks) and factor into equal cyclic blocks.', formula_hi: 'कुल अक्षरों व रिक्त स्थानों को गिनकर समान खंडों में विभाजित करें।',
    shortcut_en: '16 positions → 4 × (m n p q) ⇒ blanks: n, m, p, n.', shortcut_hi: '4 × (m n p q) ⇒ n, m, p, n।',
    common_mistakes_en: 'Dividing irregularly without counting total 16 positions.', common_mistakes_hi: 'कुल पद गिने बिना अनुमान लगाना।',
  });

  // Q80 (medium): Alphanumeric cluster series: C4X, F9U, I16R, L25O, ? -> letters: +3 (C,F,I,L,O=15), nums: 2^2,3^2,4^2,5^2,6^2=36, back letters: -3 (X=24, U=21, R=18, O=15, L=12) => O36L
  push({
    seq: 80, subjectPool: 'reasoning', topic: 'series', subtopic: 'alphabet_series', difficulty: 'medium',
    question_en: 'Find the next alphanumeric term in the series: C4X, F9U, I16R, L25O, ?',
    question_hi: 'दी गई अक्षरांकीय श्रृंखला में अगला पद ज्ञात कीजिए: C4X, F9U, I16R, L25O, ?',
    correctEn: 'O36L', correctHi: 'O36L',
    distractorsEn: ['O36K', 'N36L', 'O49L'], distractorsHi: ['O36K', 'N36L', 'O49L'],
    explanation_en: 'First letter (+3): C, F, I, L → O. Middle number (squares from 2²): 4, 9, 16, 25 → 6² = 36. Last letter (opposite/reverse −3): X(24), U(21), R(18), O(15) → L(12). Result: O36L.',
    explanation_hi: 'प्रथम अक्षर (+3) से O, मध्य संख्या (वर्ग क्रम) से 6² = 36 और अंतिम अक्षर (−3) से L प्राप्त होता है ⇒ O36L।',
    formula_en: 'Check front letter, central number, and trailing letter separately.', formula_hi: 'तीनों घटकों की अलग-अलग जाँच करें।',
    shortcut_en: 'L+3=O, 6²=36, O−3=L (also opposite pair O↔L sums to 27).', shortcut_hi: 'O, 36, L ⇒ O36L।',
    common_mistakes_en: 'Miscounting 15 − 3 = 12 (L) as K(11).', common_mistakes_hi: '15 − 3 = 12 (L) के बजाय K(11) लिख देना।',
  });

  // Q81 (hard): Reverse pair letter progression: AZ, CX, FU, JQ, ? -> 1st letters: A(1)+2=C(3)+3=F(6)+4=J(10)+5=O(15); 2nd letters opposite pair of O(15) is L(12) -> check Z(26)-2=X(24)-3=U(21)-4=Q(17)-5=L(12)! => OL
  push({
    seq: 81, subjectPool: 'reasoning', topic: 'series', subtopic: 'alphabet_series', difficulty: 'hard',
    question_en: 'Complete the letter-pair series: AZ, CX, FU, JQ, ?',
    question_hi: 'अक्षर-युग्म श्रृंखला को पूरा कीजिए: AZ, CX, FU, JQ, ?',
    correctEn: 'OL', correctHi: 'OL',
    distractorsEn: ['OM', 'PK', 'NL'], distractorsHi: ['OM', 'PK', 'NL'],
    explanation_en: 'First letters advance by +2, +3, +4, +5: A(1)→C(3)→F(6)→J(10)→O(15). Each second letter is its opposite pair summing to 27 (A↔Z, C↔X, F↔U, J↔Q, O↔L). Hence OL.',
    explanation_hi: 'प्रथम अक्षर +2, +3, +4, +5 बढ़ता है (J+5 = O), और द्वितीय अक्षर उसका विपरीत जोड़ा (योग 27) है: O(15) ↔ L(12)। अतः OL।',
    formula_en: 'Opposite alphabet letters obey pos(L₁) + pos(L₂) = 27', formula_hi: 'विपरीत अक्षर युग्म के क्रमांकों का योग = 27',
    shortcut_en: '10 + 5 = 15 (O); 27 − 15 = 12 (L) ⇒ OL.', shortcut_hi: 'O + L (15+12=27) ⇒ OL।',
    common_mistakes_en: 'Stepping +4 instead of +5 to get N or wrong opposite pair OM.', common_mistakes_hi: 'अंतर +5 के स्थान पर +4 जोड़ना।',
  });
}

// Analogy (6: 82..87)
{
  // Q82 (medium): Number analogy: 14 : 210 :: 18 : ? -> n(n+1): 14*15=210, 18*19=342!
  push({
    seq: 82, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'number_analogy', difficulty: 'medium',
    question_en: 'Select the number that relates to the third number in the same way as the second relates to the first: 14 : 210 :: 18 : ?',
    question_hi: 'उस संख्या का चयन कीजिए जो तीसरी संख्या से उसी प्रकार संबंधित है जैसे दूसरी संख्या पहली संख्या से है: 14 : 210 :: 18 : ?',
    correctEn: String(18 * 19), correctHi: String(18 * 19),
    distractorsEn: ['306', '324', '360'], distractorsHi: ['306', '324', '360'],
    explanation_en: '14 × (14 + 1) = 14 × 15 = 210. Applying the same rule: 18 × (18 + 1) = 18 × 19 = 342.',
    explanation_hi: '14 × (14 + 1) = 210। इसी नियम से 18 × (18 + 1) = 18 × 19 = 342।',
    formula_en: 'n : n² + n = n(n + 1)', formula_hi: 'n : n² + n',
    shortcut_en: '18² + 18 = 324 + 18 = 342.', shortcut_hi: '324 + 18 = 342।',
    common_mistakes_en: 'Subtracting n (324 − 18 = 306) or multiplying by constant 15 (18 × 15 = 270).', common_mistakes_hi: '18² − 18 = 306 चुन लेना।',
  });

  // Q83 (medium): Word analogy: Seismograph : Earthquake :: Anemometer : ? -> Wind speed
  push({
    seq: 83, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'semantic_analogy', difficulty: 'easy',
    question_en: 'Seismograph : Earthquake :: Anemometer : ?',
    question_hi: 'सिस्मोग्राफ : भूकंप :: एनीमोमीटर : ?',
    correctEn: 'Wind speed', correctHi: 'पवन वेग (हवा की गति)',
    distractorsEn: ['Atmospheric pressure', 'Relative humidity', 'Ocean depth'], distractorsHi: ['वायुमंडलीय दाब', 'सापेक्ष आर्द्रता', 'समुद्र की गहराई'],
    explanation_en: 'A seismograph measures earthquake tremors; an anemometer measures wind speed (barometer measures pressure, hygrometer measures humidity, fathometer measures depth).',
    explanation_hi: 'सिस्मोग्राफ भूकंपीय तरंगों को मापता है, जबकि एनीमोमीटर हवा की गति (पवन वेग) को मापता है।',
    formula_en: 'Instrument : Physical Quantity Measured', formula_hi: 'उपकरण : मापी जाने वाली भौतिक राशि',
    shortcut_en: 'Anemos (Greek) = wind ⇒ Anemometer = wind speed.', shortcut_hi: 'एनीमोमीटर = पवन वेग मापी यंत्र।',
    common_mistakes_en: 'Confusing anemometer with barometer or hygrometer.', common_mistakes_hi: 'वायुदाबमापी (बैरोमीटर) से भ्रमित होना।',
  });

  // Q84 (medium): Letter analogy: CLOCK : KCOLC :: STEPS : SPETS (Wait too trivial). Let's do: FLOUR : HNQWT? F+2=H, L+2=N, O+2=Q, U+2=W, R+2=T -> +2 shift? Or alternating +2, -1? Let's use crisp pattern: GARDEN : HCUIJT -> G+1=H, A+2=C, R+3=U, D+4=H? Check! G(7)+1=H(8), A(1)+2=C(3), R(18)+3=U(21), D(4)+4=H(8), E(5)+5=J(10), N(14)+6=T(20) => HCUHJT! Apply +1..+6 to SILVER: S(19)+1=T, I(9)+2=K, L(12)+3=O, V(22)+4=Z, E(5)+5=J, R(18)+6=X => TKOZJX!
  push({
    seq: 84, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'letter_analogy', difficulty: 'medium',
    question_en: 'GARDEN : HCUHJT :: SILVER : ?',
    question_hi: 'निम्नलिखित अक्षर-समूह सादृश्य को पूर्ण कीजिए: GARDEN : HCUHJT :: SILVER : ?',
    correctEn: 'TKOZJX', correctHi: 'TKOZJX',
    distractorsEn: ['TKOZJY', 'UKOZJX', 'TKPZJX'], distractorsHi: ['TKOZJY', 'UKOZJX', 'TKPZJX'],
    explanation_en: 'Each letter shifts progressively by +1, +2, +3, +4, +5, +6: G+1=H, A+2=C, R+3=U, D+4=H, E+5=J, N+6=T. Applying to SILVER: S+1=T, I+2=K, L+3=O, V+4=Z, E+5=J, R+6=X ⇒ TKOZJX.',
    explanation_hi: 'अक्षरों को क्रमशः +1, +2, +3, +4, +5, +6 बढ़ाया गया है। SILVER पर लागू करने पर S+1=T, I+2=K, L+3=O, V+4=Z, E+5=J, R+6=X ⇒ TKOZJX।',
    formula_en: 'Progressive positional offset (+1 to +n)', formula_hi: 'क्रमिक स्थिति विस्थापन (+1 से +6)',
    shortcut_en: 'Check last letter first: R(18)+6 = X(24), narrowing options immediately.', shortcut_hi: 'अंतिम अक्षर R+6 = X से तुरंत विकल्प जाँचें।',
    common_mistakes_en: 'Applying constant +1 shift to all positions or miscounting R(18)+6.', common_mistakes_hi: 'सभी अक्षरों में समान अंतर समझ लेना।',
  });

  // Q85 (hard): Triad number analogy: (7, 50, 9) vs ... check (a, b, c): a^2 + 1 = 50 -> (7+9)*3+2? Let's pick crisp exact rule: (8, 28, 6) -> 8^2 - 6^2 = 28! And check (11, 72, 7) -> 11^2 - 7^2 = 121 - 49 = 72! Let third be (9, ?, 5) -> 9^2 - 5^2 = 81 - 25 = 56? Wait: Question format: (8, 28, 6) and (11, 72, 7) share relationship with which option? Option (9, 56, 5)!!
  push({
    seq: 85, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'number_triad_analogy', difficulty: 'hard',
    question_en: 'Select the set in which the numbers are related in the same way as the sets (8, 28, 6) and (11, 72, 7):',
    question_hi: 'उस समूह का चयन कीजिए जिसमें संख्याएँ उसी प्रकार संबंधित हैं जैसे (8, 28, 6) और (11, 72, 7) में हैं:',
    correctEn: '(9, 56, 5)', correctHi: '(9, 56, 5)',
    distractorsEn: ['(9, 44, 5)', '(10, 60, 6)', '(12, 84, 8)'], distractorsHi: ['(9, 44, 5)', '(10, 60, 6)', '(12, 84, 8)'],
    explanation_en: 'In each triad (A, B, C), B = A² − C²: 8² − 6² = 64 − 36 = 28; 11² − 7² = 121 − 49 = 72. Only (9, 56, 5) satisfies 9² − 5² = 81 − 25 = 56.',
    explanation_hi: 'प्रत्येक त्रिक (A, B, C) में नियम B = A² − C² है: 8² − 6² = 28 व 11² − 7² = 72। केवल (9, 56, 5) में 9² − 5² = 81 − 25 = 56 सही है।',
    formula_en: 'Middle element B = A² − C²', formula_hi: 'मध्य संख्या = पहली² − तीसरी²',
    shortcut_en: 'Verify (9+5)(9−5) = 14 × 4 = 56.', shortcut_hi: '(9+5)(9−5) = 56।',
    common_mistakes_en: 'Checking (A×C)±k instead of difference of squares.', common_mistakes_hi: 'वर्गों के अंतर के बजाय गुणन नियम खोजना।',
  });

  // Q86 (medium): Country/Capital or Currency/Biology analogy: Botany : Plants :: Mycology : Fungi!
  push({
    seq: 86, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'semantic_analogy', difficulty: 'medium',
    question_en: 'Ornithology : Birds :: Mycology : ?',
    question_hi: 'ऑर्निथोलॉजी : पक्षी :: माइकोलॉजी : ?',
    correctEn: 'Fungi', correctHi: 'कवक (फंजाई)',
    distractorsEn: ['Algae', 'Insects', 'Fishes'], distractorsHi: ['शैवाल', 'कीट', 'मछलियाँ'],
    explanation_en: 'Ornithology is the scientific study of birds; Mycology is the scientific study of fungi (Phycology studies algae, Entomology studies insects, Ichthyology studies fishes).',
    explanation_hi: 'ऑर्निथोलॉजी पक्षियों का अध्ययन है, जबकि माइकोलॉजी कवक (Fungi) का वैज्ञानिक अध्ययन है (शैवाल=फाइकोलॉजी, कीट=एंटोमोलॉजी)।',
    formula_en: 'Branch of Science : Subject Studied', formula_hi: 'विज्ञान की शाखा : अध्ययन विषय',
    shortcut_en: 'Mycology → Fungi; Phycology → Algae.', shortcut_hi: 'माइकोलॉजी = कवक विज्ञान।',
    common_mistakes_en: 'Mixing Mycology (fungi) with Phycology (algae).', common_mistakes_hi: 'माइकोलॉजी (कवक) और फाइकोलॉजी (शैवाल) में भ्रम होना।',
  });

  // Q87 (hard): Digit-sum power analogy: 23 : 25 :: 36 : 81 :: 45 : ? -> (2+3)^2=25, (3+6)^2=81 => (4+5)^2 = 81? Let's make 43 : 49 -> (4+3)^2 = 49 (distinct from 81!)!
  push({
    seq: 87, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'digit_analogy', difficulty: 'hard',
    question_en: '23 : 25 :: 35 : 64 :: 43 : ?',
    question_hi: 'समान संबंध पहचानकर (?) ज्ञात कीजिए: 23 : 25 :: 35 : 64 :: 43 : ?',
    correctEn: '49', correctHi: '49',
    distractorsEn: ['12', '36', '81'], distractorsHi: ['12', '36', '81'],
    explanation_en: 'Square the sum of digits: (2 + 3)² = 5² = 25; (3 + 5)² = 8² = 64. Applying to 43: (4 + 3)² = 7² = 49.',
    explanation_hi: 'अंकों के योग का वर्ग किया गया है: (2+3)² = 25; (3+5)² = 64। अतः (4+3)² = 7² = 49।',
    formula_en: 'ab : (a + b)²', formula_hi: 'अंक ab : (a + b)²',
    shortcut_en: '(4 + 3)² = 49.', shortcut_hi: '(4+3)² = 49।',
    common_mistakes_en: 'Squaring digits separately (4² + 3² = 25).', common_mistakes_hi: 'अंकों के अलग-अलग वर्ग जोड़ना।',
  });
}

// Classification / Odd One Out (5: 88..92)
{
  // Q88 (medium): Odd number out: 1331 (11^3), 2197 (13^3), 3375 (15^3), 2744 (14^3) -> Wait let 3 cubes & 1 non-cube: 729 (9^3), 1331 (11^3), 2197 (13^3), 1728 vs 1968 -> Wait: 343 (7^3), 729 (9^3), 1331 (11^3) are odd cubes; OR 121 (11^2) vs cubes! Let's make it sharp: Odd numbers out where 3 share prime cube/digital property: 512 (8^3), 1331 (11^3), 1728 (12^3), 2025 (45^2, square not cube)!
  push({
    seq: 88, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'classification', difficulty: 'medium',
    question_en: 'Find the odd number out among the four numbers given below:',
    question_hi: 'निम्नलिखित चार संख्याओं में से असंगत (विषम) संख्या चुनिए:',
    correctEn: '2025', correctHi: '2025',
    distractorsEn: ['512', '1331', '1728'], distractorsHi: ['512', '1331', '1728'],
    explanation_en: '512 = 8³, 1331 = 11³, and 1728 = 12³ are all perfect cubes, whereas 2025 = 45² is a perfect square and not a cube.',
    explanation_hi: '512 (8³), 1331 (11³) और 1728 (12³) पूर्ण घन हैं, जबकि 2025 = 45² एक पूर्ण वर्ग है (घन नहीं)।',
    formula_en: 'Identify shared mathematical class (perfect cubes vs non-cube)', formula_hi: 'पूर्ण घन बनाम पूर्ण वर्ग पहचानें।',
    shortcut_en: 'Recognize 8³, 11³, 12³ vs 45².', shortcut_hi: '512, 1331, 1728 घन हैं; 2025 वर्ग है।',
    common_mistakes_en: 'Grouping by odd vs even digits (1331 & 2025 both odd) misses the structural power rule.', common_mistakes_hi: 'केवल सम-विषम देखकर चयन करना।',
  });

  // Q89 (medium): Odd letter cluster out: BDF (2,4,6: +2,+2), GIK (7,9,11: +2,+2), MOQ (13,15,17: +2,+2), RTV -> wait R(18),T(20),W(23) (+2,+3)!
  push({
    seq: 89, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'classification', difficulty: 'medium',
    question_en: 'Three of the following four letter-clusters follow a uniform pattern and form a group. Which one does NOT belong to that group?',
    question_hi: 'निम्न चार अक्षर-समूहों में से तीन एक निश्चित नियम से समान हैं। कौन-सा समूह उस वर्ग से अलग है?',
    correctEn: 'RTW', correctHi: 'RTW',
    distractorsEn: ['BDF', 'GIK', 'MOQ'], distractorsHi: ['BDF', 'GIK', 'MOQ'],
    explanation_en: 'BDF (+2, +2), GIK (+2, +2), and MOQ (+2, +2) progress by uniform steps of +2. In RTW: R(18)+2=T(20), but T(20)+3=W(23).',
    explanation_hi: 'BDF, GIK और MOQ में प्रत्येक अक्षर +2 के क्रम से बढ़ता है, जबकि RTW में अंतर (+2, +3) है।',
    formula_en: 'Compare positional intervals inside each cluster.', formula_hi: 'प्रत्येक समूह के अक्षरों के बीच क्रमांक अंतर की तुलना करें।',
    shortcut_en: 'T(20) → W(23) is +3 instead of +2.', shortcut_hi: 'RTW में T से W (+3) नियम तोड़ता है।',
    common_mistakes_en: 'Counting letter gaps visually without writing numeric ranks.', common_mistakes_hi: 'क्रमांक लिखे बिना अंदाजे से गिनना।',
  });

  // Q90 (medium): Odd word out (GK logic): Volt, Ampere, Watt, Ohm -> Wait all SI units! How about: Joule, Erg, Calorie, Watt -> Watt is Power, others are Energy/Work!
  push({
    seq: 90, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'classification', difficulty: 'medium',
    question_en: 'Find the odd term out based on physical quantity:',
    question_hi: 'भौतिक राशि के आधार पर असंगत पद चुनिए:',
    correctEn: 'Watt', correctHi: 'वाट',
    distractorsEn: ['Joule', 'Calorie', 'Erg'], distractorsHi: ['जूल', 'कैलोरी', 'अर्ग'],
    explanation_en: 'Joule, Calorie, and Erg are all units of Energy/Work, whereas Watt (Joule/sec) is the SI unit of Power.',
    explanation_hi: 'जूल, कैलोरी और अर्ग सभी ऊर्जा/कार्य की इकाइयाँ हैं, जबकि वाट शक्ति (Power) की इकाई है।',
    formula_en: 'Energy units vs Power unit (J/s)', formula_hi: 'ऊर्जा की इकाइयाँ बनाम शक्ति की इकाई',
    shortcut_en: 'Watt measures rate of energy (power).', shortcut_hi: 'वाट शक्ति की इकाई है।',
    common_mistakes_en: 'Thinking Calorie is the odd one out because it relates to food/heat.', common_mistakes_hi: 'कैलोरी को ऊष्मा/आहार का मात्रक मानकर अलग समझ लेना।',
  });

  // Q91 (hard): Odd number pair out: (14, 196), (16, 256) too easy -> Let's do prime-factor / quotient relation: (12, 72) [72 = 12^2/2], (16, 128) [128 = 16^2/2], (18, 162) [162 = 18^2/2], (14, 96) [14^2/2 = 98 != 96]!
  push({
    seq: 91, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'classification', difficulty: 'hard',
    question_en: 'Three of the following number pairs share a common mathematical relation. Identify the odd pair out:',
    question_hi: 'निम्नलिखित चार संख्या-युग्मों में से तीन में एक समान गणितीय संबंध है। असंगत युग्म चुनिए:',
    correctEn: '(14, 96)', correctHi: '(14, 96)',
    distractorsEn: ['(12, 72)', '(16, 128)', '(18, 162)'], distractorsHi: ['(12, 72)', '(16, 128)', '(18, 162)'],
    explanation_en: 'In the three matching pairs, the second number is n² / 2: 12²/2 = 72, 16²/2 = 128, 18²/2 = 162. For 14, 14²/2 = 98 (not 96).',
    explanation_hi: 'तीन युग्मों में दूसरी संख्या = पहली² / 2 है (12²/2 = 72, 16²/2 = 128, 18²/2 = 162), परंतु (14, 96) में 14²/2 = 98 होना चाहिए।',
    formula_en: 'Relation check: (n, n² / 2)', formula_hi: 'संबंध जाँच: (n, n² / 2)',
    shortcut_en: '14² / 2 = 98 ≠ 96.', shortcut_hi: '14²/2 = 98 ≠ 96।',
    common_mistakes_en: 'Just checking divisibility of the second number by 8 or 12.', common_mistakes_hi: 'केवल भाजकता देख कर नियम मान लेना।',
  });

  // Q92 (medium): Word classification (Metallurgy / Minerals / Rivers / Constitutional): Brass, Bronze, Steel are alloys; Copper is an element!
  push({
    seq: 92, subjectPool: 'reasoning', topic: 'analogy', subtopic: 'classification', difficulty: 'medium',
    question_en: 'Pick the odd one out:',
    question_hi: 'निम्न में से भिन्न शब्द चुनिए:',
    correctEn: 'Aluminium', correctHi: 'एल्युमीनियम',
    distractorsEn: ['Brass', 'Bronze', 'Solder'], distractorsHi: ['पीतल (Brass)', 'कांसा (Bronze)', 'टांका (Solder)'],
    explanation_en: 'Brass (Cu+Zn), Bronze (Cu+Sn), and Solder (Pb+Sn) are metallic alloys, whereas Aluminium is a pure chemical element (metal).',
    explanation_hi: 'पीतल, कांसा और टांका मिश्रधातुएँ (Alloys) हैं, जबकि एल्युमीनियम एक शुद्ध रासायनिक तत्व (धातु) है।',
    formula_en: 'Pure metal element vs Metallic alloys', formula_hi: 'शुद्ध तत्व बनाम मिश्रधातु',
    shortcut_en: 'Aluminium = pure element (Al); others = alloys.', shortcut_hi: 'एल्युमीनियम शुद्ध तत्व है।',
    common_mistakes_en: 'Picking Solder because it is used in electronics rather than utensils/coins.', common_mistakes_hi: 'उपयोग के आधार पर सोल्डर को अलग चुन लेना।',
  });
}

// Coding-Decoding (8: 93..100)
{
  // Q93 (medium): Opposite letters + positional shift: If CHAIR = XSZRI (pure opposite pairs C↔X, H↔S, A↔Z, I↔R, R↔I), how is TABLE coded? T↔G, A↔Z, B↔Y, L↔O, E↔V -> GZYOV
  push({
    seq: 93, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'opposite_letter_cipher', difficulty: 'medium',
    question_en: 'In a certain code language, CHAIR is written as XSZRI. Following the exact same rule, how will TABLE be written?',
    question_hi: 'एक निश्चित कूट भाषा में CHAIR को XSZRI लिखा जाता है। उसी नियम से TABLE को कैसे लिखा जाएगा?',
    correctEn: 'GZYOV', correctHi: 'GZYOV',
    distractorsEn: ['GZYPV', 'HZYOV', 'GZYNV'], distractorsHi: ['GZYPV', 'HZYOV', 'GZYNV'],
    explanation_en: 'Each letter is replaced by its opposite alphabet pair (A↔Z, B↔Y, ..., sum = 27): C(3)↔X(24), H(8)↔S(19), A(1)↔Z(26), I(9)↔R(18), R(18)↔I(9). For TABLE: T↔G, A↔Z, B↔Y, L↔O, E↔V ⇒ GZYOV.',
    explanation_hi: 'प्रत्येक अक्षर को उसके विपरीत अक्षर (क्रमांक योग 27) से बदला गया है। TABLE का कूट: T↔G, A↔Z, B↔Y, L↔O, E↔V ⇒ GZYOV।',
    formula_en: 'Reverse-alphabet complement: code_pos = 27 − plain_pos', formula_hi: 'विपरीत अक्षर क्रमांक = 27 − मूल क्रमांक',
    shortcut_en: 'Check E(5) ↔ V(22) and T(20) ↔ G(7) ⇒ G...V.', shortcut_hi: 'T↔G तथा E↔V ⇒ GZYOV।',
    common_mistakes_en: 'Summing positions to 26 instead of 27 (yielding H instead of G for T).', common_mistakes_hi: 'विपरीत जोड़े का योग 27 के बजाय 26 ले लेना।',
  });

  // Q94 (medium): Direct letter-to-number weighted sum: If BAT = 23 and CAT = 24, wait too simple! Let's do: If SUN = 54 (19+21+14=54) and MOON = 57 (13+15+15+14=57), wait let's multiply by count or shift! What about: If RED = 81 (18+5+4 = 27, 27 * 3 letters = 81!) and BLUE = 160 (2+12+21+5 = 40, 40 * 4 letters = 160!), find GREEN! G(7)+R(18)+E(5)+E(5)+N(14) = 49; 49 * 5 = 245!
  push({
    seq: 94, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'alphanumeric_sum', difficulty: 'hard',
    question_en: 'In a code language, RED is coded as 81 and BLUE is coded as 160. How will GREEN be coded in the same language?',
    question_hi: 'एक कूट भाषा में RED को 81 और BLUE को 160 के रूप में कूटबद्ध किया जाता है। उसी भाषा में GREEN को क्या लिखा जाएगा?',
    correctEn: String((7 + 18 + 5 + 5 + 14) * 5), correctHi: String((7 + 18 + 5 + 5 + 14) * 5),
    distractorsEn: ['49', '196', '250'], distractorsHi: ['49', '196', '250'],
    explanation_en: 'Code = (Sum of A=1..Z=26 letter values) × (Number of letters in the word). RED: (18+5+4) × 3 = 27 × 3 = 81. BLUE: (2+12+21+5) × 4 = 40 × 4 = 160. GREEN: (7+18+5+5+14) × 5 = 49 × 5 = 245.',
    explanation_hi: 'नियम: (सभी अक्षरों के क्रमांकों का योग) × (शब्द में अक्षरों की संख्या)। GREEN: (7+18+5+5+14) × 5 = 49 × 5 = 245।',
    formula_en: 'Code = (Σ letter_rank) × word_length', formula_hi: 'कूट = (अक्षरों का योग) × कुल अक्षर',
    shortcut_en: 'GREEN sum = 49, length = 5 ⇒ 49 × 5 = 245.', shortcut_hi: '49 × 5 = 245।',
    common_mistakes_en: 'Returning only the rank sum 49 or multiplying by 4 instead of 5.', common_mistakes_hi: 'केवल अक्षरों का योग 49 लिख देना।',
  });

  // Q95 (medium): Cross-order (+1/-1 alternating / diagonal swap): If MANGO = OCPIQ? No, make diagonal pairs!
  // Let's take 6-letter word SYSTEM -> split into pairs or reverse halves + 1!
  // Word: MARKET (13,1,18,11,5,20) reversed TEKRAM +2? Let's do clean 3-3 split cross shift: MARKET -> reverse halves (RAM | TEK) + 1 -> SBN | UFL = SBNUFL! Check: M(13),A(1),R(18) reversed = R,A,M -> +1 -> S,B,N! K(11),E(5),T(20) reversed = T,E,K -> +1 -> U,F,L! Apply to PENCIL: P,E,N reversed = N,E,P +1 -> O,F,Q; C,I,L reversed = L,I,C +1 -> M,J,D => OFQMJD!
  push({
    seq: 95, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'half_reverse_shift', difficulty: 'hard',
    question_en: 'In a certain code, MARKET is written as SBNUFL. Using the same rule, how is PENCIL written?',
    question_hi: 'एक निश्चित कूट में MARKET को SBNUFL लिखा जाता है। उसी नियम का उपयोग करके PENCIL को कैसे लिखा जाएगा?',
    correctEn: 'OFQMJD', correctHi: 'OFQMJD',
    distractorsEn: ['OFQLJD', 'QFOJDM', 'OEPMJD'], distractorsHi: ['OFQLJD', 'QFOJDM', 'OEPMJD'],
    explanation_en: 'Split the 6-letter word into two halves of 3 letters each, reverse each half, then add +1 to every letter: MAR → RAM → SBN and KET → TEK → UFL. For PENCIL: PEN → NEP → OFQ and CIL → LIC → MJD ⇒ OFQMJD.',
    explanation_hi: 'शब्द को 3-3 के दो भागों में बाँटें, प्रत्येक भाग को उल्टा करें और प्रत्येक अक्षर में +1 जोड़ें: PEN → NEP (+1) → OFQ तथा CIL → LIC (+1) → MJD ⇒ OFQMJD।',
    formula_en: 'Split into halves → reverse each half → shift +1', formula_hi: 'दो आधे भागों को पलटकर प्रत्येक में +1 करें।',
    shortcut_en: 'N+1=O (first), C+1=D (last) checks boundaries in 2 seconds.', shortcut_hi: 'पहला अक्षर N+1=O और अंतिम C+1=D से तुरंत पुष्टि करें।',
    common_mistakes_en: 'Reversing the whole 6-letter word instead of two 3-letter halves.', common_mistakes_hi: 'आधे-आधे भागों के बजाय पूरे शब्द को एक साथ पलट देना।',
  });

  // Q96 (medium): Chinese / Matrix sentence coding (common word elimination):
  // "bright sunny day" = "ka li mo"; "sunny warm evening" = "mo pa ti"; "bright evening sky" = "li ti zu" -> what is "day"?
  // Common in 1&2: "sunny" = "mo". Common in 1&3: "bright" = "li". Remaining in 1: "day" = "ka"!
  push({
    seq: 96, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'phrase_substitution', difficulty: 'medium',
    question_en: 'In a code language, "bright sunny day" is coded as "ka li mo", "sunny warm evening" as "mo pa ti", and "bright evening sky" as "li ti zu". What is the code for "day"?',
    question_hi: 'एक कूट भाषा में "bright sunny day" को "ka li mo", "sunny warm evening" को "mo pa ti" और "bright evening sky" को "li ti zu" लिखा जाता है। "day" का कूट क्या है?',
    correctEn: 'ka', correctHi: 'ka',
    distractorsEn: ['li', 'mo', 'ti'], distractorsHi: ['li', 'mo', 'ti'],
    explanation_en: 'Comparing sentences 1 and 2 gives "sunny" = "mo". Comparing 1 and 3 gives "bright" = "li". Eliminating "mo" and "li" from sentence 1 ("ka li mo") leaves "day" = "ka".',
    explanation_hi: 'वाक्य 1 व 2 से "sunny" = "mo" तथा 1 व 3 से "bright" = "li" प्राप्त होता है। अतः वाक्य 1 में शेष शब्द "day" का कूट "ka" है।',
    formula_en: 'Pairwise intersection of words and code tokens across statements.', formula_hi: 'समान शब्दों और कूटों का उभयनिष्ठ मिलान करें।',
    shortcut_en: 'Both "li" and "mo" recur outside sentence 1, so only "ka" is unique to sentence 1.', shortcut_hi: '"ka" केवल वाक्य 1 में है, अतः day = ka।',
    common_mistakes_en: 'Assuming word position matches code token order directly (first word ≠ first code).', common_mistakes_hi: 'शब्द के स्थान से सीधे कूट मान लेना।',
  });

  // Q97 (medium): Vowel +1, Consonant -1 rule: Word CLOUD -> C(-1)=B, L(-1)=K, O(+1)=P, U(+1)=V, D(-1)=C => BKPVC. Apply to TRAIN: T(-1)=S, R(-1)=Q, A(+1)=B, I(+1)=J, N(-1)=M => SQBJM!
  push({
    seq: 97, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'vowel_consonant_rule', difficulty: 'medium',
    question_en: 'In a code language, CLOUD is encoded as BKPVC. Following the same pattern, how is TRAIN encoded?',
    question_hi: 'एक कूट भाषा में CLOUD को BKPVC के रूप में कूटबद्ध किया जाता है। उसी नियम से TRAIN को क्या लिखा जाएगा?',
    correctEn: 'SQBJM', correctHi: 'SQBJM',
    distractorsEn: ['SQZJM', 'UQZJM', 'SQBKN'], distractorsHi: ['SQZJM', 'UQZJM', 'SQBKN'],
    explanation_en: 'Every vowel shifts +1 (A→B, E→F, I→J, O→P, U→V) and every consonant shifts −1 (C→B, L→K, D→C). For TRAIN: T(−1)=S, R(−1)=Q, A(+1)=B, I(+1)=J, N(−1)=M ⇒ SQBJM.',
    explanation_hi: 'प्रत्येक स्वर में +1 (O→P, U→V) और प्रत्येक व्यंजन में −1 किया गया है। TRAIN पर लागू करने पर: T→S, R→Q, A→B, I→J, N→M ⇒ SQBJM।',
    formula_en: 'Vowels: +1; Consonants: −1', formula_hi: 'स्वर: +1; व्यंजन: −1',
    shortcut_en: 'A→B, I→J identify the +1 vowel rule immediately.', shortcut_hi: 'मध्य अक्षरों A, I के +1 होने से तुरंत SQBJM मिलता है।',
    common_mistakes_en: 'Applying −1 across all letters blindly or swapping vowel/consonant signs.', common_mistakes_hi: 'सभी अक्षरों में एक समान −1 या +1 लगा देना।',
  });

  // Q98 (medium): Word-meaning chain substitution: If "blue" is called "green", "green" is called "red", "red" is called "yellow", "yellow" is called "white", what is the colour of clear sky? Clear sky = blue, blue is called "green"!
  push({
    seq: 98, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'semantic_substitution', difficulty: 'medium',
    question_en: 'If "blue" is called "green", "green" is called "red", "red" is called "yellow", and "yellow" is called "white", then what is the colour of human blood?',
    question_hi: 'यदि "नीला" को "हरा", "हरा" को "लाल", "लाल" को "पीला" और "पीला" को "सफेद" कहा जाए, तो मानव रक्त का रंग क्या होगा?',
    correctEn: 'Yellow', correctHi: 'पीला',
    distractorsEn: ['Red', 'Green', 'White'], distractorsHi: ['लाल', 'हरा', 'सफेद'],
    explanation_en: 'Human blood is actually red. According to the substitution chain, "red" is called "yellow". Therefore, the coded colour of blood is Yellow.',
    explanation_hi: 'मानव रक्त का वास्तविक रंग लाल होता है और दिए गए नियम में "लाल" को "पीला" कहा गया है। अतः उत्तर "पीला" होगा।',
    formula_en: 'Identify real-world answer first, then perform one step of mapped substitution.', formula_hi: 'वास्तविक उत्तर पहचानकर केवल एक चरण कूट प्रतिस्थापन करें।',
    shortcut_en: 'Blood = Red → called Yellow.', shortcut_hi: 'रक्त = लाल → कूट: पीला।',
    common_mistakes_en: 'Looking backward ("green" is called "red") instead of forward ("red" is called "yellow").', common_mistakes_hi: 'उल्टी दिशा पढ़कर "हरा" उत्तर चुन लेना।',
  });

  // Q99 (hard): Reverse alphabet (Z=1..A=26) sum coding: Z=1, A=26. CAT: C=24, A=26, T=7 => 57! Check: DOG: D=23, O=12, G=20 => 55! Find WOLF: W(23->4), O(15->12), L(12->15), F(6->21) => 4 + 12 + 15 + 21 = 52!
  push({
    seq: 99, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'reverse_alphabet_sum', difficulty: 'hard',
    question_en: 'If Z = 1, A = 26, CAT = 57, and DOG = 55, what will be the code for WOLF?',
    question_hi: 'यदि Z = 1, A = 26, CAT = 57 तथा DOG = 55 है, तो WOLF का कूट क्या होगा?',
    correctEn: String((27 - 23) + (27 - 15) + (27 - 12) + (27 - 6)), correctHi: String((27 - 23) + (27 - 15) + (27 - 12) + (27 - 6)),
    distractorsEn: ['56', '60', '64'], distractorsHi: ['56', '60', '64'],
    explanation_en: 'Each letter takes reverse rank (27 − normal rank): CAT = 24 + 26 + 7 = 57; DOG = 23 + 12 + 20 = 55. For WOLF: W(4) + O(12) + L(15) + F(21) = 52.',
    explanation_hi: 'प्रत्येक अक्षर का मान उल्टे क्रम (27 − मूल क्रम) से लिया गया है। WOLF = W(4) + O(12) + L(15) + F(21) = 52।',
    formula_en: 'Reverse rank sum = (27 × n) − (Sum of forward ranks)', formula_hi: 'उल्टा क्रमांक योग = 27n − मूल योग',
    shortcut_en: 'Forward WOLF = 23+15+12+6 = 56 ⇒ Reverse sum = 4×27 − 56 = 108 − 56 = 52.', shortcut_hi: '4×27 − 56 = 108 − 56 = 52।',
    common_mistakes_en: 'Adding forward sum 56 instead of reverse sum 52.', common_mistakes_hi: 'सीधे क्रम का योग 56 उत्तर लिख देना।',
  });

  // Q100 (medium): Positional digit-pair concatenation with alternating ops: If MASTER -> 13-1-19-20-5-18 -> wait let's do compact vowel=numbered(a=1,e=2,i=3,o=4,u=5) + consonants = alphabet position!
  // Let's test: HOTEL -> H(8), O(vowel4->4), T(20), E(vowel2->2), L(12) -> 8420212!
  // Verify APPLE -> A(1), P(16), P(16), L(12), E(2) -> 11616122!
  // Query: Find MANGO -> M(13), A(1), N(14), G(7), O(4) -> 1311474!
  push({
    seq: 100, subjectPool: 'reasoning', topic: 'coding_decoding', subtopic: 'vowel_rank_hybrid', difficulty: 'medium',
    question_en: 'In a certain code language, HOTEL is written as 8420212 and APPLE is written as 11616122. Following the same rule, how will MANGO be written?',
    question_hi: 'एक निश्चित कूट भाषा में HOTEL को 8420212 तथा APPLE को 11616122 लिखा जाता है। इसी नियम से MANGO को कैसे लिखा जाएगा?',
    correctEn: '1311474', correctHi: '1311474',
    distractorsEn: ['13114715', '1321474', '1311484'], distractorsHi: ['13114715', '1321474', '1311484'],
    explanation_en: 'Consonants take their alphabet positions (H=8, T=20, L=12; P=16) while vowels take their order A=1, E=2, I=3, O=4, U=5 (so O=4, E=2). For MANGO: M(13), A(1), N(14), G(7), O(4) ⇒ 1311474.',
    explanation_hi: 'व्यंजनों को उनके वर्णमाला क्रमांक और स्वरों को क्रम संख्या A=1, E=2, I=3, O=4, U=5 से लिखा गया है। MANGO: M(13), A(1), N(14), G(7), O(4) ⇒ 1311474।',
    formula_en: 'Consonants → A=1..Z=26; Vowels → A=1, E=2, I=3, O=4, U=5', formula_hi: 'व्यंजन → वर्णमाला क्रमांक; स्वर → 1 से 5',
    shortcut_en: 'Ending in O(4) instead of O(15) immediately picks 1311474.', shortcut_hi: 'अंतिम अक्षर O = 4 देखकर तुरंत विकल्प चुनें।',
    common_mistakes_en: 'Replacing O with 15 instead of vowel index 4 (giving 13114715).', common_mistakes_hi: 'O को स्वर क्रमांक 4 के बजाय 15 लिख देना।',
  });
}

if (items.length !== 50) throw new Error(`Expected 50 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
const byPool = items.reduce((a, q) => { a[q.subjectPool] = (a[q.subjectPool] || 0) + 1; return a; }, {});
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-002', subjectBreakdown: byPool, count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-002.json:', items.length, byPool, diffCounts);
