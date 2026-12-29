import type { SupportedLocale } from "@/types/domain";

export interface LocaleMeta {
  code: SupportedLocale;
  label: string;
  nativeLabel: string;
  available: boolean;
}

/**
 * Extensible registry allowing additional Indian languages (e.g. Marathi, Tamil,
 * Telugu, Kannada, Bengali) to be added without architectural changes.
 */
export const LOCALE_REGISTRY: LocaleMeta[] = [
  { code: "en", label: "English", nativeLabel: "English", available: true },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", available: true },
  { code: "gu", label: "Gujarati", nativeLabel: "ગુજરાતી", available: true },
];

export interface TranslationDict {
  brandTagline: string;
  demoDisclaimer: string;
  nav: {
    dashboard: string;
    financialLife: string;
    recommendations: string;
    wellness: string;
    security: string;
    assistant: string;
    easyBanking: string;
    privacy: string;
    settings: string;
    bankPortal: string;
    switchScenario: string;
  };
  dashboard: {
    greetingPrefix: string;
    currentBalance: string;
    monthlyIncome: string;
    monthlyExpenses: string;
    monthlySavings: string;
    savingsRate: string;
    upcomingEmi: string;
    recentTransactions: string;
    financialActivity: string;
    smartInsights: string;
    wellnessStatus: string;
    securityAlerts: string;
    noSecurityAlerts: string;
    viewAll: string;
    whySeeingThis: string;
    noRecTitle: string;
    noRecBody: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    reset: string;
    disclaimer: string;
    prompts: string[];
  };
  security: {
    alertPrompt: string;
    yesMe: string;
    notMe: string;
    contactSupport: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    explore: string;
    dismiss: string;
    saved: string;
    resetDemo: string;
    lightMode: string;
    darkMode: string;
  };
}

