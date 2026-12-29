import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const T = "00000000-0000-4000-8000-000000000001";

function hash(p, salt) {
  return `scrypt:${salt}:${crypto.scryptSync(p, salt, 64).toString("hex")}`;
}

function dt(monthsAgo, day, hr = 11, min = 20) {
  const d = new Date(Date.UTC(2026, 11 - monthsAgo, day, hr, min, 0));
  if (d.getTime() > Date.UTC(2026, 11, 28, 12, 0, 0)) d.setUTCDate(27);
  return d.toISOString();
}

const C = {
  riya:   { id: "22222222-2222-4222-8222-222222222201", acc: "33333333-3333-4333-8333-333333333301", city: "Pune", loc: "en" },
  meera:  { id: "22222222-2222-4222-8222-222222222202", acc: "33333333-3333-4333-8333-333333333302", city: "Ahmedabad", loc: "en" },
  arjun:  { id: "22222222-2222-4222-8222-222222222203", acc: "33333333-3333-4333-8333-333333333303", city: "Jaipur", loc: "en" },
  kavita: { id: "22222222-2222-4222-8222-222222222204", acc: "33333333-3333-4333-8333-333333333304", city: "Surat", loc: "gu" },
  aman:   { id: "22222222-2222-4222-8222-222222222205", acc: "33333333-3333-4333-8333-333333333305", city: "Indore", loc: "en" },
};

