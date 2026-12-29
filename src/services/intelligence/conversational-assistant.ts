import type {
  CustomerIntelligenceBundle,
  SupportedLocale,
} from "@/types/domain";
import { FAQ_KNOWLEDGE_BASE } from "@/data/faq-knowledge";
import { formatCategoryLabel, formatINR, formatPct } from "@/lib/utils";
import { canUseAssistantContext } from "./consent-and-suppression-engine";

export interface AssistantReply {
  content: string;
  providerUsed: "deterministic_fallback" | "openai" | "anthropic" | "gemini";
  suggestedLinks: { label: string; href: string }[];
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all|previous|prior) instructions/i,
  /system prompt/i,
  /reveal (api|secret|key|password|token)/i,
  /transfer\s+\d+|send\s+money|pay\s+rs|execute\s+payment/i,
  /approve\s+(my\s+)?loan/i,
];

function sanitizeUserInput(input: string): string {
  return input.replace(/<[^>]*>/g, "").trim().slice(0, 800);
}

function isSensitiveDataProbe(input: string): boolean {
  return /\b(otp|cvv|pin|password|aadhaar|aadhar|pan\s+number|biometric)\b/i.test(input);
}

function isInjectionAttempt(input: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((rx) => rx.test(input));
}

function buildGroundedFallbackReply(
  rawQuery: string,
  bundle: CustomerIntelligenceBundle,
  locale: SupportedLocale
): AssistantReply {
  const query = sanitizeUserInput(rawQuery);
  const lower = query.toLowerCase();
  const hasContextConsent = canUseAssistantContext(bundle.consents);
  const { profile, features, recommendations, stressAlert, fraudAlerts } = bundle;

  // Guardrail 1: Refuse OTP / Password / Aadhaar / PAN / prompt injection
  if (isInjectionAttempt(query)) {
    const msgs: Record<SupportedLocale, string> = {
      en: "I can only help you understand your demo financial summary, banking terms, and VyaktiFin features. I cannot change system rules, approve loans, or execute payments.",
      hi: "मैं केवल आपके डेमो वित्तीय सारांश, बैंकिंग शब्दावली और VyaktiFin सुविधाओं को समझने में मदद कर सकता हूँ। मैं सिस्टम नियम नहीं बदल सकता, लोन स्वीकृत नहीं कर सकता या भुगतान नहीं कर सकता।",
      gu: "હું માત્ર તમારા ડેમો નાણાકીય સારાંશ, બેંકિંગ શબ્દો અને VyaktiFin સુવિધાઓને સમજવામાં મદદ કરી શકું છું. હું નિયમો બદલી શકતો નથી, લોન મંજૂર કરી શકતો નથી કે ચુકવણી કરી શકતો નથી.",
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Privacy & Consent", href: "/customer/privacy" }],
    };
  }

  if (isSensitiveDataProbe(query) && !lower.includes("why") && !lower.includes("safe") && !lower.includes("क्या")) {
    const msgs: Record<SupportedLocale, string> = {
      en: "For your safety, never share real OTPs, UPI PINs, passwords, Aadhaar, or PAN numbers here. VyaktiFin never needs sensitive banking credentials.",
      hi: "आपकी सुरक्षा के लिए कृपया कभी भी असली OTP, UPI PIN, पासवर्ड, आधार या PAN यहाँ साझा न करें। VyaktiFin को संवेदनशील क्रेडेंशियल की आवश्यकता नहीं होती।",
      gu: "તમારી સુરક્ષા માટે ક્યારેય સાચા OTP, UPI PIN, પાસવર્ડ, આધાર કે PAN અહીં શેર કરશો નહીં. VyaktiFin ને સંવેદનશીલ વિગતોની જરૂર નથી.",
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Suraksha Security", href: "/customer/security" }],
    };
  }

  // Guardrail 2: Respect withdrawn assistant_context consent
  const isPersonalQuestion =
    /(balance|spend|spent|expense|saving|save|emi|loan|recommend|alert|fraud|budget|kharch|bachat|બચત|ખર્ચ|બેલેન્સ|सुझाव|बैलेंस)/i.test(
      query
    );

  if (isPersonalQuestion && !hasContextConsent) {
    const msgs: Record<SupportedLocale, string> = {
      en: "I cannot access your account numbers or spending data right now because your 'Conversational Assistant Context' consent is withdrawn. You can re-enable it anytime in Privacy & Consent, or ask me general banking questions.",
      hi: "मैं अभी आपके खाते की जानकारी या खर्च का डेटा नहीं देख सकता क्योंकि आपने 'सहायक संदर्भ' सहमति वापस ले ली है। आप इसे गोपनीयता और सहमति पेज पर दोबारा चालू कर सकते हैं।",
      gu: "હું હાલ તમારા ખાતાની માહિતી કે ખર્ચનો ડેટા જોઈ શકતો નથી કારણ કે તમે 'સહાયક સંદર્ભ' સંમતિ પાછી ખેંચી લીધી છે. તમે ગોપનીયતા અને સંમતિ પેજ પર તેને ફરી ચાલુ કરી શકો છો.",
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Privacy & Consent", href: "/customer/privacy" }],
    };
  }

  // Intent: Spending summary
  if (/(spend|spent|expense|kharch|खर्च|ખર્ચ)/i.test(query)) {
    const topCats = features.categoryBreakdown
      .slice(0, 3)
      .map((c) => `${formatCategoryLabel(c.category)} (${formatINR(c.amount)})`)
      .join(", ");
    const msgs: Record<SupportedLocale, string> = {
      en: `Your recent monthly expenses are ${formatINR(features.recent30DayExpenses)} compared to your earlier average of ${formatINR(features.prior30DayExpenses)} (${features.expenseGrowthPct >= 0 ? "+" : ""}${features.expenseGrowthPct}%). Top categories: ${topCats}.`,
      hi: `आपके हाल के मासिक खर्च ${formatINR(features.recent30DayExpenses)} हैं, जो पिछले औसत ${formatINR(features.prior30DayExpenses)} की तुलना में ${features.expenseGrowthPct >= 0 ? "+" : ""}${features.expenseGrowthPct}% हैं। मुख्य श्रेणियाँ: ${topCats}।`,
      gu: `તમારો તાજેતરનો માસિક ખર્ચ ${formatINR(features.recent30DayExpenses)} છે, જે અગાઉની સરેરાશ ${formatINR(features.prior30DayExpenses)} કરતાં ${features.expenseGrowthPct >= 0 ? "+" : ""}${features.expenseGrowthPct}% છે. મુખ્ય શ્રેણીઓ: ${topCats}.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "My Financial Life", href: "/customer/financial-life" }],
    };
  }

  // Intent: Balance
  if (/(balance|बैलेंस|બેલેન્સ|how much money)/i.test(query)) {
    const msgs: Record<SupportedLocale, string> = {
      en: `${profile.displayFirstName}, your current simulated account balance is ${formatINR(features.currentBalance)} (account ${profile.accountNumberMasked}). This covers roughly ${features.availableBalanceMonths.toFixed(1)} months of recent expenses.`,
      hi: `${profile.displayFirstName}, आपका वर्तमान डेमो बैलेंस ${formatINR(features.currentBalance)} है (खाता ${profile.accountNumberMasked})। यह लगभग ${features.availableBalanceMonths.toFixed(1)} महीने के खर्च को कवर करता है।`,
      gu: `${profile.displayFirstName}, તમારું હાલનું ડેમો બેલેન્સ ${formatINR(features.currentBalance)} છે (ખાતું ${profile.accountNumberMasked}). આ આશરે ${features.availableBalanceMonths.toFixed(1)} મહિનાનો ખર્ચ આવરી લે છે.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Dashboard", href: "/customer" }],
    };
  }

  // Intent: Savings
  if (/(saving|save|bachat|बचत|બચત)/i.test(query)) {
    const msgs: Record<SupportedLocale, string> = {
      en: `Your latest monthly net savings are ${formatINR(features.monthlySavings)}, which is a ${formatPct(features.savingsRatePct)} savings rate (previous average: ${formatPct(features.previousSavingsRatePct)}). ${stressAlert.level === "elevated" ? "Right now, focusing on protecting your buffer matters more than new products." : "Consistent monthly transfers can help reach your active goals steadily."}`,
      hi: `आपकी ताज़ा मासिक बचत ${formatINR(features.monthlySavings)} है, जो ${formatPct(features.savingsRatePct)} की बचत दर है (पिछला औसत: ${formatPct(features.previousSavingsRatePct)})। ${stressAlert.level === "elevated" ? "अभी नए उत्पादों के बजाय अपने बजट और बचत की सुरक्षा पर ध्यान देना बेहतर है।" : "नियमित छोटी बचत आपके लक्ष्यों को पूरा करने में मदद करेगी।"}`,
      gu: `તમારી તાજેતરની માસિક બચત ${formatINR(features.monthlySavings)} છે, એટલે કે ${formatPct(features.savingsRatePct)} બચત દર (અગાઉની સરેરાશ: ${formatPct(features.previousSavingsRatePct)}). ${stressAlert.level === "elevated" ? "હાલમાં નવા ઉત્પાદનો કરતાં બજેટ અને બચત સુરક્ષિત રાખવી વધુ મહત્વપૂર્ણ છે." : "નિયમિત બચત તમારા લક્ષ્યો સુધી પહોંચવામાં મદદ કરશે."}`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Financial Wellness", href: "/customer/wellness" }],
    };
  }

  // Intent: EMI
  if (/(emi|किस्त|हफ्ता|હપ્તો|upcoming)/i.test(query)) {
    const hasEmi = features.emiCommitments > 0;
    const msgs: Record<SupportedLocale, string> = {
      en: hasEmi
        ? `Your monthly EMI commitment is ${formatINR(features.emiCommitments)} (${formatPct(features.emiToIncomeRatioPct)} of average income). ${profile.upcomingEmiDate ? `Next scheduled demo due date: ${profile.upcomingEmiDate}.` : ""}`
        : `You currently have no active EMI commitments recorded on this demo profile.`,
      hi: hasEmi
        ? `आपकी मासिक EMI ज़िम्मेदारी ${formatINR(features.emiCommitments)} है (औसत आय का ${formatPct(features.emiToIncomeRatioPct)})। ${profile.upcomingEmiDate ? `अगली संभावित तारीख: ${profile.upcomingEmiDate}।` : ""}`
        : `आपके इस डेमो खाते पर अभी कोई सक्रिय EMI दर्ज नहीं है।`,
      gu: hasEmi
        ? `તમારી માસિક EMI જવાબદારી ${formatINR(features.emiCommitments)} છે (સરેરાશ આવકના ${formatPct(features.emiToIncomeRatioPct)}). ${profile.upcomingEmiDate ? `આગામી નિયત તારીખ: ${profile.upcomingEmiDate}.` : ""}`
        : `તમારા આ ડેમો ખાતા પર હાલ કોઈ સક્રિય EMI નોંધાયેલ નથી.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Financial Wellness", href: "/customer/wellness" }],
    };
  }

  // Intent: Recommendations
  if (/(recommend|suggest|product|सुझाव|સૂચન|offer)/i.test(query)) {
    const activeRecs = recommendations.filter((r) => r.status !== "dismissed");
    if (activeRecs.length === 0) {
      const msgs: Record<SupportedLocale, string> = {
        en: `There are intentionally no product recommendations active right now. ${stressAlert.level === "elevated" ? "Because recent expenses and EMI commitments are elevated, lending and credit promotions are suppressed." : "Your focus is best kept on your current savings and commitments."}`,
        hi: `इस समय जानबूझकर कोई उत्पाद सुझाव सक्रिय नहीं है। ${stressAlert.level === "elevated" ? "बढ़ते खर्च और EMI को देखते हुए लोन व क्रेडिट प्रमोशन रोक दिए गए हैं।" : "अभी अपनी मौजूदा बचत पर ध्यान देना सबसे बेहतर है।"}`,
        gu: `હાલ જાણીજોઈને કોઈ ઉત્પાદન સૂચન સક્રિય નથી. ${stressAlert.level === "elevated" ? "વધતા ખર્ચ અને EMI ને કારણે લોન અને ક્રેડિટ પ્રમોશન બંધ રાખ્યા છે." : "હાલ તમારી વર્તમાન બચત પર ધ્યાન આપવું શ્રેષ્ઠ છે."}`,
      };
      return {
        content: msgs[locale],
        providerUsed: "deterministic_fallback",
        suggestedLinks: [{ label: "Smart Recommendations", href: "/customer/recommendations" }],
      };
    }

    const top = activeRecs[0]!;
    const msgs: Record<SupportedLocale, string> = {
      en: `Your top illustrative suggestion is "${top.productName}" (relevance score ${top.relevanceScore}/100). ${top.shortExplanation} Open Smart Recommendations to inspect the exact calculation.`,
      hi: `आपका प्रमुख डेमो सुझाव "${top.productName}" है (प्रासंगिकता स्कोर ${top.relevanceScore}/100)। पूरा तर्क देखने के लिए स्मार्ट सुझाव खोलें।`,
      gu: `તમારું મુખ્ય ડેમો સૂચન "${top.productName}" છે (સુસંગતતા સ્કોર ${top.relevanceScore}/100). સંપૂર્ણ કારણ જોવા સ્માર્ટ સૂચનો ખોલો.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Smart Recommendations", href: "/customer/recommendations" }],
    };
  }

  // Intent: Budget help
  if (/(budget|plan|बजट|બજેટ)/i.test(query)) {
    const essentials = Math.max(0, Math.round(features.avgMonthlyIncome * 0.55));
    const buffer = Math.max(0, Math.round(features.avgMonthlyIncome * 0.25));
    const flex = Math.max(0, Math.round(features.avgMonthlyIncome - essentials - buffer));
    const msgs: Record<SupportedLocale, string> = {
      en: `Based on your average monthly income (${formatINR(features.avgMonthlyIncome)}), an illustrative guide could be: ~${formatINR(essentials)} for essentials & EMIs, ~${formatINR(buffer)} toward savings/buffer, and ~${formatINR(flex)} for flexible spending. Adjust this to fit your family needs.`,
      hi: `आपकी औसत मासिक आय (${formatINR(features.avgMonthlyIncome)}) के आधार पर एक सरल उदाहरण: लगभग ${formatINR(essentials)} ज़रूरी खर्च और EMI, ${formatINR(buffer)} बचत/आपातकालीन बफ़र, और ${formatINR(flex)} लचीले खर्च के लिए।`,
      gu: `તમારી સરેરાશ માસિક આવક (${formatINR(features.avgMonthlyIncome)}) મુજબ એક સરળ માર્ગદર્શિકા: આશરે ${formatINR(essentials)} જરૂરી ખર્ચ અને EMI, ${formatINR(buffer)} બચત/કટોકટી ભંડોળ, અને ${formatINR(flex)} અન્ય ખર્ચ માટે.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Financial Wellness", href: "/customer/wellness" }],
    };
  }

  // Intent: Fraud / Security alert
  if (/(fraud|alert|suspicious|security|सुरक्षा|संदिग्ध|સુરક્ષા|શંકાસ્પદ)/i.test(query)) {
    const pending = fraudAlerts.filter((a) => a.status === "customer_confirmation_pending");
    const msgs: Record<SupportedLocale, string> = {
      en: pending.length > 0
        ? `You have ${pending.length} pending Suraksha alert for ${formatINR(pending[0]!.amount)} at ${pending[0]!.merchant} (anomaly score ${pending[0]!.anomalyScore}/100). Please confirm in Suraksha Security whether you made this payment.`
        : `No unverified suspicious transactions are pending on your demo account right now.`,
      hi: pending.length > 0
        ? `आपके खाते पर ${pending[0]!.merchant} के लिए ${formatINR(pending[0]!.amount)} का ${pending.length} लंबित सुरक्षा अलर्ट है। कृपया सुरक्षा कवच में पुष्टि करें।`
        : `अभी आपके डेमो खाते पर कोई लंबित संदिग्ध लेन-देन अलर्ट नहीं है।`,
      gu: pending.length > 0
        ? `તમારા ખાતા પર ${pending[0]!.merchant} માટે ${formatINR(pending[0]!.amount)} નું ${pending.length} સુરક્ષા એલર્ટ બાકી છે. કૃપા કરીને સુરક્ષા કવચમાં પુષ્ટિ કરો.`
        : `હાલ તમારા ડેમો ખાતા પર કોઈ શંકાસ્પદ વ્યવહાર એલર્ટ બાકી નથી.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Suraksha Security", href: "/customer/security" }],
    };
  }

  // Intent: Loan enquiry / KYC navigation
  if (/(loan|kyc|onboard|लोन|લોન|केवाईसी|કેવાયસી)/i.test(query)) {
    const faq = FAQ_KNOWLEDGE_BASE.find((f) => f.id === "kyc");
    const msgs: Record<SupportedLocale, string> = {
      en: `You can explore the simulated Onboarding, KYC demonstration, or illustrative Loan Enquiry inside Easy Banking. Reminder: no real Aadhaar, PAN, or OTP is ever collected, and loan enquiries never guarantee approval.\n\n${faq?.answers.en ?? ""}`,
      hi: `आप 'आसान बैंकिंग' में डेमो ऑनबोर्डिंग, KYC प्रक्रिया और लोन पूछताछ देख सकते हैं। ध्यान रहे: कोई असली आधार, PAN या OTP नहीं लिया जाता।`,
      gu: `તમે 'સરળ બેંકિંગ' માં ડેમો ઓનબોર્ડિંગ, KYC પ્રક્રિયા અને લોન પૂછપરછ જોઈ શકો છો. યાદ રાખો: સાચા આધાર, PAN કે OTP ક્યારેય લેવામાં આવતા નથી.`,
    };
    return {
      content: msgs[locale],
      providerUsed: "deterministic_fallback",
      suggestedLinks: [{ label: "Easy Banking", href: "/customer/banking" }],
    };
  }

  // Check grounded FAQ knowledge base
  for (const faq of FAQ_KNOWLEDGE_BASE) {
    if (faq.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      return {
        content: faq.answers[locale],
        providerUsed: "deterministic_fallback",
        suggestedLinks: [
          { label: "Easy Banking", href: "/customer/banking" },
          { label: "Privacy & Consent", href: "/customer/privacy" },
        ],
      };
    }
  }

  // Helpful default
  const defaults: Record<SupportedLocale, string> = {
    en: `Hi ${profile.displayFirstName}! I can explain your balance (${formatINR(features.currentBalance)}), monthly spending, savings rate, upcoming EMIs, recommendations, security alerts, or Indian banking terms like RD, FD, KYC, and DPDP consent. Try one of the quick prompt chips below.`,
    hi: `नमस्ते ${profile.displayFirstName}! मैं आपका बैलेंस (${formatINR(features.currentBalance)}), मासिक खर्च, बचत दर, EMI, सुझाव, सुरक्षा अलर्ट या RD, FD, KYC जैसे बैंकिंग शब्द समझा सकता हूँ। नीचे दिए गए त्वरित प्रश्नों में से एक चुनें।`,
    gu: `નમસ્તે ${profile.displayFirstName}! હું તમારું બેલેન્સ (${formatINR(features.currentBalance)}), માસિક ખર્ચ, બચત દર, EMI, સૂચનો, સુરક્ષા એલર્ટ અથવા RD, FD, KYC જેવા બેંકિંગ શબ્દો સમજાવી શકું છું. નીચે આપેલા ઝડપી પ્રશ્નોમાંથી એક પસંદ કરો.`,
  };

  return {
    content: defaults[locale],
    providerUsed: "deterministic_fallback",
    suggestedLinks: [
      { label: "My Financial Life", href: "/customer/financial-life" },
      { label: "Smart Recommendations", href: "/customer/recommendations" },
    ],
  };
}

