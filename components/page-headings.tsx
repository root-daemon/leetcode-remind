"use client";

import { useEffect, useState } from "react";

export type Heading = { id: string; label: string };

export function PageHeadings({ items }: { items: Heading[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.id);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: [0, 1] },
    );
    items.forEach((it) => {
      const el = document.getElementById(it.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav
      aria-label="On this page"
      className="hidden lg:block sticky top-6 self-start text-xs min-w-0"
    >
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted/70 mb-2 px-2">
        On this page
      </div>
      <ul className="space-y-0.5">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={`block px-2 py-1 rounded-md border-l-2 truncate transition ${
                active === it.id
                  ? "text-zinc-100 border-accent bg-white/[0.04]"
                  : "text-muted hover:text-zinc-200 border-transparent"
              }`}
            >
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
