export type OnboardingLang = "en" | "hi" | "gu" | "mr" | "ta" | "te";

export interface OnboardingLangPack {
  code: OnboardingLang;
  label: string;
  nativeLabel: string;
  steps: string[];
  headings: [string, string, string, string, string, string];
  narration: [string, string, string, string, string, string];
  panLabel: string;
  aadhaarLabel: string;
  simWarning: string;
  autoFillBtn: string;
  nextBtn: string;
  backBtn: string;
  finishBtn: string;
  listenBtn: string;
}

export const ONBOARDING_LANGS: OnboardingLangPack[] = [
  {
    code: "en",
    label: "English",
    nativeLabel: "English",
    steps: ["Language", "Details", "PAN & Aadhaar", "Verify", "Account", "Consent"],
    headings: [
      "Choose your preferred language",
      "Tell us about yourself",
      "Simulated PAN and Aadhaar check",
      "Simulated identity verification",
      "Pick your account type and goal",
      "Review privacy consents and launch",
    ],
    narration: [
      "Welcome to VyaktiFin. Choose the language you are most comfortable with for guided account opening.",
      "Enter a fictional name, email, city, and password to create your demo banking account.",
      "This is a simulation only. Never enter real PAN or Aadhaar numbers. Use the autofill sample buttons.",
      "We are simulating a quick identity verification check. No camera or biometric scan is needed.",
      "Select a Savings or Current account and tell us your primary financial goal.",
      "Review each data permission individually. You can withdraw consent anytime after your account opens.",
    ],
    panLabel: "Simulated PAN (use sample format, never real)",
    aadhaarLabel: "Simulated Aadhaar (use sample format, never real)",
    simWarning: "SIMULATION ONLY: Do not enter real Aadhaar or PAN numbers. Click 'Use fictional sample' below.",
    autoFillBtn: "Use fictional sample",
    nextBtn: "Continue",
    backBtn: "Back",
    finishBtn: "Open demo account",
    listenBtn: "Listen to this step",
  },
  {
    code: "hi",
    label: "Hindi",
    nativeLabel: "हिन्दी",
    steps: ["भाषा", "विवरण", "PAN और आधार", "सत्यापन", "खाता", "सहमति"],
    headings: [
      "अपनी पसंदीदा भाषा चुनें",
      "अपनी बुनियादी जानकारी भरें",
      "डेमो PAN और आधार सत्यापन",
      "सिमुलेटेड पहचान सत्यापन",
      "खाता प्रकार और लक्ष्य चुनें",
      "गोपनीयता सहमति देखकर खाता खोलें",
    ],
    narration: [
      "VyaktiFin में आपका स्वागत है। खाता खोलने की आसान प्रक्रिया के लिए अपनी पसंदीदा भाषा चुनें।",
      "कृपया एक काल्पनिक नाम, ईमेल, शहर और पासवर्ड दर्ज करें।",
      "यह केवल एक डेमो है। कभी भी असली PAN या आधार नंबर न डालें। सैंपल बटन का उपयोग करें।",
      "हम पहचान सत्यापन का सिमुलेशन कर रहे हैं। कैमरा या बायोमेट्रिक आवश्यक नहीं है।",
      "बचत या चालू खाता चुनें और अपना मुख्य वित्तीय लक्ष्य बताएं।",
      "प्रत्येक अनुमति की अलग से समीक्षा करें। आप कभी भी सहमति वापस ले सकते हैं।",
    ],
    panLabel: "सिमुलेटेड PAN (असली नंबर न डालें)",
    aadhaarLabel: "सिमुलेटेड आधार (असली नंबर न डालें)",
    simWarning: "केवल सिमुलेशन: कृपया असली आधार या PAN नंबर दर्ज न करें। 'काल्पनिक सैंपल भरें' बटन दबाएं।",
    autoFillBtn: "काल्पनिक सैंपल भरें",
    nextBtn: "आगे बढ़ें",
    backBtn: "पीछे",
    finishBtn: "डेमो खाता खोलें",
    listenBtn: "इस चरण को सुनें",
  },
  {
    code: "gu",
    label: "Gujarati",
    nativeLabel: "ગુજરાતી",
    steps: ["ભાષા", "વિગતો", "PAN અને આધાર", "ચકાસણી", "ખાતું", "સંમતિ"],
    headings: [
      "તમારી પસંદીદા ભાષા પસંદ કરો",
      "તમારી મૂળભૂત માહિતી આપો",
      "ડેમો PAN અને આધાર ચકાસણી",
      "સિમ્યુલેટેડ ઓળખ ચકાસણી",
      "ખાતાનો પ્રકાર અને લક્ષ્ય પસંદ કરો",
      "ગોપનીયતા સંમતિ તપાસી ખાતું ખોલો",
    ],
    narration: [
      "VyaktiFin માં આપનું સ્વાગત છે. ખાતું ખોલવા માટે તમારી અનુકૂળ ભાષા પસંદ કરો.",
      "કૃપા કરીને કાલ્પનિક નામ, ઈમેલ, શહેર અને પાસવર્ડ દાખલ કરો.",
      "આ માત્ર ડેમો છે. ક્યારેય સાચા PAN કે આધાર નંબર નાખશો નહીં. સેમ્પલ બટન વાપરો.",
      "અમે ઓળખ ચકાસણીનું સિમ્યુલેશન કરી રહ્યા છીએ. કોઈ કેમેરાની જરૂર નથી.",
      "બચત અથવા ચાલુ ખાતું પસંદ કરો અને તમારું મુખ્ય લક્ષ્ય જણાવો.",
      "દરેક પરવાનગી અલગથી તપાસો. તમે ગમે ત્યારે સંમતિ પાછી ખેંચી શકો છો.",
    ],
    panLabel: "સિમ્યુલેટેડ PAN (સાચો નંબર ન નાખો)",
    aadhaarLabel: "સિમ્યુલેટેડ આધાર (સાચો નંબર ન નાખો)",
    simWarning: "માત્ર સિમ્યુલેશન: સાચા આધાર કે PAN નંબર દાખલ કરશો નહીં. 'કાલ્પનિક સેમ્પલ ભરો' વાપરો.",
    autoFillBtn: "કાલ્પનિક સેમ્પલ ભરો",
    nextBtn: "આગળ વધો",
    backBtn: "પાછળ",
    finishBtn: "ડેમો ખાતું ખોલો",
    listenBtn: "આ પગલું સાંભળો",
  },
  {
    code: "mr",
    label: "Marathi",
    nativeLabel: "मराठी",
    steps: ["भाषा", "तपशील", "PAN व आधार", "पडताळणी", "खाते", "संमती"],
    headings: [
      "तुमची आवडती भाषा निवडा",
      "तुमची प्राथमिक माहिती भरा",
      "डेमो PAN आणि आधार पडताळणी",
      "सिम्युलेटेड ओळख पडताळणी",
      "खाते प्रकार व ध्येय निवडा",
      "गोपनीयता संमती तपासून खाते सुरू करा",
    ],
    narration: [
      "VyaktiFin मध्ये आपले स्वागत आहे. खाते उघडण्यासाठी तुमची सोयीची भाषा निवडा.",
      "कृपया काल्पनिक नाव, ईमेल, शहर आणि पासवर्ड प्रविष्ट करा.",
      "हे केवळ सिम्युलेशन आहे. कृपया खरे PAN किंवा आधार क्रमांक टाकू नका.",
      "ओळख पडताळणीचे सिम्युलेशन सुरू आहे. कॅमेरा आवश्यक नाही.",
      "बचत किंवा चालू खाते निवडा आणि तुमचे मुख्य आर्थिक ध्येय सांगा.",
      "प्रत्येक परवानगी वेगळी तपासा. तुम्ही कधीही संमती मागे घेऊ शकता.",
    ],
    panLabel: "सिम्युलेटेड PAN (खरे टाकू नका)",
    aadhaarLabel: "सिम्युलेटेड आधार (खरे टाकू नका)",
    simWarning: "फक्त सिम्युलेशन: खरे आधार किंवा PAN क्रमांक देऊ नका. नमुना बटण वापरा.",
    autoFillBtn: "काल्पनिक नमुना भरा",
    nextBtn: "पुढे जा",
    backBtn: "मागे",
    finishBtn: "डेमो खाते उघडा",
    listenBtn: "हा टप्पा ऐका",
  },
  {
    code: "ta",
    label: "Tamil",
    nativeLabel: "தமிழ்",
    steps: ["மொழி", "விவரங்கள்", "PAN & ஆதார்", "சரிபார்ப்பு", "கணக்கு", "ஒப்புதல்"],
    headings: [
      "உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்",
      "அடிப்படை விவரங்களை உள்ளிடவும்",
      "டெமோ PAN மற்றும் ஆதார் சரிபார்ப்பு",
      "அடையாள சரிபார்ப்பு உருவகப்படுத்துதல்",
      "கணக்கு வகை மற்றும் இலக்கைத் தேர்ந்தெடுக்கவும்",
      "தனியுரிமை ஒப்புதல்களைச் சரிபார்த்து தொடங்கவும்",
    ],
    narration: [
      "VyaktiFin-க்கு வரவேற்கிறோம். வங்கிக் கணக்கு திறக்க உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்.",
      "தயவுசெய்து ஒரு கற்பனை பெயர், மின்னஞ்சல், நகரம் மற்றும் கடவுச்சொல்லை உள்ளிடவும்.",
      "இது ஒரு மாதிரி மட்டுமே. உண்மையான PAN அல்லது ஆதார் எண்களை உள்ளிட வேண்டாம்.",
      "அடையாள சரிபார்ப்பு மாதிரியாக நடைபெறுகிறது. கேமரா தேவையில்லை.",
      "சேமிப்பு அல்லது நடப்பு கணக்கைத் தேர்ந்தெடுத்து உங்கள் இலக்கைத் தேர்ந்தெடுக்கவும்.",
      "ஒவ்வொரு அனுமதியையும் தனித்தனியாக சரிபார்க்கவும். எப்போது வேண்டுமானாலும் மாற்றலாம்.",
    ],
    panLabel: "மாதிரி PAN (உண்மையானது அல்ல)",
    aadhaarLabel: "மாதிரி ஆதார் (உண்மையானது அல்ல)",
    simWarning: "மாதிரி மட்டுமே: உண்மையான ஆதார் அல்லது PAN எண்களை உள்ளிட வேண்டாம்.",
    autoFillBtn: "மாதிரி எண்களை நிரப்பு",
    nextBtn: "தொடரவும்",
    backBtn: "பின்னால்",
    finishBtn: "டெமோ கணக்கைத் திற",
    listenBtn: "இந்தப் படியைக் கேட்க",
  },
  {
    code: "te",
    label: "Telugu",
    nativeLabel: "తెలుగు",
    steps: ["భాష", "వివరాలు", "PAN & ఆధార్", "ధృవీకరణ", "ఖాతా", "సమ్మతి"],
    headings: [
      "మీకు నచ్చిన భాషను ఎంచుకోండి",
      "మీ ప్రాథమిక వివరాలను నమోదు చేయండి",
      "డెమో PAN మరియు ఆధార్ తనిఖీ",
      "సిమ్యులేటెడ్ గుర్తింపు ధృవీకరణ",
      "ఖాతా రకం మరియు లక్ష్యాన్ని ఎంచుకోండి",
      "గోప్యతా సమ్మతులను సమీక్షించి ఖాతా తెరవండి",
    ],
    narration: [
      "VyaktiFin కు స్వాగతం. ఖాతా తెరవడానికి మీకు అనుకూలమైన భాషను ఎంచుకోండి.",
      "దయచేసి కల్పిత పేరు, ఇమెయిల్, నగరం మరియు పాస్వర్డ్ నమోదు చేయండి.",
      "ఇది కేవలం డెమో మాత్రమే. అసలు PAN లేదా ఆధార్ నంబర్లు నమోదు చేయవద్దు.",
      "గుర్తింపు ధృవీకరణ సిమ్యులేట్ చేయబడుతోంది. కెమెరా అవసరం లేదు.",
      "పొదుపు లేదా కరెంట్ ఖాతాను ఎంచుకుని మీ ప్రధాన లక్ష్యాన్ని పేర్కొనండి.",
      "ప్రతి అనుమతిని విడిగా సమీక్షించండి. ఎప్పుడైనా సమ్మతిని ఉపసంహరించవచ్చు.",
    ],
    panLabel: "సిమ్యులేటెడ్ PAN (అసలుది కాదు)",
    aadhaarLabel: "సిమ్యులేటెడ్ ఆధార్ (అసలుది కాదు)",
    simWarning: "డెమో మాత్రమే: అసలు ఆధార్ లేదా PAN నంబర్లు నమోదు చేయవద్దు.",
    autoFillBtn: "నమూనా వివరాలను నింపు",
    nextBtn: "కొనసాగించు",
    backBtn: "వెనుకకు",
    finishBtn: "డెమో ఖాతా తెరువు",
    listenBtn: "ఈ దశను వినండి",
  },
];

export function getOnboardingPack(code: OnboardingLang): OnboardingLangPack {
  return ONBOARDING_LANGS.find((p) => p.code === code) ?? ONBOARDING_LANGS[0]!;
}
