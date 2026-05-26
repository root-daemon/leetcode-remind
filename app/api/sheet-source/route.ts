import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { sheetSources, syncState } from "@/db/schema";
import { swapToSheet } from "@/lib/sheets/swap";
import { pullSheet } from "@/lib/sheets/pull";

export async function GET() {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const all = await db
    .select()
    .from(sheetSources)
    .where(eq(sheetSources.userId, session.user.id))
    .orderBy(desc(sheetSources.addedAt));
  const active = all.find((s) => s.isActive) ?? null;
  let sync = null;
  if (active) {
    const [s] = await db
      .select()
      .from(syncState)
      .where(eq(syncState.sheetSourceId, active.id))
      .limit(1);
    sync = s ?? null;
  }
  return NextResponse.json({
    active,
    sync,
    history: all,
    serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? null,
  });
}

const postSchema = z.object({
  input: z.string().min(8),
  tab: z.string().optional(),
  label: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "validation_error", issues: parsed.error.flatten() },
      { status: 400 },
    );
  const result = await swapToSheet(
    session.user.id,
    parsed.data.input,
    parsed.data.tab,
    parsed.data.label,
  );
  if (!result.ok)
    return NextResponse.json(result, { status: 400 });
  return NextResponse.json(result);
}

// Manual "sync now" — POSTs to /api/sheet-source/sync
export async function PUT() {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [active] = await db
    .select()
    .from(sheetSources)
    .where(
      and(
        eq(sheetSources.userId, session.user.id),
        eq(sheetSources.isActive, true),
      ),
    )
    .limit(1);
  if (!active)
    return NextResponse.json({ error: "no_active_sheet" }, { status: 404 });
  const r = await pullSheet(active.id);
  return NextResponse.json(r);
}
