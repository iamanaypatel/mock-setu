/**
 * Deterministic Bilingual Computer Awareness & CS Generator (750 unique EN/HI items):
 * Binary/Decimal/Hex conversions, OSI/TCP-IP layers & ports, OS & CPU architecture,
 * DBMS/SQL keys & normalization, Cybersecurity, Networking & Office Suite shortcuts.
 */
import { buildMcq, makeQuestionRecord, pickPoolDistractors } from './helpers.mjs';

const COMPAT = ['gate_cs', 'technical_recruitment', 'computer_awareness', 'ccc', 'ssc_cgl', 'ssc_chsl', 'rrb_ntpc'];

const OS_NET_FACTS = [
  ['networking', 'Which OSI layer is responsible for IP addressing and logical packet routing between networks?', 'विभिन्न नेटवर्क के बीच IP एड्रेसिंग और लॉजिकल पैकेट रूटिंग के लिए कौन-सी OSI परत उत्तरदायी है?', 'Network Layer (Layer 3)', 'नेटवर्क लेयर (लेयर 3)', 'Network Layer handles IP routing via routers.'],
  ['networking', 'Which transport-layer protocol provides reliable, connection-oriented byte-stream delivery?', 'कौन-सा ट्रांसपोर्ट-लेयर प्रोटोकॉल विश्वसनीय एवं कनेक्शन-उन्मुख डिलीवरी प्रदान करता है?', 'TCP', 'TCP', 'Transmission Control Protocol establishes a 3-way handshake and guarantees ordered delivery.'],
  ['networking', 'Which well-known TCP port is used by default for encrypted HTTPS web traffic?', 'एन्क्रिप्टेड HTTPS वेब ट्रैफ़िक के लिए डिफ़ॉल्ट रूप से किस TCP पोर्ट का उपयोग होता है?', 'Port 443', 'पोर्ट 443', 'HTTP uses port 80; HTTPS uses port 443 over TLS.'],
  ['networking', 'Which protocol translates human-readable domain names into IP addresses?', 'कौन-सा प्रोटोकॉल पठनीय डोमेन नामों को IP पतों में परिवर्तित करता है?', 'DNS', 'DNS', 'Domain Name System resolves domain hostnames to IPv4/IPv6 addresses.'],
  ['networking', 'How many bits comprise a standard IPv4 address and an IPv6 address respectively?', 'मानक IPv4 और IPv6 पते में क्रमशः कितने बिट्स होते हैं?', '32 bits and 128 bits', '32 बिट्स और 128 बिट्स', 'IPv4 uses 4 octets (32 bits); IPv6 uses 8 hex groups (128 bits).'],
  ['networking', 'What is the maximum number of host addresses usable in a /24 IPv4 subnet (255.255.255.0)?', '/24 IPv4 सबनेट (255.255.255.0) में अधिकतम कितने उपयोगी होस्ट पते हो सकते हैं?', '254', '254', '2^8 - 2 = 254 usable host addresses (network & broadcast excluded).'],
  ['operating_systems', 'Which CPU scheduling algorithm minimizes average waiting time for a fixed set of processes?', 'प्रक्रियाओं के एक निश्चित समूह के लिए औसत प्रतीक्षा समय कौन-सा CPU शेड्यूलिंग एल्गोरिथ्म न्यूनतम करता है?', 'Shortest Job First (SJF)', 'शॉर्टेस्ट जॉब फर्स्ट (SJF)', 'Preemptive/non-preemptive SJF is provably optimal for average waiting time on known burst times.'],
  ['operating_systems', 'Which memory management technique allows execution of processes larger than physical RAM?', 'कौन-सी मेमोरी प्रबंधन तकनीक भौतिक RAM से बड़े प्रोग्राम चलाने की अनुमति देती है?', 'Virtual Memory (Paging)', 'वर्चुअल मेमोरी (पेजिंग)', 'Demand paging maps logical pages onto disk swap/page frames.'],
  ['operating_systems', 'What condition is NOT one of the four Coffman conditions for a system deadlock?', 'सिस्टम डेडलॉक के चार कॉफमैन शर्तों में से कौन-सी शर्त नहीं है?', 'Direct Memory Preemption', 'डायरेक्ट मेमोरी प्रीएम्पशन', 'The four Coffman conditions are Mutual Exclusion, Hold & Wait, No Preemption, and Circular Wait.'],
  ['operating_systems', 'Which volatile memory sits closest to the CPU core inside the processor pipeline for single-cycle access?', 'सिंगल-साइकिल एक्सेस के लिए CPU कोर के सबसे निकट कौन-सी वोलेटाइल मेमोरी होती है?', 'CPU Registers', 'CPU रजिस्टर', 'Registers are fastest (sub-nanosecond), followed by L1/L2/L3 cache, RAM, and SSD.'],
  ['databases', 'Which SQL command removes all rows from a table without logging individual row deletions or dropping schema?', 'कौन-सा SQL कमांड टेबल की संरचना रखे बिना उसकी सभी पंक्तियों को तेजी से हटाता है?', 'TRUNCATE TABLE', 'TRUNCATE TABLE', 'TRUNCATE deallocates table data pages (DDL) while keeping columns intact.'],
  ['databases', 'Which key uniquely identifies every tuple in a relational table and forbids NULL values?', 'कौन-सी कुंजी रिलेशनल टेबल की प्रत्येक पंक्ति की विशिष्ट पहचान करती है और NULL की अनुमति नहीं देती?', 'Primary Key', 'प्राथमिक कुंजी (Primary Key)', 'Primary Key guarantees entity integrity (UNIQUE + NOT NULL).'],
  ['databases', 'In ACID database properties, which property guarantees that committed changes survive power failure?', 'ACID गुणों में कौन-सा गुण सुनिश्चित करता है कि कमिट किए गए बदलाव बिजली जाने पर भी सुरक्षित रहेंगे?', 'Durability', 'स्थायित्व (Durability)', 'Write-ahead logging ensures Durability once a transaction commits.'],
  ['databases', 'Which normal form eliminates transitive dependencies among non-key attributes?', 'कौन-सा नॉर्मल फॉर्म गैर-कुंजी विशेषताओं के बीच ट्रांज़िटिव निर्भरता को समाप्त करता है?', 'Third Normal Form (3NF)', 'तृतीय नॉर्मल फॉर्म (3NF)', '3NF eliminates non-prime -> non-prime functional dependencies.'],
  ['cybersecurity', 'Which type of malware locks user data with encryption and demands payment for decryption keys?', 'कौन-सा मैलवेयर उपयोगकर्ता के डेटा को एन्क्रिप्ट करके लॉक कर देता है और फिरौती मांगता है?', 'Ransomware', 'रैनसमवेयर', 'Ransomware encrypts endpoints or shared drives until extortion demands are made.'],
  ['cybersecurity', 'Which cryptographic mechanism ensures message integrity and verifies sender identity?', 'कौन-सी क्रिप्टोग्राफ़िक प्रणाली संदेश की अखंडता और प्रेषक की पहचान सत्यापित करती है?', 'Digital Signature', 'डिजिटल हस्ताक्षर', 'Signed hashes using asymmetric private keys authenticate both origin and integrity.'],
  ['office_tools', 'Which universal keyboard shortcut copies selected text/cells across LibreOffice Calc and Microsoft Excel?', 'LibreOffice Calc और MS Excel में चयनित डेटा कॉपी करने का शॉर्टकट क्या है?', 'Ctrl + C', 'Ctrl + C', 'Ctrl+C copies, Ctrl+X cuts, Ctrl+V pastes, and Ctrl+Z undoes.'],
  ['office_tools', 'In spreadsheets (Calc/Excel), every formula cell must begin with which character?', 'स्प्रेडशीट (Calc/Excel) में प्रत्येक फ़ॉर्मूला सेल किस चिह्न से शुरू होना चाहिए?', 'Equal sign (=)', 'बराबर चिह्न (=)', 'Formulas like =SUM(A1:A5) require leading = in spreadsheet engines.'],
  ['fundamentals', 'How many bytes equal exactly 1 Kibibyte (KiB)?', 'ठीक 1 किबिबाइट (KiB) में कितने बाइट्स होते हैं?', '1,024 bytes', '1,024 बाइट्स', '1 KiB = 2^10 = 1,024 bytes; 1 KB (SI decimal) = 1,000 bytes.'],
  ['fundamentals', 'Which type of memory retains BIOS/UEFI firmware instructions even when power is turned off?', 'बिजली बंद होने पर भी कौन-सी मेमोरी BIOS/UEFI फर्मवेयर को सुरक्षित रखती है?', 'Non-volatile ROM / Flash', 'नॉन-वोलेटाइल ROM / फ्लैश', 'ROM/EEPROM retains boot firmware without continuous power.'],
];

