# VYAKTIFIN — COMPLETE PRODUCT BUILD SPECIFICATION

You are acting as a senior product architect, fintech engineer, AI/ML engineer, UI/UX designer, security engineer, and full-stack developer.

Your task is to DESIGN AND BUILD a complete, polished, functional hackathon-ready fintech application named **VyaktiFin**.

Do not merely generate a landing page, static dashboard, design mockup, or frontend prototype.

Build a working application with functional navigation, interactive dashboards, meaningful data visualisations, working AI/ML logic, realistic customer scenarios, conversational banking, recommendation explanations, financial wellness alerts, fraud detection simulations, consent controls, and a bank operations portal.

Think like a team building a fintech startup product that must be demonstrated to judges, banking professionals, and potential investors.

You must make sensible implementation decisions independently. Do not stop to ask questions. Inspect the existing repository first and preserve any useful existing configuration or code.

---

# 1. PRODUCT IDENTITY

Product name: VyaktiFin

Tagline: Your money. Understood.

Category: AI-powered hyper-personalized banking for Bharat.

Product positioning:

VyaktiFin is an intelligent financial companion that understands an individual's financial behaviour, simplifies banking through vernacular conversational interfaces, identifies early financial stress and suspicious transaction patterns, and proactively recommends financial products only when they genuinely benefit the customer.

Core philosophy:

Traditional banks focus on selling products.

VyaktiFin focuses on understanding people.

The platform must be able to recommend a banking product, suggest a financial habit, offer financial assistance, or deliberately recommend nothing when that is the responsible decision.

The central differentiator is the **Customer-First Intelligence Engine**.

It must not be an ordinary banking chatbot or a generic financial dashboard.

It must demonstrate genuine personalisation, transparent AI reasoning, responsible recommendations, and accessibility for people across India.

Target users:
- First-time digital banking users.
- Tier 2, Tier 3 and rural banking customers.
- Salaried individuals.
- Self-employed individuals.
- Customers with irregular income.
- Young professionals.
- Families managing recurring expenses.
- Customers who need assistance understanding financial products.

Initial languages:
1. English.
2. Hindi.
3. Gujarati.

The architecture must allow additional Indian languages to be added later.

---

# 2. PRODUCT ARCHITECTURE

Build TWO interconnected experiences inside one application.

A. CUSTOMER APPLICATION
A modern, mobile-first banking experience for customers.

B. BANK INTELLIGENCE PORTAL
An analytics and decision-support dashboard for authorised bank employees.

Both experiences must use the same seeded customer data and intelligence services.

Required navigation:

CUSTOMER APPLICATION:
- Dashboard
- My Financial Life
- Smart Recommendations
- Financial Wellness
- Suraksha / Fraud Protection
- ArthSaathi-style AI assistant, branded as VyaktiFin Assistant
- Easy Banking
- Privacy and Consent
- Profile and Settings

BANK INTELLIGENCE PORTAL:
- Overview
- Customer 360
- Recommendation Studio
- Financial Stress Intelligence
- Fraud Intelligence
- Journey Analytics
- Responsible AI
- Audit Logs
- Settings

The customer and bank experiences must look related but should have different information density and navigation structures.

Do not mix customer-facing and employee-facing interfaces into one confusing dashboard.

---

# 3. TECHNOLOGY STACK

Use the following stack unless the existing repository has an equally suitable working implementation.

Frontend:
- Next.js using App Router.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui for reusable UI primitives.
- Lucide icons.
- Recharts for charts and analytics.
- Framer Motion only where animations meaningfully improve the interface.

Backend and data:
- Supabase.
- PostgreSQL.
- Supabase Auth where configured.
- Supabase Row Level Security.
- Zod for validation.
- Server-side API routes and service modules.

AI and intelligence:
- TypeScript-based modular intelligence services.
- Provider-independent LLM adapter.
- Statistical anomaly detection.
- Rule-based interpretable financial stress detection.
- Transparent hybrid recommendation scoring.
- Grounded conversational responses.

Deployment:
- Vercel-compatible architecture.
- Supabase-compatible database.
- All secrets stored in environment variables.

IMPORTANT IMPLEMENTATION REQUIREMENT:

The application must run and demonstrate its major functionality even when no external API keys or Supabase credentials are configured.

Create a deterministic local demo-data provider with seeded fictional customers and transactions.

Use a clean repository/service abstraction so the local demo provider can later be replaced with Supabase.

Do not make the entire application dependent on an unavailable LLM API.

Implement a deterministic conversational fallback when no LLM provider is configured.

Never expose API keys in browser code.

Do not install unnecessary packages or introduce microservices without a clear reason.

---

# 4. VISUAL DESIGN SYSTEM

The interface should look like a premium modern Indian fintech product.

Avoid generic AI-generated dashboard aesthetics.

