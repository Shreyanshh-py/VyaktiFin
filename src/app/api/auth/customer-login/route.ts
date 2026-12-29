import { NextResponse } from "next/server";
import { z } from "zod";
import { DemoRepository } from "@/repositories/demo-repository";
import { attachSessionCookie } from "@/lib/security/session";

const loginSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(1).optional(),
  personaCustomerId: z.string().min(1).max(64).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sign-in details." }, { status: 400 });
    }
    const repo = new DemoRepository();

    if (parsed.data.personaCustomerId) {
      const switched = await repo.switchSession({
        customerId: parsed.data.personaCustomerId,
        role: "customer",
      });
      const res = NextResponse.json({ profile: switched.profile, ok: true });
      attachSessionCookie(res, {
        role: "customer",
        customerId: switched.profile.id,
        issuedAt: Date.now(),
      });
      return res;
    }

    if (!parsed.data.email || !parsed.data.password) {
      return NextResponse.json(
        { error: "Enter your email and password, or choose an existing demo persona." },
        { status: 400 }
      );
    }

    const profile = await repo.verifyCustomerLogin(parsed.data.email, parsed.data.password);
    if (!profile) {
      return NextResponse.json(
        { error: "Invalid email or password. Try creating a new account or choosing a demo persona." },
        { status: 401 }
      );
    }
    const res = NextResponse.json({ profile, ok: true });
    attachSessionCookie(res, {
      role: "customer",
      customerId: profile.id,
      issuedAt: Date.now(),
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Sign-in unavailable." }, { status: 500 });
  }
}
