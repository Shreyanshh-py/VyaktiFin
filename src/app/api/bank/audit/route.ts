import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const auth = await authorizeBankRequestStrict(req, "audit:read");
  if (!auth.allowed) return auth.response;

  try {
    const url = new URL(req.url);
    const category = url.searchParams.get("category");
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") ?? "100") || 100));
    const format = url.searchParams.get("format");

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ logs: [] });
    }

    let query = admin
      .from("audit_logs")
      .select("id,category,customer_id,actor,action,description,outcome,correlation_id,created_at")
      .eq("tenant_id", auth.session.tenantId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (category && category !== "all") {
      query = query.eq("category", category);
    }

    const { data } = await query;
    const logs = (data ?? []).map((row) => ({
      id: String(row.id),
      category: String(row.category),
      customerId: row.customer_id ? String(row.customer_id) : undefined,
      actor: String(row.actor),
      action: String(row.action),
      description: String(row.description),
      outcome: String(row.outcome),
      correlationId: row.correlation_id ? String(row.correlation_id) : undefined,
      timestamp: String(row.created_at),
    }));

    if (format === "csv") {
      const header = "timestamp,category,actor,action,outcome,correlation_id,description";
      const rows = logs.map((l) =>
        [
          l.timestamp,
          l.category,
          l.actor,
          l.action,
          l.outcome,
          l.correlationId ?? "",
          `"${l.description.replace(/"/g, '""')}"`,
        ].join(",")
      );
      return new NextResponse([header, ...rows].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="vyaktifin-audit-logs.csv"',
        },
      });
    }

    return NextResponse.json({ logs });
  } catch {
    return NextResponse.json({ error: "Failed to load audit logs" }, { status: 500 });
  }
}