Avoid:
- Excessive gradients.
- Too many glowing elements.
- Huge rounded cards everywhere.
- Unnecessary glassmorphism.
- Random decorative graphs.
- Excessive animations.
- Cluttered navigation.
- Giant headings in every section.
- Emoji used as substitutes for professional icons.
- Placeholder text and fake buttons.

DESIGN DIRECTION:

Brand personality:
- Trustworthy.
- Intelligent.
- Human.
- Approachable.
- Modern.
- Premium.
- Inclusive.

Suggested palette:

Primary dark teal: #102B38

Primary green: #197B62

Secondary green: #D8EEE0

Background light: #F7F8F5

Surface: #FFFFFF

Primary text: #182C32

Secondary text: #718087

Warning: warm amber.

Danger: restrained red.

Success: accessible green.

Support both light and dark modes.

Use a consistent typography system with Inter or an equivalent modern sans-serif.

Design a responsive navigation system:
- Desktop: premium sidebar and top navigation.
- Tablet: adaptive navigation.
- Mobile: compact bottom navigation for the customer application.
- Bank portal: responsive sidebar with collapsible navigation.

Use consistent spacing, borders, shadows and component sizes.

Create a complete reusable design system rather than styling each page independently.

The interface must work on a MacBook screen, typical laptop screens, tablets, and mobile phones.

All interactive elements must have hover, focus, loading, empty, success and error states where appropriate.

---

# 5. ENTRY EXPERIENCE AND DEMO LOGIN

Build an attractive VyaktiFin introduction page.

Hero:

"Banking that understands you."

Supporting text:

"Your financial life is unique. Your banking experience should be too. Discover a smarter, simpler and more human way to manage your money."

Primary CTAs:
- Explore Customer Banking.
- Explore Bank Intelligence.

Include:
- A well-designed brand identity.
- A product explanation.
- Three concise feature highlights.
- Privacy-first messaging.
- A subtle animated financial intelligence illustration.
- A clear demonstration-environment disclaimer.

Provide a DEMO ACCESS SCREEN.

There must be two choices:

1. Continue as Customer.
2. Continue as Bank Administrator.

No real banking credentials should be required.

For customer access, provide a fictional customer selector.

For employee access, use a simulated administrator role.

Make sure all links, navigation and entry buttons work.

---

# 6. CUSTOMER APPLICATION

Create the complete customer-facing banking experience.

The main customer dashboard should have the following sections.

## 6.1 Dashboard

Include:

- Greeting using the customer's demo name.
- Current simulated account balance.
- Monthly income.
- Monthly expenses.
- Savings amount.
- Savings rate.
- Upcoming EMI commitments.
- Recent transactions.
- Financial activity chart.
- Smart financial insights.
- Relevant recommendation card.
- Financial wellness indicator.
- Recent security alerts.

Use meaningful values calculated from the selected customer's transaction history.

Do not hardcode dashboard summaries that disagree with the transaction records.

Create an attractive account balance card.

Add a clear language selector.

Add a notification centre.

## 6.2 My Financial Life

This is the detailed financial profile page.

Include:

1. Monthly income and expense comparison.
2. Spending distribution by category.
3. Savings trends.
4. Transaction timeline.
5. EMI and recurring payment overview.
6. Monthly cash-flow trends.
7. Income consistency.
8. Financial goals.
9. Personal financial insights.

Provide useful filters:
- 7 days.
- 30 days.
- 90 days.
- 6 months.

Allow users to inspect transaction categories.

All charts must use real data from the selected demo dataset.

Use appropriate labels and tooltips.

## 6.3 Smart Recommendations

This is one of the most important features.

Build a personalised product recommendation experience.

Possible product categories:
- Recurring deposits.
- Savings products.
- Fixed deposits.
- Insurance products.
- Mutual fund education or investment discovery.
- Credit cards.
- Personal loans.
- Other simulated banking products.

Never automatically recommend every product category to every customer.

Build a product catalogue with fictional products.

Use clearly labelled illustrative product information.

Do not invent actual banking interest rates or claim affiliation with real banks.

Each recommendation must contain:

- Product name.
- Product category.
- Recommendation relevance score.
- Short personalised explanation.
- Why the customer is seeing this.
- Important suitability considerations.
- Available actions.

Actions:
- Explore product.
- View explanation.
- Dismiss.
- Save for later.

Every recommendation must be traceable to the relevant behavioural features and ranking reasons.

Create a recommendation detail panel.

Example:

"Based on your consistent monthly savings and your selected financial goal, you may benefit from exploring a recurring savings product."

Provide a "Why am I seeing this?" section.

The recommendation system must sometimes return:

"No product recommendation at this time. Your current financial needs are better served by focusing on your existing savings and upcoming commitments."

This is a key product differentiator.

## 6.4 Financial Wellness

Create a supportive financial wellness dashboard.

