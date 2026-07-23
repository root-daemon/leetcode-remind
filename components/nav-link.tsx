"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function NavLink({
  href,
  children,
  icon: Icon,
  onNavigate,
}: {
  href: string;
  children: React.ReactNode;
  icon?: LucideIcon;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
        isActive
          ? "bg-accent/10 text-zinc-50"
          : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
      )}
    >
      {isActive ? (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-xl bg-accent/10 ring-1 ring-accent/25"
          transition={{ type: "spring", bounce: 0.18, duration: 0.45 }}
        />
      ) : null}
      {Icon ? (
        <Icon
          className={cn(
            "relative z-10 h-4 w-4 shrink-0",
            isActive ? "text-accent" : "text-muted",
          )}
        />
      ) : (
        <span
          className={cn(
            "relative z-10 h-1.5 w-1.5 rounded-full",
            isActive ? "bg-accent shadow-[0_0_8px_rgba(45,212,191,0.8)]" : "bg-transparent",
          )}
        />
      )}
      <span className="relative z-10">{children}</span>
    </Link>
  );
}
