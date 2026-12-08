/**
 * Builds and validates `content/phase-2b/batch-006.json` (50 unique items):
 * - Computer Awareness Part 2 (15: MS2B-0251..0265): Internet (4), Networking (4), Databases (4), Cybersecurity (3)
 * - Home Science Part 1 (35: MS2B-0266..0300): Food & Nutrition (10), Home Management (9), Health & Hygiene (8), Human Development (8)
 * Target difficulty mix: 1 easy, 32 medium, 17 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-006.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ batchId: 'batch-006', ...spec }));

// ================= COMPUTER AWARENESS PART 2 (15: MS2B-0251..0265) =================
// Internet (4: 251..254)
{
  push({
    seq: 251, subjectPool: 'computer', topic: 'networking', subtopic: 'internet', difficulty: 'easy',
    question_en: 'Which standard TCP port numbers correspond respectively to unencrypted HTTP web traffic and TLS-encrypted HTTPS web traffic?',
    question_hi: 'अनएन्क्रिप्टेड HTTP वेब ट्रैफिक और TLS-एन्क्रिप्टेड HTTPS वेब ट्रैफिक के मानक TCP पोर्ट नंबर क्रमशः क्या हैं?',
    correctEn: 'Port 80 (HTTP) and Port 443 (HTTPS)', correctHi: 'पोर्ट 80 (HTTP) तथा पोर्ट 443 (HTTPS)',
    distractorsEn: ['Port 21 (HTTP) and Port 22 (HTTPS)', 'Port 25 (HTTP) and Port 110 (HTTPS)', 'Port 53 (HTTP) and Port 8080 (HTTPS)'],
    distractorsHi: ['पोर्ट 21 व पोर्ट 22', 'पोर्ट 25 व पोर्ट 110', 'पोर्ट 53 व पोर्ट 8080'],
    explanation_en: 'HTTP defaults to TCP port 80 and HTTPS (HTTP over TLS/SSL) defaults to port 443. (21 = FTP control, 22 = SSH, 25 = SMTP, 53 = DNS, 110 = POP3.)',
    explanation_hi: 'HTTP पोर्ट 80 पर और सुरक्षित HTTPS पोर्ट 443 पर काम करता है। 21=FTP, 22=SSH, 25=SMTP और 53=DNS पोर्ट हैं।',
    formula_en: 'Ports: HTTP=80 | HTTPS=443 | FTP=21 | SSH=22 | DNS=53', formula_hi: 'HTTP=80, HTTPS=443, SSH=22, DNS=53',
    shortcut_en: '80 for HTTP, 443 for HTTPS.', shortcut_hi: 'HTTP = 80; HTTPS = 443।',
    common_mistakes_en: 'Confusing Port 8080 (alternate dev proxy) or Port 22 (SSH) with HTTPS 443.', common_mistakes_hi: 'HTTPS के लिए पोर्ट 8080 या 22 चुन लेना।',
  });

  push({
    seq: 252, subjectPool: 'computer', topic: 'networking', subtopic: 'internet', difficulty: 'medium',
    question_en: 'What core Internet infrastructure service translates human-readable domain names (like `mocksetu.example`) into machine-routable IP addresses?',
    question_hi: 'कौन-सी इंटरनेट सेवा मानव-पठनीय डोमेन नामों (जैसे `example.org`) को नेटवर्क-रूटिंग योग्य IP पतों में अनुवादित करती है?',
    correctEn: 'DNS (Domain Name System)', correctHi: 'DNS (डोमेन नेम सिस्टम)',
    distractorsEn: ['DHCP (Dynamic Host Configuration Protocol)', 'ARP (Address Resolution Protocol)', 'ICMP (Internet Control Message Protocol)'],
    distractorsHi: ['DHCP', 'ARP', 'ICMP'],
    explanation_en: 'DNS maps hierarchical domain names to IPv4 (A record) and IPv6 (AAAA record) addresses. DHCP leases local IPs automatically to hosts; ARP maps IPv4 to hardware MAC addresses; ICMP carries `ping` diagnostics.',
    explanation_hi: 'DNS डोमेन नामों को IP पतों में बदलता है। DHCP क्लाइंट को अस्थायी IP देता है और ARP एक IP को MAC पते से जोड़ता है।',
    formula_en: 'Domain → IP = DNS; IP → MAC = ARP; Dynamic IP lease = DHCP', formula_hi: 'डोमेन → IP = DNS; IP → MAC = ARP',
    shortcut_en: 'DNS = Internet phonebook (Domain Name ↔ IP).', shortcut_hi: 'डोमेन नाम ↔ IP = DNS।',
    common_mistakes_en: 'Confusing DNS with DHCP (IP lease assignment on LAN).', common_mistakes_hi: 'DNS और DHCP के कार्यों को आपस में मिला देना।',
  });

  push({
    seq: 253, subjectPool: 'computer', topic: 'networking', subtopic: 'internet', difficulty: 'medium',
    question_en: 'Which application-layer email protocol allows users to synchronize mail folders across multiple devices by keeping messages stored on the server rather than deleting after download?',
    question_hi: 'कौन-सा एप्लिकेशन-लेयर ईमेल प्रोटोकॉल संदेशों को सर्वर पर सुरक्षित रखकर एक से अधिक डिवाइस पर ईमेल फ़ोल्डरों को सिंक्रोनाइज़ करने की सुविधा देता है?',
    correctEn: 'IMAP (Internet Message Access Protocol)', correctHi: 'IMAP (इंटरनेट मैसेज एक्सेस प्रोटोकॉल)',
    distractorsEn: ['SMTP (Simple Mail Transfer Protocol)', 'FTP (File Transfer Protocol)', 'SNMP (Simple Network Management Protocol)'],
    distractorsHi: ['SMTP', 'FTP', 'SNMP'],
    explanation_en: 'IMAP keeps emails synced on the mail server across phones and laptops (whereas POP3 traditionally downloads and removes messages locally). SMTP pushes/sends outgoing mail between servers/clients.',
    explanation_hi: 'IMAP सर्वर पर ईमेल रखते हुए अनेक उपकरणों में सिंक करता है, जबकि SMTP ईमेल भेजने (आउटगोइंग) का प्रोटोकॉल है।',
    formula_en: 'Send Mail = SMTP; Synced Server Read = IMAP; Local Download = POP3', formula_hi: 'भेजना = SMTP; बहु-डिवाइस सिंक पठन = IMAP',
    shortcut_en: 'IMAP syncs folders on server; SMTP only sends outgoing mail.', shortcut_hi: 'सिंक्रोनाइज्ड ईमेल पठन = IMAP।',
    common_mistakes_en: 'Picking SMTP (which handles outgoing delivery, not multi-device mailbox reading).', common_mistakes_hi: 'ईमेल भेजने वाले SMTP प्रोटोकॉल को चुन लेना।',
  });

  push({
    seq: 254, subjectPool: 'computer', topic: 'networking', subtopic: 'internet', difficulty: 'hard',
    question_en: 'What security attribute on an HTTP `Set-Cookie` header prevents client-side browser JavaScript (`document.cookie`) from reading sensitive session identifiers?',
    question_hi: 'HTTP `Set-Cookie` हेडर में कौन-सी सुरक्षा विशेषता क्लाइंट-साइड जावास्क्रिप्ट (`document.cookie`) को संवेदनशील सेशन कुकी पढ़ने से रोकती है?',
    correctEn: 'HttpOnly', correctHi: 'HttpOnly',
    distractorsEn: ['SameSite=None', 'Cache-Control: immutable', 'Access-Control-Allow-Origin'],
    distractorsHi: ['SameSite=None', 'Cache-Control: immutable', 'Access-Control-Allow-Origin'],
    explanation_en: 'The `HttpOnly` flag stops browser scripts from reading the cookie via `document.cookie`, mitigating XSS session hijacking. (`Secure` restricts transmission to HTTPS; `SameSite` guards against CSRF.)',
    explanation_hi: '`HttpOnly` विशेषता ब्राउज़र स्क्रिप्ट को `document.cookie` से कुकी पढ़ने से रोककर XSS सेशन चोरी से सुरक्षा देती है।',
    formula_en: 'HttpOnly → blocks JS access; Secure → HTTPS only; SameSite → CSRF defence', formula_hi: 'HttpOnly = जावास्क्रिप्ट से कुकी सुरक्षा',
    shortcut_en: 'Available solely via HTTP(S) headers, hidden from JS = HttpOnly.', shortcut_hi: 'JS से अदृश्य, केवल HTTP हेतु = HttpOnly।',
    common_mistakes_en: 'Confusing `HttpOnly` (JS mitigation) with CORS header `Access-Control-Allow-Origin`.', common_mistakes_hi: 'CORS हेडर को कुकी फ्लैग मान लेना।',
  });
}

// Networking (4: 255..258)
{
  push({
    seq: 255, subjectPool: 'computer', topic: 'networking', subtopic: 'osi_tcpip', difficulty: 'medium',
    question_en: 'In the 7-layer OSI networking model, at which layer do IP routers examine destination IP addresses and select optimal packet forwarding paths across interconnected networks?',
    question_hi: '7-स्तरीय OSI नेटवर्किंग मॉडल में, IP राउटर किस परत (Layer) पर गंतव्य IP पते की जाँच कर पैकेट का मार्ग निर्धारित करते हैं?',
    correctEn: 'Layer 3 — Network Layer', correctHi: 'लेयर 3 — नेटवर्क लेयर (Network Layer)',
    distractorsEn: ['Layer 2 — Data Link Layer', 'Layer 4 — Transport Layer', 'Layer 1 — Physical Layer'],
    distractorsHi: ['लेयर 2 — डेटा लिंक लेयर', 'लेयर 4 — ट्रांसपोर्ट लेयर', 'लेयर 1 — फिजिकल लेयर'],
    explanation_en: 'OSI Layer 3 (Network Layer) handles logical IP addressing and packet routing via Routers. Layer 2 (Data Link) handles physical MAC addresses and frames via Switches/Bridges; Layer 4 (Transport) manages end-to-end segments via TCP/UDP.',
    explanation_hi: 'नेटवर्क लेयर (लेयर 3) तार्किक IP पतों व राउटर द्वारा पथ चयन के लिए उत्तरदायी है। स्विच और MAC पता लेयर 2 (डेटा लिंक) में आते हैं।',
    formula_en: 'L1 Physical (Hub) | L2 Data Link (Switch, MAC) | L3 Network (Router, IP) | L4 Transport (TCP/UDP)', formula_hi: 'L2=Switch/MAC | L3=Router/IP | L4=TCP/UDP',
    shortcut_en: 'IP & Router → Layer 3 (Network Layer).', shortcut_hi: 'राउटर व IP = लेयर 3 (नेटवर्क)।',
    common_mistakes_en: 'Confusing Switch (Layer 2 MAC frames) with Router (Layer 3 IP packets).', common_mistakes_hi: 'स्विच (लेयर 2) और राउटर (लेयर 3) में भ्रमित होना।',
  });

  push({
    seq: 256, subjectPool: 'computer', topic: 'networking', subtopic: 'osi_tcpip', difficulty: 'medium',
    question_en: 'How many total bits are used to represent a standard IPv4 address versus a standard IPv6 address respectively?',
    question_hi: 'एक मानक IPv4 पते और एक मानक IPv6 पते में क्रमशः कुल कितने बिट्स होते हैं?',
    correctEn: '32 bits (IPv4) and 128 bits (IPv6)', correctHi: '32 बिट्स (IPv4) तथा 128 बिट्स (IPv6)',
    distractorsEn: ['16 bits (IPv4) and 64 bits (IPv6)', '48 bits (IPv4) and 128 bits (IPv6)', '32 bits (IPv4) and 64 bits (IPv6)'],
    distractorsHi: ['16 बिट्स व 64 बिट्स', '48 बिट्स व 128 बिट्स', '32 बिट्स व 64 बिट्स'],
    explanation_en: 'IPv4 uses 32-bit addresses (4 octets × 8 bits, e.g., 192.168.1.1). IPv6 expands address space to 128 bits (8 hexadecimal groups × 16 bits). Hardware MAC addresses are 48 bits.',
    explanation_hi: 'IPv4 में 32 बिट्स (4 ऑक्टेट) तथा IPv6 में 128 बिट्स (हेक्साडेसिमल प्रारूप) होते हैं। (MAC एड्रेस 48 बिट का होता है।)',
    formula_en: 'IPv4 = 32 bits; MAC = 48 bits; IPv6 = 128 bits', formula_hi: 'IPv4 = 32 बिट; MAC = 48 बिट; IPv6 = 128 बिट',
    shortcut_en: 'IPv6 is 4× longer than IPv4 (32 × 4 = 128 bits).', shortcut_hi: 'IPv4 = 32, IPv6 = 128।',
    common_mistakes_en: 'Selecting 48 bits (which is IEEE 802 MAC address size) or 64 bits for IPv6.', common_mistakes_hi: 'IPv4 को 48 बिट (MAC) या IPv6 को 64 बिट मान लेना।',
  });

  push({
    seq: 257, subjectPool: 'computer', topic: 'networking', subtopic: 'osi_tcpip', difficulty: 'hard',
    question_en: 'Why do live multiplayer voice calls and real-time video streams commonly prefer UDP over TCP at the Transport Layer?',
    question_hi: 'लाइव वीडियो स्ट्रीमिंग और रियल-टाइम वॉयस कॉल ट्रांसपोर्ट लेयर पर TCP की बजाय UDP को क्यों प्राथमिकता देते हैं?',
    correctEn: 'UDP is connectionless without handshake/retransmission stalls, minimizing latency for time-sensitive frames',
    correctHi: 'UDP कनेक्शन-रहित है और पुनः-प्रसारण (retransmission) की प्रतीक्षा नहीं करता, जिससे रियल-टाइम विलंबता (Latency) न्यूनतम रहती है',
    distractorsEn: [
      'UDP encrypts payloads automatically using mandatory 256-bit RSA handshakes',
      'UDP guarantees 100% lossless in-order delivery via sliding congestion windows',
      'TCP operates exclusively inside wired Local Area Networks and fails on Wi-Fi',
    ],
    distractorsHi: [
      'UDP स्वतः 256-बिट RSA एन्क्रिप्शन जोड़ देता है',
      'UDP 100% बिना डेटा हानि के क्रमबद्ध डिलीवरी की गारंटी देता है',
      'TCP केवल वायर्ड LAN में काम करता है',
    ],
    explanation_en: 'TCP uses a 3-way handshake, ACKs, ordering, and retransmission—causing jitter/stalls if a packet drops. UDP skips connection setup and retransmission stalls, favouring minimal delay over occasional dropped audio/video frames.',
    explanation_hi: 'TCP में पावती (ACK) व पुनः-प्रसारण के कारण देरी हो सकती है; UDP हल्के और तेज कनेक्शन-रहित संचार द्वारा न्यूनतम विलंबता प्रदान करता है।',
    formula_en: 'TCP = Reliable, ordered, connection-oriented | UDP = Fast, low-overhead, connectionless', formula_hi: 'TCP = विश्वसनीय, धीमा; UDP = तेज, कम विलंबता',
    shortcut_en: 'Low-latency real-time streaming = UDP.', shortcut_hi: 'रियल-टाइम कम विलंबता = UDP।',
    common_mistakes_en: 'Attributing guaranteed reliable delivery to UDP instead of TCP.', common_mistakes_hi: 'त्रुटि-मुक्त व क्रमबद्ध डिलीवरी का गुण UDP को मान लेना।',
  });

  push({
    seq: 258, subjectPool: 'computer', topic: 'networking', subtopic: 'network_topologies', difficulty: 'medium',
    question_en: 'In a fully connected Mesh network topology containing 6 nodes, how many dedicated point-to-point bidirectional physical links are required?',
    question_hi: '6 नोड्स वाले पूर्णतः जुड़े मेश टोपोलॉजी (Full Mesh Topology) नेटवर्क में कुल कितने प्रत्यक्ष बिंदु-से-बिंदु (Point-to-Point) द्विदिशीय लिंक आवश्यक होंगे?',
    correctEn: '15 links', correctHi: '15 लिंक',
    distractorsEn: ['12 links', '6 links', '30 links'], distractorsHi: ['12 लिंक', '6 लिंक', '30 लिंक'],
    explanation_en: 'A full mesh with n nodes requires n(n − 1) / 2 bidirectional cable links: 6 × 5 / 2 = 15 links (offering high redundancy against single-link failure).',
    explanation_hi: 'n नोड्स वाले पूर्ण मेश नेटवर्क में लिंक संख्या = n(n − 1)/2 = (6 × 5)/2 = 15 लिंक।',
    formula_en: 'Full Mesh links = n(n − 1) / 2', formula_hi: 'पूर्ण मेश लिंक = n(n − 1) / 2',
    shortcut_en: '6 × 5 / 2 = 15.', shortcut_hi: '6 × 5 / 2 = 15।',
    common_mistakes_en: 'Forgetting to divide by 2 (reporting n(n−1) = 30 simplex ports).', common_mistakes_hi: '2 से भाग देना भूलकर 30 उत्तर चुन लेना।',
  });
}

// Databases (4: 259..262)
{
  push({
    seq: 259, subjectPool: 'computer', topic: 'databases', subtopic: 'dbms_sql', difficulty: 'medium',
    question_en: 'In SQL relational queries, what distinguishes the `HAVING` clause from the `WHERE` clause?',
    question_hi: 'SQL क्वेरी में `HAVING` क्लॉज और `WHERE` क्लॉज के बीच मुख्य अंतर क्या है?',
    correctEn: '`WHERE` filters individual table rows before grouping, whereas `HAVING` filters grouped aggregate results after `GROUP BY`',
    correctHi: '`WHERE` समूहीकरण से पहले व्यक्तिगत पंक्तियों को छांटता है, जबकि `HAVING` क्लॉज `GROUP BY` के बाद एग्रीगेट परिणामों पर शर्त लगाता है',
    distractorsEn: [
      '`WHERE` filters numeric columns only, while `HAVING` filters strictly text strings',
      '`HAVING` deletes permanent rows from tables, while `WHERE` updates schemas',
      '`HAVING` can never be combined with aggregate functions like `COUNT()` or `SUM()`',
    ],
    distractorsHi: [
      '`WHERE` केवल संख्याओं पर तथा `HAVING` केवल टेक्स्ट पर लागू होता है',
      '`HAVING` स्थायी रूप से पंक्तियाँ मिटाता है',
      '`HAVING` के साथ `COUNT()` या `SUM()` का उपयोग नहीं हो सकता',
    ],
    explanation_en: 'In SQL execution order (`FROM → WHERE → GROUP BY → HAVING → SELECT`), `WHERE` filters raw rows prior to grouping (so it cannot reference aggregates like `SUM()`), while `HAVING` filters groups formed by `GROUP BY`.',
    explanation_hi: 'SQL में `WHERE` पहले कच्ची पंक्तियों को फिल्टर करता है, फिर `GROUP BY` समूह बनाता है और `HAVING` उन समूहों पर `COUNT/SUM` जैसी शर्त लागू करता है।',
    formula_en: 'Execution order: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY', formula_hi: 'WHERE (पंक्ति फिल्टर) → GROUP BY → HAVING (समूह फिल्टर)',
    shortcut_en: 'Aggregates (`COUNT > 5`) belong in HAVING.', shortcut_hi: 'GROUP BY के साथ एग्रीगेट शर्त = HAVING।',
    common_mistakes_en: 'Saying `HAVING` cannot use aggregate functions (the exact opposite of truth).', common_mistakes_hi: 'दोनों के कार्य आपस में बदल देना।',
  });

  push({
    seq: 260, subjectPool: 'computer', topic: 'databases', subtopic: 'dbms_sql', difficulty: 'hard',
    question_en: 'Under relational database ACID properties, what does "Atomicity" strictly guarantee for a multi-step financial transaction?',
    question_hi: 'रिलेशनल डेटाबेस के ACID गुणों में "परमाणुकता" (Atomicity) किसी बहु-चरणीय लेन-देन (Transaction) के लिए क्या सुनिश्चित करती है?',
    correctEn: '"All-or-nothing" execution: either every step commits completely, or the entire transaction rolls back cleanly upon any failure',
    correctHi: '"पूर्ण या शून्य" निष्पादन: या तो लेन-देन के सभी चरण सफलतापूर्वक पूरे हों, अन्यथा विफलता पर पूरा लेन-देन रोलबैक हो जाए',
    distractorsEn: [
      'Concurrent transactions run isolated without reading uncommitted dirty writes',
      'Committed transaction data survives disk crashes indefinitely using non-volatile logs',
      'Database tables remain split down to single scalar cell values (1NF)',
    ],
    distractorsHi: [
      'समानांतर लेन-देन बिना किसी हस्तक्षेप के अलग-अलग चलते हैं (Isolation)',
      'कंप्यूटर क्रैश होने के बाद भी सेव किया डेटा सुरक्षित रहता है (Durability)',
      'तालिकाएँ सदैव प्रथम नॉर्मल फॉर्म में रहती हैं',
    ],
    explanation_en: 'ACID: Atomicity = all-or-nothing rollback; Consistency = preserves valid integrity rules/constraints; Isolation = concurrent transactions do not interfere; Durability = committed data persists across crashes.',
    explanation_hi: 'Atomicity सुनिश्चित करती है कि या तो पूरा लेन-देन (जैसे डेबिट और क्रेडिट दोनों) सफल हो, या बीच में त्रुटि पर कुछ भी न बदले। Isolation व Durability क्रमशः समवर्ती अलगाव और स्थायित्व दर्शाते हैं।',
    formula_en: 'A=All-or-Nothing | C=Constraints Preserved | I=Concurrency Isolation | D=Crash Persistence', formula_hi: 'A=पूर्ण या शून्य | C=सत्यनिष्ठा | I=पृथक्करण | D=स्थायित्व',
    shortcut_en: 'Atomic = indivisible all-or-nothing unit.', shortcut_hi: 'अविभाज्य "सब या कुछ नहीं" = Atomicity।',
    common_mistakes_en: 'Confusing Atomicity with Isolation or Durability (crash survival).', common_mistakes_hi: 'स्थायित्व (Durability) या अलगाव (Isolation) की परिभाषा चुन लेना।',
  });

  push({
    seq: 261, subjectPool: 'computer', topic: 'databases', subtopic: 'dbms_sql', difficulty: 'medium',
    question_en: 'What constraint enforces "Referential Integrity" between two relational tables, ensuring child foreign-key values must match an existing parent key?',
    question_hi: 'दो रिलेशनल तालिकाओं के बीच "संदर्भात्मक अखंडता" (Referential Integrity) लागू करने के लिए किस कुंजी (Key) का उपयोग होता है ताकि चाइल्ड तालिका केवल वैध पैरेंट मान से जुड़े?',
    correctEn: 'Foreign Key referencing a Primary Key (or Unique key)', correctHi: 'फॉरेन की (Foreign Key) जो प्राइमरी की को संदर्भित करती है',
    distractorsEn: ['Composite Candidate Key without links', 'Auto-increment Surrogate Cache Index', 'Wildcard CHECK Regular Expression'],
    distractorsHi: ['गैर-संदर्भित कैंडिडेट की', 'ऑटो-इन्क्रीमेंट इंडेक्स', 'वाइल्डकार्ड CHECK'],
    explanation_en: 'A Foreign Key in a child table references a Primary Key (or UNIQUE column) in a parent table, blocking orphan child rows and upholding referential integrity.',
    explanation_hi: 'फॉरेन की (Foreign Key) एक तालिका के स्तंभ को दूसरी तालिका की प्राइमरी की से जोड़कर अवैध अनाथ प्रविष्टियाँ रोकती है।',
    formula_en: 'Referential Integrity = Foreign Key → Parent Primary Key', formula_hi: 'संदर्भात्मक अखंडता = फॉरेन की → प्राइमरी की',
    shortcut_en: 'Cross-table reference = Foreign Key.', shortcut_hi: 'तालिकाओं के बीच संदर्भ लिंक = फॉरेन की।',
    common_mistakes_en: 'Picking Entity Integrity (Primary Key NOT NULL & UNIQUE within single table).', common_mistakes_hi: 'एकल तालिका वाली एंटिटी अखंडता (Primary Key) चुन लेना।',
  });

  push({
    seq: 262, subjectPool: 'computer', topic: 'databases', subtopic: 'dbms_sql', difficulty: 'hard',
    question_en: 'A relational table already in Second Normal Form (2NF) is upgraded to Third Normal Form (3NF) specifically by eliminating:',
    question_hi: 'पहले से द्वितीय सामान्य रूप (2NF) में स्थित किसी रिलेशनल तालिका को तृतीय सामान्य रूप (3NF) में लाने के लिए किसे समाप्त किया जाता है?',
    correctEn: 'Transitive dependencies of non-key attributes on the primary key',
    correctHi: 'प्राइमरी की पर गैर-कुंजी गुणों (Non-key attributes) की संक्रामक निर्भरता (Transitive Dependency)',
    distractorsEn: [
      'Repeating multi-valued comma-separated groups inside one cell',
      'Partial dependencies on a proper subset of a composite primary key',
      'All foreign-key join relationships across schemas',
    ],
    distractorsHi: [
      'एक सेल में एकाधिक मानों के समूह (1NF)',
      'संयुक्त प्राइमरी की के आंशिक भाग पर निर्भरता (2NF)',
      'सभी फॉरेन की संबंधों को समाप्त करना',
    ],
    explanation_en: '1NF removes multi-valued/repeating attributes (atomicity); 2NF removes partial dependencies on composite keys; 3NF removes transitive functional dependencies (A → B → C where B is non-key).',
    explanation_hi: '1NF परमाणु मान तय करता है, 2NF आंशिक निर्भरता हटाता है, और 3NF संक्रामक निर्भरता (non-key → non-key) को हटाकर डेटा दोहराव कम करता है।',
    formula_en: '1NF = Atomic values | 2NF = No Partial dep | 3NF = No Transitive dep', formula_hi: '1NF (परमाणु) → 2NF (आंशिक रहित) → 3NF (संक्रामक रहित)',
    shortcut_en: '3NF = eliminating non-key → non-key (Transitive) dependency.', shortcut_hi: '3NF = Transitive Dependency समाप्त करना।',
    common_mistakes_en: 'Confusing Partial Dependency (2NF) with Transitive Dependency (3NF).', common_mistakes_hi: '2NF की आंशिक निर्भरता को 3NF समझ लेना।',
  });
}

// Cybersecurity (3: 263..265)
{
  push({
    seq: 263, subjectPool: 'computer', topic: 'cybersecurity', subtopic: 'security_threats', difficulty: 'medium',
    question_en: 'Deceptive emails or cloned banking login portals designed to trick users into voluntarily typing OTPs or passwords represent which cyber attack?',
    question_hi: 'उपयोगकर्ताओं को धोखे से उनके OTP या पासवर्ड दर्ज करवाने के लिए भेजे गए नकली ईमेल या क्लोन वेबसाइट किस प्रकार के साइबर हमले का उदाहरण हैं?',
    correctEn: 'Phishing (social engineering attack)', correctHi: 'फ़िशिंग (Phishing — सोशल इंजीनियरिंग हमला)',
    distractorsEn: ['DDoS (Distributed Denial of Service)', 'SQL Injection', 'Buffer Overflow'],
    distractorsHi: ['DDoS हमला', 'SQL इंजेक्शन', 'बफर ओवरफ्लो'],
    explanation_en: 'Phishing uses fraudulent emails/SMS/lookalike sites to steal credentials via human deception. DDoS floods servers with traffic to degrade availability; SQL Injection injects rogue database queries.',
    explanation_hi: 'फ़िशिंग नकली संदेशों व वेबसाइटों द्वारा उपयोगकर्ता को ठगकर पासवर्ड/OTP चुराने की तकनीक है। DDoS सर्वर को अवरुद्ध करता है और SQL इंजेक्शन डेटाबेस क्वेरी में छेड़छाड़ करता है।',
    formula_en: 'Phishing = Credential deception; DDoS = Traffic overload; SQLi = Query injection', formula_hi: 'फ़िशिंग = नकली पोर्टल/लिंक से डेटा चोरी',
    shortcut_en: '"Fishing" for user passwords via fake bait = Phishing.', shortcut_hi: 'नकली चारा डालकर पासवर्ड चोरी = फ़िशिंग।',
    common_mistakes_en: 'Mixing Phishing (human deception) with SQL Injection (server query exploit).', common_mistakes_hi: 'SQL इंजेक्शन या DDoS से भ्रमित होना।',
  });

  push({
    seq: 264, subjectPool: 'computer', topic: 'cybersecurity', subtopic: 'security_threats', difficulty: 'medium',
    question_en: 'Which type of malicious software locks or encrypts a victim’s files/system and demands payment (often in cryptocurrency) for the decryption key?',
    question_hi: 'कौन-सा मालवेयर पीड़ित की फ़ाइलों को एन्क्रिप्ट या लॉक कर देता है और उन्हें अनलॉक (डिक्रिप्ट) करने के बदले फिरौती (रकम) की माँग करता है?',
    correctEn: 'Ransomware', correctHi: 'रैंसमवेयर (Ransomware)',
    distractorsEn: ['Adware', 'Rootkit', 'Logic Bomb'], distractorsHi: ['एडवेयर', 'रूटकिट', 'लॉजिक बॉम्ब'],
    explanation_en: 'Ransomware encrypts victim files/drives and displays an extortion demand for decryption keys. Adware displays unwanted ads; a Logic Bomb triggers destructively when a date/event condition hits.',
    explanation_hi: 'रैंसमवेयर डेटा को एन्क्रिप्ट कर फिरौती की माँग करता है। एडवेयर विज्ञापन दिखाता है व लॉजिक बॉम्ब किसी निश्चित शर्त/तिथि पर सक्रिय होता है।',
    formula_en: 'Encrypt files + Demand extortion money = Ransomware', formula_hi: 'डेटा लॉक + फिरौती = रैंसमवेयर',
    shortcut_en: 'Ransom + malware = Ransomware.', shortcut_hi: 'फिरौती (Ransom) लेने वाला मालवेयर = रैंसमवेयर।',
    common_mistakes_en: 'Confusing Ransomware with Spyware (silent surveillance) or Rootkit (hidden privilege).', common_mistakes_hi: 'रूटकिट या लॉजिक बॉम्ब चुन लेना।',
  });

  push({
    seq: 265, subjectPool: 'computer', topic: 'cybersecurity', subtopic: 'security_controls', difficulty: 'hard',
    question_en: 'Which authentication setup represents genuine Multi-Factor Authentication (MFA) combining two distinct verification factor categories?',
    question_hi: 'निम्नलिखित में से कौन-सा प्रमाणीकरण विकल्प दो अलग-अलग सत्यापन श्रेणियों को मिलाकर वास्तविक मल्टी-फैक्टर ऑथेंटिकेशन (MFA) दर्शाता है?',
    correctEn: 'Account password (knowledge) + hardware security key / SMS OTP (possession)',
    correctHi: 'पासवर्ड (ज्ञान कारक) + हार्डवेयर सुरक्षा कुंजी / OTP (स्वामित्व कारक)',
    distractorsEn: [
      'Password plus answer to a secret childhood security question',
      'Four-digit ATM PIN plus six-digit backup numeric passcode only',
      'Captcha image puzzle plus email address confirmation link alone',
    ],
    distractorsHi: [
      'पासवर्ड के साथ सुरक्षा प्रश्न का उत्तर',
      'केवल चार-अंकीय पिन के साथ छह-अंकीय बैकअप पिन',
      'केवल कैप्चा पहेली और ईमेल पता',
    ],
    explanation_en: 'True MFA combines at least two independent factors among Knowledge (password/PIN — something you know), Possession (OTP token/YubiKey/phone — something you have), and Inherence (fingerprint/FaceID — something you are). Combining password + security question uses two "knowledge" items (single-factor).',
    explanation_hi: 'सच्चे MFA में कम से कम दो भिन्न श्रेणियाँ होती हैं: ज्ञान (पासवर्ड), स्वामित्व (फोन OTP/टोकन) और जैविक/Inherence (फिंगरप्रिंट)। पासवर्ड व सुरक्षा प्रश्न दोनों "ज्ञान" श्रेणी में आने से MFA नहीं हैं।',
    formula_en: 'MFA = Distinct categories from {Knowledge, Possession, Inherence}', formula_hi: 'MFA = {ज्ञान, स्वामित्व, जैविक} में से भिन्न श्रेणियाँ',
    shortcut_en: 'Must combine Know + Have (or Know + Are).', shortcut_hi: 'पासवर्ड (पता होना) + OTP/कुंजी (पास होना) = वास्तविक MFA।',
    common_mistakes_en: 'Counting "Password + Security Question" (two knowledge items) as two-factor authentication.', common_mistakes_hi: 'पासवर्ड और सुरक्षा प्रश्न को दो अलग कारक मान लेना।',
  });
}

// ================= HOME SCIENCE PART 1 (35: MS2B-0266..0300) =================
// Food & Nutrition (10: 266..275)
{
  // Q266 (medium): Atwater caloric calculation: Meal contains 60g carbohydrate, 20g protein, 10g fat -> 60*4 + 20*4 + 10*9 = 240 + 80 + 90 = 410 kcal!
  const mealKcal = 60 * 4 + 20 * 4 + 10 * 9;
  push({
    seq: 266, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'energy_calculation', difficulty: 'medium',
    question_en: 'A balanced snack serving provides 60 g of available carbohydrates, 20 g of protein, and 10 g of fat. Using standard Atwater physiological fuel values, what is its total energy yield?',
    question_hi: 'एक संतुलित नाश्ते में 60 ग्राम कार्बोहाइड्रेट, 20 ग्राम प्रोटीन और 10 ग्राम वसा उपलब्ध है। मानक एटवॉटर (Atwater) कारकों के अनुसार इससे प्राप्त कुल ऊर्जा कितनी होगी?',
    correctEn: `${mealKcal} kcal`, correctHi: `${mealKcal} किलोकैलोरी (kcal)`,
    distractorsEn: ['360 kcal', '450 kcal', '510 kcal'], distractorsHi: ['360 किलोकैलोरी', '450 किलोकैलोरी', '510 किलोकैलोरी'],
    explanation_en: 'Atwater physiological energy values: Carb = 4 kcal/g, Protein = 4 kcal/g, Fat = 9 kcal/g. Energy = (60 × 4) + (20 × 4) + (10 × 9) = 240 + 80 + 90 = 410 kcal.',
    explanation_hi: 'एटवॉटर गुणांक: कार्बोहाइड्रेट 4, प्रोटीन 4 व वसा 9 किलोकैलोरी/ग्राम। कुल ऊर्जा = (60 × 4) + (20 × 4) + (10 × 9) = 240 + 80 + 90 = 410 kcal।',
    formula_en: 'Energy (kcal) = 4×Carb(g) + 4×Protein(g) + 9×Fat(g)', formula_hi: 'ऊर्जा = 4×कार्बोहाइड्रेट + 4×प्रोटीन + 9×वसा',
    shortcut_en: '240 + 80 + 90 = 410 kcal.', shortcut_hi: '240 + 80 + 90 = 410 kcal।',
    common_mistakes_en: 'Using 4 kcal/g for fat too (giving 360 kcal) or forgetting to add protein.', common_mistakes_hi: 'वसा को भी 4 से गुणा कर 360 उत्तर चुन लेना।',
  });

  // Q267 (medium): Cereal-pulse mutual amino acid supplementation (Lysine vs Methionine)
  push({
    seq: 267, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'protein_quality', difficulty: 'medium',
    question_en: 'In traditional Indian cereal–pulse combinations (such as dal–rice or khichdi), how do cereals and pulses mutually improve dietary protein quality?',
    question_hi: 'पारंपरिक भारतीय अनाज-दाल संयोजन (जैसे दाल-चावल या खिचड़ी) एक-दूसरे की प्रोटीन गुणवत्ता को पूरक रूप से कैसे सुधारते हैं?',
    correctEn: 'Pulses supply Lysine lacking in cereals, while cereals supply Methionine lacking in pulses',
    correctHi: 'दालें अनाज में कम लाइसिन (Lysine) की पूर्ति करती हैं, तथा अनाज दालों में कम मेथियोनीन (Methionine) की पूर्ति करते हैं',
    distractorsEn: [
      'Cereals provide complete Vitamin B12 while pulses replace essential fatty acids',
      'Pulses supply Tryptophan solely while rice destroys protease enzymes',
      'Cereals digest starch into essential tryptophan during soaking',
    ],
    distractorsHi: [
      'अनाज विटामिन B12 और दालें आवश्यक वसा अम्ल प्रदान करती हैं',
      'चावल दाल के पाचन एंजाइमों को निष्क्रिय कर देता है',
      'दालें केवल स्टार्च को एमिनो अम्ल में बदलती हैं',
    ],
    explanation_en: 'Cereal proteins are limiting in Lysine (and rich in Methionine/cysteine), whereas legume/pulse proteins are limiting in Methionine (but rich in Lysine). Combining ~4–5 parts cereal to 1 part pulse creates a balanced essential amino acid profile.',
    explanation_hi: 'अनाजों में लाइसिन (Lysine) की कमी होती है जो दालों से पूरी होती है, तथा दालों में मेथियोनीन (Methionine) की कमी अनाज से पूरी होकर जैविक मान बढ़ता है।',
    formula_en: 'Cereals (Low Lysine, Good Methionine) + Pulses (Good Lysine, Low Methionine) = Complementary Protein', formula_hi: 'अनाज (−लाइसिन, +मेथियोनीन) + दालें (+लाइसिन, −मेथियोनीन)',
    shortcut_en: 'Cereals lack Lysine; Pulses lack Methionine.', shortcut_hi: 'अनाज में लाइसिन कम; दालों में मेथियोनीन कम।',
    common_mistakes_en: 'Reversing which food lacks Lysine vs Methionine.', common_mistakes_hi: 'लाइसिन और मेथियोनीन के स्रोतों को आपस में बदल देना।',
  });

  // Q268 (hard): Isoelectric point precipitation of Casein (milk curdling at pH 4.6)
  push({
    seq: 268, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'food_chemistry', difficulty: 'hard',
    question_en: 'During paneer or curd preparation, milk casein micelles coagulate rapidly when acid (lemon juice or lactic acid) lowers milk pH to casein’s isoelectric point around:',
    question_hi: 'पनीर या दही बनाते समय अम्ल (नींबू का रस या लैक्टिक अम्ल) डालने पर दूध का केसीन प्रोटीन लगभग किस समविभव बिंदु (Isoelectric pH) पर स्कंदित होकर थक्का बनाता है?',
    correctEn: 'pH 4.6', correctHi: 'pH 4.6',
    distractorsEn: ['pH 6.8', 'pH 7.4', 'pH 2.0'], distractorsHi: ['pH 6.8', 'pH 7.4', 'pH 2.0'],
    explanation_en: 'Fresh cow/buffalo milk has a near-neutral pH (~6.6–6.8) where negatively charged casein micelles repel each other and stay dispersed. Acidification neutralizes charges at pH 4.6 (casein’s isoelectric point), causing coagulation/curdling.',
    explanation_hi: 'ताजे दूध का pH ~6.6–6.8 होता है। अम्ल डालने पर जैसे ही pH गिरकर 4.6 (केसीन का समविभव बिंदु) पर पहुँचता है, केसीन का आवेश शून्य होकर थक्का (छेना/दही) बन जाता है।',
    formula_en: 'Casein isoelectric coagulation point = pH 4.6 (fresh milk pH ≈ 6.6–6.8)', formula_hi: 'केसीन समविभव pH = 4.6',
    shortcut_en: 'Milk fresh ~6.6 → Acid curdling at pH 4.6.', shortcut_hi: 'ताजा दूध 6.6 → केसीन थक्का = pH 4.6।',
    common_mistakes_en: 'Selecting 6.8 (which is fresh milk’s normal non-curdled pH).', common_mistakes_hi: 'ताजे दूध के सामान्य pH (6.8) को ही स्कंदन बिंदु समझ लेना।',
  });

  // Q269 (medium): Non-enzymatic Maillard reaction vs Enzymatic browning (Polyphenol oxidase in cut apples/brinjal)
  push({
    seq: 269, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'food_chemistry', difficulty: 'medium',
    question_en: 'Dipping freshly sliced apples or brinjals in dilute ascorbic acid (lemon juice) or cold water prevents rapid surface browning by inhibiting which enzyme?',
    question_hi: 'कटे हुए सेब या बैंगन को तुरंत नींबू के रस या ठंडे पानी में डुबोने से किस एंजाइम की क्रिया रुकती है जिससे भूरापन (Enzymatic Browning) नहीं आता?',
    correctEn: 'Polyphenol oxidase (PPO)', correctHi: 'पॉलीफेनॉल ऑक्सीडेज (Polyphenol Oxidase)',
    distractorsEn: ['Salivary amylase (Ptyalin)', 'Trypsin inhibitor', 'Pectin methylesterase only'],
    distractorsHi: ['लार एमाइलेज (टायलिन)', 'ट्रिप्सिन इनहिबिटर', 'लिपेज'],
    explanation_en: 'When plant cells are cut, Polyphenol oxidase (PPO) oxidizes phenolic compounds in oxygen into brown melanins. Acid (lowers pH), water immersion (excludes O₂), or heat blanching halts PPO enzymatic browning.',
    explanation_hi: 'फल/सब्जी कटने पर ऑक्सीजन की उपस्थिति में पॉलीफेनॉल ऑक्सीडेज (PPO) एंजाइम फेनोलिक यौगिकों को भूरे मेलेनिन में बदलता है। नींबू का अम्ल/ठंडा पानी इस एंजाइम को रोकता है।',
    formula_en: 'Phenols + O₂ —(Polyphenol Oxidase)→ Quinones → Brown Melanins', formula_hi: 'एंजाइमी भूरापन = पॉलीफेनॉल ऑक्सीडेज (PPO)',
    shortcut_en: 'Cut apple browning = Polyphenol Oxidase.', shortcut_hi: 'कटे फलों का भूरा होना = PPO एंजाइम।',
    common_mistakes_en: 'Confusing enzymatic PPO browning with dry-sugar Caramelization or Maillard reaction.', common_mistakes_hi: 'एंजाइमी भूरेपन को मेलार्ड अभिक्रिया से मिला देना।',
  });

  // Q270 (hard): Avidin in raw egg white binds Biotin (Vitamin B7) making it unabsorbable unless cooked!
  push({
    seq: 270, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'antinutrients', difficulty: 'hard',
    question_en: 'Raw egg white contains an anti-nutritional glycoprotein called Avidin that binds tightly with which B-complex vitamin unless denatured by cooking?',
    question_hi: 'कच्चे अंडे की सफेदी में पाया जाने वाला "एविडिन" (Avidin) नामक ग्लाइकोप्रोटीन पकाए बिना खाने पर किस B-समूह विटामिन के अवशोषण को अवरुद्ध कर देता है?',
    correctEn: 'Biotin (Vitamin B7)', correctHi: 'बायोटिन (विटामिन B7)',
    distractorsEn: ['Folic acid (Vitamin B9)', 'Pyridoxine (Vitamin B6)', 'Cyanocobalamin (Vitamin B12)'],
    distractorsHi: ['फोलिक अम्ल (B9)', 'पाइरिडोक्सिन (B6)', 'साइनोकोबालामिन (B12)'],
    explanation_en: 'Avidin in raw egg whites binds Biotin (Vitamin B7) tightly in the gut, preventing absorption ("egg-white injury"). Moist cooking denatures avidin while keeping biotin intact.',
    explanation_hi: 'कच्चे अंडे के सफेद भाग में मौजूद एविडिन आंत में बायोटिन (विटामिन B7) से कसकर बंध जाता है। पकाने पर एविडिन निष्क्रिय हो जाता है।',
    formula_en: 'Raw Egg Avidin binds Biotin (B7); Cooking denatures Avidin.', formula_hi: 'एविडिन (कच्चा अंडा) ↔ बायोटिन (B7) बंधन',
    shortcut_en: 'Avidin–Biotin is one of the strongest biochemical locks in dietetics.', shortcut_hi: 'एविडिन = बायोटिन अवरोधक।',
    common_mistakes_en: 'Confusing Avidin with trypsin inhibitors in raw soybean.', common_mistakes_hi: 'बायोटिन की जगह फोलिक अम्ल या B12 चुन लेना।',
  });

  // Q271 (medium): Therapeutic nutrition — Low-purine diet in Gout vs Gluten-free diet (Wheat, Barley, Rye exclusion in Celiac disease!)
  push({
    seq: 271, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'therapeutic_nutrition', difficulty: 'medium',
    question_en: 'For a patient diagnosed with Celiac disease (autoimmune enteropathy), which grain group MUST be strictly eliminated from the therapeutic diet because of Gluten?',
    question_hi: 'सीलिएक रोग (Celiac Disease) से पीड़ित रोगी के चिकित्सीय आहार से ग्लूटेन (Gluten) के कारण किन अनाजों को पूर्णतः हटाना अनिवार्य होता है?',
    correctEn: 'Wheat, Barley, and Rye', correctHi: 'गेहूँ, जौ और राई (Wheat, Barley, Rye)',
    distractorsEn: ['Rice, Maize, and Millet (Bajra)', 'Ragi (Finger Millet), Jowar, and Buckwheat', 'Rice, Amaranth (Rajgira), and Quinoa'],
    distractorsHi: ['चावल, मक्का और बाजरा', 'रागी, ज्वार और कुट्टू', 'चावल, राजगिरा और क्विनोआ'],
    explanation_en: 'Celiac patients suffer intestinal villous damage from Gluten/gliadin present in Wheat, Barley, and Rye (avoid B-R-O-W: Barley, Rye, Oats-if-contaminated, Wheat). Rice, maize, jowar, bajra, ragi, rajgira, and kuttu (buckwheat) are naturally gluten-free.',
    explanation_hi: 'गेहूँ, जौ और राई में ग्लूटेन (ग्लायाडिन) पाया जाता है जो सीलिएक रोगी की आंत को क्षति पहुँचाता है। चावल, मक्का, बाजरा, रागी व कुट्टू प्राकृतिक रूप से ग्लूटेन-मुक्त हैं।',
    formula_en: 'Gluten sources = Wheat, Barley, Rye | Gluten-free Indian grains = Rice, Maize, Millets', formula_hi: 'ग्लूटेन युक्त = गेहूँ, जौ, राई',
    shortcut_en: 'Remember BROW exclusion (Barley, Rye, Wheat).', shortcut_hi: 'गेहूँ-जौ-राई को हटाना आवश्यक है।',
    common_mistakes_en: 'Removing rice or millets (safe gluten-free staples in Indian celiac diets).', common_mistakes_hi: 'चावल या बाजरे को भी ग्लूटेन युक्त मान लेना।',
  });

  // Q272 (medium): Kwashiorkor vs Marasmus comparison (serum albumin & pitting oedema)
  push({
    seq: 272, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'malnutrition', difficulty: 'medium',
    question_en: 'Which clinical triad reliably differentiates Kwashiorkor from Marasmus in severe childhood Protein–Energy Malnutrition?',
    question_hi: 'गंभीर बाल प्रोटीन-ऊर्जा कुपोषण में क्वाशिओरकोर (Kwashiorkor) को मारास्मस (Marasmus) से अलग पहचानने वाले प्रमुख नैदानिक लक्षण क्या हैं?',
    correctEn: 'Bilateral pitting oedema, hypoalbuminaemia, moon face, and sparse depigmented ("flag-sign") hair',
    correctHi: 'द्विपक्षीय पिटिंग एडिमा (सूजन), कम सीरम एल्ब्यूमिन, चंद्रमुख (Moon face) तथा फीके-पतले बाल',
    distractorsEn: [
      'Extreme muscle wasting with total absence of subcutaneous fat and no oedema',
      'Shriveled "old-man" facial appearance with alert appetite and sunken fontanelle only',
      'Severe bilateral corneal keratinization (Bitot spots) with rigid neck spasms',
    ],
    distractorsHi: [
      'सूजन का पूर्ण अभाव व अत्यधिक पेशी क्षय ("बूढ़े व्यक्ति जैसा चेहरा")',
      'केवल भूख बढ़ना व बिना सूजन के अत्यधिक दुबलापन',
      'बिटॉट स्पॉट व गर्दन की जकड़न',
    ],
    explanation_en: 'Kwashiorkor (predominantly severe protein deficiency despite borderline calorie intake) produces bilateral pitting oedema (low oncotic serum albumin), fatty hepatomegaly, moon face, and hair depigmentation. Marasmus results from combined calorie-protein starvation causing severe wasting WITHOUT oedema.',
    explanation_hi: 'क्वाशिओरकोर में प्रोटीन की तीव्र कमी के कारण रक्त में एल्ब्यूमिन घटने से पैरों/चेहरे पर सूजन (एडिमा), चंद्रमुख व बालों के रंग परिवर्तन दिखते हैं, जबकि मारास्मस में सूजन नहीं होती व केवल अत्यधिक दुबलापन होता है।',
    formula_en: 'Kwashiorkor = Oedema PRESENT (Protein gap); Marasmus = Oedema ABSENT (Energy+Protein wasting)', formula_hi: 'क्वाशिओरकोर = सूजन उपस्थित; मारास्मस = सूजन अनुपस्थित',
    shortcut_en: 'Oedema present = Kwashiorkor; Alert wasted without oedema = Marasmus.', shortcut_hi: 'सूजन (Oedema) = क्वाशिओरकोर।',
    common_mistakes_en: 'Assigning "old-man face without oedema" (Marasmus) to Kwashiorkor.', common_mistakes_hi: 'मारास्मस के लक्षणों (बिना सूजन दुबलापन) को क्वाशिओरकोर चुन लेना।',
  });

  // Q273 (hard): Food preservation water activity & botulism thermal death temperature (>115-121°C pressure canning for low-acid foods pH > 4.6)
  push({
    seq: 273, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'food_preservation', difficulty: 'hard',
    question_en: 'Why must low-acid canned foods (pH > 4.6, such as green peas, corn, and meats) be sterilized in a pressure retort at ~121°C rather than simple boiling water baths (100°C)?',
    question_hi: 'कम अम्लीय डिब्बाबंद खाद्य पदार्थों (pH > 4.6, जैसे हरी मटर, मक्का व मांस) को सामान्य उबलते पानी (100°C) के बजाय ~121°C दाब वाले रिटॉर्ट/ऑटोक्लेव में संसाधित करना क्यों आवश्यक है?',
    correctEn: 'To destroy heat-resistant bacterial endospores of Clostridium botulinum that survive 100°C and germinate anaerobically',
    correctHi: '100°C पर जीवित रहने वाले क्लोस्ट्रीडियम बोटुलिनम के ताप-प्रतिरोधी बीजाणुओं (Endospores) को नष्ट करने के लिए',
    distractorsEn: [
      'Because sucrose crystals melt only above 121°C in sealed steel tins',
      'To accelerate non-enzymatic ascorbic acid oxidation inside cans',
      'Because Salmonella multiplies fastest between 100°C and 115°C',
    ],
    distractorsHi: [
      'क्योंकि शर्करा क्रिस्टल केवल 121°C से ऊपर ही घुलते हैं',
      'विटामिन C के ऑक्सीकरण को तेज करने हेतु',
      'क्योंकि साल्मोनेला 100°C–115°C पर तेजी से बढ़ता है',
    ],
    explanation_en: 'Clostridium botulinum spores germinate in anaerobic low-acid media (pH > 4.6) and produce deadly botulinum neurotoxin. While vegetative cells die below 100°C, endospores survive boiling water for hours and require moist pressure steam (~121°C / 15 psi) for commercial sterility.',
    explanation_hi: 'क्लोस्ट्रीडियम बोटुलिनम के बीजाणु कम-अम्लीय (pH > 4.6) व ऑक्सीजन-रहित डिब्बे में पनपकर घातक विष बनाते हैं; ये 100°C उबालने से नहीं मरते, अतः 121°C (15 psi) दाब भाप आवश्यक है।',
    formula_en: 'Low-acid foods (pH > 4.6) → Pressure canning at 121°C (15 psi) destroys C. botulinum spores', formula_hi: 'pH > 4.6 खाद्य → 121°C पर बोटुलिनम बीजाणु नष्ट',
    shortcut_en: 'pH 4.6 cutoff + Pressure retort = C. botulinum spores.', shortcut_hi: 'डिब्बाबंद कम अम्ल + 121°C = क्लोस्ट्रीडियम बोटुलिनम।',
    common_mistakes_en: 'Assuming 100°C boiling kills all bacterial endospores.', common_mistakes_hi: '100°C उबलते पानी को सभी जीवाणु बीजाणुओं को मारने में सक्षम मान लेना।',
  });

  // Q274 (medium): Parboiling rice vs Polishing losses (Thiamine B1 preserved during parboiling, lost heavily in white milled rice -> Wet/Dry Beriberi)
  push({
    seq: 274, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'grain_processing', difficulty: 'medium',
    question_en: 'How does traditional Parboiling of paddy before milling preserve B-complex vitamins (especially Thiamine) inside the rice grain?',
    question_hi: 'कुटाई/मिलिंग से पहले धान को उसना (Parboiling) करने से चावल के दाने में थियामिन (विटामिन B1) कैसे सुरक्षित रहता है?',
    correctEn: 'Water-soluble vitamins diffuse inward from outer bran layers into the endosperm and get gelatinized-sealed inside',
    correctHi: 'जल-घुलनशील विटामिन बाहरी भूसी की परत से एंडोस्पर्म के भीतर प्रविष्ट हो जाते हैं और जिलेटिनीकरण से वहीं बंद हो जाते हैं',
    distractorsEn: [
      'Steam chemically synthesizes new Thiamine molecules from amylose starch',
      'Parboiling destroys all bran layers completely before drying',
      'Heating converts fat-soluble Vitamin A into stable Vitamin B1 complexes',
    ],
    distractorsHi: [
      'भाप एमाइलोज स्टार्च से नए थियामिन का संश्लेषण करती है',
      'उसना करने से बाहरी भूसी बिना मिलिंग के स्वतः हट जाती है',
      'ताप से विटामिन A थियामिन में बदल जाता है',
    ],
    explanation_en: 'Steeping and steaming unmilled paddy dissolves water-soluble B-vitamins (like B1/Thiamine) from the aleurone/bran into the starchy endosperm while partial starch gelatinization locks them in against polishing loss.',
    explanation_hi: 'धान को भिगोकर भाप देने से भूसी में मौजूद जल-घुलनशील विटामिन B1 अंदर भ्रूणपोष (Endosperm) में चला जाता है और स्टार्च जिलेटिनीकरण से पॉलिशिंग के दौरान नष्ट नहीं होता।',
    formula_en: 'Parboiling = Steep + Steam + Dry → B1 moves inward into Endosperm', formula_hi: 'पैरबॉयलिंग → B1 का एंडोस्पर्म में स्थिरीकरण',
    shortcut_en: 'Steaming pushes water-soluble B1 inward before polishing.', shortcut_hi: 'विटामिन B1 का भीतर की ओर संचरण व जिलेटिनीकरण।',
    common_mistakes_en: 'Thinking steaming creates new vitamins rather than relocating existing aleurone B1 inward.', common_mistakes_hi: 'भाप द्वारा नए विटामिन बनने का विकल्प चुन लेना।',
  });

  // Q275 (medium): FSSAI / Vitamin & Iron Bioavailability / Fortified staple standards in India (+F logo)
  push({
    seq: 275, subjectPool: 'home_science', topic: 'food_nutrition', subtopic: 'food_standards_fortification', difficulty: 'medium',
    question_en: 'Under FSSAI food fortification standards in India, double-fortified salt (DFS) provides essential micronutrients targeting which dual public health deficiencies?',
    question_hi: 'भारत में FSSAI खाद्य सुदृढ़ीकरण मानकों के अंतर्गत डबल-फोर्टिफाइड नमक (DFS) किन दो प्रमुख सूक्ष्म पोषक तत्वों की कमी को दूर करने के लिए तैयार किया गया है?',
    correctEn: 'Iodine and Iron', correctHi: 'आयोडीन और आयरन (लौह तत्व)',
    distractorsEn: ['Calcium and Vitamin C', 'Fluorine and Zinc', 'Vitamin A and Vitamin E'],
    distractorsHi: ['कैल्शियम और विटामिन C', 'फ्लोरीन और जिंक', 'विटामिन A और विटामिन E'],
    explanation_en: 'Double-Fortified Salt (developed by NIN Hyderabad / FSSAI standards) combines Potassium Iodate (preventing Iodine Deficiency Disorders/goitre) and encapsulated Ferrous compound (combating iron-deficiency anaemia). Wheat/rice fortification adds Iron, Folic Acid, and Vitamin B12; edible oil adds Vitamins A & D.',
    explanation_hi: 'डबल-फोर्टिफाइड नमक (DFS) में आयोडीन (घेंघा निवारण) और आयरन (रक्ताल्पता/एनीमिया निवारण) दोनों शामिल होते हैं। (तेल में विटामिन A व D मिलाए जाते हैं।)',
    formula_en: 'DFS = Iodine + Iron; Fortified Oil/Milk = Vitamin A + D; Fortified Flour/Rice = Fe + B9 + B12', formula_hi: 'डबल फोर्टिफाइड नमक = आयोडीन + आयरन',
    shortcut_en: 'Goitre (Iodine) + Anaemia (Iron) = DFS.', shortcut_hi: 'आयोडीन + आयरन = DFS।',
    common_mistakes_en: 'Confusing oil fortification (Vit A & D) with salt double-fortification.', common_mistakes_hi: 'तेल व दूध सुदृढ़ीकरण (विटामिन A, D) से भ्रमित होना।',
  });
}

// Home Management (9: 276..284)
{
  push({
    seq: 276, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'home_management', difficulty: 'medium',
    question_en: 'According to Gross, Crandall, and Knoll’s classical Home Management Process model, what are the sequential phases after goal setting?',
    question_hi: 'ग्रॉस, क्रैंडल और नॉल के पारिवारिक गृह प्रबंधन प्रक्रिया (Home Management Process) मॉडल के प्रमुख क्रमिक चरण कौन-से हैं?',
    correctEn: 'Planning → Controlling (Implementing & Adjusting) → Evaluating',
    correctHi: 'नियोजन (Planning) → नियंत्रण (Controlling) → मूल्यांकन (Evaluating)',
    distractorsEn: [
      'Evaluating → Budgeting → Delegating solely',
      'Organizing → Consumption → Profit Auditing',
      'Decision Avoidance → Spending → Retrospective Saving',
    ],
    distractorsHi: [
      'मूल्यांकन → बजट → केवल हस्तांतरण',
      'संगठन → उपभोग → लेखा परीक्षा',
      'व्यय → बचत → निर्णय त्याग',
    ],
    explanation_en: 'Nickell & Dorsey / Gross & Crandall define Home Management around three cyclical steps: (1) Planning, (2) Controlling the plan in action (energizing, checking, adjusting), and (3) Evaluating outcomes to inform future plans.',
    explanation_hi: 'गृह प्रबंधन प्रक्रिया के तीन प्रमुख स्तंभ हैं: (1) नियोजन (Planning), (2) क्रियान्वयन/नियंत्रण (Controlling), और (3) मूल्यांकन (Evaluating)।',
    formula_en: 'Home Management Process: Planning → Controlling → Evaluating', formula_hi: 'प्रबंधन प्रक्रिया: नियोजन → नियंत्रण → मूल्यांकन',
    shortcut_en: 'Remember P-C-E: Plan, Control, Evaluate.', shortcut_hi: 'P-C-E क्रम: नियोजन → नियंत्रण → मूल्यांकन।',
    common_mistakes_en: 'Placing Evaluation before Controlling.', common_mistakes_hi: 'नियंत्रण से पहले मूल्यांकन रखना।',
  });

  push({
    seq: 277, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'family_economics', difficulty: 'hard',
    question_en: 'What does Engel’s Law of Family Consumption state as a household’s disposable income rises substantially?',
    question_hi: 'पारिवारिक अर्थशास्त्र में "एंगेल्स का उपभोग नियम" (Engel’s Law) परिवार की आय बढ़ने पर भोजन पर होने वाले व्यय के बारे में क्या बताता है?',
    correctEn: 'The percentage share of income spent on food decreases, even though absolute food spending may increase',
    correctHi: 'आय में वृद्धि के साथ भोजन पर खर्च होने वाली आय का प्रतिशत घटता है (भले ही कुल रुपये बढ़ सकते हैं)',
    distractorsEn: [
      'Both percentage share and total expenditure on food rise above 75%',
      'Percentage spent on luxury education and recreation falls to zero',
      'Housing percentage strictly doubles with every 10% income raise',
    ],
    distractorsHi: [
      'आय बढ़ने पर भोजन का प्रतिशत हिस्सा और बढ़कर 75% से ऊपर चला जाता है',
      'मनोरंजन और शिक्षा पर प्रतिशत खर्च शून्य हो जाता है',
      'आवास खर्च प्रतिशत हर आय वृद्धि पर दुगुना होता है',
    ],
    explanation_en: 'Ernst Engel (1857) observed that as family income increases, the *proportion/percentage* allocated to staple food drops (low income elasticity), while the proportion spent on education, health, and recreation rises.',
    explanation_hi: 'अर्न्स्ट एंगेल्स (1857) के नियम के अनुसार आय बढ़ने पर भोजन जैसी बुनियादी आवश्यकता पर खर्च का "प्रतिशत अनुपात" कम हो जाता है और शिक्षा/स्वास्थ्य/सुख-सुविधाओं का अनुपात बढ़ता है।',
    formula_en: 'Income ↑ ⇒ (Food Spend / Total Income) % ↓', formula_hi: 'आय ↑ ⇒ भोजन व्यय का प्रतिशत ↓',
    shortcut_en: 'Higher income → Lower FOOD % share (Engel’s Law).', shortcut_hi: 'आय बढ़ने पर भोजन का % हिस्सा घटता है।',
    common_mistakes_en: 'Confusing percentage share with absolute rupee amount spent.', common_mistakes_hi: 'प्रतिशत हिस्से और कुल धनराशि में अंतर न समझना।',
  });

  push({
    seq: 278, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'work_simplification', difficulty: 'hard',
    question_en: 'In Marvin Mundel’s Five Classes of Work Simplification Change, reorganizing kitchen shelf heights and shifting utensils closer to the stove falls under which class?',
    question_hi: 'मार्विन मुंडेल के कार्य सरलीकरण के पाँच वर्गों में रसोई की अलमारी की ऊँचाई सुधारना और बर्तनों को चूल्हे के पास व्यवस्थित करना किस वर्ग में आता है?',
    correctEn: 'Class 2: Change in Work Environment and Equipment / Storage',
    correctHi: 'वर्ग 2: कार्य क्षेत्र, भंडारण और उपकरण में परिवर्तन',
    distractorsEn: [
      'Class 1: Change in Hand and Body Motions only',
      'Class 4: Change in Finished Product design',
      'Class 5: Change in Raw Material composition',
    ],
    distractorsHi: [
      'वर्ग 1: केवल हाथ और शरीर की गतियों में परिवर्तन',
      'वर्ग 4: तैयार उत्पाद में परिवर्तन',
      'वर्ग 5: कच्चे माल में परिवर्तन',
    ],
    explanation_en: 'Mundel’s 5 classes progress outward from worker to material: Class 1 = Hand/body motions; Class 2 = Workspace layout, counter height & tools (storage proximity); Class 3 = Production sequence; Class 4 = Finished product; Class 5 = Raw material.',
    explanation_hi: 'मुंडेल के पाँच वर्ग: (1) हाथ व शरीर की गति, (2) कार्य-स्थल/उपकरण/भंडारण सुधार, (3) कार्य क्रम, (4) अंतिम उत्पाद, (5) कच्चा माल। अतः भंडारण व ऊँचाई सुधार वर्ग 2 में आता है।',
    formula_en: 'Mundel Classes: 1 Motion → 2 Workspace/Equipment → 3 Sequence → 4 Product → 5 Raw Material', formula_hi: 'मुंडेल वर्ग 2 = कार्यक्षेत्र, अलमारी ऊँचाई व उपकरण',
    shortcut_en: 'Physical layout/storage tools = Class 2.', shortcut_hi: 'भंडारण व उपकरण व्यवस्था = वर्ग 2।',
    common_mistakes_en: 'Mixing Class 2 (workspace/storage) with Class 1 (posture/two-handed rhythm) or Class 3 (sequence).', common_mistakes_hi: 'वर्ग 1 (शारीरिक गति) या वर्ग 3 (क्रम परिवर्तन) चुन लेना।',
  });

  push({
    seq: 279, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'colour_design', difficulty: 'medium',
    question_en: 'In interior design colour theory (Prang/Munsell system), what do the terms "Hue", "Value", and "Chroma (Intensity)" signify respectively?',
    question_hi: 'आंतरिक सज्जा के रंग सिद्धांत में "ह्यू" (Hue), "वैल्यू" (Value) और "क्रोमा/तीव्रता" (Chroma) क्रमशः किसे दर्शाते हैं?',
    correctEn: 'Colour family name; Lightness or darkness; Brightness or dullness (saturation)',
    correctHi: 'रंग का मूल नाम; हल्कापन या गहरापन; रंग की चमक या फीकापन (तीव्रता)',
    distractorsEn: [
      'Brightness; Colour name; Fabric texture smoothness',
      'Warm-cool temperature; Chemical dye price; Wall paint finish',
      'Lightness; Complementary contrast; Shadow length',
    ],
    distractorsHi: [
      'चमक; रंग का नाम; वस्त्र बुनाई',
      'तापमान; रंजक कीमत; दीवार की पॉलिश',
      'हल्कापन; पूरक विरोध; परछाई लंबाई',
    ],
    explanation_en: 'Hue = distinct name of colour (red, blue, yellow); Value = lightness (tints add white) vs darkness (shades add black); Chroma/Intensity = purity/saturation or brightness vs dullness.',
    explanation_hi: 'ह्यू (Hue) रंग का नाम बताता है, वैल्यू (Value) सफेद/काला मिलाने से हल्का-गहरापन (टिंट/शेड) दर्शाती है, और क्रोमा (Chroma) रंग की शुद्धता/चमक को।',
    formula_en: 'Hue = Name | Value = Light/Dark (Tint/Shade) | Chroma = Bright/Dull saturation', formula_hi: 'Hue = नाम; Value = हल्का/गहरा; Chroma = चमक/तीव्रता',
    shortcut_en: 'Tint/Shade → Value; Brightness → Chroma.', shortcut_hi: 'ह्यू=नाम, वैल्यू=हल्का-गहरा, क्रोमा=चमक।',
    common_mistakes_en: 'Swapping Value (lightness) and Chroma (brightness/saturation).', common_mistakes_hi: 'वैल्यू और क्रोमा की परिभाषाएँ आपस में बदल देना।',
  });

  push({
    seq: 280, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'art_principles', difficulty: 'medium',
    question_en: 'Which Design Principle uses gradual progression of size, colour tone, or repeating motif lines to carry the eye smoothly across a room?',
    question_hi: 'आंतरिक सज्जा का कौन-सा कला सिद्धांत आकार, रंग के हल्के-गहरेपन या दोहराव वाली रेखाओं की क्रमिक गति से आँखों को पूरे कक्ष में सुगमता से घुमाता है?',
    correctEn: 'Rhythm', correctHi: 'लय (Rhythm)',
    distractorsEn: ['Symmetrical Balance exclusively', 'Focal Emphasis', 'Strict Golden Proportion'],
    distractorsHi: ['केवल सममित संतुलन', 'बल/प्रमुखता (Emphasis)', 'केवल अनुपात (Proportion)'],
    explanation_en: 'Rhythm creates organized eye movement across a composition via repetition, progression/gradation, radiation, or continuous lines. Proportion relates part sizes; Balance creates stability; Emphasis creates a focal center of interest.',
    explanation_hi: 'दोहराव (Repetition), क्रमिक वृद्धि (Gradation/Progression) व विकिरण द्वारा आँखों को एक बिंदु से दूसरे तक ले जाने वाला सिद्धांत "लय" (Rhythm) कहलाता है।',
    formula_en: 'Design Principles: Harmony, Balance, Proportion, Rhythm, Emphasis', formula_hi: 'लय (Rhythm) = दोहराव व क्रमिक गति',
    shortcut_en: 'Eye movement / progression = Rhythm.', shortcut_hi: 'आँखों की सुगम गति = लय (Rhythm)।',
    common_mistakes_en: 'Confusing Rhythm (movement) with Harmony (unity) or Emphasis (focal point).', common_mistakes_hi: 'लय को बल (Emphasis) या सामंजस्य (Harmony) समझ लेना।',
  });

  push({
    seq: 281, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'decision_making', difficulty: 'medium',
    question_en: 'Choosing a family’s long-term residential city ("Central Decision") typically triggers numerous smaller housing, schooling, and commuting choices termed:',
    question_hi: 'परिवार द्वारा दीर्घकालिक निवास शहर चुनने जैसा बड़ा निर्णय ("केंद्रीय निर्णय") आवास, स्कूल व परिवहन से जुड़े जो अनेक छोटे अनुवर्ती निर्णय उत्पन्न करता है, वे क्या कहलाते हैं?',
    correctEn: 'Satellite decisions', correctHi: 'सैटेलाइट / अनुषंगी निर्णय (Satellite Decisions)',
    distractorsEn: ['Impulse decisions', 'Automatic habit loops', 'Reversible technical shortcuts'],
    distractorsHi: ['आवेगपूर्ण निर्णय', 'स्वचालित आदत निर्णय', 'प्रतिवर्ती तकनीकी शॉर्टकट'],
    explanation_en: 'In family management decision theory, a Central Decision anchors the main goal and triggers cascading Satellite Decisions orbiting around and implementing it (e.g., deciding house budget → triggers rent, furniture, utility choices).',
    explanation_hi: 'प्रबंधन निर्णय सिद्धांत में प्रमुख केंद्रीय निर्णय (Central Decision) के इर्द-गिर्द उससे जुड़े छोटे-छोटे अनुवर्ती निर्णय "सैटेलाइट निर्णय" (Satellite Decisions) कहलाते हैं।',
    formula_en: '1 Central Decision → spawns multiple linked Satellite Decisions', formula_hi: 'केंद्रीय निर्णय → कई सैटेलाइट निर्णय',
    shortcut_en: 'Minor decisions orbiting a major Central choice = Satellite decisions.', shortcut_hi: 'केंद्रीय के चारों ओर घूमने वाले निर्णय = सैटेलाइट निर्णय।',
    common_mistakes_en: 'Confusing chain-linked Satellite choices with unthinking Habitual decisions.', common_mistakes_hi: 'आदतन निर्णयों (Habitual) को सैटेलाइट निर्णय मान लेना।',
  });

  push({
    seq: 282, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'household_equipment', difficulty: 'medium',
    question_en: 'How does an induction cooktop heat a compatible ferromagnetic cooking pan directly while its ceramic glass surface stays relatively cool?',
    question_hi: 'इंडक्शन कुकटॉप बिना सीधी लौ के अपने काँच-सिरेमिक सतह को अपेक्षाकृत ठंडा रखते हुए केवल उपयुक्त लोहे/स्टील के बर्तन को सीधे कैसे गर्म करता है?',
    correctEn: 'High-frequency alternating magnetic field induces swirling eddy currents inside the ferromagnetic pan base (Joule heating)',
    correctHi: 'उच्च-आवृत्ति का प्रत्यावर्ती चुंबकीय क्षेत्र लौह-चुंबकीय बर्तन की तली में भँवर धाराएँ (Eddy Currents) उत्पन्न करता है',
    distractorsEn: [
      'Infrared halogen radiation heats glass above 500°C before transferring heat upward',
      'Ultrasonic sound waves vibrate water molecules directly even in ceramic pots',
      'Microwaves penetrate non-metallic glassware cleanly inside the coil',
    ],
    distractorsHi: [
      'इन्फ्रारेड विकिरण काँच की सतह को 500°C तक गर्म करके ऊष्मा ऊपर भेजता है',
      'पराश्रव्य ध्वनि तरंगें सीधे भोजन के अणुओं को गर्म करती हैं',
      'माइक्रोवेव विकिरण गैर-धात्विक बर्तनों को गर्म करता है',
    ],
    explanation_en: 'An induction coil generates a rapidly alternating magnetic field inducing electrical eddy currents in iron/ferromagnetic-steel vessel bottoms; electrical resistance converts those eddy currents directly into heat inside the pan.',
    explanation_hi: 'तांबे की कॉइल से उत्पन्न प्रत्यावर्ती चुंबकीय क्षेत्र लौह-चुंबकीय बर्तन के आधार में भँवर धाराएँ (Eddy Currents) पैदा कर विद्युत प्रतिरोध से सीधे बर्तन को गर्म करता है।',
    formula_en: 'AC Coil → Magnetic Field → Eddy Currents in Ferromagnetic Base → I²R Heat', formula_hi: 'चुंबकीय क्षेत्र → बर्तन में भँवर धाराएँ → ऊष्मा',
    shortcut_en: 'Magnetic induction + Eddy currents inside ferrous pan.', shortcut_hi: 'भँवर धाराएँ (Eddy Currents) और लौह-चुंबकीय बर्तन।',
    common_mistakes_en: 'Confusing Induction (magnetic eddy currents) with Microwave ovens (dielectric water heating) or Infrared.', common_mistakes_hi: 'इंडक्शन कुकिंग और माइक्रोवेव/इन्फ्रारेड के सिद्धांत मिला देना।',
  });

  push({
    seq: 283, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'consumer_marks', difficulty: 'medium',
    question_en: 'On packaged processed food jars, pickles, fruit squashes, and retail foods sold across India, which mandatory regulatory mark guarantees compliance with India’s food safety authority?',
    question_hi: 'भारत में बेचे जाने वाले पैकेटबंद प्रसंस्कृत खाद्य पदार्थों, अचार और जूस पर कौन-सा अनिवार्य नियामक चिह्न खाद्य सुरक्षा मानकों की पुष्टि करता है?',
    correctEn: 'FSSAI logo & 14-digit licence number', correctHi: 'FSSAI लोगो एवं 14-अंकीय लाइसेंस संख्या',
    distractorsEn: ['Woolmark sheep emblem', 'Hallmark 916 gold stamp', 'Silk Mark handloom tag'],
    distractorsHi: ['वूलमार्क (Woolmark)', 'हॉलमार्क 916', 'सिल्क मार्क'],
    explanation_en: 'FSSAI (Food Safety and Standards Authority of India, 2006 Act) enforces mandatory food safety licensing on all packaged foods and food businesses (incorporating earlier FPO fruit standards). Woolmark = pure wool; Hallmark = gold/silver purity; Silk Mark = natural silk.',
    explanation_hi: 'FSSAI (खाद्य सुरक्षा एवं मानक अधिनियम 2006) सभी पैकेटबंद खाद्य उत्पादों पर अनिवार्य लाइसेंस चिह्न है। वूलमार्क ऊन, सिल्क मार्क रेशम तथा हॉलमार्क सोने की शुद्धता का प्रमाण है।',
    formula_en: 'Food safety = FSSAI; Agri raw produce = AGMARK; Industrial/electrical = ISI; Gold = BIS Hallmark', formula_hi: 'खाद्य सुरक्षा = FSSAI; कृषि = AGMARK; सोना = हॉलमार्क',
    shortcut_en: 'F-S-S-A-I = Food Safety.', shortcut_hi: 'पैकेटबंद भोजन = FSSAI।',
    common_mistakes_en: 'Confusing Silk Mark/Woolmark/Hallmark with food licensing.', common_mistakes_hi: 'अन्य वस्तुओं के मानक चिह्न चुन लेना।',
  });

  push({
    seq: 284, subjectPool: 'home_science', topic: 'resource_management', subtopic: 'home_management', difficulty: 'hard',
    question_en: 'Which time-motion study technique developed by Frank and Lillian Gilbreth traces exact hand-step paths in a kitchen using pins and thread across a floor plan to reduce unnecessary walking?',
    question_hi: 'फ्रैंक और लिलियन गिलब्रेथ द्वारा विकसित कौन-सी समय-गति अध्ययन तकनीक रसोई के नक्शे पर पिन और धागे की सहायता से अनावश्यक चलने की दूरी घटाने का विश्लेषण करती है?',
    correctEn: 'Pathway Chart (String Diagram)', correctHi: 'पाथवे चार्ट / स्ट्रिंग डायग्राम (Pathway Chart)',
    distractorsEn: ['Chronocyclegraph light trace only', 'Process Chart flow symbols without layout distance', 'Budget Pie Distribution'],
    distractorsHi: ['केवल क्रोनोसाइकिलग्राफ', 'बिना दूरी मापन वाला प्रोसेस चार्ट', 'पाई बजट आरेख'],
    explanation_en: 'A Pathway Chart pins a floor plan at equipment stations and winds continuous thread along a worker’s path before vs after rearrangement; comparing thread lengths directly quantifies walking saved.',
    explanation_hi: 'पाथवे चार्ट में कमरे के फ्लोर-प्लान पर उपकरण स्थानों पर पिन लगाकर काम के दौरान चले गए मार्ग पर धागा लपेटा जाता है; धागे की लंबाई मापकर अनावश्यक चक्कर कम किए जाते हैं।',
    formula_en: 'Pathway Chart = Pin-and-thread floor plan measurement; Process Chart = Step-by-step symbols (O, →, □)', formula_hi: 'पिन-धागा फ्लोर-प्लान तकनीक = पाथवे चार्ट',
    shortcut_en: 'Pins + Thread along kitchen "Path" = Pathway Chart.', shortcut_hi: 'धागे द्वारा मार्ग मापन = पाथवे चार्ट।',
    common_mistakes_en: 'Mixing Pathway Chart (floor-plan walking distance) with Process Chart (sequential action flow symbols).', common_mistakes_hi: 'पाथवे चार्ट और प्रोसेस चार्ट को एक ही समझ लेना।',
  });
}

// Health & Hygiene (8: 285..292)
{
  push({
    seq: 285, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'medium',
    question_en: 'In community water purification, what is the primary public health purpose of "Breakpoint Chlorination" with safe free residual chlorine (0.2–0.5 mg/L after ~30 minutes)?',
    question_hi: 'सामुदायिक पेयजल शुद्धिकरण में 30 मिनट संपर्क के बाद लगभग 0.2–0.5 मिग्रा/लीटर अवशिष्ट मुक्त क्लोरीन सुनिश्चित करने वाली "ब्रेकपॉइंट क्लोरीनीकरण" प्रक्रिया का मुख्य उद्देश्य क्या है?',
    correctEn: 'Oxidizing ammonia/organic impurities completely first, then leaving active free chlorine to neutralize pathogens and prevent recontamination',
    correctHi: 'पहले अमोनिया व कार्बनिक अशुद्धियों को पूर्णतः ऑक्सीकृत करना और फिर रोगाणुओं व पुनः संदूषण से रक्षा हेतु मुक्त क्लोरीन बनाए रखना',
    distractorsEn: [
      'Removing permanent Calcium and Magnesium salt hardness completely from pipes',
      'Adding fluoride ions strictly to prevent dental enamel discoloration',
      'Neutralizing acidic pH back to strongly alkaline level (>9.5)',
    ],
    distractorsHi: [
      'पाइपों से कैल्शियम-मैग्नीशियम की स्थायी कठोरता पूरी तरह हटाना',
      'दंत क्षय रोकने हेतु फ्लोराइड मिलाना',
      'जल के pH को 9.5 से ऊपर क्षारीय बनाना',
    ],
    explanation_en: 'Breakpoint chlorination first consumes organic matter and ammonia (chloramines), reaching a point beyond which further chlorine stays as free hypochlorous acid/hypochlorite residual (~0.2–0.5 mg/L), protecting stored drinking water from bacteria and viruses.',
    explanation_hi: 'ब्रेकपॉइंट क्लोरीनीकरण के बाद जल में शेष मुक्त क्लोरीन (~0.2–0.5 mg/L) न केवल हानिकारक जीवाणुओं-विषाणुओं को नष्ट करती है बल्कि वितरण के दौरान पुनः संदूषण से भी बचाती है।',
    formula_en: 'Safe municipal drinking water residual free Cl₂ ≈ 0.2–0.5 mg/L after 30 min', formula_hi: 'सुरक्षित पेयजल अवशिष्ट क्लोरीन = 0.2–0.5 मिग्रा/ली',
    shortcut_en: 'Chlorination = Disinfection/Pathogen kill + safe residual barrier.', shortcut_hi: 'क्लोरीनीकरण = कीटाणुशोधन एवं अवशिष्ट सुरक्षा।',
    common_mistakes_en: 'Thinking chlorine softens hard water salts (Ca²⁺/Mg²⁺ require boiling/washing soda/ion-exchange).', common_mistakes_hi: 'क्लोरीनीकरण को जल की कठोरता दूर करने की विधि मान लेना।',
  });

  push({
    seq: 286, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'medium',
    question_en: 'Dengue and Chikungunya viruses are transmitted between humans primarily through the daytime bites of which mosquito species that breeds cleanly in artificial domestic water containers?',
    question_hi: 'डेंगू और चिकनगुनिया विषाणु मुख्यतः किस मच्छर प्रजाति के दिन के समय काटने से फैलते हैं, जो घरों के पास साफ ठहरे हुए पानी (कूलर/टायर/बर्तन) में पनपता है?',
    correctEn: 'Aedes aegypti', correctHi: 'एडीज एजिप्टी (Aedes aegypti)',
    distractorsEn: ['Female Anopheles mosquito', 'Culex quinquefasciatus', 'Mansonia mosquito'],
    distractorsHi: ['मादा एनोफिलीज मच्छर', 'क्यूलेक्स मच्छर', 'मैनसोनिया मच्छर'],
    explanation_en: 'Aedes aegypti ("tiger mosquito" with black-and-white striped legs) bites mainly in daytime and breeds in clean stagnant water (flowerpots, coolers, trays), spreading Dengue, Chikungunya, Zika, and Yellow Fever. Female Anopheles spreads Malaria; Culex spreads Japanese Encephalitis/Filariasis.',
    explanation_hi: 'एडीज एजिप्टी (धारियों वाला मच्छर) साफ ठहरे पानी में पनपता है और दिन में काटकर डेंगू, चिकनगुनिया व जीका फैलाता है। मादा एनोफिलीज से मलेरिया और क्यूलेक्स से फाइलेरिया/JE फैलता है।',
    formula_en: 'Aedes = Dengue/Chikungunya; Female Anopheles = Malaria; Culex = Filariasis/JE', formula_hi: 'एडीज = डेंगू; एनोफिलीज = मलेरिया; क्यूलेक्स = फाइलेरिया',
    shortcut_en: 'Dengue clean-water daytime biter = Aedes.', shortcut_hi: 'साफ पानी व दिन में काटने वाला डेंगू वाहक = एडीज एजिप्टी।',
    common_mistakes_en: 'Picking Anopheles (Malaria vector, dusk/night biter).', common_mistakes_hi: 'मलेरिया वाहक मादा एनोफिलीज चुन लेना।',
  });

  push({
    seq: 287, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'medium',
    question_en: 'What is the immediate, medically recommended first-aid step for a minor household thermal burn (scald) on the forearm?',
    question_hi: 'घर में हाथ पर हल्का जल जाने (Thermal Burn/छाले) की स्थिति में चिकित्सकीय रूप से अनुशंसित तत्काल प्राथमिक उपचार क्या है?',
    correctEn: 'Cool the burn under clean, cool running tap water for 10–20 minutes and cover loosely with a clean sterile non-fluffy cloth',
    correctHi: 'जले भाग पर 10–20 मिनट तक साफ व शीतल बहता पानी डालना और साफ रोगाणुरहित बिना रेशे वाले कपड़े से हल्के ढकना',
    distractorsEn: [
      'Apply butter, toothpaste, or turmeric powder immediately to seal moisture inside',
      'Burst blisters right away with a heated needle and pack directly with crushed ice',
      'Wrap tightly in dry cotton wool so adhesive fibres cling to the wound',
    ],
    distractorsHi: [
      'घाव पर तुरंत टूथपेस्ट, मक्खन या हल्दी का लेप लगाना',
      'छालों को तुरंत फोड़कर सीधे बर्फ के टुकड़े रगड़ना',
      'सूखी रुई से कसकर पट्टी बाँध देना',
    ],
    explanation_en: 'Cool running water (15–20°C, NOT freezing ice which causes frostbite/ischaemia) halts deeper tissue thermal injury safely. Butter/toothpaste traps heat and breeds infection; piercing blisters opens sterile skin barrier.',
    explanation_hi: 'शीतल बहता नल का पानी (बर्फ नहीं) ऊतकों की गहराई तक जलन को रोकता है। टूथपेस्ट या घी-मक्खन लगाने से ऊष्मा अंदर रुकती है व संक्रमण का खतरा बढ़ता है।',
    formula_en: 'First aid for thermal burn = Cool running water (10–20 min) + Sterile non-adherent dressing', formula_hi: 'जलने का प्राथमिक उपचार = शीतल बहता पानी (10–20 मिनट)',
    shortcut_en: 'Reject ice, butter, toothpaste, cotton fuzz, and blister popping.', shortcut_hi: 'बर्फ, टूथपेस्ट व छाले फोड़ना हानिकारक है; केवल ठंडा बहता पानी उपयोग करें।',
    common_mistakes_en: 'Selecting folk myths (toothpaste/butter) or direct ice application.', common_mistakes_hi: 'टूथपेस्ट लगाने या सीधे बर्फ रगड़ने का मिथक चुन लेना।',
  });

  push({
    seq: 288, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'hard',
    question_en: 'In India’s Universal Immunization Programme, the "Pentavalent Vaccine" given at 6, 10, and 14 weeks protects infants simultaneously against which five diseases?',
    question_hi: 'भारत के सार्वभौमिक टीकाकरण कार्यक्रम के अंतर्गत 6, 10 और 14 सप्ताह में दिया जाने वाला "पेंटावैलेंट टीका" शिशुओं को किन पाँच रोगों से एक साथ सुरक्षा प्रदान करता है?',
    correctEn: 'Diphtheria, Pertussis, Tetanus, Hepatitis B, and Haemophilus influenzae type b (Hib)',
    correctHi: 'डिप्थीरिया, पर्टुसिस (काली खाँसी), टिटनेस, हेपेटाइटिस B तथा हीमोफिलस इन्फ्लुएंजा टाइप b (Hib)',
    distractorsEn: [
      'Measles, Mumps, Rubella, Polio, and BCG Tuberculosis',
      'Typhoid, Cholera, Hepatitis A, Dengue, and Rotavirus',
      'Diphtheria, Polio, Yellow Fever, Rabies, and Malaria',
    ],
    distractorsHi: [
      'खसरा, कण्ठमाला, रूबेला, पोलियो और BCG',
      'टाइफाइड, हैजा, हेपेटाइटिस A, डेंगू और रोटावायरस',
      'डिप्थीरिया, पोलियो, पीत ज्वर, रेबीज और मलेरिया',
    ],
    explanation_en: 'Pentavalent combines 5 antigens in one injection: DPT (Diphtheria, Pertussis, Tetanus) + Hepatitis B + Hib (meningitis/pneumonia). BCG fights TB; OPV/IPV targets Polio; MR targets Measles–Rubella.',
    explanation_hi: 'पेंटावैलेंट टीके में DPT (गलघोंटू, काली खाँसी, टिटनेस) + हेपेटाइटिस-B + Hib (निमोनिया/मेनिनजाइटिस) पाँच रोगों से सुरक्षा समाहित होती है।',
    formula_en: 'Pentavalent = DPT (3) + Hep-B (1) + Hib (1) = 5 antigens at 6, 10, 14 weeks', formula_hi: 'पेंटावैलेंट = DPT + Hep-B + Hib',
    shortcut_en: 'D-P-T + HepB + Hib = Pentavalent.', shortcut_hi: 'DPT + हेपेटाइटिस B + Hib = पेंटावैलेंट।',
    common_mistakes_en: 'Mixing MMR (Measles/Mumps/Rubella) or Polio into Pentavalent.', common_mistakes_hi: 'पोलियो या खसरा (Measles) को पेंटावैलेंट में मान लेना।',
  });

  push({
    seq: 289, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'medium',
    question_en: 'How does the reduced-osmolarity WHO Oral Rehydration Solution (ORS) actively stop life-threatening dehydration during acute secretory diarrhoea?',
    question_hi: 'तीव्र डायरिया (दस्त) के दौरान WHO मानक कम-परासरण ORS घोल जीवन-घातक निर्जलीकरण को आंत में किस सक्रिय तंत्र से रोकता है?',
    correctEn: 'Glucose–Sodium coupled co-transport (SGLT-1) remains intact in the small intestine, pulling Na⁺ and water osmotically back into blood',
    correctHi: 'छोटी आंत में ग्लूकोज़-सोडियम सह-परिवहन (SGLT-1) तंत्र सक्रिय रहता है, जिससे Na⁺ के साथ जल रक्त में वापस अवशोषित हो जाता है',
    distractorsEn: [
      'Sucrose kills enteric bacterial flora directly through osmotic lysis',
      'Trisodium citrate freezes intestinal smooth muscle peristalsis permanently',
      'Potassium chloride turns watery stool solid through starch coagulation',
    ],
    distractorsHi: [
      'सुक्रोज़ आंत के जीवाणुओं को सीधे नष्ट कर देता है',
      'साइट्रेट आंत की गति को पूरी तरह रोक देता है',
      'पोटैशियम क्लोराइड मल को स्टार्च से ठोस बना देता है',
    ],
    explanation_en: 'Even when cholera/diarrhoea toxins trigger massive chloride secretion, the coupled Sodium–Glucose Co-Transporter (SGLT-1) along intestinal brush borders stays functional—absorbing 1 molecule glucose + 2 Na⁺ ions while drawing water passively behind them.',
    explanation_hi: 'डायरिया में भी छोटी आंत का सोडियम-ग्लूकोज़ सह-परिवहक (SGLT-1) ठीक काम करता है; ग्लूकोज़ व सोडियम के साथ-साथ जल तेजी से अवशोषित होकर निर्जलीकरण रोकता है।',
    formula_en: 'WHO Low-Osmolarity ORS = 245 mOsm/L (Na⁺–Glucose SGLT-1 co-transport)', formula_hi: 'ORS तंत्र = सोडियम-ग्लूकोज़ सह-परिवहन (SGLT-1)',
    shortcut_en: 'Glucose + Sodium ratio 1:1 pulls water across gut wall.', shortcut_hi: 'ग्लूकोज़ और सोडियम मिलकर जल अवशोषण कराते हैं।',
    common_mistakes_en: 'Thinking ORS acts like an antibiotic destroying gut bacteria directly.', common_mistakes_hi: 'ORS को जीवाणु मारने वाली एंटीबायोटिक समझ लेना।',
  });

  push({
    seq: 290, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'medium',
    question_en: 'In rural/semi-urban domestic sanitation, what biological process converts raw organic faecal sludge into settled mineral humus inside an airtight Septic Tank?',
    question_hi: 'ग्रामीण व अर्ध-शहरी स्वच्छता में एक वायुरोधी सेप्टिक टैंक के भीतर कौन-सी जैविक प्रक्रिया ठोस मल-कीचड़ (Sludge) को अपघटित करती है?',
    correctEn: 'Anaerobic bacterial digestion in an oxygen-free chamber',
    correctHi: 'ऑक्सीजन-रहित कक्ष में अवायवीय (Anaerobic) जीवाणुओं द्वारा अपघटन',
    distractorsEn: [
      'Aerobic photosynthesis by filamentous blue-green algae in darkness',
      'Rapid thermal incineration driven by solar ultraviolet rays',
      'Direct chemical oxidation via atmospheric nitrogen absorption',
    ],
    distractorsHi: [
      'अंधेरे में शैवाल द्वारा प्रकाश-संश्लेषण',
      'सौर पराबैंगनी किरणों द्वारा भस्मीकरण',
      'वायुमंडलीय नाइट्रोजन द्वारा रासायनिक ऑक्सीकरण',
    ],
    explanation_en: 'Inside a sealed Septic Tank, heavy solids settle as sludge where strictly anaerobic bacteria digest organic matter without free O₂, separating clarified effluent out to a soakage/dispersion pit.',
    explanation_hi: 'बंद सेप्टिक टैंक के भीतर अवायवीय (Anaerobic) जीवाणु ऑक्सीजन की अनुपस्थिति में कार्बनिक ठोस अपशिष्ट का पाचन कर कीचड़ की मात्रा कम करते हैं और स्वच्छ द्रव सोख्ता गड्ढे में जाता है।',
    formula_en: 'Sealed Septic Tank = Anaerobic digestion + Sludge settling + Soak-pit effluent dispersion', formula_hi: 'सेप्टिक टैंक = अवायवीय (Anaerobic) पाचन',
    shortcut_en: 'Sealed oxygen-free chamber → Anaerobic bacteria.', shortcut_hi: 'बंद टैंक (ऑक्सीजन-रहित) = अवायवीय जीवाणु अपघटन।',
    common_mistakes_en: 'Confusing enclosed anaerobic septic tanks with open aerobic trickling-filter lagoons.', common_mistakes_hi: 'वायवीय (Aerobic) प्रक्रिया से भ्रमित होना।',
  });

  push({
    seq: 291, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'medium',
    question_en: 'Under Solid Waste Management rules in Indian households, which two-bin colour convention correctly separates biodegradable kitchen wet waste from clean dry recyclables?',
    question_hi: 'भारतीय घरों में ठोस अपशिष्ट प्रबंधन नियमों के अनुसार, जैव-अपघटनीय गीले रसोई कचरे और सूखे पुनर्चक्रण योग्य कचरे को अलग करने के लिए मानक डिब्बों का रंग क्या है?',
    correctEn: 'Green bin for wet biodegradable waste; Blue bin for dry recyclable waste',
    correctHi: 'गीले जैव-अपघटनीय कचरे हेतु हरा डिब्बा (Green Bin) तथा सूखे पुनर्चक्रण कचरे हेतु नीला डिब्बा (Blue Bin)',
    distractorsEn: [
      'Blue bin for wet kitchen food waste; Green bin for plastic/metal',
      'Red bin for kitchen vegetable peels; Yellow bin for newspaper',
      'Black bin for organic compost; White bin for glass bottles exclusively',
    ],
    distractorsHi: [
      'गीले कचरे हेतु नीला तथा प्लास्टिक हेतु हरा डिब्बा',
      'रसोई छिलकों हेतु लाल तथा अखबार हेतु पीला डिब्बा',
      'खाद हेतु काला तथा काँच हेतु सफेद डिब्बा',
    ],
    explanation_en: 'Per SWM Rules India: Green bins collect wet organic biodegradable waste (compostable peels/scraps), Blue bins collect clean dry recyclables (paper, clean plastic, glass, metals), and Black/Red collect domestic hazardous waste.',
    explanation_hi: 'स्वच्छ भारत / SWM नियमों के अनुसार हरा डिब्बा गीले जैविक कचरे (खाद बनाने योग्य) और नीला डिब्बा सूखे कचरे (कागज, प्लास्टिक, धातु) के लिए निर्धारित है।',
    formula_en: 'Green = Wet Biodegradable; Blue = Dry Recyclable; Red/Black = Sanitary/Hazardous', formula_hi: 'हरा = गीला जैविक; नीला = सूखा पुनर्चक्रणीय',
    shortcut_en: 'Green = Plants/Organic wet scraps; Blue = Clean dry recyclables.', shortcut_hi: 'हरा = जैविक/गीला; नीला = सूखा।',
    common_mistakes_en: 'Swapping Blue (dry) and Green (wet).', common_mistakes_hi: 'नीले और हरे रंग के डिब्बे आपस में बदल देना।',
  });

  push({
    seq: 292, subjectPool: 'home_science', topic: 'extension_education', subtopic: 'health_hygiene', difficulty: 'hard',
    question_en: 'Which viral hepatitis strains spread chiefly via contaminated drinking water and poor sanitation (feco-oral route), rather than via infected blood transfusions or needles?',
    question_hi: 'हेपेटाइटिस के कौन-से विषाणु मुख्यतः दूषित पेयजल और अस्वच्छता (मल-मुख मार्ग / Feco-oral route) से फैलते हैं, न कि संक्रमित रक्त या सुई से?',
    correctEn: 'Hepatitis A and Hepatitis E', correctHi: 'हेपेटाइटिस A और हेपेटाइटिस E',
    distractorsEn: ['Hepatitis B and Hepatitis C', 'Hepatitis B and Hepatitis D', 'Hepatitis C and Hepatitis G'],
    distractorsHi: ['हेपेटाइटिस B और हेपेटाइटिस C', 'हेपेटाइटिस B और हेपेटाइटिस D', 'हेपेटाइटिस C और हेपेटाइटिस G'],
    explanation_en: 'Hepatitis A (HAV) and Hepatitis E (HEV) transmit feco-orally via contaminated food and water (acute self-limiting illness, dangerous in pregnancy for HEV). Hepatitis B, C, and D spread parenterally/sexually via blood and body fluids.',
    explanation_hi: 'हेपेटाइटिस A और E दूषित जल व भोजन (मल-मुख मार्ग) से फैलते हैं, जबकि हेपेटाइटिस B, C और D रक्त, असुरक्षित सुइयों और शारीरिक द्रवों से फैलते हैं।',
    formula_en: 'Vowels (A & E) transmit via Alimentary/Water route; B, C, D transmit via Blood/Parenteral route', formula_hi: 'स्वर (A, E) = जल/भोजन से; B, C, D = रक्त/सुई से',
    shortcut_en: 'A & E ("Enteric / Vowels") = Waterborne.', shortcut_hi: 'A व E = दूषित जल/भोजन मार्ग।',
    common_mistakes_en: 'Grouping Hepatitis B (bloodborne/vaccine-preventable) with waterborne outbreaks.', common_mistakes_hi: 'रक्त से फैलने वाले हेपेटाइटिस B या C को जल-जनित चुन लेना।',
  });
}

// Human Development (8: 293..300)
{
  push({
    seq: 293, subjectPool: 'home_science', topic: 'human_development', subtopic: 'human_development', difficulty: 'medium',
    question_en: 'In Jean Piaget’s cognitive development theory, why does a 4-year-old Preoperational child claim that pouring juice from a short wide glass into a tall narrow glass increases the amount of juice?',
    question_hi: 'जीन पियाजे के संज्ञानात्मक विकास सिद्धांत के अनुसार, 4 वर्षीय पूर्व-संक्रियात्मक बच्चा चौड़े गिलास से पतले लंबे गिलास में जूस डालने पर पतले गिलास में "अधिक जूस" क्यों बताता है?',
    correctEn: 'Absence of Conservation and presence of Centration (focusing exclusively on height rather than width)',
    correctHi: 'संरक्षण (Conservation) सिद्धांत का अभाव और केंद्रीकरण (Centration — चौड़ाई भूलकर केवल ऊँचाई पर ध्यान देना)',
    distractorsEn: [
      'Complete mastery of hypothetical-deductive reversible operations',
      'Lack of object permanence expected only before 6 months of age',
      'Fully developed abstract formal reasoning ability',
    ],
    distractorsHi: [
      'अमूर्त व काल्पनिक-निगमनात्मक तर्क की पूर्ण परिपक्वता',
      '6 माह से पहले होने वाले वस्तु स्थायित्व का अभाव',
      'औपचारिक संक्रियात्मक अवस्था का पूर्ण विकास',
    ],
    explanation_en: 'Preoperational children (ages 2–7) focus on one conspicuous visual dimension (Centration — taller column) and cannot mentally reverse actions, lacking Conservation of liquid volume (mastered later in Concrete Operational stage, 7–11 years).',
    explanation_hi: 'पूर्व-संक्रियात्मक अवस्था (2–7 वर्ष) में बच्चा केंद्रीकरण (केवल ऊँचाई देखने) व पलटावी चिंतन के अभाव के कारण मात्रा के संरक्षण (Conservation) को नहीं समझ पाता।',
    formula_en: 'Preoperational (2–7 y): Centration + Egocentrism → Lacks Conservation', formula_hi: 'पूर्व-संक्रियात्मक अवस्था = केंद्रीकरण व संरक्षण का अभाव',
    shortcut_en: 'Liquid pouring task = Piaget’s Conservation test.', shortcut_hi: 'चौड़े व लंबे गिलास का प्रयोग = संरक्षण (Conservation) परीक्षण।',
    common_mistakes_en: 'Picking "Object Permanence" (which develops during the Sensorimotor stage by age 8–24 months).', common_mistakes_hi: 'वस्तु स्थायित्व (संवेदी-गामक अवस्था) से भ्रमित होना।',
  });

  push({
    seq: 294, subjectPool: 'home_science', topic: 'human_development', subtopic: 'human_development', difficulty: 'medium',
    question_en: 'In Erik Erikson’s Psychosocial Stages, which healthy virtue emerges when a primary-school child (6–11 years) successfully navigates "Industry vs. Inferiority"?',
    question_hi: 'एरिक एरिक्सन के मनो-सामाजिक विकास सिद्धांत के अनुसार, प्राथमिक विद्यालय आयु (6–11 वर्ष) के बच्चे द्वारा "परिश्रम बनाम हीनता" (Industry vs. Inferiority) संकट सफलतापूर्वक हल करने पर कौन-सा सद्गुण विकसित होता है?',
    correctEn: 'Competence', correctHi: 'सामर्थ्य / दक्षता (Competence)',
    distractorsEn: ['Basic Hope', 'Autonomy / Will', 'Fidelity'], distractorsHi: ['आशा (Hope)', 'इच्छाशक्ति (Will)', 'निष्ठा (Fidelity)'],
    explanation_en: 'Erikson’s stage virtues progress cleanly: Trust vs Mistrust → Hope; Autonomy vs Shame → Will; Initiative vs Guilt → Purpose; Industry vs Inferiority (school age) → Competence; Identity vs Confusion → Fidelity.',
    explanation_hi: 'एरिक्सन की चौथी अवस्था "परिश्रम बनाम हीनता" (6–11 वर्ष) की सफलता से बालक में कार्यों को कुशलता से करने का भाव अर्थात् दक्षता/सामर्थ्य (Competence) विकसित होता है।',
    formula_en: 'Infancy=Hope | Toddler=Will | Early Child=Purpose | School Age=Competence | Adolescence=Fidelity', formula_hi: 'परिश्रम बनाम हीनता = दक्षता (Competence)',
    shortcut_en: 'School-age mastery (Industry) builds Competence.', shortcut_hi: 'विद्यालय आयु परिश्रम (Industry) → दक्षता (Competence)।',
    common_mistakes_en: 'Picking Fidelity (Adolescence) or Purpose (Pre-school Initiative).', common_mistakes_hi: 'किशोरावस्था की निष्ठा (Fidelity) या पूर्व-बाल्यावस्था का उद्देश्य (Purpose) चुन लेना।',
  });

  push({
    seq: 295, subjectPool: 'home_science', topic: 'human_development', subtopic: 'human_development', difficulty: 'hard',
    question_en: 'In Urie Bronfenbrenner’s Ecological Systems Theory, a parent’s stressful workplace overtime policy indirectly affecting their child’s home environment belongs to which layer?',
    question_hi: 'यूरी ब्रॉन्फेनब्रेनर के पारिस्थितिक तंत्र सिद्धांत (Ecological Systems Theory) में माता-पिता के कार्यस्थल के नियम जो सीधे बच्चे से जुड़े न होते हुए भी घर के माहौल को प्रभावित करते हैं, किस तंत्र में आते हैं?',
    correctEn: 'Exosystem', correctHi: 'बाह्यमंडल / एक्सोसिस्टम (Exosystem)',
    distractorsEn: ['Microsystem', 'Mesosystem', 'Macrosystem'], distractorsHi: ['माइक्रोसिस्टम (सूक्ष्ममंडल)', 'मेसोसिस्टम (मध्यमंडल)', 'मैक्रोसिस्टम (वृहदमंडल)'],
    explanation_en: 'Microsystem = immediate face-to-face settings (family, school); Mesosystem = linkages between two microsystems (parent–teacher link); Exosystem = external settings not containing the child directly (parent’s workplace, local board); Macrosystem = broader cultural norms/laws.',
    explanation_hi: 'एक्सोसिस्टम (Exosystem) में वे बाह्य परिस्थितियाँ आती हैं जिनमें बच्चा स्वयं सक्रिय भागीदार नहीं होता, जैसे माता-पिता का कार्यस्थल, फिर भी वे बच्चे के विकास पर प्रभाव डालती हैं।',
    formula_en: 'Micro=Direct | Meso=Micro↔Micro link | Exo=Indirect parent/community setting | Macro=Culture/Laws', formula_hi: 'बाह्य अप्रत्यक्ष परिवेश (कार्यस्थल आदि) = एक्सोसिस्टम',
    shortcut_en: 'Child absent from parent’s office yet affected = Exosystem.', shortcut_hi: 'अप्रत्यक्ष बाह्य प्रभाव = एक्सोसिस्टम।',
    common_mistakes_en: 'Confusing Exosystem (parent workplace) with Mesosystem (direct home–school interaction).', common_mistakes_hi: 'मेसोसिस्टम और एक्सोसिस्टम के बीच अंतर भूल जाना।',
  });

  push({
    seq: 296, subjectPool: 'home_science', topic: 'human_development', subtopic: 'prenatal_development', difficulty: 'hard',
    question_en: 'Why is the "Embryonic Period" (weeks 3 to 8 of human pregnancy) considered the most sensitive critical window for structural birth defects caused by teratogens?',
    question_hi: 'मानव गर्भावस्था की "भ्रूणीय अवस्था" (तीसरे से आठवें सप्ताह) को टेराटोजेन (विकारकारी तत्वों) से होने वाले शारीरिक विकारों के लिए सबसे संवेदनशील क्रांतिक अवधि क्यों माना जाता है?',
    correctEn: 'Organogenesis occurs rapidly—the major internal organs, neural tube, heart, and limbs are actively forming and differentiating',
    correctHi: 'इस दौरान अंग-निर्माण (Organogenesis) तीव्र गति से होता है और हृदय, तंत्रिका नली व प्रमुख अंग बनते हैं',
    distractorsEn: [
      'Zygote fertilization and implantation have not occurred until the ninth week',
      'Fetal weight gain and subcutaneous fat deposition occur exclusively in week 3',
      'The placenta stops filtering all nutrients completely until week 20',
    ],
    distractorsHi: [
      'नौवें सप्ताह तक निषेचन व आरोपण (Implantation) प्रारंभ नहीं होता',
      'वसा जमाव व तीव्र वजन वृद्धि केवल तीसरे सप्ताह में होती है',
      'अपरा (Placenta) 20वें सप्ताह तक काम नहीं करती',
    ],
    explanation_en: 'Weeks 3–8 encompass Organogenesis (formation of heart, CNS, eyes, limbs). Teratogenic exposure (alcohol, rubella virus, certain drugs, radiation) during this critical developmental period causes major structural anomalies, whereas fetal stage (weeks 9–birth) mainly enlarges and matures organs.',
    explanation_hi: 'तीसरे से आठवें सप्ताह तक "भ्रूणीय अवस्था" में सभी प्रमुख अंगों का प्रारंभिक निर्माण (Organogenesis) होता है, इसलिए संक्रमण/दवाओं से गंभीर संरचनात्मक दोष का सर्वाधिक जोखिम रहता है।',
    formula_en: 'Prenatal stages: Germinal (0–2 wks) → Embryonic (3–8 wks: Organogenesis) → Fetal (9–38 wks: Growth)', formula_hi: 'भ्रूणीय अवस्था (3–8 सप्ताह) = अंग-निर्माण (Organogenesis)',
    shortcut_en: 'Weeks 3–8 = Embryonic Organogenesis.', shortcut_hi: '3–8 सप्ताह = अंग-निर्माण अवस्था।',
    common_mistakes_en: 'Thinking germinal stage (weeks 0–2) or late third trimester carries peak organ malformation risk.', common_mistakes_hi: 'अंतिम तिमाही या प्रारंभिक डिम्बावस्था को अंग-निर्माण अवधि समझ लेना।',
  });

  push({
    seq: 297, subjectPool: 'home_science', topic: 'human_development', subtopic: 'neonatal_reflexes', difficulty: 'medium',
    question_en: 'Which survival reflex helps a newborn infant locate the mother’s nipple whenever the corner of the baby’s cheek or mouth is gently stroked?',
    question_hi: 'नवजात शिशु के गाल या मुँह के कोने को हल्के से स्पर्श करने पर उसका सिर घुमाकर मुँह खोलने वाली कौन-सी सहज प्रतिवर्त क्रिया (Reflex) स्तनपान में मदद करती है?',
    correctEn: 'Rooting reflex', correctHi: 'रूटिंग प्रतिवर्त (Rooting Reflex)',
    distractorsEn: ['Babinski plantar reflex', 'Moro startle reflex', 'Stepping reflex'],
    distractorsHi: ['बैबिन्स्की प्रतिवर्त', 'मोरो चौंकने वाला प्रतिवर्त', 'स्टेपिंग प्रतिवर्त'],
    explanation_en: 'The Rooting reflex makes infants turn toward tactile stimulation on the cheek and prepare to suck (feeding adaptation). Babinski fans toes on sole stroking; Moro flings arms upon sudden drop/loud noise.',
    explanation_hi: 'गाल को छूने पर शिशु का उधर सिर मोड़कर दूध तलाशना "रूटिंग रिफ्लेक्स" है। मोरो चौंकने की व बैबिन्स्की पैर के तलवे को सहलाने की क्रिया है।',
    formula_en: 'Cheek touch → Rooting; Sudden loud drop → Moro; Sole stroke → Babinski', formula_hi: 'गाल स्पर्श → रूटिंग; तलवा → बैबिन्स्की; चौंकना → मोरो',
    shortcut_en: 'Searching/rooting for milk = Rooting reflex.', shortcut_hi: 'दूध खोजने की सहज क्रिया = रूटिंग प्रतिवर्त।',
    common_mistakes_en: 'Confusing Rooting with Moro (startle) or Babinski (foot sole).', common_mistakes_hi: 'रूटिंग को मोरो या बैबिन्स्की प्रतिवर्त से मिला देना।',
  });

  push({
    seq: 298, subjectPool: 'home_science', topic: 'human_development', subtopic: 'motor_development', difficulty: 'medium',
    question_en: 'During infant motor development, why do babies gain control over waving their shoulders and upper arms months before mastering refined finger-thumb pincer grasps?',
    question_hi: 'शिशु के गामक विकास में वह अपनी उंगलियों की बारीक पकड़ (पिनसर ग्रैस्प) सीखने से महीनों पहले कंधे और भुजाओं पर नियंत्रण क्यों प्राप्त कर लेता है?',
    correctEn: 'Proximodistal directional trend (growth and control proceed from the body’s central axis outward to extremities)',
    correctHi: 'समीप-दूराभिमुख (Proximodistal) विकास सिद्धांत (विकास शरीर के केंद्र/रीढ़ से बाहर छोरों की ओर बढ़ता है)',
    distractorsEn: [
      'Cephalocaudal trend exclusively moving from fingertips upward toward neck',
      'Asymmetrical myelination halting completely after birth',
      'Reverse distal-to-trunk neuromuscular maturation',
    ],
    distractorsHi: [
      'शीर्षगामी सिद्धांत जो उंगलियों से कंधे की ओर आता है',
      'जन्म के बाद माइलिनेशन का पूर्णतः रुक जाना',
      'बाह्य से केंद्र की ओर उल्टा विकास',
    ],
    explanation_en: 'The Proximodistal principle describes motor maturation moving outward from the spine/trunk → shoulders/arms → hands → fine fingertips. Cephalocaudal describes head-to-toe progression.',
    explanation_hi: 'समीप-दूराभिमुख (Proximodistal) सिद्धांत के अनुसार नियंत्रण केंद्र (धड़/कंधे) से परिधि (हाथ/उंगलियों) की ओर विकसित होता है। शीर्षगामी (Cephalocaudal) सिर से पैर की दिशा दर्शाता है।',
    formula_en: 'Center → Outward = Proximodistal; Head → Toe = Cephalocaudal', formula_hi: 'केंद्र से बाहर = समीप-दूराभिमुख (Proximodistal)',
    shortcut_en: 'Shoulder → Arm → Fingers = Proximodistal (Proximity = center).', shortcut_hi: 'कंधे से उंगलियों तक विकास = समीप-दूराभिमुख सिद्धांत।',
    common_mistakes_en: 'Choosing Cephalocaudal (head-to-toe, vertical axis) instead of Proximodistal (center-outward axis).', common_mistakes_hi: 'केंद्र-से-बाहर (Proximodistal) और सिर-से-पैर (Cephalocaudal) में भ्रमित होना।',
  });

  push({
    seq: 299, subjectPool: 'home_science', topic: 'human_development', subtopic: 'attachment_theory', difficulty: 'hard',
    question_en: 'In Mary Ainsworth’s "Strange Situation" attachment assessment, how does an infant exhibiting "Secure Attachment" behave upon the caregiver’s return after brief separation?',
    question_hi: 'मैरी एन्सवर्थ के "स्ट्रेंज सिचुएशन" (Strange Situation) लगाव परीक्षण में संक्षिप्त अलगाव के बाद देखभालकर्ता के लौटने पर "सुरक्षित लगाव" (Secure Attachment) वाला शिशु कैसा व्यवहार करता है?',
    correctEn: 'Shows clear distress at separation (or seeks contact eagerly upon reunion), calms quickly when comforted, and resumes confident play',
    correctHi: 'माता/देखभालकर्ता के लौटने पर तुरंत पास आकर सांत्वना पाता है, शीघ्र शांत हो जाता है और पुनः आत्मविश्वास से खेलने लगता है',
    distractorsEn: [
      'Ignores the caregiver completely and avoids eye contact during reunion',
      'Clings angrily while simultaneously pushing the returning caregiver away without calming',
      'Freezes motionless with disorganized contradictory movements without approaching anyone',
    ],
    distractorsHi: [
      'लौटने पर देखभालकर्ता को पूरी तरह अनदेखा करता है और आँख नहीं मिलाता (Avoidant)',
      'सांत्वना लेने पर क्रोध से चिपकता व धकेलता है और शांत नहीं हो पाता (Resistant)',
      'स्तब्ध व दिशाहीन भयभीत व्यवहार करता है (Disorganized)',
    ],
    explanation_en: 'Ainsworth’s Strange Situation identified Secure (reunion relief + confident exploration using mother as secure base), Insecure-Avoidant (ignores reunion), Insecure-Ambivalent/Resistant (angry clinging, inconsolable), and Disorganized attachment.',
    explanation_hi: 'सुरक्षित लगाव (Secure Attachment) में शिशु देखभालकर्ता के लौटते ही सहजता से शांत होकर उन्हें सुरक्षित आधार मानकर पुनः खेलने में लग जाता है। अनदेखा करना Avoidant व क्रोधित विरोध Resistant श्रेणी है।',
    formula_en: 'Secure Attachment = Reunion comfort + Uses caregiver as secure base for exploration', formula_hi: 'सुरक्षित लगाव = पुनर्मिलन पर सहज सांत्वना व पुनः खेल',
    shortcut_en: 'Comforted on reunion + resumes play = Secure Attachment.', shortcut_hi: 'शीघ्र शांत होकर खेलना शुरू करना = सुरक्षित लगाव।',
    common_mistakes_en: 'Confusing Secure with Anxious-Resistant or Avoidant profiles.', common_mistakes_hi: 'प्रतिरोधी (Ambivalent) व्यवहार को सुरक्षित लगाव समझ लेना।',
  });

  push({
    seq: 300, subjectPool: 'home_science', topic: 'human_development', subtopic: 'language_milestones', difficulty: 'medium',
    question_en: 'Which vocalization pattern around 6–9 months consists of repeated consonant–vowel syllables such as "ba-ba", "ma-ma", or "da-da" across infants worldwide?',
    question_hi: 'लगभग 6–9 माह की आयु में शिशुओं द्वारा व्यंजन-स्वर ध्वनियों की पुनरावृत्ति जैसे "बा-बा", "मा-मा" या "दा-दा" बोलने को भाषा विकास की कौन-सी अवस्था कहते हैं?',
    correctEn: 'Babbling (Canonical Babbling)', correctHi: 'बड़बड़ाना / बैबलिंग (Babbling)',
    distractorsEn: ['Cooing (vowel-only sounds around 2 months)', 'Telegraphic two-word speech (18–24 months)', 'Holophrastic single-word sentences'],
    distractorsHi: ['कूइंग (Cooing — केवल स्वर ध्वनियाँ, ~2 माह)', 'टेलीग्राफिक वाणी (दो-शब्द वाक्य)', 'होलोफ्रास्टिक एक-शब्द वाणी'],
    explanation_en: 'Infant language milestones follow: Crying (birth) → Cooing ("ooo/aaa" vowels, ~2–3 months) → Canonical Babbling (CV syllable repeats like "bababa/mamama", ~6–9 months) → Holophrases (first single words ~12 months) → Telegraphic Speech (2-word phrases ~18–24 months).',
    explanation_hi: 'शिशु वाणी क्रम: रोना (जन्म) → कूइंग (स्वर ध्वनि ~2 माह) → बैबलिंग/बड़बड़ाना ("बा-बा, मा-मा" ~6–9 माह) → प्रथम सार्थक शब्द (~12 माह) → टेलीग्राफिक वाणी (~18–24 माह)।',
    formula_en: '2m Cooing (Vowels) → 6–9m Babbling (CV syllables) → 12m Holophrase → 18–24m Telegraphic', formula_hi: 'कूइंग (~2 माह) → बैबलिंग (6–9 माह) → एक-शब्द → टेलीग्राफिक',
    shortcut_en: 'Repeated "ba-ba / da-da" = Babbling.', shortcut_hi: '"बा-बा, मा-मा" की पुनरावृत्ति = बैबलिंग (Babbling)।',
    common_mistakes_en: 'Confusing Cooing (pure vowel sounds at 2m) with Babbling (consonant+vowel repeats at 6m).', common_mistakes_hi: '2 माह की कूइंग और 6 माह की बैबलिंग में भ्रमित होना।',
  });
}

if (items.length !== 50) throw new Error(`Expected 50 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
const byPool = items.reduce((a, q) => { a[q.subjectPool] = (a[q.subjectPool] || 0) + 1; return a; }, {});
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-006', subjectBreakdown: byPool, count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-006.json:', items.length, byPool, diffCounts);