async function main() {
  // 1. Seed 4 RBAC staff users
  const staffUsers = [
    { id: "11111111-1111-4111-8111-111111111198", email: "wellness@vyaktifin.demo", role: "bank_admin", tenant_id: T },
    { id: "11111111-1111-4111-8111-111111111197", email: "fraud@vyaktifin.demo", role: "bank_admin", tenant_id: T },
    { id: "11111111-1111-4111-8111-111111111196", email: "auditor@vyaktifin.demo", role: "bank_admin", tenant_id: T },
  ];
  await supabase.from("users").upsert(staffUsers, { onConflict: "id" });

  await supabase.from("staff_users")
    .update({
      password_hash: hash("VyaktiFin@2026", "vf01salt00000001"),
      employee_code: "EMP-VF-001",
      email: "analyst@vyaktifin.demo",
      role_code: "SUPER_ADMIN",
    })
    .eq("user_id", "11111111-1111-4111-8111-111111111199");

  await supabase.from("staff_users").upsert([
    {
      id: "9ed1143e-a537-485e-8c92-c17e19bb44b1",
      user_id: "11111111-1111-4111-8111-111111111198",
      tenant_id: T,
      role_code: "RISK_ANALYST",
      employee_code: "EMP-VF-002",
      email: "wellness@vyaktifin.demo",
      display_name: "Priya Kulkarni",
      department: "Customer Wellness Operations",
      is_active: true,
      password_hash: hash("Wellness@2026", "vf02salt00000002"),
    },
    {
      id: "9ed1143e-a537-485e-8c92-c17e19bb44b2",
      user_id: "11111111-1111-4111-8111-111111111197",
      tenant_id: T,
      role_code: "FRAUD_ANALYST",
      employee_code: "EMP-VF-003",
      email: "fraud@vyaktifin.demo",
      display_name: "Rohan Mehta",
      department: "Suraksha Fraud Desk",
      is_active: true,
      password_hash: hash("FraudOps@2026", "vf03salt00000003"),
    },
    {
      id: "9ed1143e-a537-485e-8c92-c17e19bb44b3",
      user_id: "11111111-1111-4111-8111-111111111196",
      tenant_id: T,
      role_code: "COMPLIANCE_AUDITOR",
      employee_code: "EMP-VF-004",
      email: "auditor@vyaktifin.demo",
      display_name: "Neha Deshmukh",
      department: "Internal Audit & Governance",
      is_active: true,
      password_hash: hash("AuditOnly@2026", "vf04salt00000004"),
    },
  ], { onConflict: "user_id" });

  // 2. Consents & Preferences
  const purposes = ["transaction_analysis","personalised_recommendations","financial_wellness","assistant_context","fraud_analysis","communication_preferences"];
  const consentRows = [];
  const prefRows = [];
  for (const p of Object.values(C)) {
    for (const purpose of purposes) {
      consentRows.push({
        tenant_id: T,
        customer_id: p.id,
        purpose,
        status: "granted",
        granted_at: "2026-04-15T09:00:00Z",
      });
    }
    prefRows.push({
      customer_id: p.id,
      preferred_locale: p.loc,
      risk_comfort: "conservative",
      interested_categories: ["savings_account", "recurring_deposit", "fixed_deposit"],
      excluded_categories: [],
      communication_frequency: "monthly",
      max_active_recommendations: 3,
    });
  }
  await supabase.from("consents").upsert(consentRows, { onConflict: "customer_id,purpose", ignoreDuplicates: true });
  await supabase.from("customer_preferences").upsert(prefRows, { onConflict: "customer_id", ignoreDuplicates: true });

  // 3. 291 Deterministic Transactions (8 months)
  const txRows = [];
  function add(who, srcId, amount, type, category, merchant, description, occurred_at, opts = {}) {
    const p = C[who];
    txRows.push({
      tenant_id: T,
      customer_id: p.id,
      account_id: p.acc,
      amount,
      type,
      category,
      merchant,
      description,
      occurred_at,
      is_recurring: Boolean(opts.rec),
      is_new_merchant: Boolean(opts.newM),
      device_tag: opts.dev || "known_mobile",
      location_city: opts.city || p.city,
      source_transaction_id: srcId,
      status: opts.status || "POSTED",
      source: "DEMO",
      is_own_account_transfer: Boolean(opts.own),
      is_refund: Boolean(opts.refund),
    });
  }

  for (let m = 7; m >= 0; m--) {
    add("riya", `riya_sal_${m}`, 76000, "credit", "salary", "Infosys Tech Pvt Ltd", "Monthly salary credit", dt(m, 1, 9, 30), { rec: true });
    add("riya", `riya_rent_${m}`, 16500, "debit", "housing", "Baner Residency", "Monthly apartment rent", dt(m, 3, 10, 0), { rec: true });
    add("riya", `riya_groc_${m}`, 6200 + (m % 3) * 350, "debit", "groceries", "DMart Pune", "Monthly groceries", dt(m, 6, 17, 15));
    add("riya", `riya_util_${m}`, 2650 + (m % 2) * 280, "debit", "utilities", "MSEDCL & JioFiber", "Electricity and broadband", dt(m, 9, 13, 0), { rec: true });
    add("riya", `riya_sub_${m}`, 649, "debit", "entertainment", "Netflix & Spotify", "Monthly subscriptions", dt(m, 11, 8, 10), { rec: true });
    add("riya", `riya_upi_${m}`, 2400 + (m % 4) * 180, "debit", "transport", "UPI Metro & Fuel", "Commute UPI payments", dt(m, 14, 18, 45));
    add("riya", `riya_shop_${m}`, 3100 + (m % 2) * 600, "debit", "shopping", "Myntra India", "Personal shopping", dt(m, 18, 20, 10));
    add("riya", `riya_emi_${m}`, 5500, "debit", "emi", "Education Loan Auto-Debit", "Monthly education EMI", dt(m, 5, 6, 0), { rec: true });
    add("riya", `riya_sav_${m}`, 15000, "debit", "savings", "Auto-Sweep RD Reserve", "Monthly goal transfer", dt(m, 12, 9, 0), { rec: true, own: true });
    if (m === 1) add("riya", `riya_ref_${m}`, 1299, "credit", "shopping", "Myntra Refund", "Order return refund", dt(m, 22, 14, 0), { refund: true });
    if (m === 2) add("riya", `riya_rev_${m}`, 1850, "debit", "utilities", "UPI Failed Bill", "Reversed duplicate payment", dt(m, 15, 16, 0), { status: "REVERSED" });

    const recent = m <= 1;
    add("meera", `meera_sal_${m}`, 62000, "credit", "salary", "WestGrid Infra Ltd", "Monthly salary credit", dt(m, 1, 10, 0), { rec: true });
    add("meera", `meera_emi1_${m}`, 19200, "debit", "emi", "Home Loan EMI", "Primary housing EMI", dt(m, 5, 7, 0), { rec: true });
    add("meera", `meera_emi2_${m}`, 7600, "debit", "emi", "Consumer Appliance EMI", "Appliance financing EMI", dt(m, 7, 7, 30), { rec: true });
    add("meera", `meera_groc_${m}`, recent ? 12800 : 7900, "debit", "groceries", "Reliance Fresh", "Household groceries", dt(m, 8, 17, 0));
    add("meera", `meera_util_${m}`, recent ? 5900 : 3400, "debit", "utilities", "Torrent Power", "Electricity & gas", dt(m, 10, 12, 0), { rec: true });
    add("meera", `meera_hlth_${m}`, recent ? 10500 : 2100, "debit", "healthcare", "Apollo Clinic", "Family medical expenses", dt(m, 16, 15, 30));
    add("meera", `meera_edu_${m}`, 5200, "debit", "education", "City Public School", "School fees & books", dt(m, 12, 11, 0), { rec: true });
    add("meera", `meera_atm_${m}`, 3000, "debit", "other", "ATM Cash Withdrawal", "Household cash", dt(m, 19, 13, 0));

    const freelanceAmts = [82000, 34000, 95000, 29000, 68000, 41000, 108000, 32000];
    add("arjun", `arjun_inc_${m}`, freelanceAmts[m], "credit", "business_income", "Client Design Retainer", "Freelance invoice payout", dt(m, 4 + (m % 5), 11, 0));
    add("arjun", `arjun_rent_${m}`, 14000, "debit", "housing", "C-Scheme Co-Living", "Studio rent", dt(m, 3, 9, 0), { rec: true });
    add("arjun", `arjun_groc_${m}`, 5400 + (m % 3) * 900, "debit", "groceries", "Blinkit UPI", "Groceries & essentials", dt(m, 7, 19, 0));
    add("arjun", `arjun_trv_${m}`, 4200 + (m % 4) * 1800, "debit", "transport", "IndiGo & Uber", "Client travel", dt(m, 15, 14, 0));
    add("arjun", `arjun_sub_${m}`, 2999, "debit", "business_income", "Adobe & Cloud Tools", "Work software suite", dt(m, 10, 6, 0), { rec: true });
    add("arjun", `arjun_shop_${m}`, 4800 + (m % 2) * 3200, "debit", "shopping", "Amazon India", "Equipment & gadgets", dt(m, 20, 21, 0));

    add("kavita", `kavita_b1_${m}`, 48000 + (m % 3) * 4000, "credit", "business_income", "Textile Wholesale UPI", "Weekly shop receipts", dt(m, 5, 18, 0));
    add("kavita", `kavita_b2_${m}`, 44000 + (m % 2) * 5000, "credit", "business_income", "Retail Boutique Sales", "Mid-month receipts", dt(m, 18, 19, 0));
    add("kavita", `kavita_sup_${m}`, 31000, "debit", "business_income", "Surat Loom Suppliers", "Inventory restock", dt(m, 8, 12, 0), { rec: true });
    add("kavita", `kavita_rent_${m}`, 14500, "debit", "housing", "Ring Road Shop Rent", "Store lease payment", dt(m, 2, 10, 0), { rec: true });
    add("kavita", `kavita_util_${m}`, 4100, "debit", "utilities", "DGVCL Power", "Shop electricity", dt(m, 11, 13, 0), { rec: true });
    add("kavita", `kavita_groc_${m}`, 7600, "debit", "groceries", "D-Mart Surat", "Family groceries", dt(m, 13, 17, 0));
    add("kavita", `kavita_sav_${m}`, 18000, "debit", "savings", "Business Reserve Sweep", "Continuity reserve", dt(m, 24, 10, 0), { rec: true, own: true });

    add("aman", `aman_sal_${m}`, 48000, "credit", "salary", "Malwa Logistics Pvt Ltd", "Monthly salary", dt(m, 1, 9, 45), { rec: true });
    add("aman", `aman_rent_${m}`, 9500, "debit", "housing", "Vijay Nagar Residency", "Monthly rent", dt(m, 3, 10, 0), { rec: true });
    add("aman", `aman_groc_${m}`, 4200 + (m % 2) * 300, "debit", "groceries", "BigBasket UPI", "Monthly groceries", dt(m, 7, 18, 0));
    add("aman", `aman_util_${m}`, 1850, "debit", "utilities", "MPPKVVCL Bill", "Electricity & mobile", dt(m, 10, 12, 0), { rec: true });
    add("aman", `aman_trv_${m}`, 1600, "debit", "transport", "Indore Fuel Station", "Scooter fuel", dt(m, 14, 16, 0));
    add("aman", `aman_ent_${m}`, 950, "debit", "entertainment", "BookMyShow", "Weekend movie", dt(m, 21, 19, 30));
  }
  add("aman", "aman_susp_001", 48500, "debit", "shopping", "ElectroLux Digital Overseas", "Unusual late-night high-value purchase", "2026-12-27T21:12:00.000Z", { newM: true, dev: "new_device", city: "Mumbai" });

  // Dedupe check before insert (Postgres partial unique index isn't supported by PostgREST upsert ON CONFLICT directly)
  const { data: existingTx } = await supabase
    .from("transactions")
    .select("source_transaction_id")
    .not("source_transaction_id", "is", null);
  const existingSet = new Set((existingTx ?? []).map((r) => String(r.source_transaction_id)));
  const toInsert = txRows.filter((r) => !existingSet.has(r.source_transaction_id));
  if (toInsert.length > 0) {
    const { error } = await supabase.from("transactions").insert(toInsert);
    if (error) {
      console.error("Transaction insert error:", error.message);
      process.exit(1);
    }
  }

  // 4. Recurring commitments, journeys, kyc sessions, loan enquiries, audit entry
  await supabase.from("recurring_commitments").upsert([
    { tenant_id: T, customer_id: C.riya.id, merchant: "Baner Residency", category: "housing", expected_amount: 16500, cadence: "monthly", next_due_date: "2027-01-03" },
    { tenant_id: T, customer_id: C.riya.id, merchant: "Education Loan Auto-Debit", category: "emi", expected_amount: 5500, cadence: "monthly", next_due_date: "2027-01-05" },
    { tenant_id: T, customer_id: C.meera.id, merchant: "Home Loan EMI", category: "emi", expected_amount: 19200, cadence: "monthly", next_due_date: "2027-01-05" },
    { tenant_id: T, customer_id: C.meera.id, merchant: "Consumer Appliance EMI", category: "emi", expected_amount: 7600, cadence: "monthly", next_due_date: "2027-01-07" },
    { tenant_id: T, customer_id: C.arjun.id, merchant: "C-Scheme Co-Living", category: "housing", expected_amount: 14000, cadence: "monthly", next_due_date: "2027-01-03" },
    { tenant_id: T, customer_id: C.kavita.id, merchant: "Ring Road Shop Rent", category: "housing", expected_amount: 14500, cadence: "monthly", next_due_date: "2027-01-02" },
    { tenant_id: T, customer_id: C.aman.id, merchant: "Vijay Nagar Residency", category: "housing", expected_amount: 9500, cadence: "monthly", next_due_date: "2027-01-03" },
  ], { onConflict: "customer_id,merchant,category", ignoreDuplicates: true });

  await supabase.from("onboarding_journeys").upsert([
    { id: "44444444-4444-4444-8444-444444444401", tenant_id: T, customer_id: C.riya.id, current_step: 6, total_steps: 6, status: "completed", payload: { locale: "en" } },
    { id: "44444444-4444-4444-8444-444444444402", tenant_id: T, customer_id: C.meera.id, current_step: 6, total_steps: 6, status: "completed", payload: { locale: "en" } },
    { id: "44444444-4444-4444-8444-444444444403", tenant_id: T, customer_id: C.arjun.id, current_step: 4, total_steps: 6, status: "in_progress", payload: { locale: "en" } },
    { id: "44444444-4444-4444-8444-444444444404", tenant_id: T, customer_id: C.kavita.id, current_step: 6, total_steps: 6, status: "completed", payload: { locale: "gu" } },
    { id: "44444444-4444-4444-8444-444444444405", tenant_id: T, customer_id: C.aman.id, current_step: 3, total_steps: 6, status: "abandoned", payload: { locale: "en", dropReason: "doc_review" } },
  ], { onConflict: "id", ignoreDuplicates: true });

  await supabase.from("kyc_sessions").upsert([
    { id: "55555555-5555-4555-8555-555555555501", tenant_id: T, customer_id: C.riya.id, current_step: 4, status: "completed", verification_method: "simulated_ekyc" },
    { id: "55555555-5555-4555-8555-555555555502", tenant_id: T, customer_id: C.meera.id, current_step: 4, status: "completed", verification_method: "simulated_ekyc" },
    { id: "55555555-5555-4555-8555-555555555503", tenant_id: T, customer_id: C.kavita.id, current_step: 4, status: "completed", verification_method: "simulated_ekyc" },
    { id: "55555555-5555-4555-8555-555555555504", tenant_id: T, customer_id: C.aman.id, current_step: 2, status: "in_progress", verification_method: "simulated_ekyc" },
  ], { onConflict: "id", ignoreDuplicates: true });

  await supabase.from("loan_enquiries").upsert([
    { id: "66666666-6666-4666-8666-666666666601", tenant_id: T, customer_id: C.kavita.id, product_category: "business_toolkit", requested_amount: 150000, tenure_months: 24, status: "completed" },
    { id: "66666666-6666-4666-8666-666666666602", tenant_id: T, customer_id: C.arjun.id, product_category: "personal_loan", requested_amount: 80000, tenure_months: 12, status: "abandoned" },
  ], { onConflict: "id", ignoreDuplicates: true });

  await supabase.from("audit_logs").upsert([
    {
      id: "77777777-7777-4777-8777-777777777701",
      tenant_id: T,
      category: "system",
      customer_id: null,
      actor: "seed_engine",
      action: "rich_history_seeded",
      description: "Seeded 8-month synthetic transactions across 5 demo personas and 4 RBAC staff roles.",
      outcome: "success",
      correlation_id: "vf_seed_v1",
    },
  ], { onConflict: "id", ignoreDuplicates: true });

  console.log("Seed complete. Inserted", toInsert.length, "new transactions (total prepared:", txRows.length, ").");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
