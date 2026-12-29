# VyaktiFin — 5–7 Minute Hackathon Demo Guide

## Start the App
```bash
npm run dev
```
Navigate to `http://localhost:3000`.

## Recommended Judge Walkthrough
1. **Landing (`/`)**: Introduce VyaktiFin's philosophy — *"Traditional banks sell products. VyaktiFin understands people."*
2. **Customer Dashboard (`/customer`)**: Show **Riya Sharma** (Healthy Savings Scenario), calculated balance, 6-month trend, and StepUp RD recommendation.
3. **Explainability**: Click **"Why am I seeing this?"** to display the exact `S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P` breakdown.
4. **Financial Stress Suppression**: Click **Scenarios** in the top bar → select **Meera Patel**. Show the **Elevated** wellness badge, supportive interventions, and open **Smart Recommendations** to prove **all credit/loan offers are suppressed** (`SUPPRESSED_STRESS`).
5. **Irregular Income Nuance**: Switch to **Arjun Verma** to show irregular freelance income is recognized without falsely flagging distress.
6. **Vernacular Banking**: Switch to **Kavita Desai** (Gujarati) → open **VyaktiFin Assistant** → tap a Gujarati prompt chip (`મારી બચત સમજાવો`) for a grounded Gujarati response.
7. **Suraksha Fraud Protection**: Switch to **Aman Khan** → open **Suraksha Security** → inspect the ₹48,500 late-night anomaly (score, MAD baseline, new merchant/device) → click **"I don't recognise this"** to create a fraud case.
8. **Privacy & Consent Wiring**: Open **Privacy & Consent** → withdraw **Personalised Recommendations** → return to Smart Recommendations to prove instant suppression.
9. **Easy Banking**: Open `/customer/banking` and step through Simulated KYC or Loan Enquiry.
10. **Bank Intelligence Portal (`/bank`)**: Open **Overview**, **Customer 360**, **Recommendation Studio**, **Stress Intelligence** (update Meera's review status), **Fraud Intelligence** (update Aman's case), **Responsible AI**, and **Audit Logs**.
