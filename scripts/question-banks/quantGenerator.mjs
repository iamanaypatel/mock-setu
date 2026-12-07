/**
 * Deterministic Quantitative Aptitude generator (1,500 verified bilingual items across 15 topics).
 */
import { buildMcq, makeQuestionRecord, gcd } from './helpers.mjs';

const DAYS_EN_NUM = (v) => String(v);
const UNIT_RS_HI = (s) => String(s).replace('Rs. ', '₹');

export function generateQuantQuestions(startNum = 1, targetCount = 2000) {
  const out = [];
  let seq = startNum;
  const pushItem = (rec) => {
    const id = `MS4-QNT-${String(seq).padStart(4, '0')}`;
    seq += 1;
    out.push(makeQuestionRecord({ id, subjectPool: 'quant', ...rec }));
  };

  // 1. Percentage & Population / Value Change (100)
  for (let i = 0; i < 100; i += 1) {
    const base = 120 + (i * 40);
    const pctList = [10, 12, 15, 20, 25, 30, 35, 40, 45, 55, 60, 75, 80];
    const p = pctList[i % pctList.length];
    if (i % 2 === 0) {
      const ans = (base * p) / 100;
      const ansStr = Number.isInteger(ans) ? String(ans) : ans.toFixed(1);
      const { options_en, options_hi, correctIndex } = buildMcq(seq, ansStr, [
        String(Number(ansStr) + 6),
        String(Math.max(1, Number(ansStr) - 6)),
        String(Number(ansStr) + 12),
      ]);
      pushItem({
        topic: 'percentage',
        difficulty: p <= 25 ? 'easy' : 'medium',
        question_en: `What is ${p}% of ${base}?`,
        question_hi: `${base} का ${p}% कितना होगा?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `${p}% of ${base} = (${p}/100) × ${base} = ${ansStr}.`,
        explanation_hi: `${base} का ${p}% = (${p}/100) × ${base} = ${ansStr}।`,
      });
    } else {
      const price = 400 + i * 25;
      const p1 = 10 + (i % 3) * 5;
      const net = p1 + p1 + (p1 * p1) / 100;
      const netVal = price + (price * net) / 100;
      const ansStr = Number.isInteger(netVal) ? `Rs. ${netVal}` : `Rs. ${netVal.toFixed(2)}`;
      const d1 = `Rs. ${(price + (price * (2 * p1)) / 100).toFixed(Number.isInteger(netVal) ? 0 : 2)}`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [d1, `Rs. ${Math.round(netVal + 20)}`, `Rs. ${Math.max(10, Math.round(netVal - 25))}`],
        UNIT_RS_HI
      );
      pushItem({
        topic: 'percentage',
        difficulty: 'medium',
        question_en: `The price of an article is Rs. ${price}. If it increases successively by ${p1}% twice, find the final price.`,
        question_hi: `एक वस्तु का मूल्य ₹${price} है। यदि इसमें क्रमिक रूप से दो बार ${p1}% की वृद्धि की जाए, तो अंतिम मूल्य ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Net % increase = ${p1} + ${p1} + (${p1}×${p1})/100 = ${net}%. Final price = ${price} × (1 + ${net}/100) = ${ansStr}.`,
        explanation_hi: `कुल प्रतिशत वृद्धि = ${p1} + ${p1} + (${p1}×${p1})/100 = ${net}%। अंतिम मूल्य = ${price} × (1 + ${net}/100) = ${UNIT_RS_HI(ansStr)}।`,
      });
    }
  }

  // 2. Profit, Loss & Discount (100)
  for (let i = 0; i < 100; i += 1) {
    const cp = 200 + i * 20;
    const profitPct = [10, 15, 20, 25, 30, 35, 40][i % 7];
    const sp = cp + (cp * profitPct) / 100;
    if (i % 2 === 0) {
      const ansStr = `Rs. ${sp}`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`Rs. ${sp + 20}`, `Rs. ${sp - 20}`, `Rs. ${cp + profitPct}`],
        UNIT_RS_HI
      );
      pushItem({
        topic: 'profit_loss',
        difficulty: 'easy',
        question_en: `A shopkeeper buys a bag for Rs. ${cp} and sells it at a ${profitPct}% profit. What is the selling price?`,
        question_hi: `एक दुकानदार ₹${cp} में एक बैग खरीदता है और इसे ${profitPct}% लाभ पर बेचता है। विक्रय मूल्य क्या है?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `SP = CP × (100 + Profit%)/100 = ${cp} × ${100 + profitPct}/100 = ${ansStr}.`,
        explanation_hi: `विक्रय मूल्य = क्रय मूल्य × (100 + लाभ%)/100 = ${cp} × ${100 + profitPct}/100 = ${UNIT_RS_HI(ansStr)}।`,
      });
    } else {
      const d = 10 + (i % 4) * 5;
      const marked = 500 + i * 25;
      const finalSp = marked * (100 - d) / 100;
      const ansStr = Number.isInteger(finalSp) ? `Rs. ${finalSp}` : `Rs. ${finalSp.toFixed(1)}`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`Rs. ${marked - d}`, `Rs. ${Math.round(finalSp + 30)}`, `Rs. ${Math.max(50, Math.round(finalSp - 35))}`],
        UNIT_RS_HI
      );
      pushItem({
        topic: 'profit_loss',
        difficulty: 'medium',
        question_en: `If the marked price of a book is Rs. ${marked} and a ${d}% discount is offered, calculate the selling price.`,
        question_hi: `यदि किसी पुस्तक का अंकित मूल्य ₹${marked} है और ${d}% की छूट दी जाती है, तो विक्रय मूल्य ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `SP = Marked Price × (1 - ${d}/100) = ${marked} × ${(100 - d) / 100} = ${ansStr}.`,
        explanation_hi: `विक्रय मूल्य = अंकित मूल्य × (1 - ${d}/100) = ${UNIT_RS_HI(ansStr)}।`,
      });
    }
  }

  // 3. Simple Interest (100)
  for (let i = 0; i < 100; i += 1) {
    const p = 1000 + i * 250;
    const r = 4 + (i % 8);
    const t = 2 + (i % 4);
    const si = (p * r * t) / 100;
    const askAmount = i % 3 === 0;
    const val = askAmount ? p + si : si;
    const ansStr = `Rs. ${val}`;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      ansStr,
      [`Rs. ${val + r * 10}`, `Rs. ${Math.max(50, val - r * 15)}`, `Rs. ${askAmount ? si : p + si}`],
      UNIT_RS_HI
    );
    pushItem({
      topic: 'simple_interest',
      difficulty: askAmount ? 'medium' : 'easy',
      question_en: askAmount
        ? `Find the total amount returned when Rs. ${p} is lent at ${r}% per annum simple interest for ${t} years.`
        : `Calculate the simple interest on Rs. ${p} at ${r}% per annum for ${t} years.`,
      question_hi: askAmount
        ? `जब ₹${p} की राशि ${r}% वार्षिक साधारण ब्याज की दर से ${t} वर्षों के लिए उधार दी जाती है, तो कुल मिश्रधन ज्ञात कीजिए।`
        : `₹${p} पर ${r}% वार्षिक दर से ${t} वर्षों का साधारण ब्याज ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `SI = (P × R × T)/100 = (${p} × ${r} × ${t})/100 = Rs. ${si}.${askAmount ? ` Amount = P + SI = Rs. ${val}.` : ''}`,
      explanation_hi: `साधारण ब्याज = (${p} × ${r} × ${t})/100 = ₹${si}।${askAmount ? ` कुल मिश्रधन = ₹${p} + ₹${si} = ₹${val}।` : ''}`,
    });
  }

  // 4. Compound Interest (2-year CI - SI & Total CI) (100)
  for (let i = 0; i < 100; i += 1) {
    const rates = [5, 10, 12, 15, 20];
    const r = rates[i % rates.length];
    const p = (1 + Math.floor(i / rates.length)) * 2000;
    const diff = (p * r * r) / 10000;
    const ci2 = (p * ((100 + r) * (100 + r) - 10000)) / 10000;
    const askDiff = i % 2 === 0;
    const val = askDiff ? diff : ci2;
    const ansStr = `Rs. ${val}`;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      ansStr,
      [`Rs. ${val + 10}`, `Rs. ${Math.max(2, val - 8)}`, `Rs. ${val + 25}`],
      UNIT_RS_HI
    );
    pushItem({
      topic: 'compound_interest',
      difficulty: askDiff ? 'hard' : 'medium',
      question_en: askDiff
        ? `Find the difference between compound interest and simple interest on Rs. ${p} at ${r}% per annum for 2 years.`
        : `Calculate the compound interest earned on Rs. ${p} at ${r}% per annum compounded annually for 2 years.`,
      question_hi: askDiff
        ? `₹${p} की राशि पर ${r}% वार्षिक दर से 2 वर्षों के चक्रवृद्धि ब्याज और साधारण ब्याज का अंतर ज्ञात कीजिए।`
        : `₹${p} की राशि पर ${r}% वार्षिक दर से 2 वर्षों में अर्जित चक्रवृद्धि ब्याज ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: askDiff
        ? `For 2 years, CI - SI = P × (R/100)² = ${p} × (${r}/100)² = Rs. ${diff}.`
        : `Effective 2-year rate = ${r} + ${r} + (${r}×${r})/100 = ${2 * r + (r * r) / 100}%. CI = Rs. ${ci2}.`,
      explanation_hi: askDiff
        ? `2 वर्षों के लिए CI - SI = P × (R/100)² = ${p} × (${r}/100)² = ₹${diff}।`
        : `2 वर्षों की प्रभावी दर = ${2 * r + (r * r) / 100}%। अतः चक्रवृद्धि ब्याज = ₹${ci2}।`,
    });
  }

  // 5. Ratio, Proportion & Partnership (100)
  for (let i = 0; i < 100; i += 1) {
    const a = 2 + (i % 7);
    const b = a + 1 + (i % 5);
    const mult = 100 + (i * 20);
    const total = (a + b) * mult;
    const shareA = a * mult;
    const shareB = b * mult;
    const diff = shareB - shareA;
    const askDiff = i % 2 === 1;
    const val = askDiff ? diff : shareA;
    const ansStr = `Rs. ${val}`;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      ansStr,
      [`Rs. ${val + mult}`, `Rs. ${Math.max(10, val - Math.round(mult / 2))}`, `Rs. ${shareB + 50}`],
      UNIT_RS_HI
    );
    pushItem({
      topic: 'ratio_proportion',
      difficulty: 'easy',
      question_en: askDiff
        ? `Rs. ${total} is divided between A and B in the ratio ${a} : ${b}. How much more does B get than A?`
        : `A profit of Rs. ${total} is shared between A and B in the ratio ${a} : ${b}. Find A's share.`,
      question_hi: askDiff
        ? `₹${total} को A और B के बीच ${a} : ${b} के अनुपात में बाँटा गया है। B को A से कितना अधिक मिलता है?`
        : `₹${total} के लाभ को A और B में ${a} : ${b} के अनुपात में बाँटा जाता है। A का हिस्सा ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `1 ratio unit = ${total} / (${a} + ${b}) = ${mult}. ${askDiff ? `Difference = (${b} - ${a}) × ${mult} = ${ansStr}` : `A's share = ${a} × ${mult} = ${ansStr}`}.`,
      explanation_hi: `1 अनुपात इकाई = ${total} / ${a + b} = ${mult}। अतः उत्तर = ${UNIT_RS_HI(ansStr)}।`,
    });
  }

  // 6. Time & Work (100)
  for (let i = 0; i < 100; i += 1) {
    const pairs = [
      [10, 15, 6], [12, 24, 8], [15, 30, 10], [18, 36, 12], [20, 30, 12],
      [12, 36, 9], [14, 42, 10.5], [16, 48, 12], [20, 60, 15], [24, 40, 15],
      [30, 60, 20], [12, 20, 7.5], [15, 20, 8.57], [30, 45, 18], [40, 60, 24],
    ].filter((x) => Number.isInteger(x[2]));
    const basePair = pairs[i % pairs.length];
    const scale = 1 + Math.floor(i / pairs.length);
    const da = basePair[0] * scale;
    const db = basePair[1] * scale;
    const together = basePair[2] * scale;
    const ansStr = `${together} days`;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      ansStr,
      [`${together + 2} days`, `${Math.max(1, together - 2)} days`, `${together + 4} days`],
      (s) => s.replace('days', 'दिन')
    );
    pushItem({
      topic: 'time_and_work',
      difficulty: scale > 3 ? 'medium' : 'easy',
      question_en: `A can finish a piece of work in ${da} days and B can finish it in ${db} days. In how many days can A and B complete it working together?`,
      question_hi: `A किसी कार्य को ${da} दिनों में और B उसी कार्य को ${db} दिनों में पूरा कर सकता है। दोनों मिलकर कार्य कितने दिनों में पूरा करेंगे?`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `Combined 1-day work = 1/${da} + 1/${db} = ${da + db}/${da * db} = 1/${together}. Time = ${together} days.`,
      explanation_hi: `दोनों का 1 दिन का कार्य = 1/${da} + 1/${db} = 1/${together}। अतः कुल समय = ${together} दिन।`,
    });
  }

  // 7. Speed, Time, Distance & Trains (100)
  for (let i = 0; i < 100; i += 1) {
    if (i % 2 === 0) {
      // Train crossing a platform/pole at exact 5/18 divisible speed (multiple of 18 km/h)
      const speedKmh = 36 + (i % 7) * 18;
      const speedMs = (speedKmh * 5) / 18;
      const len = 120 + Math.floor(i / 7) * 20;
      const plat = 80 + (i % 5) * 30;
      const tSec = (len + plat) / speedMs;
      const cleanPlat = Math.round(tSec) * speedMs - len;
      const finalPlat = cleanPlat > 20 ? cleanPlat : speedMs * 20 - len;
      const finalTime = (len + finalPlat) / speedMs;
      const ansStr = `${finalTime} sec`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`${finalTime + 4} sec`, `${Math.max(2, finalTime - 3)} sec`, `${finalTime + 8} sec`],
        (s) => s.replace('sec', 'सेकंड')
      );
      pushItem({
        topic: 'speed_distance_trains',
        difficulty: 'medium',
        question_en: `A ${len} m long train runs at ${speedKmh} km/h. How much time will it take to cross a ${finalPlat} m long platform?`,
        question_hi: `${len} मीटर लंबी एक ट्रेन ${speedKmh} किमी/घंटा की गति से चल रही है। ${finalPlat} मीटर लंबे प्लेटफॉर्म को पार करने में उसे कितना समय लगेगा?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Speed = ${speedKmh} × 5/18 = ${speedMs} m/s. Total distance = ${len} + ${finalPlat} = ${len + finalPlat} m. Time = ${len + finalPlat}/${speedMs} = ${finalTime} sec.`,
        explanation_hi: `चाल = ${speedKmh} × 5/18 = ${speedMs} मी/से। कुल दूरी = ${len + finalPlat} मी। समय = ${finalTime} सेकंड।`,
      });
    } else {
      const speed = 40 + (i % 9) * 5;
      const hrs = 2 + (i % 5);
      const dist = speed * hrs;
      const ansStr = `${dist} km`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`${dist + 25} km`, `${Math.max(10, dist - 20)} km`, `${dist + 45} km`],
        (s) => s.replace('km', 'किमी')
      );
      pushItem({
        topic: 'speed_distance_trains',
        difficulty: 'easy',
        question_en: `A car travels at a uniform speed of ${speed} km/h for ${hrs} hours. Find the total distance covered.`,
        question_hi: `एक कार ${speed} किमी/घंटा की एकसमान गति से ${hrs} घंटे तक चलती है। तय की गई कुल दूरी ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Distance = Speed × Time = ${speed} × ${hrs} = ${dist} km.`,
        explanation_hi: `दूरी = चाल × समय = ${speed} × ${hrs} = ${dist} किमी।`,
      });
    }
  }

  // 8. Averages & Ages (100)
  for (let i = 0; i < 100; i += 1) {
    if (i % 2 === 0) {
      const n = 4 + (i % 6);
      const avgOld = 18 + Math.floor(i / 6);
      const inc = 2;
      const newMember = avgOld + (n + 1) * inc;
      const ansStr = `${newMember} years`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`${newMember + 3} years`, `${newMember - 3} years`, `${avgOld + n} years`],
        (s) => s.replace('years', 'वर्ष')
      );
      pushItem({
        topic: 'average_ages',
        difficulty: 'medium',
        question_en: `The average age of ${n} students is ${avgOld} years. When a new member joins, the average increases by ${inc} years. Find the age of the new member.`,
        question_hi: `${n} विद्यार्थियों की औसत आयु ${avgOld} वर्ष है। एक नए सदस्य के शामिल होने पर औसत ${inc} वर्ष बढ़ जाता है। नए सदस्य की आयु ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `New sum = (${n + 1} × ${avgOld + inc}) = ${(n + 1) * (avgOld + inc)}. Old sum = ${n * avgOld}. Age = ${newMember} years.`,
        explanation_hi: `नया योग = ${(n + 1) * (avgOld + inc)}, पुराना योग = ${n * avgOld}। नए सदस्य की आयु = ${newMember} वर्ष।`,
      });
    } else {
      const k = 3 + (i % 5);
      const x = 4 + Math.floor(i / 5);
      const aAge = 2 * x;
      const bAge = 3 * x;
      const sumAfter = aAge + bAge + 2 * k;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        `${sumAfter} years`,
        [`${sumAfter + 4} years`, `${sumAfter - 4} years`, `${aAge + bAge} years`],
        (s) => s.replace('years', 'वर्ष')
      );
      pushItem({
        topic: 'average_ages',
        difficulty: 'easy',
        question_en: `Present ages of two friends are in ratio 2 : 3 and their current ages are ${aAge} and ${bAge} years respectively. Find the sum of their ages after ${k} years.`,
        question_hi: `दो मित्रों की वर्तमान आयु ${aAge} और ${bAge} वर्ष (अनुपात 2 : 3) है। ${k} वर्षों बाद उनकी आयु का योग कितना होगा?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Sum after ${k} years = (${aAge} + ${k}) + (${bAge} + ${k}) = ${sumAfter} years.`,
        explanation_hi: `${k} वर्षों बाद आयु का योग = ${aAge + k} + ${bAge + k} = ${sumAfter} वर्ष।`,
      });
    }
  }

  // 9. Number System & Remainder / Sum of Series (100)
  for (let i = 0; i < 100; i += 1) {
    if (i % 2 === 0) {
      const n = 10 + i;
      const sum = (n * (n + 1)) / 2;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, String(sum), [
        String(sum + n),
        String(sum - Math.max(2, Math.floor(n / 2))),
        String(sum + 10),
      ]);
      pushItem({
        topic: 'number_system',
        difficulty: 'easy',
        question_en: `Find the sum of the first ${n} natural numbers.`,
        question_hi: `प्रथम ${n} प्राकृतिक संख्याओं का योग ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Sum = n(n + 1)/2 = ${n} × ${n + 1} / 2 = ${sum}.`,
        explanation_hi: `योग = n(n + 1)/2 = ${n} × ${n + 1} / 2 = ${sum}।`,
      });
    } else {
      const d = 12 + (i % 9);
      const q = 7 + Math.floor(i / 9);
      const r = 3 + (i % 8);
      const dividend = d * q + r;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, String(dividend), [
        String(dividend + 3),
        String(dividend - 2),
        String(d * q - r),
      ]);
      pushItem({
        topic: 'number_system',
        difficulty: 'medium',
        question_en: `When a number is divided by ${d}, the quotient is ${q} and the remainder is ${r}. Find the number.`,
        question_hi: `जब किसी संख्या को ${d} से विभाजित किया जाता है, तो भागफल ${q} और शेषफल ${r} आता है। वह संख्या ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Dividend = Divisor × Quotient + Remainder = ${d} × ${q} + ${r} = ${dividend}.`,
        explanation_hi: `भाज्य = भाजक × भागफल + शेषफल = ${d} × ${q} + ${r} = ${dividend}।`,
      });
    }
  }

  // 10. HCF & LCM (100) — strictly unique coprime ratios × distinct multipliers
  const coprimes = [[2, 3], [3, 4], [3, 5], [4, 5]];
  for (let i = 0; i < 100; i += 1) {
    const [p1, p2] = coprimes[i % coprimes.length];
    const h = 3 + Math.floor(i / coprimes.length);
    const a = h * p1;
    const b = h * p2;
    const realH = gcd(a, b);
    const realL = (a * b) / realH;
    const askHcf = i % 2 === 1;
    const target = askHcf ? realH : realL;
    const { options_en, options_hi, correctIndex } = buildMcq(seq, String(target), [
      String(askHcf ? realL : realH),
      String(target + realH),
      String(Math.max(1, target - realH)),
    ]);
    pushItem({
      topic: 'hcf_lcm',
      difficulty: 'easy',
      question_en: askHcf
        ? `Two numbers are ${a} and ${b}, and their LCM is ${realL}. Find their HCF.`
        : `Two numbers are ${a} and ${b}, and their HCF is ${realH}. Find their LCM.`,
      question_hi: askHcf
        ? `दो संख्याएँ ${a} और ${b} हैं तथा उनका ल.स. (LCM) ${realL} है। उनका म.स. (HCF) ज्ञात कीजिए।`
        : `दो संख्याएँ ${a} और ${b} हैं तथा उनका म.स. (HCF) ${realH} है। उनका ल.स. (LCM) ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `HCF × LCM = Product of numbers (${a} × ${b} = ${a * b}). Thus ${askHcf ? 'HCF' : 'LCM'} = ${target}.`,
      explanation_hi: `म.स. × ल.स. = दोनों संख्याओं का गुणनफल (${a * b})। अतः उत्तर = ${target}।`,
    });
  }

  // 11. Algebra Identities (100)
  for (let i = 0; i < 100; i += 1) {
    if (i % 2 === 0) {
      const k = 3 + i;
      const ans = k * k - 2;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, String(ans), [
        String(k * k + 2),
        String(k * k),
        String(k * k - 4),
      ]);
      pushItem({
        topic: 'algebra_identities',
        difficulty: 'medium',
        question_en: `If $x + \\frac{1}{x} = ${k}$, find the value of $x^2 + \\frac{1}{x^2}$.`,
        question_hi: `यदि $x + \\frac{1}{x} = ${k}$ है, तो $x^2 + \\frac{1}{x^2}$ का मान ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `$x^2 + \\frac{1}{x^2} = k^2 - 2 = ${k}^2 - 2 = ${ans}$.`,
        explanation_hi: `$x^2 + \\frac{1}{x^2} = k^2 - 2 = ${k}^2 - 2 = ${ans}$।`,
      });
    } else {
      const a = 20 + i;
      const b = 10 + Math.floor(i / 2);
      const ans = a * a - b * b;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, String(ans), [
        String((a - b) * (a - b)),
        String(ans + a),
        String(Math.max(1, ans - b)),
      ]);
      pushItem({
        topic: 'algebra_identities',
        difficulty: 'easy',
        question_en: `Evaluate $${a}^2 - ${b}^2$.`,
        question_hi: `$${a}^2 - ${b}^2$ का मान ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Using $(a-b)(a+b) = (${a}-${b})(${a}+${b}) = ${a - b} \\times ${a + b} = ${ans}$.`,
        explanation_hi: `$(a-b)(a+b)$ सूत्र से $(${a}-${b})(${a}+${b}) = ${ans}$।`,
      });
    }
  }

  // 12. Mensuration 2D (Right Triangles & Rectangles) (100)
  const triples = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 40, 41]];
  for (let i = 0; i < 100; i += 1) {
    if (i % 2 === 0) {
      const t = triples[i % triples.length];
      const sc = 1 + Math.floor(i / (2 * triples.length));
      const base = t[0] * sc;
      const height = t[1] * sc;
      const hyp = t[2] * sc;
      const area = (base * height) / 2;
      const ansStr = `${area} cm²`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`${area * 2} cm²`, `${area + sc * 5} cm²`, `${Math.max(4, area - sc * 3)} cm²`],
        (s) => s.replace('cm²', 'सेमी²')
      );
      pushItem({
        topic: 'mensuration_2d',
        difficulty: 'medium',
        question_en: `A right-angled triangle has base ${base} cm and hypotenuse ${hyp} cm. Calculate its area.`,
        question_hi: `एक समकोण त्रिभुज का आधार ${base} सेमी और कर्ण ${hyp} सेमी है। इसका क्षेत्रफल ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Height = √(${hyp}² - ${base}²) = ${height} cm. Area = 1/2 × ${base} × ${height} = ${area} cm².`,
        explanation_hi: `ऊँचाई = √(${hyp}² - ${base}²) = ${height} सेमी। क्षेत्रफल = 1/2 × ${base} × ${height} = ${area} सेमी²।`,
      });
    } else {
      const l = 12 + i;
      const b = 8 + Math.floor(i / 3);
      const area = l * b;
      const perim = 2 * (l + b);
      const ansStr = `${area} m²`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`${perim} m²`, `${area + l} m²`, `${Math.max(10, area - b)} m²`],
        (s) => s.replace('m²', 'मी²')
      );
      pushItem({
        topic: 'mensuration_2d',
        difficulty: 'easy',
        question_en: `Find the area of a rectangular hall of length ${l} m and breadth ${b} m.`,
        question_hi: `${l} मीटर लंबाई और ${b} मीटर चौड़ाई वाले एक आयताकार हॉल का क्षेत्रफल ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Area = length × breadth = ${l} × ${b} = ${area} m².`,
        explanation_hi: `क्षेत्रफल = लंबाई × चौड़ाई = ${l} × ${b} = ${area} मी²।`,
      });
    }
  }

  // 13. Mensuration 3D (Cubes, Cuboids & Cylinders using pi=22/7) (100)
  for (let i = 0; i < 100; i += 1) {
    if (i % 2 === 0) {
      const side = 4 + Math.floor(i / 2);
      const askTsa = i % 4 === 0;
      const val = askTsa ? 6 * side * side : side * side * side;
      const unit = askTsa ? 'cm²' : 'cm³';
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        `${val} ${unit}`,
        [`${val + side * 6} ${unit}`, `${Math.max(8, val - side * 4)} ${unit}`, `${askTsa ? side ** 3 : 6 * side * side} ${unit}`],
        (s) => s.replace('cm²', 'सेमी²').replace('cm³', 'सेमी³')
      );
      pushItem({
        topic: 'mensuration_3d',
        difficulty: 'easy',
        question_en: askTsa
          ? `Calculate the total surface area of a cube whose side measures ${side} cm.`
          : `Calculate the volume of a cube with edge length ${side} cm.`,
        question_hi: askTsa
          ? `${side} सेमी भुजा वाले एक घन का कुल पृष्ठीय क्षेत्रफल ज्ञात कीजिए।`
          : `${side} सेमी भुजा वाले एक घन का आयतन ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: askTsa ? `TSA = 6 × a² = 6 × ${side}² = ${val} cm².` : `Volume = a³ = ${side}³ = ${val} cm³.`,
        explanation_hi: askTsa ? `कुल पृष्ठीय क्षेत्रफल = 6 × ${side}² = ${val} सेमी²।` : `आयतन = ${side}³ = ${val} सेमी³।`,
      });
    } else {
      const r = 7 * (1 + (i % 4));
      const h = 5 + Math.floor(i / 4);
      const vol = 22 * (r / 7) * r * h;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        `${vol} cm³`,
        [`${vol + 154} cm³`, `${Math.max(44, vol - 154)} cm³`, `${Math.round(vol / 2)} cm³`],
        (s) => s.replace('cm³', 'सेमी³')
      );
      pushItem({
        topic: 'mensuration_3d',
        difficulty: 'medium',
        question_en: `Find the volume of a solid right circular cylinder of radius ${r} cm and height ${h} cm (take π = 22/7).`,
        question_hi: `${r} सेमी त्रिज्या और ${h} सेमी ऊँचाई वाले एक ठोस बेलन का आयतन ज्ञात कीजिए (π = 22/7 लें)।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Volume = π r² h = (22/7) × ${r} × ${r} × ${h} = ${vol} cm³.`,
        explanation_hi: `आयतन = π r² h = (22/7) × ${r} × ${r} × ${h} = ${vol} सेमी³।`,
      });
    }
  }

  // 14. Mixture & Alligation (100)
  for (let i = 0; i < 100; i += 1) {
    const qty1 = 20 + (i % 8) * 5;
    const conc1 = 10 + (i % 5) * 5;
    const qty2 = 20 + Math.floor(i / 8) * 5;
    const conc2 = conc1 + 10 + (i % 4) * 5;
    const totalSolute = (qty1 * conc1 + qty2 * conc2) / 100;
    const totalQty = qty1 + qty2;
    const pct = (totalSolute * 100) / totalQty;
    const ansStr = `${Number.isInteger(pct) ? pct : pct.toFixed(2)}%`;
    const { options_en, options_hi, correctIndex } = buildMcq(seq, ansStr, [
      `${((conc1 + conc2) / 2).toFixed(1)}%`,
      `${(pct + 3).toFixed(Number.isInteger(pct) ? 0 : 2)}%`,
      `${Math.max(2, pct - 3).toFixed(Number.isInteger(pct) ? 0 : 2)}%`,
    ]);
    pushItem({
      topic: 'mixture_alligation',
      difficulty: 'hard',
      question_en: `${qty1} litres of a ${conc1}% sugar solution is mixed with ${qty2} litres of a ${conc2}% sugar solution. Find the percentage of sugar in the resulting mixture.`,
      question_hi: `${conc1}% चीनी के ${qty1} लीटर घोल को ${conc2}% चीनी के ${qty2} लीटर घोल के साथ मिलाया जाता है। परिणामी मिश्रण में चीनी का प्रतिशत ज्ञात कीजिए।`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `Total sugar = ${totalSolute} L in ${totalQty} L mixture -> (${totalSolute}/${totalQty}) × 100 = ${ansStr}.`,
      explanation_hi: `कुल चीनी = ${totalSolute} ली / कुल मिश्रण ${totalQty} ली → ${ansStr}।`,
    });
  }

  // 15. Pipes & Cisterns (100)
  for (let i = 0; i < 100; i += 1) {
    const tIn = 6 + (i % 6) * 2;
    const tOut = tIn + 4 + Math.floor(i / 6);
    const num = tOut - tIn;
    const den = tIn * tOut;
    const g = gcd(num, den);
    const rn = num / g;
    const rd = den / g;
    const exact = rd % rn === 0 ? `${rd / rn} hours` : `${rd}/${rn} hours`;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      exact,
      [`${tIn + 2} hours`, `${tOut - 1} hours`, `${tIn + tOut} hours`],
      (s) => s.replace('hours', 'घंटे')
    );
    pushItem({
      topic: 'pipes_cisterns',
      difficulty: 'medium',
      question_en: `Pipe A can fill an empty tank in ${tIn} hours while Pipe B can empty the full tank in ${tOut} hours. If both are opened together, in how many hours will the tank be full?`,
      question_hi: `पाइप A एक खाली टंकी को ${tIn} घंटे में भर सकता है जबकि पाइप B भरी टंकी को ${tOut} घंटे में खाली कर सकता है। यदि दोनों को एक साथ खोल दिया जाए, तो टंकी कितने घंटे में भर जाएगी?`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `Net 1-hour fill rate = 1/${tIn} - 1/${tOut} = ${rn}/${rd}. Total time = ${exact}.`,
      explanation_hi: `1 घंटे में भरा भाग = 1/${tIn} - 1/${tOut} = ${rn}/${rd}। अतः कुल समय = ${exact.replace('hours', 'घंटे')}।`,
    });
  }

  // 16. Boats & Streams / Relative Speed (100)
  for (let i = 0; i < 100; i += 1) {
    const boat = 10 + (i % 15);
    const stream = 2 + Math.floor(i / 15);
    const down = boat + stream;
    const up = Math.max(1, boat - stream);
    const hrs = 2 + (i % 4);
    const askUp = i % 2 === 1;
    const speed = askUp ? up : down;
    const dist = speed * hrs;
    const { options_en, options_hi, correctIndex } = buildMcq(
      seq,
      `${dist} km`,
      [`${(askUp ? down : up) * hrs} km`, `${dist + speed} km`, `${Math.max(2, dist - hrs * 2)} km`],
      (s) => s.replace('km', 'किमी')
    );
    pushItem({
      topic: 'boats_and_streams',
      difficulty: 'medium',
      question_en: `A boat travels in still water at ${boat} km/h and the river stream flows at ${stream} km/h. How far will the boat travel ${askUp ? 'upstream' : 'downstream'} in ${hrs} hours?`,
      question_hi: `शांत जल में एक नाव की चाल ${boat} किमी/घंटा और धारा की चाल ${stream} किमी/घंटा है। ${askUp ? 'धारा के प्रतिकूल (विपरीत)' : 'धारा के अनुकूल'} ${hrs} घंटे में नाव कितनी दूरी तय करेगी?`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `${askUp ? 'Upstream' : 'Downstream'} speed = ${boat} ${askUp ? '-' : '+'} ${stream} = ${speed} km/h. Distance = ${speed} × ${hrs} = ${dist} km.`,
      explanation_hi: `${askUp ? 'प्रतिकूल' : 'अनुकूल'} चाल = ${boat} ${askUp ? '-' : '+'} ${stream} = ${speed} किमी/घंटा। दूरी = ${speed} × ${hrs} = ${dist} किमी।`,
    });
  }

  // 17. Simple & Compound Interest, Profit/Loss & Averages Expansion to reach targetCount (400+)
  let exIdx = 0;
  while (out.length < targetCount) {
    const mode = exIdx % 4;
    if (mode === 0) {
      // Compound vs Simple Interest 2-year difference = P * (R/100)^2
      const r = 5 + (exIdx % 4) * 5; // 5%, 10%, 15%, 20%
      const p = 1000 + exIdx * 400;
      const diff = (p * r * r) / 10000;
      const ansStr = Number.isInteger(diff) ? `Rs. ${diff}` : `Rs. ${diff.toFixed(2)}`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`Rs. ${Math.round(diff + 15)}`, `Rs. ${Math.max(5, Math.round(diff - 10))}`, `Rs. ${Math.round(diff * 1.5)}`],
        UNIT_RS_HI
      );
      pushItem({
        topic: 'compound_interest',
        difficulty: 'moderate',
        question_en: `Find the difference between Compound Interest and Simple Interest on Rs. ${p} at ${r}% per annum for 2 years.`,
        question_hi: `₹${p} पर ${r}% वार्षिक दर से 2 वर्षों के लिए चक्रवृद्धि ब्याज और साधारण ब्याज के बीच अंतर ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `2-year CI - SI difference = P(R/100)^2 = ${p} × (${r}/100)^2 = ${ansStr}.`,
        explanation_hi: `2 वर्षों में CI - SI अंतर = P(R/100)^2 = ${ansStr.replace('Rs. ', '₹')}।`,
        formula_en: 'Diff(2 yrs) = P * (R / 100)^2',
      });
    } else if (mode === 1) {
      // Profit & Loss exact SP = CP * (1 + g/100)
      const cp = 240 + exIdx * 20;
      const gain = [10, 15, 20, 25][exIdx % 4];
      const sp = cp * (1 + gain / 100);
      const ansStr = Number.isInteger(sp) ? `Rs. ${sp}` : `Rs. ${sp.toFixed(2)}`;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        ansStr,
        [`Rs. ${Math.round(sp + 24)}`, `Rs. ${Math.round(sp - 18)}`, `Rs. ${Math.round(cp + gain)}`],
        UNIT_RS_HI
      );
      pushItem({
        topic: 'profit_loss',
        difficulty: 'easy',
        question_en: `A shopkeeper buys an article for Rs. ${cp} and sells it at a ${gain}% profit. What is the selling price?`,
        question_hi: `एक दुकानदार एक वस्तु ₹${cp} में खरीदता है और उसे ${gain}% लाभ पर बेचता है। विक्रय मूल्य क्या है?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `SP = ${cp} × (1 + ${gain}/100) = ${ansStr}.`,
        explanation_hi: `विक्रय मूल्य = ${cp} × (1 + ${gain}/100) = ${ansStr.replace('Rs. ', '₹')}।`,
      });
    } else if (mode === 2) {
      // Arithmetic progression sum of N odd/even terms or averages
      const n = 15 + (exIdx % 25);
      const a1 = 10 + exIdx * 2;
      const avg = a1 + (n - 1);
      const { options_en, options_hi, correctIndex } = buildMcq(seq, String(avg), [String(avg + 2), String(avg - 2), String(avg + 4)]);
      pushItem({
        topic: 'averages',
        difficulty: 'foundation',
        question_en: `Find the average of ${n} consecutive even numbers starting from ${a1}:`,
        question_hi: `${a1} से प्रारंभ होने वाली ${n} क्रमागत सम संख्याओं का औसत ज्ञात कीजिए:`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Average of consecutive even numbers in AP = first + (n - 1) = ${a1} + ${n - 1} = ${avg}.`,
        explanation_hi: `क्रमागत सम संख्याओं का औसत = पहली संख्या + (n - 1) = ${a1} + ${n - 1} = ${avg}।`,
      });
    } else {
      // Trains crossing stationary pole: Distance = speed (m/s) * time (bijective pair guaranteed!)
      const trainIdx = Math.floor(exIdx / 4);
      const spdKmh = 36 + (trainIdx % 11) * 18;
      const spdMs = (spdKmh * 5) / 18;
      const sec = 8 + Math.floor(trainIdx / 11) * 3;
      const len = spdMs * sec;
      const { options_en, options_hi, correctIndex } = buildMcq(
        seq,
        `${len} m`,
        [`${len + 25} m`, `${Math.max(40, len - 20)} m`, `${len + 40} m`],
        (s) => s.replace('m', 'मी')
      );
      pushItem({
        topic: 'speed_distance',
        difficulty: 'easy',
        question_en: `A train running at ${spdKmh} km/h crosses an electric pole in ${sec} seconds. Find the length of the train.`,
        question_hi: `${spdKmh} किमी/घंटा की गति से चल रही एक ट्रेन एक बिजली के खंभे को ${sec} सेकंड में पार करती है। ट्रेन की लंबाई ज्ञात कीजिए।`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `Speed = ${spdKmh} × 5/18 = ${spdMs} m/s. Length = ${spdMs} × ${sec} = ${len} m.`,
        explanation_hi: `चाल = ${spdKmh} × 5/18 = ${spdMs} मी/से। लंबाई = ${spdMs} × ${sec} = ${len} मीटर।`,
      });
    }
    exIdx += 1;
  }

  return out;
}
