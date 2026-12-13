import { NextResponse } from "next/server";
import { runDailyJobs } from "@/lib/cron";

export const runtime = "nodejs";
export const maxDuration = 300;

// Vercel Cron envoie "Authorization: Bearer $CRON_SECRET".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await runDailyJobs());
}
