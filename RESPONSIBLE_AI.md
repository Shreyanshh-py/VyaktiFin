# VyaktiFin — Responsible AI & Regulatory Readiness

## Core Safeguards Implemented in Demo
1. **Granular, Revocable Consent**: 6 independent purpose toggles wired directly into runtime intelligence gates.
2. **Responsible Lending Suppression**: Customers showing elevated stress automatically have credit card and personal loan recommendations suppressed (`SUPPRESSED_STRESS`).
3. **Deliberate "No Recommendation" Outcome**: The system can conclude that recommending nothing is the best financial decision.
4. **Human-in-the-Loop**: Stress alerts flow through a bank human review queue (`new` → `under_review` → `contacted` → `resolved`); fraud alerts require customer verification before analyst escalation.
5. **Explainability Everywhere**: Every recommendation, stress warning, and fraud flag produces a dual-audience `ExplanationObject`.
6. **Non-Stigmatising Language**: Supportive phrasing avoids labeling customers as "bad borrowers" or diagnosing medical/credit conditions.
7. **Zero Protected Attributes**: Segmentation and ranking exclude religion, caste, gender, and marital status.

## Regulatory Readiness (Not Certified)
| Framework | Demo Status | Future Production Requirement |
|---|---|---|
| DPDP Act, 2023 & Rules, 2025 | Technical consent & rights workflows simulated | Formal privacy notice review, DPO governance, Grievance Officer |
| RBI Digital Lending Directions, 2025 | Lending suppression & no fabricated approvals | Key Fact Statement (KFS), regulated lender partnership |
| RBI Account Aggregator | Repository abstraction ready | Licensed FIU/AA partner onboarding |
| RBI KYC Master Directions | Educational simulation only | Regulated V-CIP / DigiLocker integration |
| Data Residency | Local demo store | India-region database hosting (`ap-south-1` / Mumbai) |
