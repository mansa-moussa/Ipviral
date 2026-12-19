import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { runDailyJobs } from "@/lib/cron";

export const runtime = "nodejs";
export const maxDuration = 300;

const digest = (s: string) => createHash("sha256").update(s).digest();

// Appel attendu : "Authorization: Bearer $CRON_SECRET". Comparaison à durée constante.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`)))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await runDailyJobs());
}
