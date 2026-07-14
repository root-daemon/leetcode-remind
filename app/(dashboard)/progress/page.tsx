import Link from "next/link";

const destinations = [
  { href: "/overview", title: "Overview", detail: "Coverage, topic progress, and next-up queues." },
  { href: "/insights", title: "Insights", detail: "Charts across time, difficulty, and topic status." },
  { href: "/calendar", title: "Activity calendar", detail: "Current streak, personal best, and active days." },
] as const;

export default function ProgressPage() {
  return <div className="max-w-5xl"><div className="text-xs uppercase tracking-[.18em] text-emerald-300">Progress</div><h1 className="mt-1 text-2xl font-semibold">See how far you’ve come</h1><p className="mt-1 text-sm text-muted">Daily execution stays on Today; deeper analysis lives here.</p><div className="mt-6 grid gap-4 md:grid-cols-3">{destinations.map((item)=><Link key={item.href} href={item.href} className="rounded-2xl border border-border bg-panel p-5 transition hover:border-zinc-600"><div className="text-2xl text-emerald-300">↗</div><h2 className="mt-4 font-medium">{item.title}</h2><p className="mt-1 text-sm text-muted">{item.detail}</p></Link>)}</div><div className="mt-6 text-xs text-muted">Notification delivery history is available in <Link href="/history" className="text-sky-300 hover:underline">email history</Link>.</div></div>;
}
