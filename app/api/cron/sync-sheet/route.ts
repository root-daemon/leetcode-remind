import { NextResponse } from "next/server";
import { db } from "@/db";
import { sheetSources } from "@/db/schema";
import { eq } from "drizzle-orm";
import { pullSheet } from "@/lib/sheets/pull";
import { verifyQstash } from "@/lib/qstash/verify";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = await verifyQstash(req);
  if (denied) return denied;
  return run();
}

export async function GET(req: Request) {
  const denied = await verifyQstash(req);
  if (denied) return denied;
  return run();
}

async function run() {
  // Sync every active sheet source (single-user app, but keyed for flexibility)
  const active = await db
    .select()
    .from(sheetSources)
    .where(eq(sheetSources.isActive, true));

  const results = [];
  for (const src of active) {
    const r = await pullSheet(src.id);
    results.push({ sheetSourceId: src.id, ...r });
  }
  return NextResponse.json({ ok: true, results });
}