Include:
- Monthly financial health trends.
- Income stability.
- Savings behaviour.
- Expense patterns.
- EMI commitments.
- Available balance trends.
- Upcoming obligations.

Do not label users as bad borrowers or financially irresponsible.

Use language such as:
- Your expenses have increased recently.
- Your savings have declined.
- Your upcoming commitments may need attention.
- Consider reviewing your monthly budget.

Provide actions:
- Review budget.
- View upcoming EMIs.
- Review recurring expenses.
- Create a savings goal.
- Request support.

Financial stress indicators must not be presented as medical, psychological, or definitive credit-risk diagnoses.

## 6.5 Suraksha — Fraud Protection

Create a dedicated transaction security experience.

Display:
- Recent transactions.
- Security notifications.
- Suspicious transaction flags.
- Risk explanation.
- Customer verification status.
- Resolution history.

Show a realistic transaction alert.

Example:

"We noticed a transaction that differs from your usual activity. Did you make this payment?"

Actions:
- Yes, this was me.
- I don't recognise this.
- Contact support.

All actions must work.

For the demo:
- Recognising a transaction updates its status.
- Rejecting recognition creates a simulated fraud investigation case.
- Contact support creates a support request.
- Simulated account protection actions must require explicit user confirmation.

Never actually block transactions or access bank accounts.

## 6.6 VyaktiFin Assistant

Build a conversational banking assistant.

This is not simply a chatbot window.

It must help customers understand their own simulated financial information and navigate the application.

Supported languages:
- English.
- Hindi.
- Gujarati.

Capabilities:
- Check balance.
- Summarise monthly spending.
- Explain transactions.
- Explain EMI commitments.
- Explain savings behaviour.
- Guide users through a loan enquiry.
- Guide users through a simulated KYC journey.
- Explain banking terminology.
- Show relevant recommendations.
- Help users find the correct application section.

The assistant must use context from the currently selected demo customer.

Do not respond with invented account balances or transaction information.

Create a grounded knowledge base with fictional banking FAQs and product explanations.

When no LLM API key is configured, use an intent-based response engine with language-specific predefined responses.

When an LLM is configured, use a server-side adapter and only provide the customer data required for the requested operation.

The assistant must never:
- Invent an approved loan.
- Guarantee financial returns.
- Invent product interest rates.
- Claim that actual KYC has been completed.
- Request passwords, OTPs or bank login credentials.
- Execute financial transactions.
- Pretend to provide a legally binding financial recommendation.

Add suggested prompt chips:
- How much did I spend this month?
- Explain my savings.
- What EMIs are coming up?
- Help me create a budget.
- Explain my recommendations.

Support conversation history within the demo session.

Add typing indicators, helpful empty states and a clear reset conversation action.

## 6.7 Easy Banking

Build a guided onboarding and banking journey.

Include the following journey types:

A. New customer onboarding.
B. Simulated KYC.
C. Loan enquiry.

Show step-by-step progress.

Example onboarding:
1. Welcome.
2. Select language.
3. Enter fictional profile details.
4. Select financial preferences.
5. Review data permissions.
6. Confirm demo profile.

Example KYC demonstration:
1. Explain the KYC process.
2. Select a simulated identity-verification method.
3. Display a demonstration verification state.
4. Confirm simulated completion.

Example loan enquiry:
1. Select product category.
2. Enter simulated loan requirements.
3. Review eligibility guidance.
4. Show illustrative information.
5. Provide contact/support option.

Never collect actual Aadhaar numbers, PAN numbers, biometrics, OTPs or personal banking credentials.

Clearly label these flows as demonstrations.

Implement progress tracking and allow customers to resume journeys.

## 6.8 Privacy and Consent

Create a dedicated privacy centre.

Show consent categories:

- Transaction analysis.
- Personalised recommendations.
- Financial wellness insights.
- Conversational assistant context.
- Fraud/security analysis.
- Optional communication preferences.

For each consent:
- Purpose.
- Data categories.
- Current status.
- Date granted.
- Withdraw option.

Include:
- Privacy notice.
- Data-use explanation.
- Consent history.
- Data-sharing history.
- Request data access.
- Request correction.
- Request deletion where applicable.
- Manage communication preferences.

Do not treat every purpose as one bundled consent.

Consent must be clear, granular and revocable.

The demo should simulate these functions and persist changes within its local demo store.

---

# 7. CUSTOMER PERSONA AND SCENARIO ENGINE

Seed at least FIVE realistic fictional customer profiles with transaction histories.

All names and financial records must be fictional.

Create materially different financial patterns.

PERSONA 1: RIYA SHARMA

Profile:
- Age: 27.
- Occupation: Salaried professional.
- Income: Regular monthly salary.
- Spending: Relatively stable.
- Savings: Consistent.
- Financial goal: Long-term savings.

