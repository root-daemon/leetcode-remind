import { NextResponse } from "next/server";
import { refreshLeetcodeIndex } from "@/lib/leetcode/index-refresh";
import { verifyQstash } from "@/lib/qstash/verify";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = await verifyQstash(req);
  if (denied) return denied;
  const result = await refreshLeetcodeIndex();
  return NextResponse.json({ ok: true, ...result });
}

export const GET = POST;