export const TRANSLATIONS: Record<SupportedLocale, TranslationDict> = {
  en: {
    brandTagline: "Your money. Understood.",
    demoDisclaimer: "Demonstration Environment · Fictional data only · Not a real bank or regulated financial advice",
    nav: {
      dashboard: "Dashboard",
      financialLife: "My Financial Life",
      recommendations: "Smart Recommendations",
      wellness: "Financial Wellness",
      security: "Suraksha Security",
      assistant: "VyaktiFin Assistant",
      easyBanking: "Easy Banking",
      privacy: "Privacy & Consent",
      settings: "Profile & Settings",
      bankPortal: "Bank Portal",
      switchScenario: "Demo Scenarios",
    },
    dashboard: {
      greetingPrefix: "Good day,",
      currentBalance: "Current Balance",
      monthlyIncome: "Monthly Income",
      monthlyExpenses: "Monthly Expenses",
      monthlySavings: "Monthly Savings",
      savingsRate: "Savings Rate",
      upcomingEmi: "Upcoming EMI",
      recentTransactions: "Recent Transactions",
      financialActivity: "Financial Activity",
      smartInsights: "Smart Financial Insights",
      wellnessStatus: "Financial Wellness",
      securityAlerts: "Security Alerts",
      noSecurityAlerts: "No unusual transactions detected on your account.",
      viewAll: "View all",
      whySeeingThis: "Why am I seeing this?",
      noRecTitle: "No product recommendation at this time",
      noRecBody: "Your current financial needs are better served by focusing on your existing savings and upcoming commitments.",
    },
    assistant: {
      title: "VyaktiFin Assistant",
      subtitle: "Ask about your balance, spending, EMIs, savings, or banking steps.",
      placeholder: "Ask a question about your finances...",
      send: "Send",
      reset: "Reset chat",
      disclaimer: "Grounded in your demo profile. Never share real OTPs, passwords, Aadhaar, or PAN.",
      prompts: [
        "How much did I spend this month?",
        "Explain my savings.",
        "What EMIs are coming up?",
        "Help me create a budget.",
        "Explain my recommendations.",
      ],
    },
    security: {
      alertPrompt: "We noticed a transaction that differs from your usual activity. Did you make this payment?",
      yesMe: "Yes, this was me",
      notMe: "I don't recognise this",
      contactSupport: "Contact support",
    },
    common: {
      loading: "Loading...",
      save: "Save",
      cancel: "Cancel",
      explore: "Explore product",
      dismiss: "Dismiss",
      saved: "Save for later",
      resetDemo: "Reset demo",
      lightMode: "Light mode",
      darkMode: "Dark mode",
    },
  },
  hi: {
    brandTagline: "आपका पैसा। सही समझ।",
    demoDisclaimer: "डेमो वातावरण · केवल काल्पनिक डेटा · यह वास्तविक बैंक या वित्तीय सलाह नहीं है",
    nav: {
      dashboard: "डैशबोर्ड",
      financialLife: "मेरा वित्तीय जीवन",
      recommendations: "स्मार्ट सुझाव",
      wellness: "वित्तीय स्वास्थ्य",
      security: "सुरक्षा कवच",
      assistant: "VyaktiFin सहायक",
      easyBanking: "आसान बैंकिंग",
      privacy: "गोपनीयता और सहमति",
      settings: "प्रोफ़ाइल और सेटिंग्स",
      bankPortal: "बैंक पोर्टल",
      switchScenario: "डेमो परिदृश्य",
    },
    dashboard: {
      greetingPrefix: "नमस्ते,",
      currentBalance: "वर्तमान बैलेंस",
      monthlyIncome: "मासिक आय",
      monthlyExpenses: "मासिक खर्च",
      monthlySavings: "मासिक बचत",
      savingsRate: "बचत दर",
      upcomingEmi: "आगामी EMI",
      recentTransactions: "हाल के लेन-देन",
      financialActivity: "वित्तीय गतिविधि",
      smartInsights: "स्मार्ट वित्तीय जानकारी",
      wellnessStatus: "वित्तीय स्वास्थ्य",
      securityAlerts: "सुरक्षा अलर्ट",
      noSecurityAlerts: "आपके खाते में कोई असामान्य लेन-देन नहीं मिला।",
      viewAll: "सभी देखें",
      whySeeingThis: "मुझे यह सुझाव क्यों दिख रहा है?",
      noRecTitle: "इस समय कोई उत्पाद सुझाव नहीं",
      noRecBody: "आपकी वर्तमान वित्तीय स्थिति के लिए अपनी मौजूदा बचत और आगामी ज़िम्मेदारियों पर ध्यान देना बेहतर है।",
    },
    assistant: {
      title: "VyaktiFin सहायक",
      subtitle: "अपने बैलेंस, खर्च, EMI, बचत या बैंकिंग प्रक्रियाओं के बारे में पूछें।",
      placeholder: "अपने पैसे से जुड़ा कोई प्रश्न पूछें...",
      send: "भेजें",
      reset: "चैट रीसेट करें",
      disclaimer: "यह आपके डेमो प्रोफ़ाइल पर आधारित है। कभी भी असली OTP, पासवर्ड, आधार या PAN साझा न करें।",
      prompts: [
        "इस महीने मैंने कितना खर्च किया?",
        "मेरी बचत समझाएं।",
        "आने वाली EMI कौन-सी हैं?",
        "बजट बनाने में मदद करें।",
        "मेरे सुझाव समझाएं।",
      ],
    },
    security: {
      alertPrompt: "हमें एक ऐसा लेन-देन दिखा जो आपकी सामान्य गतिविधि से अलग है। क्या आपने यह भुगतान किया है?",
      yesMe: "हाँ, यह मैंने किया था",
      notMe: "मैं इसे नहीं पहचानता/पहचानती",
      contactSupport: "सहायता से संपर्क करें",
    },
    common: {
      loading: "लोड हो रहा है...",
      save: "सहेजें",
      cancel: "रद्द करें",
      explore: "विवरण देखें",
      dismiss: "हटाएं",
      saved: "बाद के लिए सहेजें",
      resetDemo: "डेमो रीसेट करें",
      lightMode: "लाइट मोड",
      darkMode: "डार्क मोड",
    },
  },
  gu: {
    brandTagline: "તમારા પૈસા. સાચી સમજ.",
    demoDisclaimer: "ડેમો વાતાવરણ · માત્ર કાલ્પનિક ડેટા · આ સાચી બેંક અથવા નાણાકીય સલાહ નથી",
    nav: {
      dashboard: "ડેશબોર્ડ",
      financialLife: "મારું નાણાકીય જીવન",
      recommendations: "સ્માર્ટ સૂચનો",
      wellness: "નાણાકીય સુખાકારી",
      security: "સુરક્ષા કવચ",
      assistant: "VyaktiFin સહાયક",
      easyBanking: "સરળ બેંકિંગ",
      privacy: "ગોપનીયતા અને સંમતિ",
      settings: "પ્રોફાઇલ અને સેટિંગ્સ",
      bankPortal: "બેંક પોર્ટલ",
      switchScenario: "ડેમો દૃશ્યો",
    },
    dashboard: {
      greetingPrefix: "નમસ્તે,",
      currentBalance: "હાલનું બેલેન્સ",
      monthlyIncome: "માસિક આવક",
      monthlyExpenses: "માસિક ખર્ચ",
      monthlySavings: "માસિક બચત",
      savingsRate: "બચત દર",
      upcomingEmi: "આગામી EMI",
      recentTransactions: "તાજેતરના વ્યવહારો",
      financialActivity: "નાણાકીય પ્રવૃત્તિ",
      smartInsights: "સ્માર્ટ નાણાકીય માહિતી",
      wellnessStatus: "નાણાકીય સુખાકારી",
      securityAlerts: "સુરક્ષા એલર્ટ",
      noSecurityAlerts: "તમારા ખાતામાં કોઈ અસામાન્ય વ્યવહાર મળ્યો નથી.",
      viewAll: "બધું જુઓ",
      whySeeingThis: "મને આ સૂચન કેમ દેખાય છે?",
      noRecTitle: "હાલ પૂરતું કોઈ ઉત્પાદન સૂચન નથી",
      noRecBody: "તમારી વર્તમાન નાણાકીય સ્થિતિ માટે હાલની બચત અને આગામી જવાબદારીઓ પર ધ્યાન આપવું વધુ યોગ્ય છે.",
    },
    assistant: {
      title: "VyaktiFin સહાયક",
      subtitle: "તમારું બેલેન્સ, ખર્ચ, EMI, બચત અથવા બેંકિંગ પગલાં વિશે પૂછો.",
      placeholder: "તમારા પૈસા વિશે પ્રશ્ન પૂછો...",
      send: "મોકલો",
      reset: "ચેટ રીસેટ કરો",
      disclaimer: "તમારા ડેમો પ્રોફાઇલ પર આધારિત. ક્યારેય સાચા OTP, પાસવર્ડ, આધાર કે PAN શેર કરશો નહીં.",
      prompts: [
        "આ મહિને મેં કેટલો ખર્ચ કર્યો?",
        "મારી બચત સમજાવો.",
        "કઈ EMI આવવાની છે?",
        "બજેટ બનાવવામાં મદદ કરો.",
        "મારા સૂચનો સમજાવો.",
      ],
    },
    security: {
      alertPrompt: "અમને એક એવો વ્યવહાર દેખાયો જે તમારી સામાન્ય પ્રવૃત્તિથી અલગ છે. શું તમે આ ચુકવણી કરી હતી?",
      yesMe: "હા, આ મેં કર્યું હતું",
      notMe: "હું આને ઓળખતો/ઓળખતી નથી",
      contactSupport: "સહાયનો સંપર્ક કરો",
    },
    common: {
      loading: "લોડ થઈ રહ્યું છે...",
      save: "સાચવો",
      cancel: "રદ કરો",
      explore: "વિગતો જુઓ",
      dismiss: "દૂર કરો",
      saved: "પછી માટે સાચવો",
      resetDemo: "ડેમો રીસેટ કરો",
      lightMode: "લાઇટ મોડ",
      darkMode: "ડાર્ક મોડ",
    },
  },
};

export function getTranslations(locale: SupportedLocale): TranslationDict {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.en;
}
