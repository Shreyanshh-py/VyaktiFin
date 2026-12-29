import type { SupportedLocale, TransactionCategory } from "@/types/domain";

const CATEGORY_LABELS: Record<SupportedLocale, Record<TransactionCategory, string>> = {
  en: {
    salary: "Salary",
    housing: "Housing & Rent",
    groceries: "Groceries",
    transport: "Transport",
    utilities: "Utilities",
    healthcare: "Healthcare",
    education: "Education",
    entertainment: "Entertainment",
    shopping: "Shopping",
    emi: "EMI & Repayments",
    savings: "Savings & SIP",
    business_income: "Business Income",
    transfers: "Transfers",
    other: "Other",
  },
  hi: {
    salary: "वेतन",
    housing: "आवास और किराया",
    groceries: "किराना",
    transport: "यातायात",
    utilities: "बिल और उपयोगिताएं",
    healthcare: "स्वास्थ्य सेवा",
    education: "शिक्षा",
    entertainment: "मनोरंजन",
    shopping: "खरीदारी",
    emi: "EMI और किस्तें",
    savings: "बचत और SIP",
    business_income: "व्यवसाय आय",
    transfers: "ट्रांसफर",
    other: "अन्य",
  },
  gu: {
    salary: "પગાર",
    housing: "મકાન અને ભાડું",
    groceries: "કરિયાણું",
    transport: "પરિવહન",
    utilities: "બિલ અને સુવિધાઓ",
    healthcare: "આરોગ્ય",
    education: "શિક્ષણ",
    entertainment: "મનોરંજન",
    shopping: "ખરીદી",
    emi: "EMI અને હપ્તા",
    savings: "બચત અને SIP",
    business_income: "વ્યવસાય આવક",
    transfers: "ટ્રાન્સફર",
    other: "અન્ય",
  },
};

export function getLocalizedCategoryLabel(
  category: TransactionCategory,
  locale: SupportedLocale
): string {
  return CATEGORY_LABELS[locale]?.[category] ?? CATEGORY_LABELS.en[category] ?? category;
}

export interface PageCopy {
  financialLife: {
    title: string;
    subtitle: string;
    incomeVsExpenses: string;
    spendingDist: string;
    savingsTrend: string;
    goals: string;
    recurring: string;
    timeline: string;
  };
  recommendations: {
    title: string;
    subtitle: string;
    forYou: string;
    suppressed: string;
    whySeeing: string;
    explore: string;
    save: string;
    dismiss: string;
    noneTitle: string;
    noneBody: string;
  };
  wellness: {
    title: string;
    subtitle: string;
    budgetPlanner: string;
    saveBudget: string;
    addGoal: string;
    requestSupport: string;
    explainLogic: string;
    nextSteps: string;
  };
  banking: {
    title: string;
    subtitle: string;
    demoOnly: string;
    back: string;
    next: string;
    complete: string;
  };
  privacy: {
    title: string;
    subtitle: string;
    granted: string;
    withdrawn: string;
    grant: string;
    withdraw: string;
    rightsTitle: string;
    historyTitle: string;
    sharingTitle: string;
  };
  settings: {
    title: string;
    subtitle: string;
    language: string;
    theme: string;
    recControls: string;
    resetTitle: string;
  };
}

