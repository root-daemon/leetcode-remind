"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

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

  return (
    <div className="min-h-screen md:flex">
      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between border-b border-border bg-bg/90 backdrop-blur px-4 py-3">
        <div className="text-sm font-semibold tracking-tight">DSA Tracker</div>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="p-1.5 rounded-md text-zinc-300 hover:bg-white/5 hover:text-zinc-100"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      </header>

      {open && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-border bg-panel p-4 flex flex-col gap-1 transform transition-transform md:translate-x-0 md:static md:w-56 md:shrink-0 md:bg-panel/40 md:z-auto ${
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <button
          onClick={() => setOpen(false)}
          className="md:hidden self-end -mt-1 -mr-1 p-1.5 rounded-md text-muted hover:text-zinc-200"
          aria-label="Close menu"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        {sidebar}
      </aside>

      <main className="flex-1 min-w-0 p-4 pb-24 sm:p-6 sm:pb-24 md:p-8 overflow-y-auto">
        {children}
      </main>
      <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-4 rounded-2xl border border-border bg-panel/95 p-1.5 shadow-2xl backdrop-blur md:hidden">
        {[
          ["/today", "Today", "●"],
          ["/roadmap", "Road", "⌁"],
          ["/library", "Library", "▦"],
          ["/progress", "Progress", "↗"],
        ].map(([href, label, icon]) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} href={href} className={`flex flex-col items-center rounded-xl px-2 py-2 text-[10px] ${active ? "bg-emerald-400/10 text-emerald-300" : "text-muted"}`}><span className="text-base leading-none">{icon}</span><span className="mt-1">{label}</span></Link>;
        })}
      </nav>
    </div>
  );
}