Expected intelligence:
- Positive savings insights.
- A relevant savings recommendation.
- No unnecessary loan promotion.

PERSONA 2: MEERA PATEL

Profile:
- Age: 34.
- Occupation: Salaried professional.
- Income: Previously consistent.
- Recent spending: Higher household expenses.
- Savings: Declining.
- EMI: Significant monthly commitment.

Expected intelligence:
- Financial stress warning.
- Budget support.
- Upcoming EMI guidance.
- Loan and credit promotions suppressed.

PERSONA 3: ARJUN VERMA

Profile:
- Age: 25.
- Occupation: Self-employed.
- Income: Irregular.
- Transactions: Variable amounts.
- Behaviour: Some unusual spending activity.

Expected intelligence:
- Irregular income analysis.
- More cautious affordability assessment.
- No assumptions that an irregular income means distress.

PERSONA 4: KAVITA DESAI

Profile:
- Age: 42.
- Occupation: Small-business owner.
- Income: Frequent business receipts.
- Financial goals: Savings and business continuity.
- Preference: Gujarati.

Expected intelligence:
- Gujarati language experience.
- Business cash-flow insights.
- Relevant savings or financial education suggestions.

PERSONA 5: AMAN KHAN

Profile:
- Age: 30.
- Occupation: Salaried employee.
- Income: Stable.
- Transactions: Normally small and predictable.
- Scenario: One unusually large transaction appears from a new merchant at an unusual time.

Expected intelligence:
- Suspicious transaction alert.
- Explainable anomaly score.
- Customer verification flow.
- Fraud case creation if the customer does not recognise it.

Build a customer scenario selector accessible from demo mode.

When a persona is selected, all relevant dashboard values, transactions, recommendations, alerts, and insights must update.

Also create an easy way for judges to trigger the five scenarios without manually modifying database records.

---

# 8. BANK INTELLIGENCE PORTAL

Build a separate, enterprise-quality bank operations dashboard.

This portal should demonstrate how VyaktiFin could work with an existing banking organisation.

## 8.1 Bank Overview

Include:

- Total demo customers.
- Active customer profiles.
- Recommendations generated.
- Recommendations accepted.
- Financial wellness alerts.
- Suspicious transactions.
- Onboarding completion.
- Loan enquiry conversion.
- Customer engagement indicators.

All figures must be computed from demo data.

Include a clear distinction between actual demo metrics and illustrative projections.

Provide:
- Date range filters.
- Charts.
- Activity timeline.
- Alert overview.
- Customer segment summary.

## 8.2 Customer 360

Allow employees to select a fictional customer.

Display:
- Customer profile.
- Financial behaviour.
- Income history.
- Expenses.
- Transaction categories.
- Savings trends.
- Relevant preferences.
- Current recommendations.
- Wellness alerts.
- Fraud events.
- Consent status.

Include a behavioural summary generated from the actual feature values.

Do not expose unnecessary sensitive information.

## 8.3 Recommendation Studio

Display all generated recommendations.

For each recommendation show:
- Customer.
- Product.
- Relevance score.
- Ranking explanation.
- Suitability checks.
- Suppression conditions.
- Customer response.
- Generation timestamp.

Include filters for:
- Product category.
- Customer segment.
- Active/dismissed/saved.
- Suppressed recommendations.

Add a detailed recommendation explanation panel.

The bank should be able to understand why the system produced a particular output.

Do not make the portal an uncontrolled mechanism for sending offers to customers.

## 8.4 Financial Stress Intelligence

Display customers with early financial stress indicators.

Show:
- Customer identifier.
- Triggered indicators.
- Severity band.
- Recent trend.
- Relevant evidence.
- Suggested supportive intervention.
- Review status.

Create a human review workflow:
- New.
- Under review.
- Contacted.
- Resolved.

Make review actions functional.

Never display a definitive default prediction.

## 8.5 Fraud Intelligence

Display:
- Transaction.
- Amount.
- Transaction category.
- Anomaly score.
- Triggered reasons.
- Customer confirmation status.
- Case status.

Provide case actions:
- Open case.
- Mark as reviewed.
- Escalate for manual investigation.
- Close as recognised.
- Record customer feedback.

All actions should update the demo state and audit trail.

## 8.6 Journey Analytics

Measure:
- Onboarding progression.
- KYC simulation completion.
- Journey abandonment.
- Loan enquiry completion.
- Assistant usage.
- Language selection.
- Navigation engagement.

Show where customers abandon the process.

Create insights about how vernacular assistance and simplified journeys could improve accessibility.

Do not fabricate improvements or claim measured results without actual experiment data.

## 8.7 Responsible AI

This is a crucial judging feature.

Build an operational transparency dashboard.

