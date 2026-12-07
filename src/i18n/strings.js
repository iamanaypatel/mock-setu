/**
 * Mock Setu 3.0 Bilingual Dictionary (English / Hindi) & Language-Policy Resolver.
 */
export const COPY = {
  en: {
    brandName: 'Mock Setu',
    tagline: 'Your bridge to exam readiness.',
    heroHeadline: 'Practice smarter. Prepare with confidence.',
    heroSubhead: 'Bilingual (English & Hindi) competitive-exam CBT practice with server-verified scoring, exact negative marking, and detailed solution reviews.',
    ctaPrimary: 'Start Free Mock',
    ctaSecondary: 'Explore Exams',
    navExams: 'Exams',
    navSeries: 'Test Series',
    navPractice: 'Practice',
    navStudy: 'Study Material',
    navDashboard: 'Dashboard',
    navLogin: 'Sign In',
    navProfile: 'Profile',
    aboutText: 'Mock Setu is an independent exam preparation platform built to help learners master computer-based tests through structured practice and transparent analysis. Mock Setu is not affiliated with any government or recruitment authority.',
    disclaimerText: 'Original practice tests are not official exam papers or guarantees of selection. Always verify exam notifications, syllabi, dates, and cutoffs on official recruitment authority websites.',
    emptyTests: 'No published tests are available in this category yet. Approved papers appear once editorial review is complete.',
    emptyPyqs: 'No verified official previous-year papers with documented reproduction rights are published yet.',
    emptyStudy: 'No approved study notes or formula sheets are published yet.',
    emptyCa: 'No current-affairs digests with verified source dates are published yet.',
    emptyAttempts: 'No test attempts recorded yet. Start a published mock or practice session to track progress.',
    serviceUnavailableTitle: 'Backend Service Configuration Required',
    serviceUnavailableBody: 'Mock Setu requires a live Supabase backend connection (PostgreSQL, Auth, and server-side scoring). Client-side scoring and unverified demo fallbacks are disabled in production.',
    saveNext: 'Save & Next',
    markReviewNext: 'Mark for Review & Next',
    clearResponse: 'Clear Response',
    previous: 'Previous',
    reviewSubmit: 'Review & Submit',
    submitTest: 'Submit Test',
    stateNotVisited: 'Not Visited',
    stateNotAnswered: 'Not Answered',
    stateAnswered: 'Answered',
    stateMarked: 'Marked for Review',
    stateAnsweredMarked: 'Answered & Marked',
    authTitleSignIn: 'Sign In to Mock Setu',
    authTitleSignup: 'Create Student Account',
    authTitleResetRequest: 'Reset Password via Email OTP',
    authTitleResetOtp: 'Enter Recovery Verification Code',
    authTitleSetPassword: 'Set New Password',
    authSubtitle: 'Access ranked mocks, cross-device progress, bookmarks, and your Mistake Notebook. All new registrations receive learner access.',
    authTabSignIn: 'Sign In',
    authTabSignup: 'Register',
    authTabReset: 'Forgot Password',
    authFullName: 'Full Name',
    authEmail: 'Email Address',
    authPassword: 'Password',
    authNewPassword: 'New Password',
    authConfirmPassword: 'Confirm Password',
    authShow: 'Show',
    authHide: 'Hide',
    authSignInBtn: 'Sign In with Email',
    authSignupBtn: 'Create Student Account',
    authSendOtpBtn: 'Send Recovery Code',
    authVerifyOtpBtn: 'Verify Recovery Code',
    authSavePassBtn: 'Update Password',
    authChangeEmail: 'Change Email',
    authResendOtp: 'Resend Code',
    authResendIn: 'Resend code in',
    authGuestPrompt: 'Want to try a mock test without registering?',
    authGuestBtn: 'Guest Practice',
    authStrengthWeak: 'Weak password',
    authStrengthFair: 'Fair password',
    authStrengthGood: 'Good password',
    authStrengthStrong: 'Strong password',
    authPasswordMatchOk: 'Passwords match',
    authPasswordMismatch: 'Passwords do not match',
  },
  hi: {
    brandName: 'मॉक सेतु',
    tagline: 'परीक्षा की तैयारी का आपका सेतु।',
    heroHeadline: 'समझदारी से अभ्यास करें। आत्मविश्वास से तैयारी करें।',
    heroSubhead: 'सर्वर-सत्यापित स्कोरिंग, सटीक ऋणात्मक अंकन और विस्तृत उत्तर समीक्षा के साथ द्विभाषी (अंग्रेज़ी एवं हिंदी) प्रतियोगी परीक्षा CBT अभ्यास।',
    ctaPrimary: 'मुफ्त मॉक शुरू करें',
    ctaSecondary: 'परीक्षाएँ देखें',
    navExams: 'परीक्षाएँ',
    navSeries: 'टेस्ट सीरीज़',
    navPractice: 'अभ्यास',
    navStudy: 'अध्ययन सामग्री',
    navDashboard: 'डैशबोर्ड',
    navLogin: 'लॉग इन',
    navProfile: 'प्रोफ़ाइल',
    aboutText: 'मॉक सेतु एक स्वतंत्र परीक्षा तैयारी मंच है, जिसे अभ्यर्थियों को कंप्यूटर आधारित परीक्षाओं (CBT) और व्यवस्थित अभ्यास में दक्ष बनाने के लिए तैयार किया गया है। यह किसी सरकारी या भर्ती संस्था से संबद्ध नहीं है।',
    disclaimerText: 'मौलिक अभ्यास प्रश्नपत्र आधिकारिक परीक्षा पत्र या चयन की गारंटी नहीं हैं। परीक्षा नियम, पाठ्यक्रम, तिथियाँ व कटऑफ संबंधित आधिकारिक भर्ती वेबसाइट से सत्यापित करें।',
    emptyTests: 'इस श्रेणी में अभी कोई प्रकाशित टेस्ट उपलब्ध नहीं है। संपादकीय समीक्षा पूरी होने पर टेस्ट यहाँ दिखेंगे।',
    emptyPyqs: 'दस्तावेज़ीकृत अनुमति और सत्यापन वाले आधिकारिक विगत वर्ष प्रश्नपत्र अभी प्रकाशित नहीं हैं।',
    emptyStudy: 'अभी कोई अनुमोदित अध्ययन नोट्स या सूत्र सामग्री प्रकाशित नहीं है।',
    emptyCa: 'सत्यापित स्रोत तिथियों के साथ समसामयिकी सामग्री अभी प्रकाशित नहीं है।',
    emptyAttempts: 'अभी कोई टेस्ट प्रयास दर्ज नहीं है। प्रगति देखने के लिए प्रकाशित मॉक या अभ्यास शुरू करें।',
    serviceUnavailableTitle: 'बैकएंड सेवा विन्यास आवश्यक है',
    serviceUnavailableBody: 'मॉक सेतु के उत्पादन संस्करण को लाइव Supabase बैकएंड (PostgreSQL, Auth और सर्वर-साइड स्कोरिंग) की आवश्यकता है। ब्राउज़र-आधारित डेमो स्कोरिंग बंद है।',
    saveNext: 'सहेजें व अगला',
    markReviewNext: 'समीक्षा हेतु चिह्नित व अगला',
    clearResponse: 'उत्तर हटाएँ',
    previous: 'पिछला',
    reviewSubmit: 'समीक्षा व जमा करें',
    submitTest: 'टेस्ट जमा करें',
    stateNotVisited: 'देखा नहीं गया',
    stateNotAnswered: 'उत्तर नहीं दिया',
    stateAnswered: 'उत्तर दिया गया',
    stateMarked: 'समीक्षा हेतु चिह्नित',
    stateAnsweredMarked: 'उत्तर दिया एवं चिह्नित',
    authTitleSignIn: 'मॉक सेतु में लॉग इन करें',
    authTitleSignup: 'नया विद्यार्थी खाता बनाएँ',
    authTitleResetRequest: 'ईमेल OTP से पासवर्ड रीसेट करें',
    authTitleResetOtp: 'सत्यापन कोड (OTP) दर्ज करें',
    authTitleSetPassword: 'नया पासवर्ड सेट करें',
    authSubtitle: 'रैंक किए गए मॉक टेस्ट, प्रगति, बुकमार्क और मिस्टेक नोटबुक का लाभ उठाएँ। सभी नए पंजीकरणों को विद्यार्थी अनुमति मिलती है।',
    authTabSignIn: 'लॉग इन',
    authTabSignup: 'पंजीकरण',
    authTabReset: 'पासवर्ड भूल गए',
    authFullName: 'पूरा नाम',
    authEmail: 'ईमेल पता',
    authPassword: 'पासवर्ड',
    authNewPassword: 'नया पासवर्ड',
    authConfirmPassword: 'पासवर्ड की पुष्टि करें',
    authShow: 'दिखाएँ',
    authHide: 'छुपाएँ',
    authSignInBtn: 'ईमेल से लॉग इन करें',
    authSignupBtn: 'विद्यार्थी खाता बनाएँ',
    authSendOtpBtn: 'रिकवरी कोड भेजें',
    authVerifyOtpBtn: 'कोड सत्यापित करें',
    authSavePassBtn: 'पासवर्ड अपडेट करें',
    authChangeEmail: 'ईमेल बदलें',
    authResendOtp: 'कोड पुनः भेजें',
    authResendIn: 'पुनः भेजने का समय',
    authGuestPrompt: 'क्या बिना पंजीकरण मॉक टेस्ट आज़माना चाहते हैं?',
    authGuestBtn: 'अतिथि अभ्यास',
    authStrengthWeak: 'कमज़ोर पासवर्ड',
    authStrengthFair: 'औसत पासवर्ड',
    authStrengthGood: 'अच्छा पासवर्ड',
    authStrengthStrong: 'मज़बूत पासवर्ड',
    authPasswordMatchOk: 'पासवर्ड मेल खाते हैं',
    authPasswordMismatch: 'पासवर्ड मेल नहीं खाते',
  },
};

export function t(key, lang = 'en') {
  return COPY[lang]?.[key] || COPY.en[key] || key;
}

export function resolveSectionLang(requestedLang, policy = 'bilingual') {
  if (policy === 'english_only') return 'en';
  if (policy === 'hindi_only') return 'hi';
  return requestedLang === 'hi' ? 'hi' : 'en';
}

export function pickText(obj, base, lang = 'en', policy = 'bilingual') {
  const eff = resolveSectionLang(lang, policy);
  const primary = obj?.[`${base}_${eff}`];
  if (primary !== undefined && primary !== null && String(primary).trim() !== '') return primary;
  const alt = eff === 'hi' ? 'en' : 'hi';
  return obj?.[`${base}_${alt}`] || '';
}

export function pickOptions(obj, lang = 'en', policy = 'bilingual') {
  const eff = resolveSectionLang(lang, policy);
  const primary = obj?.[`options_${eff}`];
  if (Array.isArray(primary) && primary.length === 4) return primary;
  const alt = eff === 'hi' ? 'en' : 'hi';
  return Array.isArray(obj?.[`options_${alt}`]) ? obj[`options_${alt}`] : [];
}
