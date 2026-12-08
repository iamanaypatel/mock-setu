/**
 * Builds and validates `content/phase-2b/batch-001.json` (50 unique Quantitative Aptitude questions).
 * Topics: number_system, simplification, percentage, ratio_proportion, profit_loss,
 * averages, simple_interest, compound_interest, time_work (including pipes_cisterns), speed_distance, algebra.
 * Difficulty: 5 easy, 30 medium, 15 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-001.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ subjectPool: 'quant', batchId: 'batch-001', ...spec }));

// 1..5: Number System (5)
{
  // Q1 (easy): Sum of first n odd natural numbers & divisibility remainder
  const rem = (7 ** 4) % 6; // Wait let's use classic reminder: (17^23 + 17^25) / 18 -> (-1)^23 + (-1)^25 = -2 ≡ 16 mod 18
  // Let's verify in JS: using modular exponentiation!
  const modPow = (b, e, m) => {
    let r = 1n, base = BigInt(b) % BigInt(m), exp = BigInt(e), mod = BigInt(m);
    while (exp > 0n) { if (exp & 1n) r = (r * base) % mod; base = (base * base) % mod; exp >>= 1n; }
    return Number(r);
  };
  const r1 = (modPow(17, 23, 18) + 29) % 18; // (-1 + 11) mod 18 = 10
  push({
    seq: 1, topic: 'number_system', subtopic: 'remainders', difficulty: 'medium',
    question_en: 'What is the remainder when (17^23 + 29) is divided by 18?',
    question_hi: 'जब (17^23 + 29) को 18 से विभाजित किया जाता है, तो शेषफल क्या प्राप्त होगा?',
    correctEn: String(r1), correctHi: String(r1),
    distractorsEn: ['8', '12', '16'], distractorsHi: ['8', '12', '16'],
    explanation_en: '17 ≡ −1 (mod 18), so 17^23 ≡ (−1)^23 = −1 (mod 18). Also 29 = 18 + 11 ≡ 11 (mod 18). Adding both: (−1 + 11) = 10 (mod 18).',
    explanation_hi: '17 ≡ −1 (mod 18), अतः 17^23 ≡ (−1)^23 = −1 (mod 18)। साथ ही 29 ≡ 11 (mod 18)। दोनों को जोड़ने पर −1 + 11 = 10 शेषफल मिलता है।',
    formula_en: '(a + b) mod n = ((a mod n) + (b mod n)) mod n', formula_hi: '(a + b) mod n = ((a mod n) + (b mod n)) mod n',
    shortcut_en: 'Write 17 as (18 − 1); odd power retains −1, then combine with 29 mod 18 = 11.', shortcut_hi: '17 को (18 − 1) लिखें; विषम घात पर −1 रहता है।',
    common_mistakes_en: 'Leaving answer as −1 + 11 = 10 is positive, whereas forgetting odd power flips −1 to +1 gives wrong answer 12.', common_mistakes_hi: 'ऋणात्मक घात का चिह्न भूलकर +1 ले लेना सामान्य त्रुटि है।',
  });

  // Q2 (easy): Divisibility by 11 missing digit -> 738A6A divisible by 11 => (7+8+6) - (3+A+A) = 21 - 3 - 2A = 18 - 2A divisible by 11 -> 2A=7? Wait integer!
  // Let 54A281 divisible by 11 => odd positions (from right: 1+2+4=7), even positions (8+A+5=13+A). (13+A)-7 = 6+A ≡ 0 mod 11 => A = 5! Check: 545281 / 11 = 49571 exact!
  if (545281 % 11 !== 0) throw new Error('Q2 check fail');
  push({
    seq: 2, topic: 'number_system', subtopic: 'divisibility', difficulty: 'easy',
    question_en: 'If the 6-digit number 54A281 is completely divisible by 11, find the value of digit A.',
    question_hi: 'यदि 6-अंकीय संख्या 54A281, 11 से पूर्णतः विभाज्य है, तो अंक A का मान ज्ञात कीजिए।',
    correctEn: '5', correctHi: '5',
    distractorsEn: ['3', '6', '8'], distractorsHi: ['3', '6', '8'],
    explanation_en: 'Sum of odd-placed digits from right = 1 + 2 + 4 = 7. Sum of even-placed digits = 8 + A + 5 = 13 + A. Difference = (13 + A) − 7 = 6 + A. For divisibility by 11, 6 + A = 11 ⇒ A = 5 (545281 ÷ 11 = 49571).',
    explanation_hi: 'दाईं ओर से विषम स्थानों के अंकों का योग = 1 + 2 + 4 = 7 और सम स्थानों के अंकों का योग = 8 + A + 5 = 13 + A। अंतर = (13 + A) − 7 = 6 + A। 11 से विभाज्यता के लिए 6 + A = 11 ⇒ A = 5।',
    formula_en: 'Divisibility by 11: |(Sum of odd positions) − (Sum of even positions)| ∈ {0, 11, 22, ...}', formula_hi: '11 से विभाज्यता: विषम और सम स्थानों के अंकों के योग का अंतर 0 या 11 का गुणज हो।',
    shortcut_en: 'Alternate signs from right: +1 − 8 + 2 − A + 4 − 5 = −6 − A ≡ 0 (mod 11) ⇒ A = 5.', shortcut_hi: 'दाईं ओर से एकांतर चिह्न लगाएँ: +1 − 8 + 2 − A + 4 − 5 = −6 − A ⇒ A = 5।',
    common_mistakes_en: 'Confusing left-to-right vs right-to-left alternating sum signs only flips overall sign and still works, but adding adjacent pairs fails.', common_mistakes_hi: 'एकांतर अंकों के बजाय लगातार अंकों को जोड़ देना।',
  });

  // Q3 (medium): LCM & HCF relation: HCF = 18, ratio of two numbers 3:5 => numbers 54 and 90, LCM = 18*3*5 = 270
  push({
    seq: 3, topic: 'number_system', subtopic: 'hcf_lcm', difficulty: 'medium',
    question_en: 'Two positive integers are in the ratio 3 : 5 and their HCF is 18. What is their LCM?',
    question_hi: 'दो धनात्मक पूर्णांक 3 : 5 के अनुपात में हैं और उनका म.स.प. (HCF) 18 है। उनका ल.स.प. (LCM) क्या होगा?',
    correctEn: String(18 * 3 * 5), correctHi: String(18 * 3 * 5),
    distractorsEn: ['180', '240', '360'], distractorsHi: ['180', '240', '360'],
    explanation_en: 'Numbers are 18 × 3 = 54 and 18 × 5 = 90. Since 3 and 5 are coprime, LCM = HCF × 3 × 5 = 18 × 15 = 270.',
    explanation_hi: 'संख्याएँ 18 × 3 = 54 और 18 × 5 = 90 हैं। चूँकि 3 और 5 सह-अभाज्य हैं, ल.स.प. = 18 × 3 × 5 = 270।',
    formula_en: 'For coprime ratio a:b with HCF h, LCM = h × a × b', formula_hi: 'सह-अभाज्य अनुपात a:b और HCF h के लिए, LCM = h × a × b',
    shortcut_en: 'Directly compute 18 × 3 × 5 = 270.', shortcut_hi: 'सीधे 18 × 3 × 5 = 270 निकालें।',
    common_mistakes_en: 'Multiplying 54 × 90 without dividing by HCF 18 gives 4860.', common_mistakes_hi: 'दोनों संख्याओं के गुणनफल को HCF से भाग न देना।',
  });

  // Q4 (hard): Number of trailing zeros in 125! -> floor(125/5)+floor(125/25)+floor(125/125) = 25 + 5 + 1 = 31
  push({
    seq: 4, topic: 'number_system', subtopic: 'factorials', difficulty: 'hard',
    question_en: 'How many consecutive trailing zeros are there at the end of 125! (125 factorial)?',
    question_hi: '125! (125 फैक्टोरियल) के अंत में लगातार कितने शून्य होंगे?',
    correctEn: String(25 + 5 + 1), correctHi: String(25 + 5 + 1),
    distractorsEn: ['25', '30', '32'], distractorsHi: ['25', '30', '32'],
    explanation_en: 'Highest power of 5 dividing 125! is ⌊125/5⌋ + ⌊125/25⌋ + ⌊125/125⌋ = 25 + 5 + 1 = 31. Since powers of 2 far exceed 31, there are 31 trailing zeros.',
    explanation_hi: '125! में 5 की अधिकतम घात = ⌊125/5⌋ + ⌊125/25⌋ + ⌊125/125⌋ = 25 + 5 + 1 = 31। चूँकि 2 की घात 31 से अधिक है, अंत में 31 शून्य होंगे।',
    formula_en: 'Exponent of prime p in n! = Σ ⌊n / p^k⌋ for k ≥ 1', formula_hi: 'n! में अभाज्य p की घात = Σ ⌊n / p^k⌋',
    shortcut_en: 'Divide successively by 5: 125 ÷ 5 = 25; 25 ÷ 5 = 5; 5 ÷ 5 = 1 ⇒ Sum = 31.', shortcut_hi: '5 से लगातार भाग दें: 25 + 5 + 1 = 31।',
    common_mistakes_en: 'Stopping at ⌊125/5⌋ + ⌊125/25⌋ = 30 and forgetting 5³ = 125.', common_mistakes_hi: '125/125 = 1 को जोड़ना भूलकर उत्तर 30 लिखना।',
  });

  // Q5 (medium): Unit digit of (234)^95 + (748)^62 => 4^odd = 4, 8^(62%4=2) = 8^2 = 64 -> 4; sum 4 + 4 = 8
  push({
    seq: 5, topic: 'number_system', subtopic: 'unit_digit', difficulty: 'medium',
    question_en: 'Find the units digit of the expression (234^95 + 748^62).',
    question_hi: 'व्यंजक (234^95 + 748^62) का इकाई अंक ज्ञात कीजिए।',
    correctEn: '8', correctHi: '8',
    distractorsEn: ['2', '4', '6'], distractorsHi: ['2', '4', '6'],
    explanation_en: '4 raised to any odd power ends in 4, so 234^95 ends in 4. For 8^n, cycle length is 4 (8, 4, 2, 6); 62 = 4×15 + 2 ⇒ 8^2 = 64 ends in 4. Adding units digits: 4 + 4 = 8.',
    explanation_hi: '4 की किसी भी विषम घात का इकाई अंक 4 होता है। 8 की चक्रीयता 4 है (62 ÷ 4 का शेष 2), अतः 8^2 = 64 का इकाई अंक 4 है। कुल इकाई अंक = 4 + 4 = 8।',
    formula_en: 'Unit digit cyclicity of 8 is 4; parity cycle of 4 is 2 (odd→4, even→6).', formula_hi: '8 की चक्रीयता 4 तथा 4 की सम-विषम चक्रीयता 2 होती है।',
    shortcut_en: '4^odd → 4; 8^(remainder 2) → 4; 4 + 4 = 8.', shortcut_hi: '4^विषम → 4; 8^2 → 4; 4 + 4 = 8।',
    common_mistakes_en: 'Using exponent mod 4 for 8 gives 0 when divisible by 4 (taking 8^0=1 instead of 8^4=6), or mixing multiplication with addition.', common_mistakes_hi: 'योग के स्थान पर इकाई अंकों का गुणा (4×4=6) कर देना।',
  });
}

// 6..9: Simplification (4)
{
  // Q6 (easy): BODMAS with fractions & nested bracket: 48 ÷ [12 - 2 × (7 - 3)] = 48 ÷ [12 - 8] = 12
  push({
    seq: 6, topic: 'simplification', subtopic: 'bodmas', difficulty: 'easy',
    question_en: 'Evaluate: 48 ÷ [12 − 2 × (7 − 3)] + 5 × 2',
    question_hi: 'मान ज्ञात कीजिए: 48 ÷ [12 − 2 × (7 − 3)] + 5 × 2',
    correctEn: String(48 / (12 - 2 * (7 - 3)) + 5 * 2), correctHi: String(48 / (12 - 2 * (7 - 3)) + 5 * 2),
    distractorsEn: ['16', '18', '24'], distractorsHi: ['16', '18', '24'],
    explanation_en: 'Inner parentheses: 7 − 3 = 4. Bracket: 12 − 2 × 4 = 12 − 8 = 4. Division & multiplication next: 48 ÷ 4 = 12 and 5 × 2 = 10. Sum: 12 + 10 = 22.',
    explanation_hi: 'कोष्ठक से शुरू करें: 7 − 3 = 4 ⇒ 12 − 2 × 4 = 4 ⇒ 48 ÷ 4 = 12। अंत में 12 + (5 × 2) = 12 + 10 = 22।',
    formula_en: 'Follow VBODMAS: Brackets → Orders → Division/Multiplication → Addition/Subtraction', formula_hi: 'VBODMAS नियम का क्रमशः पालन करें।',
    shortcut_en: '12 − 8 = 4; 48/4 + 10 = 22.', shortcut_hi: '48/4 + 10 = 22।',
    common_mistakes_en: 'Subtracting 12 − 2 = 10 before multiplying by (7 − 3) yields wrong result.', common_mistakes_hi: 'गुणा से पहले 12 − 2 = 10 घटा देना।',
  });

  // Q7 (medium): Algebraic identity simplification: (0.85^3 - 0.35^3) / (0.85^2 + 0.85*0.35 + 0.35^2) = 0.85 - 0.35 = 0.50
  push({
    seq: 7, topic: 'simplification', subtopic: 'identities', difficulty: 'medium',
    question_en: 'Simplify: (0.85³ − 0.35³) ÷ (0.85² + 0.85 × 0.35 + 0.35²)',
    question_hi: 'सरल कीजिए: (0.85³ − 0.35³) ÷ (0.85² + 0.85 × 0.35 + 0.35²)',
    correctEn: '0.5', correctHi: '0.5',
    distractorsEn: ['1.2', '0.25', '0.6'], distractorsHi: ['1.2', '0.25', '0.6'],
    explanation_en: 'Using a³ − b³ = (a − b)(a² + ab + b²), the numerator cancels completely with the denominator leaving simply a − b = 0.85 − 0.35 = 0.5.',
    explanation_hi: 'सर्वसमिका a³ − b³ = (a − b)(a² + ab + b²) से हर और (a² + ab + b²) कट जाते हैं, शेष a − b = 0.85 − 0.35 = 0.5 बचता है।',
    formula_en: '(a³ − b³) / (a² + ab + b²) = a − b', formula_hi: '(a³ − b³) / (a² + ab + b²) = a − b',
    shortcut_en: 'Recognize the identity directly ⇒ 0.85 − 0.35 = 0.5.', shortcut_hi: 'सीधे 0.85 − 0.35 = 0.5 घटाएँ।',
    common_mistakes_en: 'Adding 0.85 + 0.35 = 1.2 (which holds for a³ + b³).', common_mistakes_hi: 'घटाने के स्थान पर जोड़ (a + b = 1.2) कर देना।',
  });

  // Q8 (medium): Nested surd rationalization: sqrt(19 + 8*sqrt(3)) = sqrt((4 + sqrt(3))^2) = 4 + sqrt(3)
  // Wait let's ask: If sqrt(19 + 8*sqrt(3)) = a + b*sqrt(3) with rational a,b>0, find a + b = 4 + 1 = 5!
  push({
    seq: 8, topic: 'simplification', subtopic: 'surds_indices', difficulty: 'hard',
    question_en: 'If √(19 + 8√3) = a + b√3 where a and b are positive integers, what is the value of (a + b)?',
    question_hi: 'यदि √(19 + 8√3) = a + b√3 है, जहाँ a और b धनात्मक पूर्णांक हैं, तो (a + b) का मान क्या है?',
    correctEn: '5', correctHi: '5',
    distractorsEn: ['4', '6', '7'], distractorsHi: ['4', '6', '7'],
    explanation_en: 'Write 8√3 as 2 × 4√3 = 2ab with a = 4, b = √3. Check a² + b² = 4² + (√3)² = 16 + 3 = 19. Thus √(19 + 8√3) = 4 + 1√3, so a = 4, b = 1, and a + b = 5.',
    explanation_hi: '8√3 = 2 × 4 × √3 लिखें। जाँच करें: 4² + (√3)² = 16 + 3 = 19। अतः √(19 + 8√3) = 4 + √3, जिससे a = 4, b = 1 और a + b = 5।',
    formula_en: '√(x + 2√y) = √m + √n where m + n = x and mn = y', formula_hi: '√(x + 2√y) = √m + √n जहाँ m + n = x और mn = y',
    shortcut_en: 'Split 8√3 into 2 × 4√3; 16 + 3 = 19 confirms a = 4, b = 1.', shortcut_hi: '8√3 = 2 × 4 × √3 से तुरंत a=4, b=1 प्राप्त होता है।',
    common_mistakes_en: 'Forgetting the 2 in 2ab when matching 8√3.', common_mistakes_hi: '2ab में 2 को अलग किए बिना गुणनखंड करना।',
  });

  // Q9 (medium): Recurring decimal sum: 0.36 bar + 0.45 bar - 0.12 bar = (36 + 45 - 12)/99 = 69/99 = 23/33
  push({
    seq: 9, topic: 'simplification', subtopic: 'recurring_decimals', difficulty: 'medium',
    question_en: 'Express the value of 0.36̅ + 0.45̅ − 0.12̅ (each having both decimal digits repeating) as a reduced fraction.',
    question_hi: '0.36̅ + 0.45̅ − 0.12̅ (जहाँ प्रत्येक के दोनों दशमलव अंक आवर्ती हैं) का सरलतम भिन्न रूप क्या होगा?',
    correctEn: '23/33', correctHi: '23/33',
    distractorsEn: ['69/90', '23/30', '7/11'], distractorsHi: ['69/90', '23/30', '7/11'],
    explanation_en: '0.36̅ = 36/99, 0.45̅ = 45/99, 0.12̅ = 12/99. Sum = (36 + 45 − 12)/99 = 69/99 = 23/33 after dividing numerator and denominator by 3.',
    explanation_hi: '0.36̅ = 36/99, 0.45̅ = 45/99, 0.12̅ = 12/99। मान = (36 + 45 − 12)/99 = 69/99 = 23/33।',
    formula_en: 'Pure two-digit repeating decimal 0.ab̅ = ab / 99', formula_hi: 'शुद्ध दो-अंकीय आवर्ती दशमलव 0.ab̅ = ab / 99',
    shortcut_en: 'Operate directly on numerators over 99: (36 + 45 − 12)/99 = 69/99 = 23/33.', shortcut_hi: 'सीधे (36 + 45 − 12)/99 = 69/99 = 23/33 निकालें।',
    common_mistakes_en: 'Dividing by 90 or 100 instead of 99.', common_mistakes_hi: 'हर में 99 के स्थान पर 90 या 100 रखना।',
  });
}

// 10..13: Percentage (4)
{
  // Q10 (easy): Election two candidates: loser 42%, winner 58%, diff 16% = 3840 => valid = 24000
  const validVotes = 3840 / 0.16;
  push({
    seq: 10, topic: 'percentage', subtopic: 'election_votes', difficulty: 'easy',
    question_en: 'In an election between two candidates where all polled votes were valid, the defeated candidate got 42% of the votes and lost by 3,840 votes. How many total votes were polled?',
    question_hi: 'दो उम्मीदवारों के बीच एक चुनाव में सभी मत वैध थे। पराजित उम्मीदवार को 42% मत मिले और वह 3,840 मतों से हार गया। कुल कितने मत पड़े?',
    correctEn: validVotes.toLocaleString('en-IN'), correctHi: validVotes.toLocaleString('en-IN'),
    distractorsEn: ['19,200', '21,600', '28,000'], distractorsHi: ['19,200', '21,600', '28,000'],
    explanation_en: 'Winner share = 100% − 42% = 58%. Margin = 58% − 42% = 16%. Thus 16% of total = 3,840 ⇒ Total votes = 3,840 × 100 / 16 = 24,000.',
    explanation_hi: 'विजेता को 100% − 42% = 58% मत मिले। अंतर = 58% − 42% = 16%। 16% = 3,840 ⇒ कुल मत = 3,840 × 100 / 16 = 24,000।',
    formula_en: 'Margin % = 100% − 2 × (Loser %)', formula_hi: 'जीत-हार का अंतर % = विजेता % − पराजित %',
    shortcut_en: '16% → 3,840 ⇒ 1% = 240 ⇒ 100% = 24,000.', shortcut_hi: '16% = 3,840 ⇒ 1% = 240 ⇒ 100% = 24,000।',
    common_mistakes_en: 'Dividing 3,840 by 42% instead of the difference 16%.', common_mistakes_hi: 'अंतर 16% के बजाय सीधे 42% से भाग दे देना।',
  });

  // Q11 (medium): Sugar price rises 25%, consumption cut to keep expense 10% higher? Wait: Expense 1.10 / Price 1.25 = 0.88 => 12% decrease!
  push({
    seq: 11, topic: 'percentage', subtopic: 'price_consumption', difficulty: 'medium',
    question_en: 'When the price of cooking oil increases by 25%, by what percentage must a household reduce its consumption so that monthly expenditure rises by at most 10%?',
    question_hi: 'खाना पकाने के तेल की कीमत में 25% वृद्धि होने पर एक परिवार को अपनी खपत कितने प्रतिशत कम करनी चाहिए ताकि मासिक खर्च केवल 10% बढ़े?',
    correctEn: '12%', correctHi: '12%',
    distractorsEn: ['15%', '10%', '13.6%'], distractorsHi: ['15%', '10%', '13.6%'],
    explanation_en: 'New price = 125% = 5/4; target expenditure = 110%. Required consumption ratio = 110 / 125 = 0.88 = 88% of original ⇒ reduction = 100% − 88% = 12%.',
    explanation_hi: 'नया मूल्य = 125 तथा वांछित व्यय = 110। नई खपत = 110 / 125 = 88% ⇒ खपत में कमी = 100% − 88% = 12%।',
    formula_en: 'Consumption reduction % = [(Price% − Expenditure%) / Price%] × 100', formula_hi: 'खपत में कमी % = [(मूल्य% − व्यय%) / मूल्य%] × 100',
    shortcut_en: '(125 − 110) / 125 = 15/125 = 12%.', shortcut_hi: '(125 − 110)/125 = 15/125 = 12%।',
    common_mistakes_en: 'Subtracting 25% − 10% = 15% without dividing by new price 125.', common_mistakes_hi: '25% − 10% = 15% सीधे घटाकर 125 से भाग न देना।',
  });

  // Q12 (medium): Venn diagram: 68% passed Physics, 57% passed Chemistry, 15% failed both => passed >=1 = 85% => passed both = 68+57-85 = 40%. If 160 passed both, total = 400
  push({
    seq: 12, topic: 'percentage', subtopic: 'venn_percentage', difficulty: 'medium',
    question_en: 'In an exam, 68% students passed in Physics, 57% passed in Chemistry, and 15% failed in both subjects. If 160 students passed in both subjects, find the total number of examinees.',
    question_hi: 'एक परीक्षा में 68% छात्र भौतिकी में और 57% रसायन विज्ञान में उत्तीर्ण हुए, जबकि 15% दोनों विषयों में अनुत्तीर्ण रहे। यदि 160 छात्र दोनों में उत्तीर्ण हुए, तो कुल परीक्षार्थी कितने थे?',
    correctEn: '400', correctHi: '400',
    distractorsEn: ['320', '450', '500'], distractorsHi: ['320', '450', '500'],
    explanation_en: 'Passed in at least one subject = 100% − 15% = 85%. Using inclusion-exclusion, passed in both = 68% + 57% − 85% = 40%. Hence 40% = 160 ⇒ 100% = 400.',
    explanation_hi: 'कम से कम एक विषय में उत्तीर्ण = 100% − 15% = 85%। दोनों में उत्तीर्ण = 68% + 57% − 85% = 40%। अतः 40% = 160 ⇒ 100% = 400।',
    formula_en: 'n(A ∩ B) = n(A) + n(B) − (100% − failed_both%)', formula_hi: 'दोनों में उत्तीर्ण = A + B − (100% − दोनों में अनुत्तीर्ण)',
    shortcut_en: '68 + 57 − 85 = 40%; 160 / 0.40 = 400.', shortcut_hi: '68 + 57 − 85 = 40% ⇒ कुल = 400।',
    common_mistakes_en: 'Using 100% instead of 85% gives 25% for both.', common_mistakes_hi: 'दोनों में फेल 15% को 100% से न घटाना।',
  });

  // Q13 (hard): Fresh fruit has 80% water, dry fruit has 20% water. From 60 kg fresh fruit, dry fruit obtained = 60*0.20 / 0.80 = 15 kg
  push({
    seq: 13, topic: 'percentage', subtopic: 'pulp_consistency', difficulty: 'hard',
    question_en: 'Fresh watermelons contain 80% water by weight, whereas dried pulp slices retain 20% water. How many kilograms of dried fruit can be obtained from 60 kg of fresh watermelons?',
    question_hi: 'ताजे तरबूज में भार के अनुसार 80% पानी होता है, जबकि सूखे टुकड़ों में 20% पानी बचता है। 60 किग्रा ताजे तरबूज से कितने किलोग्राम सूखा फल प्राप्त होगा?',
    correctEn: '15 kg', correctHi: '15 किग्रा',
    distractorsEn: ['12 kg', '18 kg', '20 kg'], distractorsHi: ['12 किग्रा', '18 किग्रा', '20 किग्रा'],
    explanation_en: 'Non-water solid pulp in 60 kg fresh fruit = 20% of 60 kg = 12 kg. In dry fruit, solid pulp represents 100% − 20% = 80%. Therefore dry weight = 12 ÷ 0.80 = 15 kg.',
    explanation_hi: '60 किग्रा ताजे फल में ठोस गूदा = 60 का 20% = 12 किग्रा। सूखे फल में गूदा 80% (100% − 20%) होता है, अतः सूखे फल का वजन = 12 / 0.80 = 15 किग्रा।',
    formula_en: 'Fresh_solid% × Fresh_weight = Dry_solid% × Dry_weight', formula_hi: 'ताजा ठोस% × ताजा भार = सूखा ठोस% × सूखा भार',
    shortcut_en: 'Dry weight = 60 × (20/80) = 15 kg.', shortcut_hi: '60 × (20/80) = 15 किग्रा।',
    common_mistakes_en: 'Taking 20% of 60 kg directly (12 kg) ignores water still present in dry fruit.', common_mistakes_hi: 'केवल ठोस भाग 12 किग्रा को ही अंतिम उत्तर मान लेना।',
  });
}

// 14..17: Ratio & Proportion (4)
{
  // Q14 (medium): Income ratio 5:4, exp ratio 3:2, savings Rs 1600 each => 2 units = 1600 => 1 unit = 800 => incomes 4000, 3200; sum = 7200
  push({
    seq: 14, topic: 'ratio_proportion', subtopic: 'income_expenditure', difficulty: 'medium',
    question_en: 'The monthly incomes of Ravi and Sohan are in the ratio 5 : 4 and their expenditures are in the ratio 3 : 2. If each saves Rs. 1,600 per month, find the sum of their monthly incomes.',
    question_hi: 'रवि और सोहन की मासिक आय का अनुपात 5 : 4 है तथा उनके व्यय का अनुपात 3 : 2 है। यदि प्रत्येक प्रतिमाह ₹1,600 बचाता है, तो उनकी कुल मासिक आय ज्ञात कीजिए।',
    correctEn: 'Rs. 7,200', correctHi: '₹7,200',
    distractorsEn: ['Rs. 6,400', 'Rs. 8,100', 'Rs. 9,000'], distractorsHi: ['₹6,400', '₹8,100', '₹9,000'],
    explanation_en: 'Equal difference check: 5 − 3 = 2 and 4 − 2 = 2 units correspond to Rs. 1,600 saving. Hence 1 unit = Rs. 800. Combined income = (5 + 4) × 800 = 9 × 800 = Rs. 7,200.',
    explanation_hi: 'आय और व्यय के अनुपात का अंतर बराबर है (5 − 3 = 2 तथा 4 − 2 = 2 इकाई)। अतः 2 इकाई = ₹1,600 ⇒ 1 इकाई = ₹800। कुल आय = (5 + 4) × 800 = ₹7,200।',
    formula_en: 'When (I₁ − E₁) = (I₂ − E₂) in units, equal savings maps directly to unit gap.', formula_hi: 'जब अनुपातिक अंतर समान हो, बचत सीधे अंतर इकाई के बराबर होती है।',
    shortcut_en: '2 units = 1,600 ⇒ 9 units = 7,200.', shortcut_hi: '2 इकाई = 1,600 ⇒ 9 इकाई = 7,200।',
    common_mistakes_en: 'Answering Ravi’s income (Rs. 4,000) instead of their sum.', common_mistakes_hi: 'कुल योग के बजाय केवल एक व्यक्ति की आय निकालना।',
  });

  // Q15 (medium): Mean proportional vs third proportional: Mean prop of 9 & 25 is 15; third prop of 6 & 18 is 18^2/6 = 54. Ratio 15:54 = 5:18
  push({
    seq: 15, topic: 'ratio_proportion', subtopic: 'proportionality', difficulty: 'medium',
    question_en: 'What is the ratio of the mean proportional between 9 and 25 to the third proportional to 6 and 18?',
    question_hi: '9 और 25 के मध्य-समानुपाती (Mean Proportional) तथा 6 और 18 के तृतीय-समानुपाती का अनुपात क्या है?',
    correctEn: '5 : 18', correctHi: '5 : 18',
    distractorsEn: ['5 : 12', '3 : 10', '1 : 4'], distractorsHi: ['5 : 12', '3 : 10', '1 : 4'],
    explanation_en: 'Mean proportional between 9 and 25 = √(9 × 25) = 15. Third proportional to 6 and 18 = 18² / 6 = 324 / 6 = 54. Required ratio = 15 : 54 = 5 : 18.',
    explanation_hi: '9 व 25 का मध्यानुपाती = √(9 × 25) = 15। 6 व 18 का तृतीयानुपाती = 18² / 6 = 54। अभीष्ट अनुपात = 15 : 54 = 5 : 18।',
    formula_en: 'Mean proportional = √(ab); Third proportional = b² / a', formula_hi: 'मध्यानुपाती = √(ab); तृतीयानुपाती = b² / a',
    shortcut_en: '15 : 54 simplifies by dividing by 3 to 5 : 18.', shortcut_hi: '15 : 54 को 3 से विभाजित करने पर 5 : 18।',
    common_mistakes_en: 'Computing arithmetic mean (9+25)/2 = 17 instead of geometric mean.', common_mistakes_hi: 'मध्यानुपाती की जगह समांतर माध्य 17 निकालना।',
  });

  // Q16 (medium): Alloy mixture replacement: 40 L milk+water 3:1 -> 30L milk, 10L water. How much water added for 2:1 -> 30 / (10 + x) = 2/1 => x = 5 L
  push({
    seq: 16, topic: 'ratio_proportion', subtopic: 'mixtures', difficulty: 'medium',
    question_en: 'A 40-litre mixture of milk and water contains milk and water in the ratio 3 : 1. How many litres of water must be added to change the ratio to 2 : 1?',
    question_hi: 'दूध और पानी के 40 लीटर मिश्रण में दूध और पानी का अनुपात 3 : 1 है। अनुपात को 2 : 1 करने के लिए कितना लीटर पानी और मिलाया जाए?',
    correctEn: '5 litres', correctHi: '5 लीटर',
    distractorsEn: ['4 litres', '6 litres', '8 litres'], distractorsHi: ['4 लीटर', '6 लीटर', '8 लीटर'],
    explanation_en: 'Milk = 3/4 × 40 = 30 L; Water = 10 L. Milk remains 30 L. For new ratio 2 : 1, water must be half of milk = 15 L. Extra water = 15 − 10 = 5 litres.',
    explanation_hi: 'दूध = 30 लीटर तथा पानी = 10 लीटर। दूध अपरिवर्तित (30 लीटर) रहता है। 2 : 1 अनुपात के लिए पानी दूध का आधा = 15 लीटर होना चाहिए, अतः 15 − 10 = 5 लीटर पानी मिलाना होगा।',
    formula_en: 'Keep the unchanged component equal in ratio: 3:1 = 6:2, target 2:1 = 6:3 ⇒ +1 unit.', formula_hi: 'अपरिवर्तित घटक को बराबर करें: 3:1 = 6:2 तथा 2:1 = 6:3 ⇒ +1 इकाई।',
    shortcut_en: 'Scale 2:1 to match milk=3 parts ⇒ 3:1.5; delta = 0.5 part = 5 L.', shortcut_hi: 'दूध 30 L ⇒ नया पानी 15 L ⇒ अंतर = 5 लीटर।',
    common_mistakes_en: 'Applying new ratio to final total volume instead of constant milk quantity.', common_mistakes_hi: 'नया अनुपात स्थिर दूध की मात्रा पर न लगाकर पुराने कुल 40 L पर लगाना।',
  });

  // Q17 (hard): Coin bag: Rs 1, 50p, 25p in ratio 3:4:8 totaling Rs 210 => value ratio 3 + 2 + 2 = 7 Rs/set => 30 sets => 25p coins = 8 * 30 = 240
  push({
    seq: 17, topic: 'ratio_proportion', subtopic: 'coin_problems', difficulty: 'hard',
    question_en: 'A bag contains coins of Rs. 1, 50 paise, and 25 paise in the ratio 3 : 4 : 8. If the total value in the bag is Rs. 210, how many 25-paise coins are there?',
    question_hi: 'एक थैले में ₹1, 50 पैसे और 25 पैसे के सिक्के 3 : 4 : 8 के अनुपात में हैं। यदि थैले में कुल धनराशि ₹210 है, तो 25 पैसे के कितने सिक्के हैं?',
    correctEn: '240', correctHi: '240',
    distractorsEn: ['120', '160', '320'], distractorsHi: ['120', '160', '320'],
    explanation_en: 'Value of one ratio set = (3 × 1) + (4 × 0.50) + (8 × 0.25) = 3 + 2 + 2 = Rs. 7. Number of sets = 210 ÷ 7 = 30. Number of 25-paise coins = 8 × 30 = 240.',
    explanation_hi: 'एक अनुपातिक समूह का मूल्य = (3 × ₹1) + (4 × ₹0.50) + (8 × ₹0.25) = ₹3 + ₹2 + ₹2 = ₹7। समूहों की संख्या = 210 ÷ 7 = 30। अतः 25 पैसे के सिक्के = 8 × 30 = 240।',
    formula_en: 'Total Value = k × Σ (coin_count_ratio × coin_denomination)', formula_hi: 'कुल मूल्य = k × Σ (सिक्कों का अनुपात × मूल्यवर्ग)',
    shortcut_en: 'Set worth = Rs. 7 ⇒ k = 210/7 = 30 ⇒ 8 × 30 = 240.', shortcut_hi: 'समूह मूल्य = ₹7 ⇒ k = 30 ⇒ 8 × 30 = 240।',
    common_mistakes_en: 'Dividing 210 directly by coin count sum (3+4+8 = 15) without converting denominations to rupees.', common_mistakes_hi: 'सिक्कों की संख्या के अनुपात (15) को सीधे ₹210 से भाग दे देना।',
  });
}

// 18..21: Profit & Loss (4)
{
  // Q18 (medium): Cost of 2 items equal total Rs 4800. Wait: Two articles SOLD for Rs 1200 each, one at 20% gain, one at 20% loss -> net loss = 4% -> SP=2400 -> CP = 2400/0.96 = 2500 -> loss = Rs 100
  push({
    seq: 18, topic: 'profit_loss', subtopic: 'equal_selling_price', difficulty: 'medium',
    question_en: 'A trader sells two watches at Rs. 1,200 each. On one he gains 20% and on the other he loses 20%. Find his overall net profit or loss.',
    question_hi: 'एक व्यापारी दो घड़ियाँ ₹1,200 प्रति घड़ी की दर से बेचता है। एक पर उसे 20% का लाभ और दूसरी पर 20% की हानि होती है। उसका कुल लाभ या हानि ज्ञात कीजिए।',
    correctEn: 'Loss of Rs. 100', correctHi: '₹100 की हानि',
    distractorsEn: ['No profit, no loss', 'Loss of Rs. 96', 'Profit of Rs. 100'], distractorsHi: ['न लाभ न हानि', '₹96 की हानि', '₹100 का लाभ'],
    explanation_en: 'CP₁ = 1200 / 1.2 = Rs. 1,000. CP₂ = 1200 / 0.8 = Rs. 1,500. Total CP = Rs. 2,500 vs Total SP = Rs. 2,400 ⇒ Net loss = Rs. 100 (or x²/100 = 4% loss on CP).',
    explanation_hi: 'CP₁ = 1200/1.2 = ₹1,000 व CP₂ = 1200/0.8 = ₹1,500। कुल क्रय मूल्य = ₹2,500 व कुल विक्रय मूल्य = ₹2,400 ⇒ कुल हानि = ₹100।',
    formula_en: 'When two items have equal SP with +x% and −x%, overall loss% = x²/100; Total Loss = Total SP / ((100/x)² − 1)', formula_hi: 'समान विक्रय मूल्य पर +x% और −x% हो तो सदैव x²/100 % की हानि होती है।',
    shortcut_en: 'Loss% = 20²/100 = 4% ⇒ Total SP = 96% = 2400 ⇒ 1% = 25 ⇒ 4% loss = Rs. 100.', shortcut_hi: '4% हानि ⇒ 96% = 2400 ⇒ 4% = ₹100।',
    common_mistakes_en: 'Assuming +20% and −20% cancel out to zero profit/loss, or taking 4% of Rs. 2,400 = Rs. 96.', common_mistakes_hi: '₹2,400 पर सीधे 4% निकालकर ₹96 उत्तर चुन लेना।',
  });

  // Q19 (medium): Marked price above CP & discount: Trader marks goods 40% above CP and gives 25% discount. Profit % = 40 - 25 - (40*25)/100 = 5%
  push({
    seq: 19, topic: 'profit_loss', subtopic: 'markup_discount', difficulty: 'medium',
    question_en: 'A merchant marks his goods 40% above cost price and allows a 25% discount on the marked price. What is his net profit percentage?',
    question_hi: 'एक दुकानदार अपने माल का अंकित मूल्य क्रय मूल्य से 40% अधिक रखता है और अंकित मूल्य पर 25% की छूट देता है। उसका शुद्ध लाभ प्रतिशत क्या है?',
    correctEn: '5% profit', correctHi: '5% लाभ',
    distractorsEn: ['15% profit', '10% profit', '5% loss'], distractorsHi: ['15% लाभ', '10% लाभ', '5% हानि'],
    explanation_en: 'Let CP = 100 ⇒ MP = 140. After 25% discount, SP = 140 × 0.75 = 105. Profit = 105 − 100 = 5%.',
    explanation_hi: 'माना CP = 100 ⇒ MP = 140। 25% छूट के बाद SP = 140 × 0.75 = 105। अतः लाभ = 105 − 100 = 5%।',
    formula_en: 'Profit% = m − d − (m × d)/100', formula_hi: 'लाभ% = m − d − (m × d)/100',
    shortcut_en: '40 − 25 − (40 × 25)/100 = 15 − 10 = 5%.', shortcut_hi: '40 − 25 − 10 = 5%।',
    common_mistakes_en: 'Subtracting discount 25% directly from 40% to get 15%.', common_mistakes_hi: 'छूट 25% को सीधे क्रय मूल्य पर मानकर 40 − 25 = 15% उत्तर देना।',
  });

  // Q20 (hard): Dishonest shopkeeper sells at CP using 800g weight instead of 1 kg, and wait: buys at 10% extra weight / marks up? Keep classic clear: Dishonest dealer sells goods at 8% loss on CP but uses 20% less weight (800g for 1kg) -> SP for 800g = 92; CP for 800g = 80 -> profit = 12/80 = 15%!
  push({
    seq: 20, topic: 'profit_loss', subtopic: 'dishonest_weights', difficulty: 'hard',
    question_en: 'A dishonest shopkeeper claims to sell pulses at an 8% loss on cost price, but secretly uses an 800 g weight instead of a 1 kg weight. Find his actual profit percentage.',
    question_hi: 'एक बेईमान दुकानदार दाल को क्रय मूल्य से 8% हानि पर बेचने का दावा करता है, परंतु 1 किग्रा के स्थान पर 800 ग्राम बाट का उपयोग करता है। उसका वास्तविक लाभ प्रतिशत ज्ञात कीजिए।',
    correctEn: '15%', correctHi: '15%',
    distractorsEn: ['12%', '18%', '20%'], distractorsHi: ['12%', '18%', '20%'],
    explanation_en: 'Suppose 1,000 g costs Rs. 1,000 (Re. 1/g). Actual goods given = 800 g, costing him Rs. 800. Selling price charged = 1,000 × 0.92 = Rs. 920. Profit = (920 − 800)/800 × 100 = 120/8 = 15%.',
    explanation_hi: 'माना 1000 ग्राम का क्रय मूल्य ₹1000 है। वह केवल 800 ग्राम देता है जिसका क्रय मूल्य = ₹800, जबकि वसूला गया विक्रय मूल्य = ₹920। लाभ = (120/800) × 100 = 15%।',
    formula_en: 'Actual profit% = [(Selling rate − Actual weight fraction) / Actual weight fraction] × 100', formula_hi: 'वास्तविक लाभ% = [(विक्रय दर − वास्तविक भार) / वास्तविक भार] × 100',
    shortcut_en: 'Cost = 800, Sale = 920 ⇒ Gain = 120/800 = 15%.', shortcut_hi: 'CP = 800, SP = 920 ⇒ लाभ = 15%।',
    common_mistakes_en: 'Taking denominator as 1000 (giving 12%) instead of actual 800g outlay.', common_mistakes_hi: 'हर में वास्तविक क्रय मूल्य 800 के स्थान पर 1000 रखना।',
  });

  // Q21 (medium): Successive discounts: Single equivalent discount of 20% and 15% = 20 + 15 - 3 = 32%
  push({
    seq: 21, topic: 'profit_loss', subtopic: 'successive_discount', difficulty: 'medium',
    question_en: 'Find the single equivalent discount for two successive discounts of 20% and 15%.',
    question_hi: '20% और 15% की दो क्रमिक छूटों के समतुल्य एकल छूट ज्ञात कीजिए।',
    correctEn: '32%', correctHi: '32%',
    distractorsEn: ['35%', '30%', '33%'], distractorsHi: ['35%', '30%', '33%'],
    explanation_en: 'Equivalent discount = d₁ + d₂ − (d₁ × d₂)/100 = 20 + 15 − (20 × 15)/100 = 35 − 3 = 32%.',
    explanation_hi: 'समतुल्य छूट = 20 + 15 − (20 × 15)/100 = 35 − 3 = 32%।',
    formula_en: 'D_eq = a + b − ab/100', formula_hi: 'समतुल्य छूट = a + b − ab/100',
    shortcut_en: '100 → 80 → 80 × 0.85 = 68 ⇒ discount = 32%.', shortcut_hi: '100 → 80 → 68 ⇒ छूट = 32%।',
    common_mistakes_en: 'Adding discounts directly as 20 + 15 = 35%.', common_mistakes_hi: 'दोनों छूटों को सीधे जोड़कर 35% लिखना।',
  });
}

// 22..25: Averages (4)
{
  // Q22 (medium): Average weight of 24 students is 45 kg. Teacher included, average rises by 1.5 kg => Teacher weight = 46.5 + 24*1.5 = 82.5 kg
  push({
    seq: 22, topic: 'averages', subtopic: 'group_inclusion', difficulty: 'medium',
    question_en: 'The average weight of 24 students in a class is 45 kg. When the teacher’s weight is included, the average weight increases by 1.5 kg. What is the teacher’s weight?',
    question_hi: 'एक कक्षा के 24 छात्रों का औसत भार 45 किग्रा है। शिक्षक के भार को शामिल करने पर औसत भार 1.5 किग्रा बढ़ जाता है। शिक्षक का भार ज्ञात कीजिए।',
    correctEn: '82.5 kg', correctHi: '82.5 किग्रा',
    distractorsEn: ['81 kg', '79.5 kg', '84 kg'], distractorsHi: ['81 किग्रा', '79.5 किग्रा', '84 किग्रा'],
    explanation_en: 'Total weight of 24 students = 24 × 45 = 1,080 kg. New total for 25 persons is 25 × 46.5 = 1,162.5 kg. Teacher weight = 1,162.5 − 1,080 = 82.5 kg.',
    explanation_hi: '24 छात्रों का कुल भार = 1,080 किग्रा। शिक्षक सहित 25 व्यक्तियों का भार = 25 × 46.5 = 1,162.5 किग्रा। शिक्षक का भार = 1,162.5 − 1,080 = 82.5 किग्रा।',
    formula_en: 'New member = New Avg + Old Count × Increase', formula_hi: 'नए सदस्य का मान = नया औसत + पुरानी संख्या × वृद्धि',
    shortcut_en: '46.5 + (24 × 1.5) = 46.5 + 36 = 82.5 kg.', shortcut_hi: '46.5 + 24 × 1.5 = 82.5 किग्रा।',
    common_mistakes_en: 'Multiplying old average 45 + 36 = 81 kg instead of new average 46.5 + 36.', common_mistakes_hi: 'नए औसत 46.5 के स्थान पर पुराने औसत 45 में 36 जोड़ देना।',
  });

  // Q23 (medium): Batting average: 11 innings some avg x. In 12th inning scores 90 runs and increases avg by 5 => 11x + 90 = 12(x+5) => x = 30, new avg = 35
  push({
    seq: 23, topic: 'averages', subtopic: 'cricket_batting', difficulty: 'medium',
    question_en: 'A cricketer had a certain average score across 11 innings. In his 12th inning he scored 90 runs, raising his average by 5 runs. What is his new average after the 12th inning?',
    question_hi: 'एक क्रिकेटर का 11 पारियों का एक निश्चित औसत था। 12वीं पारी में उसने 90 रन बनाए जिससे उसका औसत 5 रन बढ़ गया। 12वीं पारी के बाद उसका नया औसत क्या है?',
    correctEn: '35 runs', correctHi: '35 रन',
    distractorsEn: ['30 runs', '40 runs', '36 runs'], distractorsHi: ['30 रन', '40 रन', '36 रन'],
    explanation_en: 'Let old average be x. Total runs: 11x + 90 = 12(x + 5) ⇒ x = 30. New average = x + 5 = 35 runs.',
    explanation_hi: 'माना पुराना औसत x है। तो 11x + 90 = 12(x + 5) ⇒ x = 30। अतः नया औसत = 30 + 5 = 35 रन।',
    formula_en: 'New Avg = Latest Score − (Previous Count × Increase)', formula_hi: 'नया औसत = अंतिम पारी के रन − (पिछली पारियाँ × औसत वृद्धि)',
    shortcut_en: '90 − (11 × 5) = 90 − 55 = 35.', shortcut_hi: '90 − (11 × 5) = 35 रन।',
    common_mistakes_en: 'Reporting old average 30 instead of new average 35.', common_mistakes_hi: 'नए औसत 35 के बजाय पुराना औसत 30 चुन लेना।',
  });

  // Q24 (hard): Avg of 9 numbers is 50; avg of first 5 is 54, last 5 is 52 -> 5th number = 270 + 260 - 450 = 80
  push({
    seq: 24, topic: 'averages', subtopic: 'overlapping_averages', difficulty: 'hard',
    question_en: 'The average of 9 numbers is 50. If the average of the first five numbers is 54 and that of the last five numbers is 52, find the fifth number.',
    question_hi: '9 संख्याओं का औसत 50 है। यदि प्रथम पाँच संख्याओं का औसत 54 और अंतिम पाँच संख्याओं का औसत 52 है, तो पाँचवीं संख्या क्या होगी?',
    correctEn: '80', correctHi: '80',
    distractorsEn: ['70', '75', '85'], distractorsHi: ['70', '75', '85'],
    explanation_en: 'Sum of all 9 = 9 × 50 = 450. Sum of first 5 + Sum of last 5 = (5 × 54) + (5 × 52) = 270 + 260 = 530. Fifth number is counted twice, so 5th = 530 − 450 = 80.',
    explanation_hi: 'सभी 9 संख्याओं का योग = 450। प्रथम 5 + अंतिम 5 का योग = 270 + 260 = 530। पाँचवीं संख्या दो बार जुड़ी है, अतः पाँचवीं संख्या = 530 − 450 = 80।',
    formula_en: 'Overlapping term = Sum(first k) + Sum(last m) − Total Sum', formula_hi: 'उभयनिष्ठ पद = प्रथम समूह का योग + अंतिम समूह का योग − कुल योग',
    shortcut_en: 'Deviation from 50: 50 + 5×(+4) + 5×(+2) = 50 + 20 + 10 = 80.', shortcut_hi: '50 + 5×4 + 5×2 = 80।',
    common_mistakes_en: 'Subtracting 450 − 530 magnitude errors or dividing by 2.', common_mistakes_hi: 'प्राप्त अंतर को 2 से विभाजित कर देना।',
  });

  // Q25 (medium): Replacement of wrong observation: Mean of 40 obs = 65; 48 was misread as 84 (-36 net) -> true avg = 65 - 36/40 = 64.1
  push({
    seq: 25, topic: 'averages', subtopic: 'error_correction', difficulty: 'medium',
    question_en: 'The mean of 40 observations was recorded as 65. Later it was found that an observation 48 was misread as 84. Find the corrected mean.',
    question_hi: '40 प्रेक्षणों का माध्य 65 दर्ज किया गया। बाद में पता चला कि एक प्रेक्षण 48 को गलती से 84 पढ़ लिया गया था। सही माध्य ज्ञात कीजिए।',
    correctEn: '64.1', correctHi: '64.1',
    distractorsEn: ['65.9', '64.4', '63.8'], distractorsHi: ['65.9', '64.4', '63.8'],
    explanation_en: 'Extra value wrongly added = 84 − 48 = 36. Adjusting across 40 observations reduces mean by 36 / 40 = 0.9. Correct mean = 65 − 0.9 = 64.1.',
    explanation_hi: 'गलती से 84 − 48 = 36 अधिक जुड़ गया था। इसे 40 प्रेक्षणों से घटाने पर माध्य में 36/40 = 0.9 की कमी होगी। सही माध्य = 65 − 0.9 = 64.1।',
    formula_en: 'Corrected Mean = Old Mean + (True − Wrong) / N', formula_hi: 'सही माध्य = पुराना माध्य + (सही − गलत) / N',
    shortcut_en: '65 + (48 − 84)/40 = 65 − 0.9 = 64.1.', shortcut_hi: '65 − 36/40 = 64.1।',
    common_mistakes_en: 'Adding 0.9 to get 65.9 instead of subtracting.', common_mistakes_hi: 'घटाने के स्थान पर 0.9 जोड़कर 65.9 लिख देना।',
  });
}

// 26..29: Simple Interest (4)
{
  // Q26 (easy): Time to triple at 12.5% SI -> (n - 1) * 100 / R = 200 / 12.5 = 16 years
  push({
    seq: 26, topic: 'simple_interest', subtopic: 'doubling_tripling', difficulty: 'easy',
    question_en: 'In how many years will a sum of money triple itself at 12.5% per annum simple interest?',
    question_hi: '12.5% वार्षिक साधारण ब्याज की दर से कोई धनराशि कितने वर्षों में स्वयं की तिगुनी हो जाएगी?',
    correctEn: '16 years', correctHi: '16 वर्ष',
    distractorsEn: ['12 years', '20 years', '24 years'], distractorsHi: ['12 वर्ष', '20 वर्ष', '24 वर्ष'],
    explanation_en: 'To triple (A = 3P), total SI needed = 3P − P = 2P (i.e., 200% of principal). At 12.5% per year, T = 200 / 12.5 = 16 years.',
    explanation_hi: 'तिगुना होने पर ब्याज = 3P − P = 2P (अर्थात 200%)। अतः समय T = 200 / 12.5 = 16 वर्ष।',
    formula_en: 'Time = [(n − 1) × 100] / Rate', formula_hi: 'समय = [(n − 1) × 100] / दर',
    shortcut_en: '200 / 12.5 = 16 years.', shortcut_hi: '200 / 12.5 = 16 वर्ष।',
    common_mistakes_en: 'Using n = 3 in numerator (300 / 12.5 = 24) instead of (n − 1) = 2.', common_mistakes_hi: 'ब्याज के स्थान पर मिश्रधन 300% लेकर 24 वर्ष निकालना।',
  });

  // Q27 (medium): Principal amounts to Rs 9200 in 3 yrs and Rs 10400 in 5 yrs => 2 yr SI = 1200 -> 1 yr SI = 600 -> P = 9200 - 1800 = 7400
  push({
    seq: 27, topic: 'simple_interest', subtopic: 'amount_two_periods', difficulty: 'medium',
    question_en: 'A sum lent at simple interest amounts to Rs. 9,200 in 3 years and Rs. 10,400 in 5 years. Find the principal sum and annual interest rate.',
    question_hi: 'साधारण ब्याज पर उधार दी गई कोई धनराशि 3 वर्षों में ₹9,200 और 5 वर्षों में ₹10,400 हो जाती है। मूलधन और वार्षिक ब्याज दर ज्ञात कीजिए।',
    correctEn: 'Rs. 7,400 at 8.11% p.a.', correctHi: '₹7,400, 8.11% वार्षिक',
    // Wait let's pick clean integer rate! Say 1 yr SI = 750 -> 3 yr SI = 2250, P = 7500 => 750/7500 = 10% exact!
    // Check: P = 7500, R = 10% => 3 yr amt = 7500 + 2250 = 9750; 5 yr amt = 7500 + 3750 = 11250! Let's replace Q27 numbers cleanly!
    distractorsEn: ['Rs. 8,000 at 7.5% p.a.', 'Rs. 7,500 at 8% p.a.', 'Rs. 7,000 at 9% p.a.'],
    distractorsHi: ['₹8,000, 7.5% वार्षिक', '₹7,500, 8% वार्षिक', '₹7,000, 9% वार्षिक'],
    explanation_en: 'Update placeholder',
    explanation_hi: 'Update placeholder',
  });
  // Pop Q27 & push crisp integer-rate Q27
  items.pop();
  push({
    seq: 27, topic: 'simple_interest', subtopic: 'amount_two_periods', difficulty: 'medium',
    question_en: 'A sum lent at simple interest amounts to Rs. 9,750 in 3 years and Rs. 11,250 in 5 years. Find the principal and the annual rate of interest.',
    question_hi: 'साधारण ब्याज पर एक धनराशि 3 वर्षों में ₹9,750 तथा 5 वर्षों में ₹11,250 हो जाती है। मूलधन और वार्षिक ब्याज दर ज्ञात कीजिए।',
    correctEn: 'Rs. 7,500 at 10% p.a.', correctHi: '₹7,500, 10% वार्षिक',
    distractorsEn: ['Rs. 7,250 at 10% p.a.', 'Rs. 8,000 at 9% p.a.', 'Rs. 7,500 at 12% p.a.'],
    distractorsHi: ['₹7,250, 10% वार्षिक', '₹8,000, 9% वार्षिक', '₹7,500, 12% वार्षिक'],
    explanation_en: '2 years SI = 11,250 − 9,750 = Rs. 1,500 ⇒ 1 year SI = Rs. 750. Principal = 9,750 − 3(750) = 9,750 − 2,250 = Rs. 7,500. Rate = (750 / 7,500) × 100 = 10% p.a.',
    explanation_hi: '2 वर्षों का ब्याज = 11,250 − 9,750 = ₹1,500 ⇒ 1 वर्ष का ब्याज = ₹750। मूलधन = 9,750 − 2,250 = ₹7,500। दर = (750/7500) × 100 = 10%।',
    formula_en: 'SI per year = (A₂ − A₁) / (T₂ − T₁); Rate = (SI₁ / P) × 100', formula_hi: 'वार्षिक ब्याज = (A₂ − A₁)/(T₂ − T₁); दर = (ब्याज / P) × 100',
    shortcut_en: 'ΔA = 1500 for 2y ⇒ 750/y ⇒ P = 7500 ⇒ R = 10%.', shortcut_hi: '2 वर्ष का अंतर ₹1,500 ⇒ ₹750/वर्ष ⇒ P=7,500, R=10%।',
    common_mistakes_en: 'Taking interest over 5 years off Rs. 9,750.', common_mistakes_hi: '3 वर्ष के मिश्रधन से 5 वर्ष का ब्याज घटा देना।',
  });

  // Q28 (medium): Split sum Rs 10000 at 8% and 10% giving avg 9.2% overall -> alligation 0.8 : 1.2 = 2 : 3 => 8% part = 4000, 10% part = 6000
  push({
    seq: 28, topic: 'simple_interest', subtopic: 'split_principal', difficulty: 'medium',
    question_en: 'A person invests Rs. 10,000 across two schemes: part at 8% p.a. and the rest at 10% p.a. simple interest. If the average annual rate on the total is 9.2%, how much was invested at 10%?',
    question_hi: 'एक व्यक्ति ₹10,000 दो योजनाओं में निवेश करता है: एक भाग 8% वार्षिक और शेष 10% वार्षिक साधारण ब्याज पर। यदि कुल पर औसत वार्षिक दर 9.2% हो, तो 10% पर कितनी राशि लगाई गई?',
    correctEn: 'Rs. 6,000', correctHi: '₹6,000',
    distractorsEn: ['Rs. 4,000', 'Rs. 5,000', 'Rs. 7,000'], distractorsHi: ['₹4,000', '₹5,000', '₹7,000'],
    explanation_en: 'By alligation between 8% and 10% around mean 9.2%: Ratio = (10 − 9.2) : (9.2 − 8) = 0.8 : 1.2 = 2 : 3. Amount at 10% = (3/5) × 10,000 = Rs. 6,000.',
    explanation_hi: 'मिश्रण नियम से 8% और 10% के बीच औसत 9.2% का अनुपात = (10 − 9.2) : (9.2 − 8) = 0.8 : 1.2 = 2 : 3। 10% वाला भाग = (3/5) × 10,000 = ₹6,000।',
    formula_en: 'Ratio(P₁ : P₂) = (R₂ − R_avg) : (R_avg − R₁)', formula_hi: 'P₁ : P₂ = (R₂ − R_औसत) : (R_औसत − R₁)',
    shortcut_en: '0.8 : 1.2 = 2 : 3 ⇒ 10% share = 3/5 of 10,000 = Rs. 6,000.', shortcut_hi: '2 : 3 अनुपात ⇒ 10% भाग = ₹6,000।',
    common_mistakes_en: 'Swapping the alligation ratio components and choosing Rs. 4,000 (which is the 8% part).', common_mistakes_hi: 'अनुपात उल्टा पढ़कर 8% वाला भाग ₹4,000 चुन लेना।',
  });

  // Q29 (hard): Equal annual instalments under SI? Better standard: Rate equals time numerically, SI = (9/16) P -> R^2/100 = 9/16 -> R = 7.5%
  push({
    seq: 29, topic: 'simple_interest', subtopic: 'rate_time_equality', difficulty: 'hard',
    question_en: 'The simple interest on a sum of money is 9/16 of the principal, and the number of years equals the numerical rate percent per annum. Find the rate of interest.',
    question_hi: 'किसी धनराशि पर साधारण ब्याज मूलधन का 9/16 है तथा वर्षों की संख्या वार्षिक ब्याज दर के संख्यात्मक मान के बराबर है। ब्याज दर ज्ञात कीजिए।',
    correctEn: '7.5%', correctHi: '7.5%',
    distractorsEn: ['6.25%', '8%', '9%'], distractorsHi: ['6.25%', '8%', '9%'],
    explanation_en: 'SI = P × R × T / 100. Given T = R and SI = (9/16)P: R² / 100 = 9 / 16 ⇒ R = √(900 / 16) = 30 / 4 = 7.5%.',
    explanation_hi: 'T = R रखने पर R²/100 = 9/16 ⇒ R² = 900/16 ⇒ R = 30/4 = 7.5%।',
    formula_en: 'When T = R and SI/P = a/b, R = 10 × √(a/b)', formula_hi: 'जब T = R हो, R = 10 × √(SI / P)',
    shortcut_en: '10 × √(9/16) = 10 × 3/4 = 7.5%.', shortcut_hi: '10 × (3/4) = 7.5%।',
    common_mistakes_en: 'Forgetting to multiply √(9/16) by √100 = 10.', common_mistakes_hi: '100 का वर्गमूल 10 से गुणा करना भूल जाना।',
  });
}

// 30..33: Compound Interest (4)
{
  // Q30 (medium): CI - SI diff for 2 yrs: P = 15000, R = 8% -> diff = 15000 * (8/100)^2 = 15000 * 64 / 10000 = 96
  push({
    seq: 30, topic: 'compound_interest', subtopic: 'ci_si_difference', difficulty: 'medium',
    question_en: 'Find the difference between compound interest (compounded annually) and simple interest on Rs. 15,000 at 8% per annum for 2 years.',
    question_hi: '₹15,000 पर 8% वार्षिक दर से 2 वर्षों के चक्रवृद्धि ब्याज (वार्षिक संयोजित) और साधारण ब्याज का अंतर ज्ञात कीजिए।',
    correctEn: 'Rs. 96', correctHi: '₹96',
    distractorsEn: ['Rs. 84', 'Rs. 108', 'Rs. 120'], distractorsHi: ['₹84', '₹108', '₹120'],
    explanation_en: 'For 2 years, CI − SI = P × (R / 100)² = 15,000 × (8/100)² = 15,000 × 0.0064 = Rs. 96.',
    explanation_hi: '2 वर्षों के लिए CI − SI = P × (R/100)² = 15,000 × 64/10,000 = ₹96।',
    formula_en: 'CI − SI (2 years) = P × (R / 100)²', formula_hi: 'CI − SI (2 वर्ष) = P × (R / 100)²',
    shortcut_en: '1st yr SI = 1,200; 8% interest on 1,200 = Rs. 96.', shortcut_hi: 'पहले वर्ष का ब्याज ₹1,200; 1,200 का 8% = ₹96।',
    common_mistakes_en: 'Doubling Rs. 96 thinking it applies to both years.', common_mistakes_hi: '96 को दो से गुणा करके ₹192 लिख देना।',
  });

  // Q31 (medium): Semi-annual compounding: Rs 8000 at 10% p.a. compounded half-yearly for 1.5 years (3 periods at 5%) -> 8000*(21/20)^3 = 9261 -> CI = 1261
  push({
    seq: 31, topic: 'compound_interest', subtopic: 'half_yearly', difficulty: 'medium',
    question_en: 'What is the compound interest on Rs. 8,000 at 10% per annum for 1.5 years when interest is compounded half-yearly?',
    question_hi: '₹8,000 पर 10% वार्षिक दर से 1.5 वर्षों का चक्रवृद्धि ब्याज क्या होगा यदि ब्याज अर्धवार्षिक संयोजित हो?',
    correctEn: 'Rs. 1,261', correctHi: '₹1,261',
    distractorsEn: ['Rs. 1,200', 'Rs. 1,240', 'Rs. 1,320'], distractorsHi: ['₹1,200', '₹1,240', '₹1,320'],
    explanation_en: 'Half-yearly rate = 10% / 2 = 5%; periods n = 1.5 × 2 = 3. Amount = 8,000 × (21/20)³ = 8,000 × 9261/8000 = Rs. 9,261. CI = 9,261 − 8,000 = Rs. 1,261.',
    explanation_hi: 'अर्धवार्षिक दर = 5%, अवधि n = 3। मिश्रधन = 8,000 × (21/20)³ = ₹9,261। चक्रवृद्धि ब्याज = 9,261 − 8,000 = ₹1,261।',
    formula_en: 'Half-yearly CI: r = R/2, n = 2T; Amount = P(1 + r/100)^n', formula_hi: 'अर्धवार्षिक संयोजन में दर आधी और समय दुगुना किया जाता है।',
    shortcut_en: '8,000 = 20³ ⇒ Amount = 21³ = 9,261 ⇒ CI = 1,261.', shortcut_hi: '20³ → 21³ = 9,261 ⇒ CI = ₹1,261।',
    common_mistakes_en: 'Reporting total amount Rs. 9,261 instead of compound interest Rs. 1,261, or forgetting to halve rate to 5%.', common_mistakes_hi: 'ब्याज के स्थान पर कुल मिश्रधन ₹9,261 चुन लेना।',
  });

  // Q32 (hard): 3-year CI-SI difference: P = 10000, R = 10% -> diff = P*(r^2)*(3+r) = 10000 * 0.01 * 3.1 = 310
  // Let's reverse it: If CI - SI for 3 years at 10% p.a. is Rs. 620, find Principal! 620 / 0.031 = Rs 20,000!
  push({
    seq: 32, topic: 'compound_interest', subtopic: 'three_year_difference', difficulty: 'hard',
    question_en: 'If the difference between compound interest and simple interest on a sum at 10% per annum for 3 years is Rs. 620, find the principal sum.',
    question_hi: 'यदि किसी धनराशि पर 10% वार्षिक दर से 3 वर्षों के चक्रवृद्धि ब्याज और साधारण ब्याज का अंतर ₹620 है, तो मूलधन ज्ञात कीजिए।',
    correctEn: 'Rs. 20,000', correctHi: '₹20,000',
    distractorsEn: ['Rs. 18,000', 'Rs. 24,000', 'Rs. 25,000'], distractorsHi: ['₹18,000', '₹24,000', '₹25,000'],
    explanation_en: '3-year SI = 30% of P; 3-year CI at 10% = 33.1% of P. Difference = 3.1% of P = Rs. 620 ⇒ P = 620 × 100 / 3.1 = Rs. 20,000.',
    explanation_hi: '3 वर्ष का SI = 30% तथा CI = 33.1% होता है। अंतर = 3.1% = ₹620 ⇒ मूलधन P = 620 × 100 / 3.1 = ₹20,000।',
    formula_en: 'CI − SI (3 years) = P × (R/100)² × (3 + R/100)', formula_hi: 'CI − SI (3 वर्ष) = P × (R/100)² × (3 + R/100)',
    shortcut_en: 'At 10%, 3-yr CI − SI = 3.1%; 620 / 3.1% = 20,000.', shortcut_hi: '10% पर 3 वर्ष का अंतर = 3.1% = ₹620 ⇒ ₹20,000।',
    common_mistakes_en: 'Using the 2-year formula (1% difference) which gives Rs. 62,000.', common_mistakes_hi: '3 वर्ष के प्रश्न में 2 वर्ष वाला सूत्र (1%) लगा देना।',
  });

  // Q33 (hard): Growth factor under CI: doubles in 4 yrs -> becomes 16 times (2^4) in 4*4 = 16 years
  push({
    seq: 33, topic: 'compound_interest', subtopic: 'exponential_growth', difficulty: 'medium',
    question_en: 'A sum placed at compound interest doubles itself in 4 years. In how many years will it amount to 16 times itself at the same rate?',
    question_hi: 'चक्रवृद्धि ब्याज पर कोई धनराशि 4 वर्षों में दुगुनी हो जाती है। समान दर से यह कितने वर्षों में स्वयं की 16 गुनी हो जाएगी?',
    correctEn: '16 years', correctHi: '16 वर्ष',
    distractorsEn: ['12 years', '20 years', '32 years'], distractorsHi: ['12 वर्ष', '20 वर्ष', '32 वर्ष'],
    explanation_en: 'In compound interest, growth multiplies exponentially over equal intervals: ×2 in 4 yrs, ×4 (2²) in 8 yrs, ×8 (2³) in 12 yrs, and ×16 (2⁴) in 4 × 4 = 16 years.',
    explanation_hi: 'चक्रवृद्धि ब्याज में समान अंतराल में धन गुणोत्तर क्रम से बढ़ता है: 4 वर्ष में 2 गुनी ⇒ 16 = 2⁴ गुनी होने में 4 × 4 = 16 वर्ष लगेंगे।',
    formula_en: 'If amount becomes m times in t years, it becomes m^k times in k × t years.', formula_hi: 'यदि t वर्षों में m गुना हो तो k × t वर्षों में m^k गुना होगा।',
    shortcut_en: '16 = 2⁴ ⇒ time = 4 × 4 = 16 years.', shortcut_hi: '16 = 2⁴ ⇒ 4 × 4 = 16 वर्ष।',
    common_mistakes_en: 'Applying linear simple-interest logic: (16−1)×4 = 60 years or 4×8 = 32 years.', common_mistakes_hi: 'साधारण ब्याज की भाँति रैखिक गणना करना।',
  });
}

// 34..41: Time & Work (4) + Pipes & Cisterns (4) = 8 items (with topic 'time_work', subtopic noting pipes_cisterns for cisterns!)
{
  // Q34 (easy): A=12 days, B=18 days. A+B together = (12*18)/(12+18) = 216/30 = 7.2 days (7 1/5 days)
  push({
    seq: 34, topic: 'time_work', subtopic: 'combined_work', difficulty: 'medium',
    question_en: 'A can finish a piece of work in 12 days and B can finish the same work in 18 days. Working together, in how many days will they complete it?',
    question_hi: 'A किसी कार्य को 12 दिनों में और B उसी कार्य को 18 दिनों में पूरा कर सकता है। दोनों मिलकर कार्य कितने दिनों में पूरा करेंगे?',
    correctEn: '7.2 days', correctHi: '7.2 दिन',
    distractorsEn: ['6.5 days', '7.5 days', '8 days'], distractorsHi: ['6.5 दिन', '7.5 दिन', '8 दिन'],
    explanation_en: 'Let total work = LCM(12, 18) = 36 units. A’s rate = 3 units/day, B’s rate = 2 units/day. Combined rate = 5 units/day ⇒ Time = 36 / 5 = 7.2 days.',
    explanation_hi: 'कुल कार्य = LCM(12, 18) = 36 इकाई। A की क्षमता = 3, B की क्षमता = 2। संयुक्त क्षमता = 5 इकाई/दिन ⇒ समय = 36/5 = 7.2 दिन।',
    formula_en: 'Combined time = (a × b) / (a + b)', formula_hi: 'संयुक्त समय = (a × b) / (a + b)',
    shortcut_en: '(12 × 18) / (12 + 18) = 216 / 30 = 7.2 days.', shortcut_hi: '36 / 5 = 7.2 दिन।',
    common_mistakes_en: 'Taking the average (12+18)/2 = 15 days or adding fractions wrongly.', common_mistakes_hi: 'दोनों दिनों का औसत निकाल देना।',
  });

  // Q35 (medium): A=15d, B=20d. Work together 4 days, then A leaves. How many more days for B?
  // LCM = 60: A=4/d, B=3/d -> 4 days = 4*(4+3) = 28 -> rem = 32 -> B takes 32/3 = 10 2/3 days
  // Choose clean integer: A=12d, B=15d (LCM 60: A=5, B=4). Work 4 days = 4*9 = 36. Remaining 24 -> B takes 24/4 = 6 days!
  push({
    seq: 35, topic: 'time_work', subtopic: 'worker_leaving', difficulty: 'medium',
    question_en: 'A and B can complete a task individually in 12 days and 15 days respectively. Both start together, but A leaves after 4 days. In how many more days will B finish the remaining work?',
    question_hi: 'A और B किसी काम को क्रमशः 12 और 15 दिनों में कर सकते हैं। दोनों ने साथ काम शुरू किया, किंतु 4 दिनों बाद A चला गया। शेष कार्य B कितने अतिरिक्त दिनों में पूरा करेगा?',
    correctEn: '6 days', correctHi: '6 दिन',
    distractorsEn: ['4 days', '5 days', '8 days'], distractorsHi: ['4 दिन', '5 दिन', '8 दिन'],
    explanation_en: 'Total work = LCM(12, 15) = 60 units. A = 5 units/day, B = 4 units/day. In 4 days they complete 4 × (5 + 4) = 36 units. Remaining = 24 units; B alone needs 24 ÷ 4 = 6 days.',
    explanation_hi: 'कुल कार्य = 60 इकाई (A = 5, B = 4 प्रतिदिन)। 4 दिनों में कार्य = 4 × 9 = 36 इकाई। शेष = 24 इकाई, जिसे B 24 ÷ 4 = 6 दिनों में पूरा करेगा।',
    formula_en: 'Remaining Days = (Total Work − Combined × t) / Remaining Worker Rate', formula_hi: 'शेष दिन = (कुल कार्य − संयुक्त कार्य) / शेष व्यक्ति की क्षमता',
    shortcut_en: '60 − 36 = 24 units left for B(4/day) ⇒ 6 days.', shortcut_hi: '24 ÷ 4 = 6 दिन।',
    common_mistakes_en: 'Giving total project duration (10 days) instead of "how many more days".', common_mistakes_hi: 'शेष दिनों के बजाय कुल दिनों (4 + 6 = 10) को चुनना।',
  });

  // Q36 (hard): Alternate days: A=12, B=18 starting with A. LCM=36: A=3, B=2 -> 2 days cycle = 5 units -> 7 cycles (14 days) = 35 units -> Day 15 A needs 1 unit = 1/3 day -> 14 1/3 days
  push({
    seq: 36, topic: 'time_work', subtopic: 'alternate_days', difficulty: 'hard',
    question_en: 'A can complete a job in 12 days and B in 18 days. If they work on alternate days starting with A on Day 1, in how many days will the job finish?',
    question_hi: 'A किसी कार्य को 12 दिनों में और B 18 दिनों में कर सकता है। यदि वे पहले दिन A से शुरू करते हुए एकांतर दिनों में काम करें, तो कार्य कितने दिनों में पूरा होगा?',
    correctEn: '14⅓ days', correctHi: '14⅓ दिन',
    distractorsEn: ['14 days', '14½ days', '15 days'], distractorsHi: ['14 दिन', '14½ दिन', '15 दिन'],
    explanation_en: 'Total work = 36 units (A = 3/day, B = 2/day). In one 2-day cycle (A then B), work = 5 units. 7 cycles (14 days) yield 35 units. On Day 15, A does the last 1 unit in 1/3 day ⇒ 14⅓ days.',
    explanation_hi: 'कुल कार्य = 36 इकाई (A = 3, B = 2)। 2 दिन के चक्र में 5 इकाई कार्य होता है। 7 चक्रों (14 दिन) में 35 इकाई पूरी होगी; शेष 1 इकाई A द्वारा 1/3 दिन में होगी ⇒ 14⅓ दिन।',
    formula_en: 'Divide total work by 2-day cycle output without overshooting, then allocate remainder day-by-day.', formula_hi: '2 दिन के चक्र से पूर्ण चक्र निकालें और शेष कार्य अगले दिन के कर्ता से कराएँ।',
    shortcut_en: '7×2 = 14 days (35 units) + 1/3 day by A = 14⅓ days.', shortcut_hi: '14 दिन में 35 इकाई + A को 1/3 दिन = 14⅓ दिन।',
    common_mistakes_en: 'Computing 36/2.5 = 14.4 days (which wrongly assumes average rate applies on fractional last day).', common_mistakes_hi: 'औसत 2.5 मानकर 36/2.5 = 14.4 या 14½ दिन चुनना।',
  });

  // Q37 (hard): Men-days equivalence: 4 men or 6 women finish in 21 days -> (6 men + 12 women) = (9+12) = 21 women? Check: 6 women take 21 days; 6 men = 9 women, 9+12 = 21 women => time = 6*21 / 21 = 6 days!
  push({
    seq: 37, topic: 'time_work', subtopic: 'men_women_efficiency', difficulty: 'hard',
    question_en: '4 men or 6 women can complete a project in 21 days. Working together, in how many days can 6 men and 12 women finish the same project?',
    question_hi: '4 पुरुष या 6 महिलाएँ एक कार्य को 21 दिनों में पूरा कर सकते हैं। 6 पुरुष और 12 महिलाएँ मिलकर उसी कार्य को कितने दिनों में समाप्त करेंगे?',
    correctEn: '6 days', correctHi: '6 दिन',
    distractorsEn: ['5 days', '7 days', '8 days'], distractorsHi: ['5 दिन', '7 दिन', '8 दिन'],
    explanation_en: '4 men = 6 women ⇒ 2 men = 3 women ⇒ 6 men = 9 women. Hence (6 men + 12 women) = (9 + 12) = 21 women. Since 6 women finish in 21 days, 21 women take (6 × 21) / 21 = 6 days.',
    explanation_hi: '4 पुरुष = 6 महिलाएँ ⇒ 6 पुरुष = 9 महिलाएँ। अतः 6 पुरुष + 12 महिलाएँ = 21 महिलाएँ। चूँकि 6 महिलाएँ 21 दिन लेती हैं, 21 महिलाएँ (6×21)/21 = 6 दिन लेंगी।',
    formula_en: 'Convert all workers to single unit efficiency; Days = (Initial_Units × Days₁) / Target_Units', formula_hi: 'सभी को एक ही इकाई क्षमता में बदलें।',
    shortcut_en: '1 / (6/(4×21) + 12/(6×21)) = 21 / (1.5 + 2) = 6 days.', shortcut_hi: '21 / (6/4 + 12/6) = 21 / 3.5 = 6 दिन।',
    common_mistakes_en: 'Adding 4 + 6 = 10 workers wrongly without equalizing individual efficiencies.', common_mistakes_hi: 'क्षमता बदले बिना सीधे संख्याएँ जोड़ देना।',
  });

  // Q38..41: Pipes & Cisterns (4, under topic 'time_work', subtopic 'pipes_cisterns')
  // Q38 (medium): A fills 15h, B fills 20h, C empties 30h -> LCM=60 -> A=+4, B=+3, C=-2 -> net = +5/h -> 12 hours
  push({
    seq: 38, topic: 'time_work', subtopic: 'pipes_cisterns', difficulty: 'medium',
    question_en: 'Pipes A and B can fill a tank in 15 hours and 20 hours respectively, while outlet pipe C can empty the full tank in 30 hours. If all three pipes are opened together, how long will it take to fill the empty tank?',
    question_hi: 'पाइप A और B एक टंकी को क्रमशः 15 घंटे और 20 घंटे में भर सकते हैं, जबकि निकासी पाइप C भरी टंकी को 30 घंटे में खाली कर सकता है। तीनों को एक साथ खोलने पर टंकी कितने समय में भरेगी?',
    correctEn: '12 hours', correctHi: '12 घंटे',
    distractorsEn: ['10 hours', '14 hours', '15 hours'], distractorsHi: ['10 घंटे', '14 घंटे', '15 घंटे'],
    explanation_en: 'Tank capacity = LCM(15, 20, 30) = 60 units. A fills +4/hr, B fills +3/hr, C empties −2/hr. Net fill = 4 + 3 − 2 = +5 units/hr. Time = 60 ÷ 5 = 12 hours.',
    explanation_hi: 'टंकी की क्षमता = 60 इकाई (A = +4, B = +3, C = −2 प्रति घंटा)। शुद्ध भराव = 5 इकाई/घंटा ⇒ समय = 60 ÷ 5 = 12 घंटे।',
    formula_en: 'Net rate = 1/A + 1/B − 1/C', formula_hi: 'शुद्ध दर = 1/A + 1/B − 1/C',
    shortcut_en: '60 / (4 + 3 − 2) = 12 hours.', shortcut_hi: '60 / 5 = 12 घंटे।',
    common_mistakes_en: 'Adding C (+2) instead of subtracting (−2), which gives 60/9 hours.', common_mistakes_hi: 'निकासी पाइप को घटाने के बजाय जोड़ देना।',
  });

  // Q39 (medium): Pipe fills in 8h, due to leak takes 12h. Leak alone empties full tank in = (8*12)/(12-8) = 24 hours
  push({
    seq: 39, topic: 'time_work', subtopic: 'pipes_cisterns', difficulty: 'medium',
    question_en: 'An inlet tap can fill a cistern in 8 hours, but due to a leak at the bottom it takes 12 hours to fill. In how many hours will the leak empty a full cistern if the inlet is shut?',
    question_hi: 'एक भरने वाला नल टंकी को 8 घंटे में भरता है, किंतु तली में रिसाव के कारण टंकी भरने में 12 घंटे लगते हैं। रिसाव अकेले भरी टंकी को कितने घंटे में खाली कर देगा?',
    correctEn: '24 hours', correctHi: '24 घंटे',
    distractorsEn: ['16 hours', '20 hours', '32 hours'], distractorsHi: ['16 घंटे', '20 घंटे', '32 घंटे'],
    explanation_en: 'Capacity = LCM(8, 12) = 24 units. Tap fills +3/hr; Tap − Leak = +2/hr ⇒ Leak rate = 1 unit/hr. Time to empty 24 units = 24 hours.',
    explanation_hi: 'क्षमता = 24 इकाई। नल की दर = +3/घंटा, रिसाव सहित दर = +2/घंटा ⇒ रिसाव = 1 इकाई/घंटा। पूरा खाली करने का समय = 24 घंटे।',
    formula_en: 'Empty time = (t₁ × t₂) / (t₂ − t₁)', formula_hi: 'खाली करने का समय = (t₁ × t₂) / (t₂ − t₁)',
    shortcut_en: '(8 × 12) / (12 − 8) = 96 / 4 = 24 hours.', shortcut_hi: '96 / 4 = 24 घंटे।',
    common_mistakes_en: 'Subtracting 12 − 8 = 4 hours directly.', common_mistakes_hi: 'सीधे समय का अंतर 12 − 8 = 4 चुन लेना।',
  });

  // Q40 (hard): Two pipes A(20m), B(30m) opened together; after how many minutes should A be closed so tank fills in 18 mins?
  // LCM=60: A=3/m, B=2/m. B stays all 18 mins -> B fills 18*2 = 36 units -> A must fill 24 units -> A open for 24/3 = 8 minutes!
  push({
    seq: 40, topic: 'time_work', subtopic: 'pipes_cisterns', difficulty: 'hard',
    question_en: 'Pipes A and B can fill a reservoir in 20 minutes and 30 minutes respectively. Both are opened simultaneously, after how many minutes should pipe A be closed so that the reservoir gets filled completely in 18 minutes?',
    question_hi: 'पाइप A और B एक हौज़ को क्रमशः 20 व 30 मिनट में भर सकते हैं। दोनों एक साथ खोले जाते हैं; पाइप A को कितने मिनट बाद बंद किया जाए कि पूरा हौज़ 18 मिनट में भर जाए?',
    correctEn: '8 minutes', correctHi: '8 मिनट',
    distractorsEn: ['6 minutes', '9 minutes', '10 minutes'], distractorsHi: ['6 मिनट', '9 मिनट', '10 मिनट'],
    explanation_en: 'Capacity = 60 units (A = 3/min, B = 2/min). Pipe B runs all 18 minutes, filling 18 × 2 = 36 units. Remaining 60 − 36 = 24 units must come from A, taking 24 ÷ 3 = 8 minutes.',
    explanation_hi: 'क्षमता = 60 इकाई (A = 3, B = 2)। पाइप B पूरे 18 मिनट चलकर 36 इकाई भरता है। शेष 24 इकाई पाइप A से 24 ÷ 3 = 8 मिनट में भरेंगी।',
    formula_en: 't_A = (Capacity − Rate_B × Total_Time) / Rate_A', formula_hi: 'A का समय = (कुल क्षमता − B का कुल कार्य) / A की दर',
    shortcut_en: '60 − 36 = 24; 24 / 3 = 8 mins.', shortcut_hi: '(60 − 36)/3 = 8 मिनट।',
    common_mistakes_en: 'Computing A’s remaining time instead of how long A ran.', common_mistakes_hi: 'बंद रखने के समय 18 − 8 = 10 मिनट को उत्तर समझ लेना।',
  });

  // Q41 (medium): 3 taps equal rate vs diameter doubled: Pipe A fills in 24 min; Pipe B has double diameter (4x area/rate) -> B fills in 6 min -> Together 24/5 = 4.8 min!
  push({
    seq: 41, topic: 'time_work', subtopic: 'pipes_cisterns', difficulty: 'hard',
    question_en: 'A circular pipe P fills a drum in 24 minutes. Another pipe Q has twice the internal diameter of P (with equal flow velocity). Working together, in how many minutes will P and Q fill the drum?',
    question_hi: 'एक वृत्ताकार पाइप P किसी टंकी को 24 मिनट में भरता है। दूसरे पाइप Q का आंतरिक व्यास P से दुगुना है (समान प्रवाह वेग के साथ)। दोनों मिलकर टंकी को कितने मिनट में भरेंगे?',
    correctEn: '4.8 minutes', correctHi: '4.8 मिनट',
    distractorsEn: ['8 minutes', '6 minutes', '12 minutes'], distractorsHi: ['8 मिनट', '6 मिनट', '12 मिनट'],
    explanation_en: 'Cross-sectional area ∝ diameter². Since Q’s diameter is 2× P’s, Q’s flow rate = 4× P’s. Together rate = 1 + 4 = 5× P’s rate ⇒ Time = 24 ÷ 5 = 4.8 minutes.',
    explanation_hi: 'पाइप का अनुप्रस्थ क्षेत्रफल ∝ (व्यास)² होता है, अतः दुगुने व्यास वाले Q की क्षमता P से 4 गुनी है। संयुक्त क्षमता = 1 + 4 = 5 गुना ⇒ समय = 24 ÷ 5 = 4.8 मिनट।',
    formula_en: 'Flow rate ∝ (Diameter)²', formula_hi: 'प्रवाह दर ∝ (व्यास)²',
    shortcut_en: '24 / (1 + 2²) = 24 / 5 = 4.8 mins.', shortcut_hi: '24 / (1 + 4) = 4.8 मिनट।',
    common_mistakes_en: 'Assuming 2× diameter gives only 2× flow rate (24/3 = 8 minutes).', common_mistakes_hi: 'व्यास दुगुना होने पर प्रवाह क्षमता भी केवल 2 गुनी मान लेना (8 मिनट)।',
  });
}

// 42..46: Speed, Time & Distance (5)
{
  // Q42 (easy): Speed conversion & train crossing bridge: 240m train crosses 360m bridge at 72 km/h (20 m/s) -> (240+360)/20 = 30 sec
  push({
    seq: 42, topic: 'speed_distance', subtopic: 'trains_bridges', difficulty: 'easy',
    question_en: 'A 240 m long train running at 72 km/h crosses a 360 m long railway bridge in how many seconds?',
    question_hi: '72 किमी/घंटा की चाल से चल रही 240 मीटर लंबी रेलगाड़ी 360 मीटर लंबे पुल को कितने सेकंड में पार करेगी?',
    correctEn: '30 seconds', correctHi: '30 सेकंड',
    distractorsEn: ['18 seconds', '24 seconds', '36 seconds'], distractorsHi: ['18 सेकंड', '24 सेकंड', '36 सेकंड'],
    explanation_en: 'Speed = 72 × (5/18) = 20 m/s. Total distance covered = 240 + 360 = 600 m. Time = 600 ÷ 20 = 30 seconds.',
    explanation_hi: 'चाल = 72 × 5/18 = 20 मी/से। कुल दूरी = 240 + 360 = 600 मी। समय = 600 ÷ 20 = 30 सेकंड।',
    formula_en: 'Time = (L_train + L_bridge) / (Speed × 5/18)', formula_hi: 'समय = (ट्रेन लंबाई + पुल लंबाई) / चाल(मी/से)',
    shortcut_en: '600 / 20 = 30 seconds.', shortcut_hi: '600 / 20 = 30 सेकंड।',
    common_mistakes_en: 'Forgetting to add train length (360/20 = 18s) or wrong km/h conversion.', common_mistakes_hi: 'कुल दूरी में रेलगाड़ी की लंबाई न जोड़ना (18 सेकंड)।',
  });

  // Q43 (medium): Late vs early arrival formula: 40 km/h reaches 10m late; 50 km/h reaches 5m early -> D = (40*50 / 10) * (15/60) = 200 * 1/4 = 50 km
  push({
    seq: 43, topic: 'speed_distance', subtopic: 'late_early_distance', difficulty: 'medium',
    question_en: 'Driving at 40 km/h, a commuter reaches office 10 minutes late. Increasing speed to 50 km/h makes him reach 5 minutes early. Find the distance to his office.',
    question_hi: '40 किमी/घंटा की गति से चलने पर एक व्यक्ति कार्यालय 10 मिनट देरी से पहुँचता है। 50 किमी/घंटा की गति से वह 5 मिनट पहले पहुँचता है। कार्यालय की दूरी ज्ञात कीजिए।',
    correctEn: '50 km', correctHi: '50 किमी',
    distractorsEn: ['40 km', '45 km', '60 km'], distractorsHi: ['40 किमी', '45 किमी', '60 किमी'],
    explanation_en: 'Time difference = 10 + 5 = 15 minutes = 1/4 hour. Distance = [(40 × 50) / (50 − 40)] × (1/4) = (2000 / 10) × (1/4) = 50 km.',
    explanation_hi: 'समयांतर = 10 + 5 = 15 मिनट = 1/4 घंटा। दूरी = [(40 × 50) / (50 − 40)] × (1/4) = 200 × 1/4 = 50 किमी।',
    formula_en: 'Distance = [S₁S₂ / |S₁ − S₂|] × Δt (in hours)', formula_hi: 'दूरी = [S₁S₂ / |S₁ − S₂|] × समयांतर (घंटे में)',
    shortcut_en: '200 × 15/60 = 50 km.', shortcut_hi: '200 × (15/60) = 50 किमी।',
    common_mistakes_en: 'Subtracting 10 − 5 = 5 min instead of adding late + early = 15 min.', common_mistakes_hi: 'देरी और पहले के समय को जोड़ने के स्थान पर घटा देना (10 − 5 = 5 मिनट)।',
  });

  // Q44 (medium): Boats & streams: boat 12 km/h still water, stream 3 km/h -> 30 km downstream (30/15=2h) + 18 km upstream (18/9=2h) -> 4 hours
  push({
    seq: 44, topic: 'speed_distance', subtopic: 'boats_streams', difficulty: 'medium',
    question_en: 'The speed of a motorboat in still water is 12 km/h and the speed of the river current is 3 km/h. Find the total time taken by the boat to travel 30 km downstream and 18 km upstream.',
    question_hi: 'शांत जल में एक मोटरबोट की चाल 12 किमी/घंटा और धारा की चाल 3 किमी/घंटा है। धारा के अनुकूल 30 किमी तथा धारा के प्रतिकूल 18 किमी जाने में कुल कितना समय लगेगा?',
    correctEn: '4 hours', correctHi: '4 घंटे',
    distractorsEn: ['3.5 hours', '4.5 hours', '5 hours'], distractorsHi: ['3.5 घंटे', '4.5 घंटे', '5 घंटे'],
    explanation_en: 'Downstream speed = 12 + 3 = 15 km/h ⇒ time₁ = 30 / 15 = 2 hours. Upstream speed = 12 − 3 = 9 km/h ⇒ time₂ = 18 / 9 = 2 hours. Total time = 2 + 2 = 4 hours.',
    explanation_hi: 'अनुकूल चाल = 12 + 3 = 15 किमी/घंटा (समय = 30/15 = 2 घंटे)। प्रतिकूल चाल = 12 − 3 = 9 किमी/घंटा (समय = 18/9 = 2 घंटे)। कुल समय = 4 घंटे।',
    formula_en: 'Downstream = u + v; Upstream = u − v', formula_hi: 'अनुकूल चाल = u + v; प्रतिकूल चाल = u − v',
    shortcut_en: '30/15 + 18/9 = 2 + 2 = 4 hours.', shortcut_hi: '30/15 + 18/9 = 4 घंटे।',
    common_mistakes_en: 'Swapping upstream and downstream speeds or averaging speeds carelessly.', common_mistakes_hi: 'अनुकूल व प्रतिकूल चालों को आपस में बदल देना।',
  });

  // Q45 (hard): Relative speed police-thief chase: Thief at 400m ahead starts at 10 km/h, police chases at 12 km/h -> gap closes at 2 km/h = 2000m/60m -> time = 400/2000 hr = 1/5 hr = 12 min; distance covered by thief = 10 * 1/5 = 2 km
  push({
    seq: 45, topic: 'speed_distance', subtopic: 'relative_speed', difficulty: 'hard',
    question_en: 'A policeman spots a thief 400 metres ahead. Both begin running simultaneously: the thief at 10 km/h and the policeman at 12 km/h. How far will the thief have run before being caught?',
    question_hi: 'एक पुलिसकर्मी अपने से 400 मीटर आगे एक चोर को देखता है। दोनों एक साथ भागते हैं—चोर 10 किमी/घंटा तथा पुलिसकर्मी 12 किमी/घंटा की चाल से। पकड़े जाने से पहले चोर कितनी दूरी तय कर चुका होगा?',
    correctEn: '2 km', correctHi: '2 किमी',
    distractorsEn: ['1.6 km', '2.4 km', '2.5 km'], distractorsHi: ['1.6 किमी', '2.4 किमी', '2.5 किमी'],
    explanation_en: 'Relative speed = 12 − 10 = 2 km/h. Time to cover 0.4 km gap = 0.4 ÷ 2 = 0.2 hours. In 0.2 hours, thief runs 10 × 0.2 = 2 km.',
    explanation_hi: 'सापेक्ष चाल = 12 − 10 = 2 किमी/घंटा। 0.4 किमी का अंतर समाप्त करने में समय = 0.4 / 2 = 0.2 घंटे। इस दौरान चोर द्वारा तय दूरी = 10 × 0.2 = 2 किमी।',
    formula_en: 'Distance_thief = Gap × [v_thief / (v_police − v_thief)]', formula_hi: 'चोर की दूरी = प्रारंभिक अंतर × [चोर चाल / (पुलिस चाल − चोर चाल)]',
    shortcut_en: '0.4 × (10 / 2) = 2 km.', shortcut_hi: '0.4 × (10/2) = 2 किमी।',
    common_mistakes_en: 'Reporting policeman’s distance (2.4 km) instead of thief’s distance.', common_mistakes_hi: 'चोर के बजाय पुलिस द्वारा तय दूरी (2.4 किमी) निकाल देना।',
  });

  // Q46 (medium): Average speed over equal distance halves: 60 km/h first half, 40 km/h second half -> 2*60*40/(60+40) = 48 km/h
  push({
    seq: 46, topic: 'speed_distance', subtopic: 'average_speed', difficulty: 'medium',
    question_en: 'A car travels the first half of a journey at 60 km/h and returns the exact same distance at 40 km/h. What is the car’s average speed for the round trip?',
    question_hi: 'एक कार आधी यात्रा 60 किमी/घंटा की गति से और समान वापसी दूरी 40 किमी/घंटा की गति से तय करती है। पूरी यात्रा के लिए कार की औसत चाल क्या है?',
    correctEn: '48 km/h', correctHi: '48 किमी/घंटा',
    distractorsEn: ['50 km/h', '52 km/h', '46 km/h'], distractorsHi: ['50 किमी/घंटा', '52 किमी/घंटा', '46 किमी/घंटा'],
    explanation_en: 'Harmonic mean of equal distances: Avg speed = (2 × 60 × 40) / (60 + 40) = 4,800 / 100 = 48 km/h.',
    explanation_hi: 'समान दूरी के लिए औसत चाल = (2 × 60 × 40)/(60 + 40) = 4,800/100 = 48 किमी/घंटा।',
    formula_en: 'v_avg = 2xy / (x + y)', formula_hi: 'औसत चाल = 2xy / (x + y)',
    shortcut_en: '2 × 60 × 40 / 100 = 48 km/h.', shortcut_hi: '(2 × 60 × 40)/100 = 48 किमी/घंटा।',
    common_mistakes_en: 'Using arithmetic mean (60 + 40)/2 = 50 km/h.', common_mistakes_hi: 'समान दूरी पर सीधे समांतर माध्य 50 किमी/घंटा ले लेना।',
  });
}

// 47..50: Algebra Part 1 (4; remaining 4 Algebra in batch-002!)
{
  // Q47 (medium): x + 1/x = 5 => x^3 + 1/x^3 = 5^3 - 3*5 = 110
  push({
    seq: 47, topic: 'algebra', subtopic: 'reciprocal_identities', difficulty: 'medium',
    question_en: 'If x + (1/x) = 5, find the value of x³ + (1/x³).',
    question_hi: 'यदि x + (1/x) = 5 है, तो x³ + (1/x³) का मान ज्ञात कीजिए।',
    correctEn: String(5 ** 3 - 3 * 5), correctHi: String(5 ** 3 - 3 * 5),
    distractorsEn: ['125', '115', '140'], distractorsHi: ['125', '115', '140'],
    explanation_en: 'If x + 1/x = k, then x³ + 1/x³ = k³ − 3k = 5³ − 3(5) = 125 − 15 = 110.',
    explanation_hi: 'यदि x + 1/x = k हो, तो x³ + 1/x³ = k³ − 3k = 125 − 15 = 110।',
    formula_en: 'x³ + 1/x³ = (x + 1/x)³ − 3(x + 1/x)', formula_hi: 'x³ + 1/x³ = k³ − 3k',
    shortcut_en: '125 − 15 = 110.', shortcut_hi: '125 − 15 = 110।',
    common_mistakes_en: 'Adding +3k instead of −3k (giving 140), or returning k³ = 125.', common_mistakes_hi: '−3k के स्थान पर +3k जोड़ देना (140)।',
  });

  // Q48 (hard): (x - 3)^2 + (y + 4)^2 + (z - 5)^2 = 0 => x=3, y=-4, z=5 => 2x - y + z = 6 + 4 + 5 = 15
  push({
    seq: 48, topic: 'algebra', subtopic: 'sum_of_squares', difficulty: 'hard',
    question_en: 'If (x − 3)² + (y + 4)² + (z − 5)² = 0 for real numbers x, y, z, evaluate (2x − y + z).',
    question_hi: 'यदि वास्तविक संख्याओं x, y, z के लिए (x − 3)² + (y + 4)² + (z − 5)² = 0 है, तो (2x − y + z) का मान ज्ञात कीजिए।',
    correctEn: '15', correctHi: '15',
    distractorsEn: ['7', '11', '13'], distractorsHi: ['7', '11', '13'],
    explanation_en: 'Since squares of real numbers are non-negative, their sum is zero iff each term is 0: x = 3, y = −4, z = 5. Hence 2(3) − (−4) + 5 = 6 + 4 + 5 = 15.',
    explanation_hi: 'वास्तविक वर्गों का योग 0 तभी होगा जब प्रत्येक वर्ग 0 हो: x = 3, y = −4, z = 5। अतः 2(3) − (−4) + 5 = 6 + 4 + 5 = 15।',
    formula_en: 'A² + B² + C² = 0 ⇒ A = 0, B = 0, C = 0', formula_hi: 'A² + B² + C² = 0 ⇒ A = B = C = 0',
    shortcut_en: 'Plug x=3, y=−4, z=5 directly ⇒ 6 + 4 + 5 = 15.', shortcut_hi: 'x=3, y=−4, z=5 से मान = 15।',
    common_mistakes_en: 'Taking y = +4 instead of −4 gives 7.', common_mistakes_hi: '(y+4)=0 से y=+4 मान लेने पर 7 प्राप्त होता है।',
  });

  // Q49 (hard): Quadratic roots: roots of x^2 - 7x + 12 = 0? Too easy. Find k if roots of 2x^2 - kx + 8 = 0 are real and equal => k^2 = 64 -> |k| = 8. Even better: alpha^2 + beta^2 for x^2 - 6x + 4 = 0 => (6)^2 - 2(4) = 28!
  push({
    seq: 49, topic: 'algebra', subtopic: 'quadratic_roots', difficulty: 'hard',
    question_en: 'If α and β are the roots of x² − 6x + 4 = 0, find the value of (α² + β²).',
    question_hi: 'यदि α और β द्विघात समीकरण x² − 6x + 4 = 0 के मूल हैं, तो (α² + β²) का मान ज्ञात कीजिए।',
    correctEn: String(6 * 6 - 2 * 4), correctHi: String(6 * 6 - 2 * 4),
    distractorsEn: ['20', '32', '44'], distractorsHi: ['20', '32', '44'],
    explanation_en: 'Sum of roots α + β = 6 and product αβ = 4. Using identity α² + β² = (α + β)² − 2αβ = 6² − 2(4) = 36 − 8 = 28.',
    explanation_hi: 'मूलों का योग α + β = 6 व गुणनफल αβ = 4। अतः α² + β² = (α + β)² − 2αβ = 36 − 8 = 28।',
    formula_en: 'α² + β² = (α + β)² − 2αβ', formula_hi: 'α² + β² = (α + β)² − 2αβ',
    shortcut_en: '6² − 2(4) = 28.', shortcut_hi: '36 − 8 = 28।',
    common_mistakes_en: 'Setting α + β = −6 leads to same square here, but +2αβ instead of −2αβ yields 44.', common_mistakes_hi: '+2αβ जोड़ने पर गलत उत्तर 44 मिलता है।',
  });

  // Q50 (medium): Linear simultaneous equations: 3x + 2y = 26 and 5x - 2y = 14 => 8x = 40 -> x=5, y=5.5? Let's make integers! 3x + 2y = 27, 5x - 2y = 13 => 8x = 40 -> x = 5, 2y = 12 -> y = 6 => x^2 + y^2 = 25 + 36 = 61!
  push({
    seq: 50, topic: 'algebra', subtopic: 'linear_systems', difficulty: 'medium',
    question_en: 'If 3x + 2y = 27 and 5x − 2y = 13, find the value of (x² + y²).',
    question_hi: 'यदि 3x + 2y = 27 और 5x − 2y = 13 है, तो (x² + y²) का मान ज्ञात कीजिए।',
    correctEn: String(5 * 5 + 6 * 6), correctHi: String(5 * 5 + 6 * 6),
    distractorsEn: ['49', '55', '65'], distractorsHi: ['49', '55', '65'],
    explanation_en: 'Adding both equations eliminates 2y: 8x = 40 ⇒ x = 5. Substituting back: 3(5) + 2y = 27 ⇒ 2y = 12 ⇒ y = 6. Therefore x² + y² = 25 + 36 = 61.',
    explanation_hi: 'दोनों समीकरणों को जोड़ने पर 8x = 40 ⇒ x = 5। पहले समीकरण में रखने पर 15 + 2y = 27 ⇒ y = 6। अतः x² + y² = 25 + 36 = 61।',
    formula_en: 'Eliminate opposite coefficient terms via addition: (3x + 2y) + (5x − 2y) = 8x', formula_hi: 'विपरीत चिह्न वाले पदों को जोड़कर विलोपन करें।',
    shortcut_en: '8x = 40 ⇒ x = 5, y = 6 ⇒ 25 + 36 = 61.', shortcut_hi: 'x=5, y=6 ⇒ 25 + 36 = 61।',
    common_mistakes_en: 'Subtracting instead of adding equations cancels signs inconsistently.', common_mistakes_hi: 'घटाते समय चिह्न बदलने में गलती कर देना।',
  });
}

if (items.length !== 50) throw new Error(`Expected 50 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-001', subject: 'quant', count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-001.json:', items.length, diffCounts);
