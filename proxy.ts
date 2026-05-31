import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const PUBLIC = new Set([
  "/",
  "/favicon.ico",
  "/sw.js",
  "/manifest.webmanifest",
]);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/cron") ||
    pathname.startsWith("/_next") ||
    PUBLIC.has(pathname)
  ) {
    return NextResponse.next();
  }
  if (!req.auth) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
});

export const config = {
  // Don't run middleware on Node-only API routes (they handle auth themselves
  // via `auth()` from `@/lib/auth`). This keeps the edge bundle from pulling in
  // the DrizzleAdapter / pg.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
