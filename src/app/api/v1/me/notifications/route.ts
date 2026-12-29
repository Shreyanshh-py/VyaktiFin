import { NextResponse } from "next/server";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const auth = await authorizeCustomerRequestStrict(req);
  if (!auth.allowed) return auth.response;

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ notifications: [] });

  const { data } = await admin
    .from("notifications")
    .select("id,category,severity,title,body,href,read_at,created_at")
    .eq("customer_id", auth.session.customerId)
    .order("created_at", { ascending: false })
    .limit(20);

  return NextResponse.json({
    notifications: (data ?? []).map((n) => ({
      id: String(n.id),
      category: String(n.category),
      severity: String(n.severity),
      title: String(n.title),
      body: String(n.body),
      href: n.href ? String(n.href) : null,
      readAt: n.read_at ? String(n.read_at) : null,
      createdAt: String(n.created_at),
    })),
  });
}

export async function PATCH(req: Request) {
  const auth = await authorizeCustomerRequestStrict(req);
  if (!auth.allowed) return auth.response;

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: true });

  await admin
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("customer_id", auth.session.customerId)
    .is("read_at", null);

  return NextResponse.json({ ok: true });
}
