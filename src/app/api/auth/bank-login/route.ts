import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie } from "@/lib/security/session";

const bankLoginSchema = z.object({
  employeeId: z.string().min(3).max(80),
  email: z.string().email().max(150),
  password: z.string().min(4).max(120),
});

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf-8");
  const bb = Buffer.from(b, "utf-8");
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = bankLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter Employee ID, official email, and password." },
        { status: 400 }
      );
    }

    const expectedId = process.env.VYAKTIFIN_ADMIN_EMP_ID || "EMP-VF-001";
    const expectedEmail = process.env.VYAKTIFIN_ADMIN_EMAIL || "analyst@vyaktifin.demo";
    const expectedPass = process.env.VYAKTIFIN_ADMIN_PASSWORD || "VyaktiFin@2026";

    const ok =
      safeEqual(parsed.data.employeeId.trim(), expectedId) &&
      safeEqual(parsed.data.email.trim().toLowerCase(), expectedEmail.toLowerCase()) &&
      safeEqual(parsed.data.password, expectedPass);

    if (!ok) {
      return NextResponse.json(
        { error: "Invalid employee credentials. Check the demo credentials shown below." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      employee: {
        employeeId: expectedId,
        email: expectedEmail,
        name: "Ananya Rao",
        department: "Risk & Responsible AI Operations",
      },
    });
    attachSessionCookie(res, {
      role: "bank_admin",
      customerId: "bank_staff_001",
      issuedAt: Date.now(),
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Employee authentication failed." }, { status: 500 });
  }
}