export const PAGE_COPY: Record<SupportedLocale, PageCopy> = {
  en: {
    financialLife: {
      title: "My Financial Life",
      subtitle: "Cashflow, spending mix, savings trajectory, and goals computed from your transactions.",
      incomeVsExpenses: "Monthly income vs expenses",
      spendingDist: "Spending distribution",
      savingsTrend: "Savings trajectory",
      goals: "Financial goals",
      recurring: "EMI and recurring payments",
      timeline: "Transaction timeline",
    },
    recommendations: {
      title: "Smart Recommendations",
      subtitle: "Illustrative options scored with hard consent, affordability, and stress gates.",
      forYou: "For you",
      suppressed: "Suppressed / filtered",
      whySeeing: "Why am I seeing this?",
      explore: "Explore product",
      save: "Save",
      dismiss: "Dismiss",
      noneTitle: "No product recommendation at this time.",
      noneBody: "Your current financial needs are better served by focusing on existing savings and upcoming commitments.",
    },
    wellness: {
      title: "Financial Wellness",
      subtitle: "Supportive early-warning insights focused on breathing room and upcoming obligations.",
      budgetPlanner: "Monthly budget planner",
      saveBudget: "Save budget targets",
      addGoal: "Add savings goal",
      requestSupport: "Request support",
      explainLogic: "Explain logic",
      nextSteps: "Suggested next steps",
    },
    banking: {
      title: "Easy Banking",
      subtitle: "Guided demonstration flows. Never collects real Aadhaar, PAN, biometrics, or OTPs.",
      demoOnly: "Demonstration only",
      back: "Back",
      next: "Next step",
      complete: "Complete demo flow",
    },
    privacy: {
      title: "Privacy and Consent",
      subtitle: "Granular, purpose-specific, revocable consent aligned with DPDP Act 2023 principles.",
      granted: "Granted",
      withdrawn: "Withdrawn",
      grant: "Grant consent",
      withdraw: "Withdraw",
      rightsTitle: "Your data rights (simulated)",
      historyTitle: "Consent and request history",
      sharingTitle: "Data-sharing transparency",
    },
    settings: {
      title: "Profile and Settings",
      subtitle: "Manage language, display theme, and recommendation frequency.",
      language: "Language preference",
      theme: "Display theme",
      recControls: "Recommendation controls",
      resetTitle: "Reset demonstration environment",
    },
  },
  hi: {
    financialLife: {
      title: "मेरा वित्तीय जीवन",
      subtitle: "आपके लेन-देन से निकाला गया नकदी प्रवाह, खर्च वितरण, बचत रुझान और लक्ष्य।",
      incomeVsExpenses: "मासिक आय बनाम खर्च",
      spendingDist: "खर्च का वितरण",
      savingsTrend: "बचत का रुझान",
      goals: "वित्तीय लक्ष्य",
      recurring: "EMI और नियमित भुगतान",
      timeline: "लेन-देन समयरेखा",
    },
    recommendations: {
      title: "स्मार्ट सुझाव",
      subtitle: "सहमति, सामर्थ्य और तनाव सुरक्षा जांच के साथ पारदर्शी रूप से स्कोर किए गए डेमो सुझाव।",
      forYou: "आपके लिए",
      suppressed: "रोके गए / फ़िल्टर",
      whySeeing: "मुझे यह सुझाव क्यों दिख रहा है?",
      explore: "विवरण देखें",
      save: "सहेजें",
      dismiss: "हटाएं",
      noneTitle: "इस समय कोई उत्पाद सुझाव नहीं है।",
      noneBody: "आपकी वर्तमान ज़रूरतों के लिए मौजूदा बचत और आगामी ज़िम्मेदारियों पर ध्यान देना बेहतर है।",
    },
    wellness: {
      title: "वित्तीय स्वास्थ्य",
      subtitle: "बचत संतुलन और आगामी ज़िम्मेदारियों पर केंद्रित सहायक शुरुआती संकेत।",
      budgetPlanner: "मासिक बजट योजनाकार",
      saveBudget: "बजट लक्ष्य सहेजें",
      addGoal: "बचत लक्ष्य जोड़ें",
      requestSupport: "सहायता मांगें",
      explainLogic: "तर्क समझाएं",
      nextSteps: "अगले उपयोगी कदम",
    },
    banking: {
      title: "आसान बैंकिंग",
      subtitle: "चरण-दर-चरण डेमो प्रक्रिया। कभी भी असली आधार, PAN, बायोमेट्रिक या OTP नहीं लिया जाता।",
      demoOnly: "केवल डेमो",
      back: "पीछे",
      next: "अगला चरण",
      complete: "डेमो पूरा करें",
    },
    privacy: {
      title: "गोपनीयता और सहमति",
      subtitle: "DPDP अधिनियम 2023 के सिद्धांतों के अनुरूप अलग-अलग, वापस लेने योग्य सहमति।",
      granted: "दी गई",
      withdrawn: "वापस ली गई",
      grant: "सहमति दें",
      withdraw: "वापस लें",
      rightsTitle: "आपके डेटा अधिकार (डेमो)",
      historyTitle: "सहमति और अनुरोध इतिहास",
      sharingTitle: "डेटा साझाकरण पारदर्शिता",
    },
    settings: {
      title: "प्रोफ़ाइल और सेटिंग्स",
      subtitle: "भाषा, थीम और सुझाव सीमा प्रबंधित करें।",
      language: "भाषा प्राथमिकता",
      theme: "डिस्प्ले थीम",
      recControls: "सुझाव नियंत्रण",
      resetTitle: "डेमो डेटा रीसेट करें",
    },
  },
  gu: {
    financialLife: {
      title: "મારું નાણાકીય જીવન",
      subtitle: "તમારા વ્યવહારો પરથી ગણાયેલો આવક-ખર્ચ, બચતનો ટ્રેન્ડ અને લક્ષ્યો.",
      incomeVsExpenses: "માસિક આવક વિરુદ્ધ ખર્ચ",
      spendingDist: "ખર્ચનું વિતરણ",
      savingsTrend: "બચતનો ટ્રેન્ડ",
      goals: "નાણાકીય લક્ષ્યો",
      recurring: "EMI અને નિયમિત ચુકવણીઓ",
      timeline: "વ્યવહાર સમયરેખા",
    },
    recommendations: {
      title: "સ્માર્ટ સૂચનો",
      subtitle: "સંમતિ, ક્ષમતા અને તાણ સુરક્ષા તપાસ સાથે પારદર્શક રીતે સ્કોર કરેલા ડેમો સૂચનો.",
      forYou: "તમારા માટે",
      suppressed: "રોકેલા / ફિલ્ટર",
      whySeeing: "મને આ સૂચન કેમ દેખાય છે?",
      explore: "વિગતો જુઓ",
      save: "સાચવો",
      dismiss: "દૂર કરો",
      noneTitle: "હાલ પૂરતું કોઈ ઉત્પાદન સૂચન નથી.",
      noneBody: "તમારી હાલની જરૂરિયાતો માટે વર્તમાન બચત અને આગામી જવાબદારીઓ પર ધ્યાન આપવું વધુ યોગ્ય છે.",
    },
    wellness: {
      title: "નાણાકીય સુખાકારી",
      subtitle: "બચત સંતુલન અને આગામી જવાબદારીઓ માટે સહાયક પ્રારંભિક સંકેતો.",
      budgetPlanner: "માસિક બજેટ આયોજક",
      saveBudget: "બજેટ લક્ષ્યો સાચવો",
      addGoal: "બચત લક્ષ્ય ઉમેરો",
      requestSupport: "સહાય વિનંતી કરો",
      explainLogic: "તર્ક સમજાવો",
      nextSteps: "સૂચવેલા આગળના પગલાં",
    },
    banking: {
      title: "સરળ બેંકિંગ",
      subtitle: "માર્ગદર્શિત ડેમો પ્રક્રિયા. ક્યારેય સાચા આધાર, PAN, બાયોમેટ્રિક કે OTP લેવાતા નથી.",
      demoOnly: "માત્ર ડેમો",
      back: "પાછળ",
      next: "આગળનું પગલું",
      complete: "ડેમો પૂર્ણ કરો",
    },
    privacy: {
      title: "ગોપનીયતા અને સંમતિ",
      subtitle: "DPDP અધિનિયમ 2023 ના સિદ્ધાંતો અનુસાર હેતુ-આધારિત અને પાછી ખેંચી શકાય તેવી સંમતિ.",
      granted: "આપેલ",
      withdrawn: "પાછી ખેંચેલ",
      grant: "સંમતિ આપો",
      withdraw: "પાછી ખેંચો",
      rightsTitle: "તમારા ડેટા અધિકારો (ડેમો)",
      historyTitle: "સંમતિ અને વિનંતી ઇતિહાસ",
      sharingTitle: "ડેટા શેરિંગ પારદર્શિતા",
    },
    settings: {
      title: "પ્રોફાઇલ અને સેટિંગ્સ",
      subtitle: "ભાષા, થીમ અને સૂચન મર્યાદા સંચાલિત કરો.",
      language: "ભાષા પસંદગી",
      theme: "ડિસ્પ્લે થીમ",
      recControls: "સૂચન નિયંત્રણો",
      resetTitle: "ડેમો ડેટા રીસેટ કરો",
    },
  },
};

export function getPageCopy(locale: SupportedLocale): PageCopy {
  return PAGE_COPY[locale] ?? PAGE_COPY.en;
}