Include:
- Recommendation suppression count.
- Financial stress indicators by severity.
- Human review rate.
- Recommendation acceptance rates.
- Dismissal rates.
- Consent withdrawal count.
- Model/heuristic version.
- Fraud alert review outcomes.
- Fairness monitoring placeholders and methodology.

Create an explainability panel showing the feature contributions to each decision.

Include a list of current system safeguards.

Clearly distinguish implemented safeguards from future compliance work.

## 8.8 Audit Logs

Record key application events:

- Consent granted.
- Consent withdrawn.
- Recommendation generated.
- Recommendation suppressed.
- Fraud anomaly detected.
- Fraud case created.
- Customer verification submitted.
- Employee review action performed.
- Assistant journey initiated.

Include:
- Event category.
- Timestamp.
- User/customer identifier.
- Action description.
- Outcome.

Use filters and detail views.

Do not store secrets or complete sensitive transaction details in ordinary application logs.

---

# 9. AI AND MACHINE LEARNING IMPLEMENTATION

The intelligence engine must be modular, testable and explainable.

Do not rely on an LLM for deterministic financial calculations.

Create separate services:

- transaction-intelligence
- customer-segmentation
- recommendation-engine
- financial-stress-engine
- fraud-detection-engine
- conversational-assistant
- explainability-engine
- consent-and-suppression-engine

## 9.1 Transaction Intelligence

Analyse transaction records.

Create features:
- Average monthly income.
- Income variability.
- Average monthly expenditure.
- Category-wise expenditure.
- Monthly savings.
- Savings rate.
- EMI commitments.
- EMI-to-income ratio.
- Expense growth.
- Balance trend.
- Recurring payment patterns.
- Transaction frequency.

Support transaction categories:
- Salary.
- Housing.
- Groceries.
- Transport.
- Utilities.
- Healthcare.
- Education.
- Entertainment.
- Shopping.
- EMI.
- Savings.
- Business income.
- Transfers.
- Other.

Use deterministic seeded transactions.

Provide a useful and transparent feature calculation module.

## 9.2 Customer Segmentation

Create understandable segments, such as:
- Consistent Saver.
- Growing Spender.
- Irregular Income Earner.
- Goal-Oriented Planner.
- Financially Stretched.
- New Digital User.

Segmentation must use financial features and explicit preferences.

Do not use protected characteristics or sensitive personal attributes to create marketing or risk segments.

A customer can belong to multiple behavioural categories.

Explain why a customer belongs to a segment.

## 9.3 Recommendation Engine

Implement a hybrid recommendation approach.

Start with:

A. Customer need matching.
B. Product suitability rules.
C. Weighted ranking.
D. Safety and suppression checks.

Use this illustrative ranking formula:

S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P

Where:

R = Relevance.

A = Affordability suitability.

G = Goal alignment.

T = Timing.

P = Customer preference.

Normalise all components to a score between 0 and 100.

This is a product relevance score, not a loan approval probability or credit score.

Implement hard eligibility and suitability gates BEFORE ranking.

Important safeguards:

- No recommendation without appropriate consent.
- No promotion when the relevant purpose consent is withdrawn.
- Suppress promotional lending recommendations for customers with high financial stress indicators.
- Avoid unsuitable affordability suggestions.
- Respect customer preferences.
- Respect dismissed products and communication frequency limits.
- Never manufacture urgency.
- Never claim a product is guaranteed to improve financial outcomes.

Include reason codes for:
- Recommended.
- Not suitable.
- Suppressed due to stress.
- Suppressed due to consent.
- Suppressed due to affordability.
- Suppressed due to frequency limit.
- No relevant product.

The reason codes must be visible in the bank portal.

Create tests for all suppression conditions.

## 9.4 Financial Stress Detection

Implement an interpretable early-warning heuristic.

Evaluate:
- Income variability.
- Increasing expenses.
- Declining savings.
- Rising EMI burden.
- Unusually low available balance.
- Changes in recurring payment patterns.

Use configurable thresholds.

Example test scenario:
- Expenses increased by approximately 30%.
- Savings rate declined.
- Upcoming EMI is a significant part of income.

Do not assume a single indicator proves financial stress.

Use levels:
- Normal.
- Watch.
- Elevated.

Explain each triggered condition.

Output:
- Indicator.
- Observed value.
- Baseline.
- Trend.
- Severity contribution.
- Suggested supportive intervention.

The output is an early-support signal, not a default classification.

## 9.5 Fraud Detection

Implement an actual statistical anomaly detection service for the seeded data.

Use a combination of:
- Median absolute deviation.
- Unusual transaction amount compared with historical behaviour.
- Merchant novelty.
- Transaction frequency deviations.
- Transaction timing.
- Optional simulated device or location changes.

Create a rule-based risk assessment for the demo.

Example anomaly scoring:

- Amount deviation.
- Merchant novelty.
- Timing deviation.
- Frequency deviation.
- Historical transaction behaviour.

