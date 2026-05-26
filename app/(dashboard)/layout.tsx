import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { ensureInitialSheet } from "@/lib/sheets/swap";
import { NavLink } from "@/components/nav-link";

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
        <div className="px-2 py-3 mb-2">
          <div className="text-sm font-semibold tracking-tight">
            DSA Tracker
          </div>
          <div className="text-xs text-muted truncate">
            {session.user.email}
          </div>
        </div>

        <NavSection label="Track">
          <NavLink href="/overview">Overview</NavLink>
          <NavLink href="/calendar">Calendar</NavLink>
          <NavLink href="/history">History</NavLink>
        </NavSection>

        <NavSection label="Plan">
          <NavLink href="/roadmap">Roadmap</NavLink>
          <NavLink href="/problems">Problems</NavLink>
          <NavLink href="/topics">Topics</NavLink>
        </NavSection>

        <NavSection label="Config">
          <NavLink href="/settings">Settings</NavLink>
        </NavSection>

        <div className="mt-auto">
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <button
              type="submit"
              className="w-full text-left px-3 py-2 text-xs text-muted hover:text-zinc-200 rounded-md hover:bg-white/5 transition"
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

function NavSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 mb-2">
      <div className="px-3 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted/70">
        {label}
      </div>
      {children}
    </div>
  );
}
