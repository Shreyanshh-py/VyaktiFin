import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { consentUpdateSchema, privacyRequestSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequest } from "@/lib/security/session";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const repo = getActiveRepository();
    const [bundle, history, dataSharing] = await Promise.all([
      repo.getCustomerBundle(id),
      repo.getConsentHistory(id),
      repo.getDataSharingHistory(id),
    ]);
    return NextResponse.json({
      consents: bundle.consents,
      history,
      dataSharing,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load privacy records" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const body = await req.json();
    const parsed = consentUpdateSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid consent update", details: parsed.error.flatten() }, { status: 400 });
    }
    const repo = getActiveRepository();
    await repo.updateConsent(parsed.data);
    const [bundle, history] = await Promise.all([
      repo.getCustomerBundle(id),
      repo.getConsentHistory(id),
    ]);
    return NextResponse.json({ consents: bundle.consents, history, bundle });
  } catch {
    return NextResponse.json({ error: "Failed to update consent" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const body = await req.json();
    const parsed = privacyRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid privacy request" }, { status: 400 });
    }
    const repo = getActiveRepository();
    const entry = await repo.createPrivacyRequest(parsed.data);
    return NextResponse.json({ entry });
  } catch {
    return NextResponse.json({ error: "Failed to submit privacy request" }, { status: 500 });
  }
}
