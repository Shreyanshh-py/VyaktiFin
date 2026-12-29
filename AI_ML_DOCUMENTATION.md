# VyaktiFin — AI & ML Technical Documentation

## Design Philosophy
Deterministic financial math is **never** delegated to an LLM. Every score, indicator, threshold, and anomaly contribution is calculated by pure, unit-tested TypeScript modules returning structured `ExplanationObject` telemetry.

## 1. Transaction Intelligence (`vyaktifin-txn-v1.4.0`)
Computes over configurable windows (7d / 30d / 90d / 180d):
- Average monthly income & coefficient of variation (`CV = σ / μ`)
- Average monthly expenses & recent-vs-prior expense growth (%)
- Net monthly savings, savings rate (%), and savings-rate delta
- EMI commitments and EMI-to-income ratio (%)
- Available balance cushion in months of expenses
- Category-wise spend breakdown across 14 categories and recurring payment count

## 2. Behavioural Segmentation (`customer-segmentation.ts`)
Multi-label segments assigned strictly from financial features and explicit preferences (never protected demographic characteristics):
- `Consistent Saver`
- `Growing Spender`
- `Irregular Income Earner`
- `Goal-Oriented Planner`
- `Financially Stretched`
- `New Digital User`

## 3. Hybrid Recommendation Engine (`vyaktifin-rec-v1.4.0`)
### Hard Pre-Scoring Gates
1. **Consent Gate**: Blocks all product scoring if `transaction_analysis` or `personalised_recommendations` consent is withdrawn (`SUPPRESSED_CONSENT`).
2. **Preference Exclusion Gate**: Honors customer-excluded categories (`NOT_SUITABLE`).
3. **Financial Stress Gate**: Suppresses all lending/credit promotions when wellness status is `elevated` (`SUPPRESSED_STRESS`).
4. **Affordability Gate**: Enforces minimum income, minimum monthly savings, max EMI-to-income ratio, and balance buffer (`SUPPRESSED_AFFORDABILITY`).
5. **Frequency Cap Gate**: Respects user-configured maximum active recommendations (`SUPPRESSED_FREQUENCY_LIMIT`).

### Weighted Formula
$$S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P$$
Normalized 0–100 across Relevance (`R`), Affordability (`A`), Goal Alignment (`G`), Timing (`T`), and Preference (`P`). Explicitly **not** a credit score or loan approval probability.

## 4. Financial Stress Early-Warning (`vyaktifin-stress-v1.3.2`)
Evaluates 5 interpretable indicators: Expense Growth (≥25%), Savings Rate Decline (Δ≤−10 pts or <8%), EMI Burden (≥35% of income), Balance Buffer (<0.85 months), and Income Variability (CV ≥0.35).
- **Safeguard**: A single isolated indicator (e.g., variable freelance income alone) cannot classify `Elevated`. Multi-signal corroboration is mandatory.

## 5. Suraksha Fraud Anomaly Detection (`vyaktifin-fraud-v1.5.0`)
Scores non-recurring variable debits using:
- Median Absolute Deviation (MAD) robust z-score (`0.6745 * (x - median) / MAD`)
- Merchant novelty
- Late-night timing anomaly (`00:00–05:00 IST`)
- Device tag novelty (`new_device`)
- Short-window (24h) transaction velocity

Normalized 0–100; alerts above 52 route to **customer confirmation first** (never autonomous account freezing).

## 6. Conversational Assistant (`vyaktifin-chat-v1.2.1`)
- Grounded deterministic intent engine supporting English, Hindi, and Gujarati.
- Optional server-side LLM adapter (`OPENAI_API_KEY`) with strict system boundaries and automatic fallback.
- Prompt-injection filter blocks rule overrides, loan approvals, and payment execution requests.

## Future ML Improvements
- Seasonal time-series forecasting (Prophet/ETS) for irregular/agricultural cash flows.
- Supervised fraud models trained on verified chargeback feedback loops.
- Calibration & fairness auditing across urban/rural and vernacular cohorts.