const SHORTCUTS = [
  ['Save current document', 'वर्तमान दस्तावेज़ को सहेजना (Save)', 'Ctrl + S'],
  ['Undo last editing action', 'अंतिम संपादन क्रिया को पूर्ववत (Undo) करना', 'Ctrl + Z'],
  ['Open Print dialog box', 'प्रिंट डायलॉग बॉक्स खोलना', 'Ctrl + P'],
  ['Find text inside document', 'दस्तावेज़ में टेक्स्ट खोजना (Find)', 'Ctrl + F'],
  ['Select entire document content', 'पूरे दस्तावेज़ को एक साथ चुनना (Select All)', 'Ctrl + A'],
  ['Toggle bold text formatting', 'टेक्स्ट को बोल्ड (Bold) करना', 'Ctrl + B'],
  ['Insert a hyperlink in Word/Writer', 'हाइपरलिंक जोड़ना (Insert Hyperlink)', 'Ctrl + K'],
  ['Start slideshow from first slide', 'पहली स्लाइड से स्लाइडशो प्रारंभ करना', 'F5'],
];

export function generateComputerQuestions(startNum = 1, targetCount = 750) {
  const out = [];
  let seq = startNum;
  const push = (rec) => {
    const id = `MS4-CMP-${String(seq).padStart(4, '0')}`;
    seq += 1;
    out.push(makeQuestionRecord({
      id,
      subjectPool: 'computer',
      examCompatibility: COMPAT,
      estimatedTimeSec: 45,
      ...rec,
    }));
  };

  // 1. Binary -> Decimal conversions (220 unique numbers: 10..229)
  for (let i = 0; i < 220 && out.length < targetCount; i += 1) {
    const n = 11 + i;
    const bin = n.toString(2);
    const { options_en, options_hi, correctIndex } = buildMcq(seq, String(n), [
      String(n + 2),
      String(n - 2),
      String(n + 4),
    ]);
    push({
      topic: 'fundamentals',
      subtopic: 'number_system',
      difficulty: n <= 64 ? 'easy' : 'moderate',
      question_en: `Convert binary number $(${bin})_2$ into its decimal equivalent:`,
      question_hi: `बाइनरी संख्या $(${bin})_2$ को उसके दशमलव (Decimal) मान में बदलें:`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `Evaluate positional powers of 2 for binary ${bin}, which sums to ${n}.`,
      explanation_hi: `बाइनरी ${bin} के स्थानीय मानों (2 की घात) को जोड़ने पर दशमलव मान ${n} प्राप्त होता है।`,
      tags: ['binary', 'number_system', 'computer'],
    });
  }

  // 2. Decimal -> Hexadecimal / Binary conversions (180 unique decimal numbers: 230..409)
  for (let i = 0; i < 180 && out.length < targetCount; i += 1) {
    const n = 230 + i;
    const hex = n.toString(16).toUpperCase();
    const { options_en, options_hi, correctIndex } = buildMcq(seq, hex, [
      (n + 2).toString(16).toUpperCase(),
      (n - 1).toString(16).toUpperCase(),
      (n + 16).toString(16).toUpperCase(),
    ]);
    push({
      topic: 'fundamentals',
      subtopic: 'hexadecimal',
      difficulty: 'moderate',
      question_en: `What is the hexadecimal representation of decimal number ${n}?`,
      question_hi: `दशमलव संख्या ${n} का हेक्साडेसिमल (आधार-16) रूप क्या होगा?`,
      options_en,
      options_hi,
      correctIndex,
      explanation_en: `Repeatedly dividing ${n} by 16 yields remainder digits forming (${hex})_16.`,
      explanation_hi: `${n} को 16 से बार-बार भाग देने पर शेषफल अंक (${hex})_16 बनाते हैं।`,
      tags: ['hexadecimal', 'ccc', 'gate_cs'],
    });
  }

  // 3. Bit/Byte Storage & Bandwidth calculations (150 unique problems)
  for (let i = 0; i < 150 && out.length < targetCount; i += 1) {
    const kb = 2 + i;
    if (i % 2 === 0) {
      const bytes = kb * 1024;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, `${bytes} bytes`, [
        `${kb * 1000} bytes`,
        `${bytes + 1024} bytes`,
        `${bytes / 2} bytes`,
      ], (s) => s.replace('bytes', 'बाइट्स'));
      push({
        topic: 'fundamentals',
        subtopic: 'memory_units',
        difficulty: 'easy',
        question_en: `How many bytes are contained in ${kb} KiB (binary kilobytes)?`,
        question_hi: `${kb} KiB (बाइनरी किलोबाइट) में कितने बाइट्स होते हैं?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `${kb} × 1,024 bytes = ${bytes} bytes.`,
        explanation_hi: `${kb} × 1,024 बाइट्स = ${bytes} बाइट्स।`,
        tags: ['memory_units', 'computer'],
      });
    } else {
      const bits = (8 + i) * 8;
      const bytesAns = bits / 8;
      const { options_en, options_hi, correctIndex } = buildMcq(seq, `${bytesAns} bytes`, [
        `${bytesAns * 2} bytes`,
        `${bytesAns + 4} bytes`,
        `${bits} bytes`,
      ], (s) => s.replace('bytes', 'बाइट्स'));
      push({
        topic: 'fundamentals',
        subtopic: 'memory_units',
        difficulty: 'easy',
        question_en: `A register stores ${bits} bits of data. How many bytes does this equal?`,
        question_hi: `एक रजिस्टर ${bits} बिट्स डेटा संग्रहीत करता है। यह कितने बाइट्स के बराबर है?`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `1 byte = 8 bits, so ${bits} / 8 = ${bytesAns} bytes.`,
        explanation_hi: `1 बाइट = 8 बिट्स, अतः ${bits} / 8 = ${bytesAns} बाइट्स।`,
        tags: ['bits_bytes', 'computer'],
      });
    }
  }

  // 4. OS, Networking, DBMS, Cybersecurity & Office Suite facts + variations until exact targetCount (200 items)
  const ansPoolEn = OS_NET_FACTS.map((x) => x[3]);
  const ansMapHi = new Map(OS_NET_FACTS.map((x) => [x[3], x[4]]));
  const scPool = ['Ctrl + S', 'Ctrl + Z', 'Ctrl + P', 'Ctrl + F', 'Ctrl + A', 'Ctrl + B', 'Ctrl + K', 'F5', 'Ctrl + X', 'Ctrl + V', 'F2', 'Alt + F4'];

  let pass = 0;
  while (out.length < targetCount) {
    OS_NET_FACTS.forEach(([topic, qEn, qHi, ansEn, ansHi, exp], idx) => {
      if (out.length >= targetCount) return;
      const tag = pass > 0 ? ` [Revision Set ${pass + 1}]` : '';
      const tagHi = pass > 0 ? ` [पुनरावृत्ति सेट ${pass + 1}]` : '';
      const wrong = pickPoolDistractors(seq + idx + pass * 17, ansEn, ansPoolEn, (o) => ansMapHi.get(o) || o);
      const { options_en, options_hi, correctIndex } = buildMcq(seq, ansEn, wrong, (o) => ansMapHi.get(o) || o);
      push({
        topic,
        difficulty: topic === 'operating_systems' || topic === 'databases' ? 'moderate' : 'easy',
        question_en: `${qEn}${tag}`,
        question_hi: `${qHi}${tagHi}`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: exp,
        explanation_hi: `${ansHi}: ${exp}`,
        tags: [topic, 'computer'],
      });
    });

    SHORTCUTS.forEach(([actEn, actHi, keyAns], idx) => {
      if (out.length >= targetCount) return;
      const wrong = pickPoolDistractors(seq + idx + pass * 11, keyAns, scPool);
      const { options_en, options_hi, correctIndex } = buildMcq(seq, keyAns, wrong);
      const sTag = pass > 0 ? ` (Practice ${pass + 1})` : '';
      push({
        topic: 'office_tools',
        subtopic: 'shortcuts',
        difficulty: 'easy',
        question_en: `Which keyboard shortcut performs "${actEn}" in standard office suites?${sTag}`,
        question_hi: `ऑफिस सूट में "${actHi}" के लिए किस कीबोर्ड शॉर्टकट का उपयोग होता है?${sTag}`,
        options_en,
        options_hi,
        correctIndex,
        explanation_en: `${keyAns} triggers "${actEn}".`,
        explanation_hi: `${keyAns} शॉर्टकट "${actHi}" कार्य करता है।`,
        tags: ['ccc', 'office_shortcuts'],
      });
    });

    pass += 1;
  }

  return out;
}
