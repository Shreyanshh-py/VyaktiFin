import type { SupportedLocale } from "@/types/domain";

export interface FaqEntry {
  id: string;
  keywords: string[];
  answers: Record<SupportedLocale, string>;
}

export const FAQ_KNOWLEDGE_BASE: FaqEntry[] = [
  {
    id: "emi",
    keywords: ["emi", "installment", "repayment", "किस्त", "हफ्ता", "હપ્તો"],
    answers: {
      en: "An EMI (Equated Monthly Installment) is a fixed payment made every month toward a loan or financed purchase. Keeping total EMIs comfortably below 30–35% of monthly income usually helps maintain breathing room for savings and emergencies.",
      hi: "EMI (समान मासिक किस्त) वह निश्चित राशि है जो आप हर महीने किसी लोन या फाइनेंस की गई चीज़ के लिए चुकाते हैं। कुल EMI को मासिक आय के 30–35% से नीचे रखना बचत और आपातकाल के लिए बेहतर माना जाता है।",
      gu: "EMI (સમાન માસિક હપ્તો) એ દર મહિને લોન અથવા ફાઇનાન્સ કરેલી ખરીદી માટે ચૂકવાતી નિશ્ચિત રકમ છે. કુલ EMI માસિક આવકના 30–35% થી ઓછી રાખવી બચત અને કટોકટી માટે સારું ગણાય છે.",
    },
  },
  {
    id: "rd_fd",
    keywords: ["rd", "fd", "recurring deposit", "fixed deposit", "आवर्ती जमा", "ફિક્સ્ડ ડિપોઝિટ"],
    answers: {
      en: "A Recurring Deposit (RD) lets you save a small fixed amount every month, which works well for regular salaries. A Fixed Deposit (FD) parks a lump sum safely for a chosen tenure. Actual rates and terms depend on your regulated bank.",
      hi: "रिकरिंग डिपॉज़िट (RD) में आप हर महीने एक तय छोटी राशि जमा करते हैं, जो नियमित वेतन के लिए उपयोगी है। फिक्स्ड डिपॉज़िट (FD) में आप एकमुश्त रकम एक निश्चित समय के लिए रखते हैं। वास्तविक ब्याज दरें आपके बैंक के अनुसार अलग होती हैं।",
      gu: "રિકરિંગ ડિપોઝિટ (RD) માં તમે દર મહિને નાની નિશ્ચિત રકમ જમા કરો છો. ફિક્સ્ડ ડિપોઝિટ (FD) માં એકસાથે રકમ નિશ્ચિત સમયગાળા માટે મૂકાય છે. વાસ્તવિક દરો તમારી બેંક પર આધાર રાખે છે.",
    },
  },
  {
    id: "kyc",
    keywords: ["kyc", "verification", "identity", "केवाईसी", "सत्यापन", "કેવાયસી"],
    answers: {
      en: "KYC (Know Your Customer) is a standard regulatory step banks use to verify identity. In VyaktiFin's Easy Banking section, you can walk through a simulated KYC demo without entering any real Aadhaar, PAN, or OTP.",
      hi: "KYC (अपने ग्राहक को जानें) पहचान सत्यापित करने की एक मानक बैंकिंग प्रक्रिया है। VyaktiFin के 'आसान बैंकिंग' अनुभाग में आप बिना कोई असली आधार, PAN या OTP डाले डेमो KYC प्रक्रिया देख सकते हैं।",
      gu: "KYC (તમારા ગ્રાહકને જાણો) એ ઓળખ ચકાસવાની બેંકિંગ પ્રક્રિયા છે. VyaktiFin ના 'સરળ બેંકિંગ' વિભાગમાં તમે સાચા આધાર, PAN કે OTP વગર ડેમો KYC પ્રક્રિયા જોઈ શકો છો.",
    },
  },
  {
    id: "consent_dpdp",
    keywords: ["consent", "privacy", "dpdp", "data", "सहमति", "गोपनीयता", "સંમતિ", "ગોપનીયતા"],
    answers: {
      en: "VyaktiFin separates consent by purpose—such as transaction analysis, personalised recommendations, financial wellness, assistant context, and fraud monitoring. You can withdraw any optional consent anytime in Privacy & Consent.",
      hi: "VyaktiFin हर उद्देश्य के लिए अलग सहमति लेता है—जैसे लेन-देन विश्लेषण, व्यक्तिगत सुझाव, वित्तीय स्वास्थ्य, सहायक संदर्भ और धोखाधड़ी सुरक्षा। आप गोपनीयता और सहमति पेज पर कभी भी सहमति वापस ले सकते हैं।",
      gu: "VyaktiFin દરેક હેતુ માટે અલગ સંમતિ લે છે—જેમ કે વ્યવહાર વિશ્લેષણ, વ્યક્તિગત સૂચનો, નાણાકીય સુખાકારી, સહાયક સંદર્ભ અને સુરક્ષા વિશ્લેષણ. તમે ગોપનીયતા અને સંમતિ પેજ પર ગમે ત્યારે સંમતિ પાછી ખેંચી શકો છો.",
    },
  },
  {
    id: "safety",
    keywords: ["otp", "password", "pin", "fraud", "scam", "ओटीपी", "पासवर्ड", "ધોખાઘડી", "ઓટીપી"],
    answers: {
      en: "Important safety reminder: VyaktiFin will never ask for your bank password, UPI PIN, OTP, Aadhaar number, or PAN number. If you see an unfamiliar transaction, review it inside Suraksha Security and report it immediately.",
      hi: "महत्वपूर्ण सुरक्षा सूचना: VyaktiFin कभी भी आपका बैंक पासवर्ड, UPI PIN, OTP, आधार या PAN नहीं मांगता। यदि कोई अपरिचित लेन-देन दिखे, तो सुरक्षा कवच में जाकर तुरंत सूचना दें।",
      gu: "મહત્વપૂર્ણ સુરક્ષા સૂચના: VyaktiFin ક્યારેય તમારો બેંક પાસવર્ડ, UPI PIN, OTP, આધાર કે PAN માંગશે નહીં. જો કોઈ અજાણ્યો વ્યવહાર દેખાય, તો સુરક્ષા કવચમાં જઈને તરત જાણ કરો.",
    },
  },
  {
    id: "account_aggregator",
    keywords: ["aa", "account aggregator", "open banking", "अकाउंट एग्रीगेटर"],
    answers: {
      en: "India's Account Aggregator (AA) framework enables consent-based financial data sharing between regulated entities. VyaktiFin is designed to be AA-ready technically, though this demo uses only local fictional records.",
      hi: "भारत का अकाउंट एग्रीगेटर (AA) फ्रेमवर्क सहमति के आधार पर वित्तीय डेटा साझा करने की सुविधा देता है। VyaktiFin तकनीकी रूप से AA-तैयार है, हालांकि यह डेमो केवल स्थानीय काल्पनिक डेटा का उपयोग करता है।",
      gu: "ભારતનું એકાઉન્ટ એગ્રિગેટર (AA) માળખું સંમતિ આધારિત નાણાકીય ડેટા શેરિંગની સુવિધા આપે છે. VyaktiFin ટેક્નિકલ રીતે AA-તૈયાર છે, પરંતુ આ ડેમો માત્ર કાલ્પનિક ડેટા વાપરે છે.",
    },
  },
];
