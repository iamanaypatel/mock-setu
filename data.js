/**
 * Mock Setu — V1 Compatibility Exam Catalog & Initial Starter Pools
 * Preserved for backwards compatibility and deterministic V1 -> V2 migration.
 */

window.MockSetuData = (() => {
  const EXAM_CATALOG = [
    {
      id: 'ssc',
      name: 'SSC',
      fullName: 'Staff Selection Commission',
      exams: [
        {
          id: 'ssc_cgl',
          name: 'SSC CGL (Tier 1)',
          positiveMarks: 2,
          negativeMarks: 0.5,
          subjects: [
            { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 25, durationMin: 15, pool: 'reasoning_general' },
            { id: 'ga', name: 'General Awareness', totalQuestions: 25, durationMin: 15, pool: 'ga_ssc' },
            { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 25, durationMin: 15, pool: 'quant_ssc' },
            { id: 'english', name: 'English Comprehension', totalQuestions: 25, durationMin: 15, pool: 'english_general' }
          ]
        },
        {
          id: 'ssc_chsl',
          name: 'SSC CHSL (Tier 1)',
          positiveMarks: 2,
          negativeMarks: 0.5,
          subjects: [
            { id: 'english', name: 'English Language', totalQuestions: 25, durationMin: 15, pool: 'english_general' },
            { id: 'reasoning', name: 'General Intelligence', totalQuestions: 25, durationMin: 15, pool: 'reasoning_general' },
            { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 25, durationMin: 15, pool: 'quant_ssc' },
            { id: 'ga', name: 'General Awareness', totalQuestions: 25, durationMin: 15, pool: 'ga_ssc' }
          ]
        },
        {
          id: 'ssc_gd',
          name: 'SSC GD Constable',
          positiveMarks: 2,
          negativeMarks: 0.25,
          subjects: [
            { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 20, durationMin: 15, pool: 'reasoning_general' },
            { id: 'ga', name: 'General Knowledge & Awareness', totalQuestions: 20, durationMin: 15, pool: 'ga_ssc' },
            { id: 'quant', name: 'Elementary Mathematics', totalQuestions: 20, durationMin: 15, pool: 'quant_ssc' },
            { id: 'hindi_english', name: 'Hindi / English', totalQuestions: 20, durationMin: 15, pool: 'hindi_english_gd' }
          ]
        },
        {
          id: 'ssc_cpo',
          name: 'SSC CPO (Paper 1)',
          positiveMarks: 1,
          negativeMarks: 0.25,
          subjects: [
            { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 50, durationMin: 30, pool: 'reasoning_general' },
            { id: 'ga', name: 'General Knowledge', totalQuestions: 50, durationMin: 30, pool: 'ga_ssc' },
            { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 50, durationMin: 30, pool: 'quant_ssc' },
            { id: 'english', name: 'English Comprehension', totalQuestions: 50, durationMin: 30, pool: 'english_general' }
          ]
        }
      ]
    },
    {
      id: 'banking',
      name: 'Banking',
      fullName: 'IBPS / SBI',
      exams: [
        {
          id: 'ibps_po',
          name: 'IBPS PO (Prelims)',
          positiveMarks: 1,
          negativeMarks: 0.25,
          subjects: [
            { id: 'english', name: 'English Language', totalQuestions: 30, durationMin: 20, pool: 'english_general' },
            { id: 'quant', name: 'Quantitative Aptitude', totalQuestions: 35, durationMin: 20, pool: 'quant_banking' },
            { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 35, durationMin: 20, pool: 'reasoning_banking' }
          ]
        },
        {
          id: 'sbi_clerk',
          name: 'SBI Clerk (Prelims)',
          positiveMarks: 1,
          negativeMarks: 0.25,
          subjects: [
            { id: 'english', name: 'English Language', totalQuestions: 30, durationMin: 20, pool: 'english_general' },
            { id: 'numerical', name: 'Numerical Ability', totalQuestions: 35, durationMin: 20, pool: 'quant_banking' },
            { id: 'reasoning', name: 'Reasoning Ability', totalQuestions: 35, durationMin: 20, pool: 'reasoning_banking' }
          ]
        }
      ]
    },
    {
      id: 'railways',
      name: 'Railways',
      fullName: 'RRB',
      exams: [
        {
          id: 'rrb_ntpc',
          name: 'RRB NTPC (CBT 1)',
          positiveMarks: 1,
          negativeMarks: 0.33,
          subjects: [
            { id: 'maths', name: 'Mathematics', totalQuestions: 30, durationMin: 30, pool: 'quant_ssc' },
            { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 30, durationMin: 30, pool: 'reasoning_general' },
            { id: 'ga', name: 'General Awareness', totalQuestions: 40, durationMin: 30, pool: 'ga_railways' }
          ]
        },
        {
          id: 'rrb_group_d',
          name: 'RRB Group D',
          positiveMarks: 1,
          negativeMarks: 0.33,
          subjects: [
            { id: 'science', name: 'General Science', totalQuestions: 25, durationMin: 23, pool: 'science_rrb' },
            { id: 'maths', name: 'Mathematics', totalQuestions: 25, durationMin: 22, pool: 'quant_ssc' },
            { id: 'reasoning', name: 'General Intelligence & Reasoning', totalQuestions: 30, durationMin: 27, pool: 'reasoning_general' },
            { id: 'ga', name: 'General Awareness', totalQuestions: 20, durationMin: 18, pool: 'ga_railways' }
          ]
        }
      ]
    }
  ];

  const QUESTION_POOLS = {
    reasoning_general: [
      {
        question_en: 'Find the missing number in the series: 5, 11, 23, 47, 95, ?',
        question_hi: 'निम्नलिखित श्रृंखला में लुप्त संख्या ज्ञात कीजिए: 5, 11, 23, 47, 95, ?',
        options_en: ['189', '191', '193', '185'],
        options_hi: ['189', '191', '193', '185'],
        correctIndex: 1
      },
      {
        question_en: 'In a certain code language, "BRIDGE" is written as "CSJEHF". How is "EXAM" written in that code?',
        question_hi: 'एक निश्चित कूट भाषा में, "BRIDGE" को "CSJEHF" लिखा जाता है। उसी कूट में "EXAM" को कैसे लिखा जाएगा?',
        options_en: ['FYBN', 'FXBN', 'FZBN', 'EYBN'],
        options_hi: ['FYBN', 'FXBN', 'FZBN', 'EYBN'],
        correctIndex: 0
      },
      {
        question_en: 'Pointing to a girl in a photograph, a man said, "She is the daughter of my father\'s only son." How is the girl related to the man?',
        question_hi: 'तस्वीर में एक लड़की की ओर इशारा करते हुए एक व्यक्ति ने कहा, "वह मेरे पिता के इकलौते पुत्र की पुत्री है।" लड़की उस व्यक्ति से किस प्रकार संबंधित है?',
        options_en: ['Sister', 'Niece', 'Daughter', 'Cousin'],
        options_hi: ['बहन', 'भतीजी', 'पुत्री', 'चचेरी बहन'],
        correctIndex: 2
      },
      {
        question_en: 'Select the related word from the given alternatives: Doctor : Hospital :: Teacher : ?',
        question_hi: 'दिए गए विकल्पों में से संबंधित शब्द चुनिए: चिकित्सक : अस्पताल :: शिक्षक : ?',
        options_en: ['Court', 'School', 'Factory', 'Laboratory'],
        options_hi: ['न्यायालय', 'विद्यालय', 'कारखाना', 'प्रयोगशाला'],
        correctIndex: 1
      }
    ],
    reasoning_banking: [
      {
        question_en: 'In a row of 40 students facing North, Ravi is 14th from the left end. What is his position from the right end?',
        question_hi: 'उत्तर की ओर मुख किए 40 विद्यार्थियों की एक पंक्ति में रवि बाएँ छोर से 14वें स्थान पर है। दाएँ छोर से उसका स्थान क्या है?',
        options_en: ['26th', '27th', '28th', '25th'],
        options_hi: ['26वाँ', '27वाँ', '28वाँ', '25वाँ'],
        correctIndex: 1
      },
      {
        question_en: 'Which of the following words CANNOT be formed using the letters of the word "ENVIRONMENT" (each letter used at most as many times as it appears)?',
        question_hi: '"ENVIRONMENT" शब्द के अक्षरों का उपयोग करके निम्नलिखित में से कौन-सा शब्द नहीं बनाया जा सकता है?',
        options_en: ['ENTER', 'METER', 'RIVER', 'MENTOR'],
        options_hi: ['ENTER', 'METER', 'RIVER', 'MENTOR'],
        correctIndex: 2
      },
      {
        question_en: 'A person walks 5 km North, turns right and walks 3 km, then turns right again and walks 5 km. In which direction is he facing now?',
        question_hi: 'एक व्यक्ति 5 किमी उत्तर की ओर चलता है, दाएँ मुड़कर 3 किमी चलता है, फिर पुनः दाएँ मुड़कर 5 किमी चलता है। अब वह किस दिशा की ओर मुख किए हुए है?',
        options_en: ['North', 'East', 'South', 'West'],
        options_hi: ['उत्तर', 'पूर्व', 'दक्षिण', 'पश्चिम'],
        correctIndex: 2
      },
      {
        question_en: 'Find the odd number pair out from the given options:',
        question_hi: 'दिए गए विकल्पों में से विषम संख्या-युग्म ज्ञात कीजिए:',
        options_en: ['16 - 4', '25 - 5', '36 - 6', '48 - 7'],
        options_hi: ['16 - 4', '25 - 5', '36 - 6', '48 - 7'],
        correctIndex: 3
      }
    ],
    ga_ssc: [
      {
        question_en: 'Which Article of the Indian Constitution guarantees Equality before Law?',
        question_hi: 'भारतीय संविधान का कौन-सा अनुच्छेद कानून के समक्ष समानता की गारंटी देता है?',
        options_en: ['Article 12', 'Article 14', 'Article 19', 'Article 21'],
        options_hi: ['अनुच्छेद 12', 'अनुच्छेद 14', 'अनुच्छेद 19', 'अनुच्छेद 21'],
        correctIndex: 1
      },
      {
        question_en: 'Which Indian river is popularly known as the "Dakshin Ganga" (Ganga of the South)?',
        question_hi: 'किस भारतीय नदी को "दक्षिण गंगा" के नाम से जाना जाता है?',
        options_en: ['Krishna', 'Kaveri', 'Godavari', 'Narmada'],
        options_hi: ['कृष्णा', 'कावेरी', 'गोदावरी', 'नर्मदा'],
        correctIndex: 2
      },
      {
        question_en: 'Who was the first Indian Governor-General of independent India?',
        question_hi: 'स्वतंत्र भारत के पहले भारतीय गवर्नर-जनरल कौन थे?',
        options_en: ['Dr. Rajendra Prasad', 'C. Rajagopalachari', 'Sardar Vallabhbhai Patel', 'Lord Mountbatten'],
        options_hi: ['डॉ. राजेंद्र प्रसाद', 'सी. राजगोपालाचारी', 'सरदार वल्लभभाई पटेल', 'लॉर्ड माउंटबेटन'],
        correctIndex: 1
      },
      {
        question_en: 'Which planet in our solar system is known as the "Morning Star" and "Evening Star"?',
        question_hi: 'सौरमंडल के किस ग्रह को "भोर का तारा" और "सांझ का तारा" कहा जाता है?',
        options_en: ['Mars', 'Venus', 'Mercury', 'Jupiter'],
        options_hi: ['मंगल', 'शुक्र', 'बुध', 'बृहस्पति'],
        correctIndex: 1
      }
    ],
    ga_railways: [
      {
        question_en: 'Where is the headquarters of Indian Railways\' Central Railway zone located?',
        question_hi: 'भारतीय रेलवे के मध्य रेलवे (Central Railway) ज़ोन का मुख्यालय कहाँ स्थित है?',
        options_en: ['New Delhi', 'Mumbai', 'Kolkata', 'Chennai'],
        options_hi: ['नई दिल्ली', 'मुंबई', 'कोलकाता', 'चेन्नई'],
        correctIndex: 1
      },
      {
        question_en: 'Who is regarded as the "Father of the Indian Constitution"?',
        question_hi: '"भारतीय संविधान का जनक" किसे कहा जाता है?',
        options_en: ['Mahatma Gandhi', 'Dr. B. R. Ambedkar', 'Jawaharlal Nehru', 'Dr. Rajendra Prasad'],
        options_hi: ['महात्मा गांधी', 'डॉ. भीमराव अम्बेडकर', 'जवाहरलाल नेहरू', 'डॉ. राजेंद्र प्रसाद'],
        correctIndex: 1
      },
      {
        question_en: 'In which year did Mahatma Gandhi launch the Quit India Movement?',
        question_hi: 'महात्मा गांधी ने भारत छोड़ो आंदोलन किस वर्ष शुरू किया था?',
        options_en: ['1920', '1930', '1942', '1947'],
        options_hi: ['1920', '1930', '1942', '1947'],
        correctIndex: 2
      },
      {
        question_en: 'Which is the largest freshwater lake in India?',
        question_hi: 'भारत में मीठे पानी की सबसे बड़ी झील कौन-सी है?',
        options_en: ['Chilika Lake', 'Wular Lake', 'Sambhar Lake', 'Pulicat Lake'],
        options_hi: ['चिल्का झील', 'वुलर झील', 'सांभर झील', 'पुलिकट झील'],
        correctIndex: 1
      }
    ],
    science_rrb: [
      {
        question_en: 'What is the SI unit of Electric Current?',
        question_hi: 'विद्युत धारा (Electric Current) का SI मात्रक क्या है?',
        options_en: ['Volt', 'Ohm', 'Ampere', 'Watt'],
        options_hi: ['वोल्ट', 'ओम', 'एम्पीयर', 'वाट'],
        correctIndex: 2
      },
      {
        question_en: 'Deficiency of which vitamin causes Scurvy?',
        question_hi: 'किस विटामिन की कमी से स्कर्वी (Scurvy) रोग होता है?',
        options_en: ['Vitamin A', 'Vitamin B1', 'Vitamin C', 'Vitamin D'],
        options_hi: ['विटामिन A', 'विटामिन B1', 'विटामिन C', 'विटामिन D'],
        correctIndex: 2
      },
      {
        question_en: 'What is the chemical formula of baking soda (Sodium Bicarbonate)?',
        question_hi: 'बेकिंग सोडा (सोडियम बाइकार्बोनेट) का रासायनिक सूत्र क्या है?',
        options_en: ['NaCl', 'NaHCO3', 'Na2CO3', 'CaCO3'],
        options_hi: ['NaCl', 'NaHCO3', 'Na2CO3', 'CaCO3'],
        correctIndex: 1
      },
      {
        question_en: 'Which gas has the highest percentage in Earth\'s atmosphere?',
        question_hi: 'पृथ्वी के वायुमंडल में किस गैस का प्रतिशत सबसे अधिक है?',
        options_en: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
        options_hi: ['ऑक्सीजन', 'कार्बन डाइऑक्साइड', 'नाइट्रोजन', 'आर्गन'],
        correctIndex: 2
      }
    ],
    quant_ssc: [
      {
        question_en: 'A train 150 m long passes an electric pole in 15 seconds. What is its speed in km/h?',
        question_hi: '150 मीटर लंबी एक रेलगाड़ी एक बिजली के खंभे को 15 सेकंड में पार करती है। इसकी गति किमी/घंटा में क्या है?',
        options_en: ['30 km/h', '36 km/h', '45 km/h', '54 km/h'],
        options_hi: ['30 किमी/घंटा', '36 किमी/घंटा', '45 किमी/घंटा', '54 किमी/घंटा'],
        correctIndex: 1
      },
      {
        question_en: 'An article was bought for Rs. 400 and sold for Rs. 460. What is the profit percentage?',
        question_hi: 'एक वस्तु 400 रुपये में खरीदी गई और 460 रुपये में बेची गई। लाभ प्रतिशत क्या है?',
        options_en: ['12%', '15%', '18%', '20%'],
        options_hi: ['12%', '15%', '18%', '20%'],
        correctIndex: 1
      },
      {
        question_en: 'A can finish a work in 12 days and B can finish it in 24 days. In how many days will they finish the work together?',
        question_hi: 'A किसी कार्य को 12 दिनों में पूरा कर सकता है और B उसे 24 दिनों में पूरा कर सकता है। दोनों मिलकर उस कार्य को कितने दिनों में पूरा करेंगे?',
        options_en: ['6 days', '8 days', '9 days', '10 days'],
        options_hi: ['6 दिन', '8 दिन', '9 दिन', '10 दिन'],
        correctIndex: 1
      },
      {
        question_en: 'What is the average of the first five prime numbers?',
        question_hi: 'प्रथम पाँच अभाज्य संख्याओं का औसत क्या है?',
        options_en: ['5.0', '5.4', '5.6', '6.0'],
        options_hi: ['5.0', '5.4', '5.6', '6.0'],
        correctIndex: 2
      }
    ],
    quant_banking: [
      {
        question_en: 'Find the Simple Interest on Rs. 5,000 at 8% per annum for 3 years.',
        question_hi: '5,000 रुपये पर 8% वार्षिक ब्याज की दर से 3 वर्षों का साधारण ब्याज ज्ञात कीजिए।',
        options_en: ['Rs. 1,000', 'Rs. 1,200', 'Rs. 1,400', 'Rs. 1,500'],
        options_hi: ['1,000 रुपये', '1,200 रुपये', '1,400 रुपये', '1,500 रुपये'],
        correctIndex: 1
      },
      {
        question_en: 'The ratio of two numbers is 3 : 5 and their sum is 64. Find the larger number.',
        question_hi: 'दो संख्याओं का अनुपात 3 : 5 है और उनका योग 64 है। बड़ी संख्या ज्ञात कीजिए।',
        options_en: ['24', '32', '40', '48'],
        options_hi: ['24', '32', '40', '48'],
        correctIndex: 2
      },
      {
        question_en: 'Simplify: 25% of 240 + 15% of 200 = ?',
        question_hi: 'सरल कीजिए: 240 का 25% + 200 का 15% = ?',
        options_en: ['80', '85', '90', '95'],
        options_hi: ['80', '85', '90', '95'],
        correctIndex: 2
      },
      {
        question_en: 'If the side of a square is increased by 10%, by what percentage does its area increase?',
        question_hi: 'यदि एक वर्ग की भुजा में 10% की वृद्धि की जाए, तो उसके क्षेत्रफल में कितने प्रतिशत की वृद्धि होगी?',
        options_en: ['10%', '20%', '21%', '25%'],
        options_hi: ['10%', '20%', '21%', '25%'],
        correctIndex: 2
      }
    ],
    english_general: [
      {
        question_en: 'Select the most appropriate synonym of the word "ABUNDANT".',
        question_hi: '"ABUNDANT" शब्द का सबसे उपयुक्त पर्यायवाची (Synonym) चुनें।',
        options_en: ['Scarce', 'Plentiful', 'Empty', 'Brief'],
        options_hi: ['Scarce', 'Plentiful', 'Empty', 'Brief'],
        correctIndex: 1
      },
      {
        question_en: 'Select the most appropriate antonym of the word "OPTIMISTIC".',
        question_hi: '"OPTIMISTIC" शब्द का सबसे उपयुक्त विलोम (Antonym) चुनें।',
        options_en: ['Hopeful', 'Cheerful', 'Pessimistic', 'Confident'],
        options_hi: ['Hopeful', 'Cheerful', 'Pessimistic', 'Confident'],
        correctIndex: 2
      },
      {
        question_en: 'Choose the correct one-word substitution for: "A person who knows many languages."',
        question_hi: 'वाक्यांश के लिए एक शब्द चुनें: "A person who knows many languages."',
        options_en: ['Polyglot', 'Bibliophile', 'Altruist', 'Optimist'],
        options_hi: ['Polyglot', 'Bibliophile', 'Altruist', 'Optimist'],
        correctIndex: 0
      },
      {
        question_en: 'Identify the segment containing a grammatical error: "Neither the teacher nor the students was present."',
        question_hi: 'व्याकरणिक त्रुटि वाला भाग पहचानें: "Neither the teacher nor the students was present."',
        options_en: ['Neither the teacher', 'nor the students', 'was present', 'No error'],
        options_hi: ['Neither the teacher', 'nor the students', 'was present', 'No error'],
        correctIndex: 2
      }
    ],
    hindi_english_gd: [
      {
        question_en: 'Select the correct Hindi synonym (पर्यायवाची) of "कमल" (Lotus):',
        question_hi: '"कमल" शब्द का सही पर्यायवाची चुनिए:',
        options_en: ['नीरद (Neerad)', 'पंकज (Pankaj)', 'दिवाकर (Diwakar)', 'समीर (Sameer)'],
        options_hi: ['नीरद', 'पंकज', 'दिवाकर', 'समीर'],
        correctIndex: 1
      },
      {
        question_en: 'Select the correct Hindi antonym (विलोम) of "आशा" (Hope):',
        question_hi: '"आशा" शब्द का सही विलोम शब्द चुनिए:',
        options_en: ['निराशा (Despair)', 'उल्लास (Joy)', 'प्रयास (Effort)', 'विश्वास (Trust)'],
        options_hi: ['निराशा', 'उल्लास', 'प्रयास', 'विश्वास'],
        correctIndex: 0
      },
      {
        question_en: 'Select the correctly spelt English word:',
        question_hi: 'सही वर्तनी वाला अंग्रेज़ी शब्द चुनिए:',
        options_en: ['Accomodation', 'Accommodation', 'Acommodation', 'Accommadation'],
        options_hi: ['Accomodation', 'Accommodation', 'Acommodation', 'Accommadation'],
        correctIndex: 1
      },
      {
        question_en: 'Fill in the blank with the appropriate preposition: "She has been living in Delhi _____ 2018."',
        question_hi: 'रिक्त स्थान के लिए उपयुक्त शब्द चुनिए: "She has been living in Delhi _____ 2018."',
        options_en: ['for', 'from', 'since', 'by'],
        options_hi: ['for', 'from', 'since', 'by'],
        correctIndex: 2
      }
    ]
  };

  function createInitialQuestionBank() {
    const bank = {};
    for (const category of EXAM_CATALOG) {
      for (const exam of category.exams) {
        bank[exam.id] = {};
        for (const subject of exam.subjects) {
          const pool = QUESTION_POOLS[subject.pool] || [];
          bank[exam.id][subject.id] = pool.map((q, idx) => ({
            id: `${exam.id}_${subject.id}_q${idx + 1}`,
            question_en: q.question_en,
            question_hi: q.question_hi,
            options_en: [...q.options_en],
            options_hi: [...q.options_hi],
            correctIndex: q.correctIndex
          }));
        }
      }
    }
    return bank;
  }

  return {
    EXAM_CATALOG,
    QUESTION_POOLS,
    createInitialQuestionBank
  };
})();
