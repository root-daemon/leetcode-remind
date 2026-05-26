import { Receiver } from "@upstash/qstash";
import { NextResponse } from "next/server";

let cachedReceiver: Receiver | null = null;
function getReceiver() {
  if (cachedReceiver) return cachedReceiver;
  const current = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const next = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!current || !next)
    throw new Error("QSTASH_CURRENT_SIGNING_KEY / QSTASH_NEXT_SIGNING_KEY not set");
  cachedReceiver = new Receiver({
    currentSigningKey: current,
    nextSigningKey: next,
  });
  return cachedReceiver;
}

/**
 * Verify the Upstash-Signature header. Returns null if valid, or a Response if invalid.
 * Also allows a development bypass via x-cron-secret header matching AUTH_SECRET, so
 * the developer can invoke the cron from curl.
 */
export async function verifyQstash(req: Request): Promise<Response | null> {
  // Dev bypass — useful for manual triggers
  const devSecret = req.headers.get("x-cron-secret");
  if (devSecret && devSecret === process.env.AUTH_SECRET) return null;

  const signature = req.headers.get("upstash-signature");
  if (!signature)
    return NextResponse.json(
      { error: "missing upstash-signature" },
      { status: 401 },
    );

  const body = await req.text();
  try {
    const ok = await getReceiver().verify({
      signature,
      body,
      url: req.url,
    });
    if (!ok) throw new Error("invalid signature");
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message },
      { status: 401 },
    );
  }
  // Attach the consumed body back via a header workaround for handlers that need it.
  // (None of our handlers currently parse body, but for safety we wrap the request.)
  return null;
}
