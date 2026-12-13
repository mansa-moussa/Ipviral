import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { confirmPayment } from "@/lib/orders";
import { gateway } from "@/lib/payments";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const raw = await req.text(); // corps BRUT : indispensable pour la vérification HMAC
  const gw = gateway();
  const valid = gw.verifyWebhookSignature(raw, req.headers);
  let parsed: { providerTxId: string | null; eventType: string | null } = { providerTxId: null, eventType: null };
  try {
    parsed = gw.parseWebhook(raw);
  } catch {}

  await db.webhookEvent.create({
    data: { provider: gw.name, eventType: parsed.eventType, providerTx: parsed.providerTxId, valid, payload: safeJson(raw) },
  });
  if (!valid) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  if (!parsed.providerTxId) return NextResponse.json({ ok: true, ignored: true });

  try {
    await confirmPayment(parsed.providerTxId);
  } catch (e) {
    console.error("[webhook]", e);
    // 500 => la passerelle re-tentera ; confirmPayment est idempotent.
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

function safeJson(raw: string) {
  try {
    return JSON.parse(raw);
  } catch {
    return { raw: raw.slice(0, 5000) };
  }
}
