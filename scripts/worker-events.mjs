// Local outbox worker script (run via `npm run worker:events`)
const baseUrl = process.env.VYAKTIFIN_BASE_URL || "http://localhost:3000";
const secret = process.env.VYAKTIFIN_INTERNAL_API_KEY || process.env.CRON_SECRET || "";

async function run() {
  if (!secret || secret.length < 16) {
    console.error("Set VYAKTIFIN_INTERNAL_API_KEY (min 16 chars) before running the outbox worker.");
    process.exit(1);
  }
  const res = await fetch(`${baseUrl}/api/v1/internal/events/process`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-internal-key": secret,
    },
    body: JSON.stringify({ limit: 25 }),
  });
  const data = await res.json();
  console.log("Outbox worker result:", res.status, JSON.stringify(data));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
