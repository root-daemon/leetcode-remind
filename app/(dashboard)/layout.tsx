import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { ensureInitialSheet } from "@/lib/sheets/swap";
import { NavLink } from "@/components/nav-link";
import { DashboardShell, NAV_ICONS } from "@/components/dashboard-shell";
import { GradientText } from "@/components/ui/react-bits";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/");

  try {
    await ensureInitialSheet(session.user.id);
  } catch {
    // ignore — user can manually configure in /settings
  }

  const sidebar = (
    <>
      <div className="mb-3 px-2 py-3">
        <div className="text-sm font-semibold tracking-tight">
          <GradientText>DSA Tracker</GradientText>
        </div>
        <div className="mt-0.5 truncate text-xs text-muted">
          {session.user.email}
        </div>
      </div>

      <NavSection label="Study">
        <NavLink href="/today" icon={NAV_ICONS.today}>
          Today
        </NavLink>
        <NavLink href="/roadmap" icon={NAV_ICONS.roadmap}>
          Roadmap
        </NavLink>
        <NavLink href="/revision" icon={NAV_ICONS.revision}>
          Revision
        </NavLink>
        <NavLink href="/patterns" icon={NAV_ICONS.patterns}>
          Pattern Library
        </NavLink>
      </NavSection>

      <NavSection label="Library">
        <NavLink href="/problems" icon={NAV_ICONS.problems}>
          Problems
        </NavLink>
        <NavLink href="/topics" icon={NAV_ICONS.topics}>
          Topics
        </NavLink>
        <NavLink href="/coverage" icon={NAV_ICONS.coverage}>
          Coverage
        </NavLink>
      </NavSection>

      <NavSection label="Progress">
        <NavLink href="/overview" icon={NAV_ICONS.overview}>
          Overview
        </NavLink>
        <NavLink href="/insights" icon={NAV_ICONS.insights}>
          Insights
        </NavLink>
        <NavLink href="/calendar" icon={NAV_ICONS.calendar}>
          Calendar
        </NavLink>
        <NavLink href="/history" icon={NAV_ICONS.history}>
          History
        </NavLink>
        <NavLink href="/revision-map" icon={NAV_ICONS.revisionMap}>
          Revision map
        </NavLink>
      </NavSection>

      <NavSection label="Config">
        <NavLink href="/settings" icon={NAV_ICONS.settings}>
          Settings
        </NavLink>
      </NavSection>

      <div className="mt-auto pt-4">
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-xl px-3 py-2 text-left text-xs text-muted transition hover:bg-white/5 hover:text-zinc-200"
          >
            Sign out
          </button>
        </form>
      </div>
    </>
  );

  return <DashboardShell sidebar={sidebar}>{children}</DashboardShell>;
}

function NavSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-col gap-0.5">
      <div className="px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-wider text-muted/80">
        {label}
      </div>
      {children}
    </div>
  );
}