Normalise the results to a 0–100 anomaly score.

Provide an explanation of exactly which signals triggered the alert.

Do not label every unusual transaction as confirmed fraud.

Use statuses:
- Monitoring.
- Alerted.
- Customer confirmation pending.
- Under investigation.
- Recognised.
- Closed.

Do not autonomously freeze customer accounts.

## 9.6 Explainability Engine

Every recommendation, stress warning and fraud alert must have a structured explanation.

Create reusable explanation objects containing:
- Triggering features.
- Observed values.
- Comparison baseline.
- Rules applied.
- Score contributions.
- Final outcome.
- Suppression reasons.
- Model/logic version.

The customer version should use simple language.

The bank version can provide more detailed technical information.

## 9.7 Conversational AI

Build an adapter with:

1. A deterministic fallback implementation.
2. An optional LLM implementation through a server-side provider interface.

The assistant must be grounded in:
- Current customer context.
- Permitted account information.
- Product catalogue.
- Approved demo FAQ knowledge.
- Application navigation actions.

Do not allow a language model to make direct database changes or perform financial operations.

All sensitive actions must go through validated application services.

Provide graceful fallback when the provider is unavailable.

---

# 10. DATABASE AND DATA MODEL

Design a clean database with migrations and appropriate relationships.

Suggested entities:

users
customer_profiles
accounts
transactions
customer_preferences
financial_features
customer_segments
consents
consent_history
product_catalog
recommendations
recommendation_reasons
stress_alerts
fraud_alerts
fraud_cases
assistant_conversations
assistant_messages
onboarding_journeys
kyc_sessions
loan_enquiries
support_requests
staff_users
audit_logs
model_versions

Requirements:

- Use UUID identifiers where appropriate.
- Use created_at and updated_at timestamps.
- Validate data at API boundaries.
- Add useful indexes.
- Implement access control.
- Implement Supabase RLS when using Supabase.
- Do not expose customer records to another customer's session.
- Avoid storing unnecessary personal information.
- Do not log authentication tokens or secrets.

The demo provider must implement the same repository interfaces as the future Supabase provider.

Seed all five fictional customer profiles and enough transactions to create meaningful monthly and historical charts.

Create a repeatable seed/reset mechanism.

---

# 11. SECURITY AND PRIVACY REQUIREMENTS

Treat the demo as a financial application even though its data is fictional.

Implement:

- Server-side validation.
- Authentication/role boundaries where configured.
- Authorization checks.
- Secure API design.
- Rate limiting for sensitive endpoints.
- Safe error messages.
- Environment-variable secrets.
- Consent checks before processing optional purposes.
- Audit trails.
- Strict input validation.
- Protection against cross-customer data access.
- Safe Markdown rendering in assistant messages.
- Protection against prompt injection in user-submitted conversations.

Never:
- Request real bank passwords.
- Request OTPs.
- Request real Aadhaar or PAN information.
- Collect real biometric information.
- Process real payments.
- Execute real lending decisions.
- Claim a real KYC verification.
- Connect to live bank infrastructure without explicit authorised integration.

Every page must display an appropriate demonstration-environment disclaimer.

---

# 12. REGULATORY READINESS

Design the application with Indian banking and data-protection expectations in mind.

Relevant areas include:

- Digital Personal Data Protection Act, 2023.
- Digital Personal Data Protection Rules, 2025 and applicable phased commencement.
- RBI requirements applicable to payment-system data storage.
- RBI Digital Lending Directions, 2025.
- RBI Account Aggregator framework.
- RBI KYC Master Directions and applicable updates.

Do not claim that VyaktiFin is RBI-certified, DPDP-certified, an authorised Account Aggregator, a licensed bank, or a regulated lender.

The implementation should demonstrate technical readiness, not regulatory authorisation.

Design for:

1. Clear and purpose-specific customer notices.
2. Granular, revocable consent.
3. Access limitation.
4. Data minimisation.
5. Customer access and correction workflows.
6. Deletion request workflows where legally applicable.
7. Auditability.
8. Indian data residency for covered deployments and applicable requirements.
9. Human review for consequential decisions.
10. Explainable outputs.
11. Fairness monitoring.
12. Responsible customer communication.

Create a documentation page explaining which controls are implemented, which are simulated, and which would require formal review by a regulated banking partner.

Any future live integration must be handled through authorised bank or regulated partner infrastructure.

---

# 13. INTERACTION AND FUNCTIONALITY REQUIREMENTS

Every visible button, card action, filter, navigation item, selector and form must do something meaningful.

Do not leave decorative controls that look operational but are not.

Examples:

- Switching customer changes all applicable customer data.
- Switching language changes the interface and assistant responses.
- Dismissing a recommendation changes its status.
- Changing consent updates the privacy centre and suppresses the corresponding processing.
- Triggering a fraud scenario generates an alert.
- Responding to an alert changes the investigation state.
- Opening a customer displays the correct customer profile.
- Reviewing a wellness alert changes its status.
- Journey navigation updates progress.
- Date filters update charts.
- Bank dashboard figures are calculated from the data.
- Reset demo restores the original seeded data.

Use loading states and meaningful success/error feedback.

Provide empty states where no alerts or recommendations exist.

Do not use fake charts with hardcoded points that disagree with the application data.

---

# 14. SUGGESTED APPLICATION ROUTES

Build clean, understandable routes.

Public:
- /
- /demo

Customer:
- /customer
- /customer/financial-life
- /customer/recommendations
- /customer/wellness
- /customer/security
- /customer/assistant
- /customer/banking
- /customer/privacy
- /customer/settings

Bank portal:
- /bank
- /bank/customers
- /bank/customers/[id]
- /bank/recommendations
- /bank/wellness
- /bank/fraud
- /bank/journeys
- /bank/responsible-ai
- /bank/audit
- /bank/settings

Use shared reusable components.

Ensure every route renders correctly after direct navigation or refresh.

---

# 15. DEMO SCENARIO CONTROLS

Create a prominent but professional DEMO SCENARIOS control.

Provide these options:

1. Healthy Savings Scenario.
2. Financial Stress Scenario.
3. Irregular Income Scenario.
4. Vernacular Banking Scenario.
5. Suspicious Transaction Scenario.

Each scenario should have a short explanation of what the judge should observe.

Provide one-click loading of each scenario.

Include a clear reset control.

A judge must be able to understand and demonstrate the entire concept without developer assistance.

---

# 16. PERFORMANCE AND CODE QUALITY

Follow good software engineering practices.

Requirements:
- TypeScript strict mode.
- Clear module boundaries.
- Reusable components.
- No unnecessary client-side rendering.
- Responsive loading states.
- Error boundaries.
- Input validation.
- Accessible semantic HTML.
- Keyboard-accessible controls.
- Sensible metadata.
- Clean console output.
- No unused dependencies.
- No exposed secrets.
- No repeated business logic in components.

Separate:
- UI components.
- Application services.
- Data repositories.
- Intelligence services.
- Validation schemas.
- Types.
- Seed data.
- Configuration.

Do not place the entire application in one component or one oversized file.

---

# 17. TESTING REQUIREMENTS

Add tests for the most important product logic.

At minimum test:

Recommendation engine:
- Relevant product is recommended.
- Unrelated product is not recommended.
- Financial stress suppresses promotional lending recommendations.
- Revoked consent suppresses processing.
- Affordability restrictions work.
- Dismissed recommendations are respected.
- Explanation reason codes are generated.

Financial stress:
- Increased expenses are detected.
- Declining savings are detected.
- Rising EMI burden is detected.
- One isolated indicator does not automatically declare distress.
- Customer support interventions are generated appropriately.

Fraud:
- A normal transaction does not generate an unjustified high-risk alert.
- An anomalous transaction is detected.
- The explanation includes triggering features.
- Customer confirmation changes case state.

Privacy:
- Consent changes are persisted.
- Withdrawn consent affects subsequent processing.
- One customer cannot access another customer's private data through authorised application services.

Customer journeys:
- Onboarding progress works.
- KYC demonstration works.
- Loan enquiry progresses.
- Assistant fallback responds appropriately.

Also run:
- TypeScript checks.
- Lint.
- Production build.
- Automated tests.

Fix all important errors before declaring the application complete.

---

# 18. DOCUMENTATION

Create the following repository documentation:

README.md

Explain:
- Product overview.
- Features.
- Technology stack.
- Prerequisites.
- Installation.
- Environment variables.
- Development commands.
- Build commands.
- Deployment.
- Demo access.
- Demo scenarios.

ARCHITECTURE.md

Explain:
- System architecture.
- Frontend.
- Backend.
- Repository layer.
- Data flow.
- Intelligence services.
- Database relationships.
- Security architecture.

AI_ML_DOCUMENTATION.md

Explain:
- Transaction feature extraction.
- Behavioural segmentation.
- Recommendation formula.
- Affordability and suppression rules.
- Financial stress indicators.
- Fraud anomaly detection.
- Explainability.
- Limitations.
- Future ML improvements.

RESPONSIBLE_AI.md

Explain:
- Privacy.
- Consent.
- Bias prevention.
- Financial stress handling.
- Human review.
- Customer safeguards.
- Regulatory readiness.
- Limitations of the demo.

DEMO_GUIDE.md

Explain:
- How to start the application.
- How to enter customer mode.
- How to enter bank mode.
- How to switch customer scenarios.
- How to trigger fraud alerts.
- How to demonstrate financial stress suppression.
- How to demonstrate vernacular chat.
- How to explain the product to judges.

PITCH.md

