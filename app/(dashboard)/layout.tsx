import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { ensureInitialSheet } from "@/lib/sheets/swap";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/");

  // First-run: if no sheet sources exist, attempt to seed from env. Silent on failure
  // — settings page will surface the issue.
  try {
    await ensureInitialSheet(session.user.id);
  } catch {
    // ignore — user can manually configure in /settings
  }

  return (
    <div className="min-h-screen flex">
      <aside className="w-56 shrink-0 border-r border-border bg-panel/40 p-4 flex flex-col gap-1">
        <div className="px-2 py-3">
          <div className="text-sm font-semibold tracking-tight">DSA Tracker</div>
          <div className="text-xs text-muted truncate">
            {session.user.email}
          </div>
        </div>
        <NavLink href="/overview">Overview</NavLink>
        <NavLink href="/problems">Problems</NavLink>
        <NavLink href="/topics">Topics</NavLink>
        <NavLink href="/settings">Settings</NavLink>
        <NavLink href="/history">History</NavLink>
        <div className="mt-auto">
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <button
              type="submit"
              className="w-full text-left px-3 py-2 text-xs text-muted hover:text-zinc-200 rounded-md hover:bg-white/5"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 min-w-0 p-8 overflow-y-auto">{children}</main>
    </div>
  );
}

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="px-3 py-2 rounded-md text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition"
    >
      {children}
    </Link>
  );
}
