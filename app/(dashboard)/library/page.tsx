import Link from "next/link";

const destinations = [
  { href: "/problems", title: "All problems", detail: "Search, filter, update attempts, and write notes.", icon: "⌘" },
  { href: "/topics", title: "Topics", detail: "Browse progress and patterns topic by topic.", icon: "◫" },
] as const;

export default function LibraryPage() {
  return <div className="max-w-4xl"><div className="text-xs uppercase tracking-[.18em] text-emerald-300">Library</div><h1 className="mt-1 text-2xl font-semibold">Find anything</h1><p className="mt-1 text-sm text-muted">Today holds the work you need now. The full collection lives here.</p><div className="mt-6 grid gap-4 sm:grid-cols-2">{destinations.map((item)=><Link key={item.href} href={item.href} className="group rounded-2xl border border-border bg-panel p-5 transition hover:-translate-y-0.5 hover:border-zinc-600"><div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">{item.icon}</div><h2 className="mt-4 font-medium group-hover:text-white">{item.title} →</h2><p className="mt-1 text-sm text-muted">{item.detail}</p></Link>)}</div></div>;
}
