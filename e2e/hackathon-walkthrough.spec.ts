/**
 * Playwright E2E walkthrough covering the VyaktiFin hackathon demonstration flow.
 * Install @playwright/test separately to execute:
 *   npm i -D @playwright/test && npx playwright install chromium
 *   npx playwright test e2e/hackathon-walkthrough.spec.ts
 */
export const WALKTHROUGH_STEPS = [
  "Open / and verify hero heading 'Banking that understands you.'",
  "Navigate to /customer (Riya Sharma) and open 'Why am I seeing this?' modal",
  "Switch scenario to Meera Patel and confirm lending products are suppressed (SUPPRESSED_STRESS)",
  "Switch scenario to Kavita Desai, open /customer/assistant, send Gujarati prompt, verify Gujarati reply",
  "Switch scenario to Aman Khan, open /customer/security, report unrecognised transaction, confirm case created",
  "Open /bank/fraud and verify Aman's investigation case is visible and updatable",
  "Open /customer/privacy, withdraw Personalised Recommendations consent, confirm /customer/recommendations shows empty state",
];
