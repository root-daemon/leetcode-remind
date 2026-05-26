"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={`relative px-3 py-2 rounded-md text-sm transition flex items-center gap-2 ${
        isActive
          ? "bg-white/[0.06] text-white"
          : "text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-100"
      }`}
    >
      <span
        className={`h-1 w-1 rounded-full transition ${
          isActive ? "bg-accent" : "bg-transparent"
        }`}
      />
      <span>{children}</span>
    </Link>
  );
}