Create a hackathon pitch with:
- Problem.
- Solution.
- Innovation.
- Architecture.
- AI/ML implementation.
- Responsible AI.
- Social impact.
- Business value.
- Scalability.
- Future roadmap.

---

# 19. EXPECTED HACKATHON DEMONSTRATION

Optimise the application for a compelling 5–7 minute demonstration.

The demonstration should follow this sequence:

1. Open VyaktiFin and explain the central product idea.
2. Enter the customer application.
3. Show a customer's financial profile.
4. Explain a personalised product recommendation.
5. Open "Why am I seeing this?" and show the recommendation reasoning.
6. Switch to the financially stressed customer.
7. Demonstrate that promotional lending offers are suppressed.
8. Show the supportive financial wellness intervention.
9. Trigger the suspicious transaction scenario.
10. Explain the anomaly detection reasoning.
11. Demonstrate the Hindi or Gujarati assistant.
12. Show the guided KYC or loan enquiry journey.
13. Enter the bank intelligence portal.
14. Show the customer 360 view.
15. Show recommendation and fraud explanations.
16. Finish with the Responsible AI dashboard.

The experience should be impressive visually but, more importantly, convincing technically.

---

# 20. DEVELOPMENT EXECUTION INSTRUCTIONS

Follow this sequence.

PHASE 1 — REPOSITORY INSPECTION

Inspect:
- Existing repository structure.
- Package configuration.
- Existing dependencies.
- Existing UI components.
- Environment variables.
- Existing routes.
- Existing backend/database setup.

Do not delete useful files or overwrite existing project configuration without understanding it.

PHASE 2 — FOUNDATION

Set up:
- Design system.
- Application layout.
- Theme.
- Navigation.
- Brand identity.
- Route structure.
- Type definitions.
- Repository abstraction.
- Demo data provider.

PHASE 3 — CUSTOMER APPLICATION

Implement all customer-facing pages and interactions.

PHASE 4 — INTELLIGENCE ENGINES

Implement transaction analysis, segmentation, recommendations, stress detection, fraud detection and explainability.

Write tests for the important logic.

PHASE 5 — CONVERSATIONAL BANKING

Implement English, Hindi and Gujarati assistant interactions with a working fallback.

PHASE 6 — BANK INTELLIGENCE PORTAL

Implement customer 360, recommendation management, risk intelligence, journey analytics, Responsible AI and audit logs.

PHASE 7 — PRIVACY AND SECURITY

Implement demo consent handling, access control structure, validation and audit events.

PHASE 8 — INTEGRATION AND TESTING

Connect everything to the same demo data source.

Test every main customer journey and bank portal workflow.

PHASE 9 — FINISHING

Refine responsive layouts, animations, visual details, accessibility and loading/error states.

PHASE 10 — DOCUMENTATION AND DELIVERY

Write the documentation files.

Run:
- Tests.
- Lint.
- TypeScript checks.
- Production build.

Fix failures.

---

# 21. IMPORTANT RULES

1. BUILD THE ACTUAL PRODUCT. Do not return only a plan.
2. Do not stop after generating the landing page.
3. Do not stop after generating the dashboards.
4. All important customer and administrator interactions must work.
5. Implement actual deterministic algorithms for the intelligence engines.
6. Make demo data realistic and internally consistent.
7. Do not use real customer data.
8. Do not claim live banking or regulatory integrations.
9. Never show a fake AI explanation that is disconnected from the actual algorithm output.
10. Never recommend credit products blindly.
11. Always respect consent and product suitability.
12. Prioritise customer benefit over bank cross-selling.
13. Make the experience accessible to people with limited technical knowledge.
14. Ensure the application can be demonstrated without external API credentials.
15. Maintain clean, modular and understandable code.
16. Do not introduce unfinished placeholder pages.
17. Do not leave TODOs for the core functionality.
18. Do not claim that tests have passed unless they have actually been executed.
19. Keep the product visually consistent throughout.
20. Make independent decisions wherever details are missing.

If you encounter a technical limitation, implement the best viable fallback and document the limitation rather than silently omitting the feature.

At the end, provide:

- Summary of implemented features.
- Final repository structure.
- Technologies used.
- Environment variables needed.
- Exact commands to run the application.
- Demo login/access instructions.
- Available demo scenarios.
- Test and build results.
- Any remaining limitations.

---

# FINAL PRODUCT STANDARD

VyaktiFin should feel like a credible early-stage Indian fintech product, not a college assignment.

It must combine:
- Human-centred financial intelligence.
- Meaningful personalisation.
- Vernacular accessibility.
- Explainable AI.
- Financial wellness.
- Fraud intelligence.
- Responsible product recommendations.
- Practical banking journeys.

The best demonstration should make a judge understand one thing:

**VyaktiFin doesn't just understand banking transactions. It understands the person behind them.**

Build VyaktiFin now.