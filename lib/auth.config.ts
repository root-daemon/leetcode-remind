import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

const allowedEmail = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();

/**
 * Edge-safe Auth.js config: no DB adapter, used by the middleware
 * to read the session cookie. The full config (with DrizzleAdapter) lives
 * in lib/auth.ts and is used by route handlers.
 *
 * Sessions use the JWT strategy so the edge middleware can validate them
 * without a database connection. The DrizzleAdapter still persists
 * `users` and `accounts` rows on sign-in via the route handler.
 */
export const authConfig = {
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user }) {
      if (!allowedEmail) return false;
      return user.email?.toLowerCase() === allowedEmail;
    },
    async jwt({ token, user }) {
      if (user?.id) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token?.id && session.user) {
        session.user.id = token.id as string;
      }
      return session;
    },
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
  pages: { signIn: "/", error: "/" },
} satisfies NextAuthConfig;
