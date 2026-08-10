"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  BrainCircuit,
  BookOpen,
  CalendarDays,
  ChartColumn,
  Compass,
  History,
  LayoutDashboard,
  Library,
  Map,
  Menu,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { GradientText } from "@/components/ui/react-bits";

const MOBILE_TABS = [
  { href: "/today", label: "Today", icon: Sparkles },
  { href: "/revision", label: "Revision", icon: BookOpen },
  { href: "/problems", label: "Problems", icon: Library },
] as const;

export function DashboardShell({
  sidebar,
  children,
}: {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const moreActive =
    !MOBILE_TABS.some(
      (t) => pathname === t.href || pathname.startsWith(`${t.href}/`),
    );

  return (
    <div className="min-h-screen md:flex">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border/80 bg-bg/80 px-4 py-3 backdrop-blur-xl md:hidden">
        <div className="text-sm font-semibold tracking-tight">
          <GradientText>DSA Tracker</GradientText>
        </div>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-1.5 text-zinc-300 transition hover:bg-white/5 hover:text-zinc-100"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      <AnimatePresence>
        {open ? (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
        ) : null}
      </AnimatePresence>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-1 border-r border-border bg-panel p-4 transition-transform duration-300 md:static md:z-auto md:w-60 md:shrink-0 md:translate-x-0 md:bg-panel/50",
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <button
          onClick={() => setOpen(false)}
          className="-mr-1 -mt-1 self-end rounded-lg p-1.5 text-muted hover:text-zinc-200 md:hidden"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
        {sidebar}
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-4 pb-28 sm:p-6 md:p-8 md:pb-8">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>

      <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-4 gap-1 rounded-2xl border border-border bg-panel/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur-xl md:hidden">
        {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative flex flex-col items-center rounded-xl px-2 py-2 text-[10px] transition",
                active ? "text-accent" : "text-muted",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="mobile-tab"
                  className="absolute inset-0 rounded-xl bg-accent/10"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10 mt-1">{label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "relative flex flex-col items-center rounded-xl px-2 py-2 text-[10px] transition",
            moreActive ? "text-accent" : "text-muted",
          )}
        >
          {moreActive ? (
            <span className="absolute inset-0 rounded-xl bg-accent/10" />
          ) : null}
          <Menu className="relative z-10 h-4 w-4" />
          <span className="relative z-10 mt-1">More</span>
        </button>
      </nav>
    </div>
  );
}

export const NAV_ICONS = {
  today: Sparkles,
  roadmap: Map,
  revision: BookOpen,
  patterns: BrainCircuit,
  problems: Library,
  topics: Compass,
  coverage: ChartColumn,
  overview: LayoutDashboard,
  insights: ChartColumn,
  calendar: CalendarDays,
  history: History,
  revisionMap: Map,
  settings: Settings,
} as const;