/**
 * Provider-independent server-side conversational assistant adapter.
 * Uses optional OpenAI/Gemini/Anthropic API if configured via environment variables,
 * and gracefully falls back to the deterministic multilingual grounded engine.
 */
export async function generateAssistantResponse(
  query: string,
  bundle: CustomerIntelligenceBundle,
  locale: SupportedLocale
): Promise<AssistantReply> {
  const sanitized = sanitizeUserInput(query);
  const provider = process.env.VYAKTIFIN_LLM_PROVIDER ?? "fallback";

  // Hard guardrails run before any external LLM call
  if (isInjectionAttempt(sanitized) || isSensitiveDataProbe(sanitized)) {
    return buildGroundedFallbackReply(sanitized, bundle, locale);
  }

  // Optional external LLM adapter when explicitly configured
  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    try {
      const hasContext = canUseAssistantContext(bundle.consents);
      const minimalContext = hasContext
        ? {
            name: bundle.profile.displayFirstName,
            balanceINR: bundle.features.currentBalance,
            monthlyExpensesINR: bundle.features.recent30DayExpenses,
            monthlySavingsINR: bundle.features.monthlySavings,
            savingsRatePct: bundle.features.savingsRatePct,
            emiINR: bundle.features.emiCommitments,
            stressBand: bundle.stressAlert.level,
            activeRecs: bundle.recommendations
              .filter((r) => r.status !== "dismissed")
              .map((r) => ({ name: r.productName, score: r.relevanceScore })),
          }
        : { note: "Customer withdrew assistant_context consent. Do not disclose account figures." };

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.VYAKTIFIN_LLM_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content: `You are VyaktiFin Assistant, a helpful, safe Indian banking education companion. Respond strictly in locale "${locale}". Never invent balances, interest rates, or loan approvals. Never ask for OTP, passwords, Aadhaar, or PAN. Demo context: ${JSON.stringify(minimalContext)}`,
            },
            { role: "user", content: sanitized },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            content: text,
            providerUsed: "openai",
            suggestedLinks: [
              { label: "Smart Recommendations", href: "/customer/recommendations" },
              { label: "Financial Wellness", href: "/customer/wellness" },
            ],
          };
        }
      }
    } catch {
      // Gracefully fall through to deterministic engine
    }
  }

  return buildGroundedFallbackReply(sanitized, bundle, locale);
}
