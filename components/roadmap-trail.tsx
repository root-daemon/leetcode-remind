"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DifficultyChip } from "@/components/chips";
import { StatusDropdown, type Status } from "@/components/status-dropdown";

type ProblemRow = {
  id: number;
  question: string;
  status: string;
  difficulty: string | null;
  pattern: string | null;
  leetcodeSlug: string | null;
};
type Section = {
  topic: string;
  total: number;
  done: number;
  covered: number;
  percentCovered: number;
  problems: ProblemRow[];
};

const NODES = [
  ["Arrays & Hashing", 440, 35], ["Two Pointers", 265, 155], ["Stack", 625, 155],
  ["Binary Search", 105, 275], ["Sliding Window", 390, 275], ["Linked List", 690, 275],
  ["Trees", 440, 405], ["Tries", 125, 535], ["Heap / Priority Queue", 355, 655],
  ["Backtracking", 720, 535], ["Intervals", 120, 790], ["Greedy", 330, 790],
  ["Graphs", 570, 655], ["1-D DP", 800, 655], ["Advanced Graphs", 500, 790],
  ["2-D DP", 685, 790], ["Bit Manipulation", 855, 790], ["Math & Geometry", 700, 915],
] as const;
const EDGES = [[0,1],[0,2],[1,3],[1,4],[1,5],[3,6],[4,6],[5,6],[6,7],[6,8],[6,9],[8,10],[8,11],[8,14],[9,12],[9,13],[12,14],[12,15],[13,15],[13,16],[15,17],[16,17]] as const;

function normalized(value: string) { return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim(); }
function matches(topic: string, label: string) {
  const a = normalized(topic); const b = normalized(label);
  const aliases: Record<string, string[]> = {
    "arrays and hashing": ["array", "arrays", "hashing"], "heap priority queue": ["heap", "priority queue"],
    "1 d dp": ["dynamic programming", "1d dynamic programming"], "2 d dp": ["2d dynamic programming"],
  };
  return a === b || (aliases[b] ?? []).some((alias) => a === alias || a.includes(alias));
}

export function RoadmapTrail({ sections }: { sections: Section[] }) {
  const mapped = useMemo(() => NODES.map(([label]) => sections.find((section) => matches(section.topic, label)) ?? null), [sections]);
  const recommended = mapped.findIndex((section) => section && section.percentCovered < 100);
  const [selected, setSelected] = useState<Section | null>(mapped[recommended] ?? sections[0] ?? null);
  const unmapped = sections.filter((section) => !NODES.some(([label]) => matches(section.topic, label)));
  const mapScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mapScrollRef.current;
    const svg = container?.querySelector("svg");
    if (!container || !svg || recommended < 0) return;

    const nodeCenter = (NODES[recommended][1] + 85) * (svg.clientWidth / 1040);
    container.scrollLeft = Math.max(0, nodeCenter - container.clientWidth / 2);
  }, [recommended]);

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><div className="text-xs uppercase tracking-[.18em] text-emerald-300">Adventure roadmap</div><h1 className="mt-1 text-2xl font-semibold">The algorithm trail</h1><p className="mt-1 text-sm text-muted">Follow the recommended path, or explore any topic freely.</p></div><div className="rounded-lg border border-border bg-panel px-3 py-2 text-xs text-muted">🐕 marks your current stop</div></header>

    <div ref={mapScrollRef} className="overflow-x-auto rounded-2xl border border-border bg-[#111416] p-3">
      <svg
        viewBox="0 0 1040 1010"
        width="1040"
        height="1010"
        className="h-auto w-full min-w-[760px] md:min-w-[900px]"
        role="img"
        aria-label="DSA topic dependency roadmap"
      >
        <defs><linearGradient id="trail" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#6ee7b7" stopOpacity=".9"/><stop offset="1" stopColor="#475569" stopOpacity=".45"/></linearGradient></defs>
        {EDGES.map(([from,to]) => { const a=NODES[from], b=NODES[to]; return <path key={`${from}-${to}`} d={`M ${a[1]+75} ${a[2]+64} C ${a[1]+75} ${(a[2]+b[2])/2}, ${b[1]+75} ${(a[2]+b[2])/2}, ${b[1]+75} ${b[2]}`} fill="none" stroke="url(#trail)" strokeWidth="4" strokeLinecap="round"/>; })}
        {NODES.map(([label,x,y], index) => { const section=mapped[index]; const active=index===recommended; const complete=(section?.percentCovered??0)>=100; return <foreignObject key={label} x={x} y={y} width="170" height="82"><button onClick={() => section && setSelected(section)} className={`h-16 w-[158px] rounded-xl border px-3 text-left shadow-xl transition hover:-translate-y-0.5 ${active ? "border-emerald-300 bg-emerald-500/20 ring-4 ring-emerald-400/10" : complete ? "border-amber-300/50 bg-amber-400/15" : section ? "border-slate-500 bg-slate-800" : "border-slate-700 bg-slate-900 opacity-45"}`}><span className="flex items-center justify-between gap-2 text-xs font-semibold text-white"><span>{label}</span>{active && <span>🐕</span>}</span><span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-black/30"><span className={`block h-full ${complete ? "bg-amber-300" : "bg-emerald-400"}`} style={{width:`${section?.percentCovered??0}%`}}/></span><span className="mt-1 block text-[10px] text-slate-300">{section ? `${section.covered}/${section.total} covered` : "Not in your sheet"}</span></button></foreignObject>; })}
      </svg>
    </div>

    <p className="-mt-3 text-center text-[11px] text-muted md:hidden">Swipe sideways to explore the full roadmap.</p>

    <div className="space-y-2 md:hidden">{mapped.map((section,index) => { if(!section) return null; const active=index===recommended; return <button key={section.topic} onClick={()=>setSelected(section)} className={`relative flex w-full items-center gap-3 rounded-xl border p-3 text-left ${active ? "border-emerald-400/50 bg-emerald-500/10" : "border-border bg-panel"}`}><span className="grid h-9 w-9 place-items-center rounded-full bg-bg text-sm">{active ? "🐕" : index+1}</span><span className="min-w-0 flex-1"><span className="block font-medium">{section.topic}</span><span className="text-xs text-muted">{section.covered}/{section.total} covered</span></span><span className="text-xs text-emerald-300">{section.percentCovered.toFixed(0)}%</span></button>; })}</div>

    {unmapped.length > 0 && <section className="rounded-xl border border-border bg-panel p-4"><h2 className="text-sm font-medium">Additional topics</h2><div className="mt-2 flex flex-wrap gap-2">{unmapped.map((section)=><button key={section.topic} onClick={()=>setSelected(section)} className="rounded-full border border-border px-3 py-1.5 text-xs text-muted hover:text-white">{section.topic} · {section.covered}/{section.total}</button>)}</div></section>}
    {selected && <TopicDrawer section={selected} />}
  </div>;
}

function TopicDrawer({ section }: { section: Section }) {
  const [rows, setRows] = useState(section.problems);
  return <section className="overflow-hidden rounded-2xl border border-border bg-panel"><header className="border-b border-border p-4 sm:p-5"><div className="flex items-end justify-between gap-4"><div><div className="text-xs uppercase tracking-wide text-emerald-300">Trail stop</div><h2 className="mt-1 text-lg font-semibold">{section.topic}</h2></div><span className="text-sm text-muted">{section.covered}/{section.total}</span></div></header><ul className="divide-y divide-border">{rows.map((problem)=><li key={problem.id} className="flex items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><a href={problem.leetcodeSlug ? `https://leetcode.com/problems/${problem.leetcodeSlug}/` : undefined} target="_blank" rel="noreferrer" className="truncate text-sm text-zinc-100 hover:text-sky-300">{problem.question}</a>{problem.pattern && <p className="truncate text-xs text-muted">{problem.pattern}</p>}</div><div className="hidden sm:block"><DifficultyChip value={problem.difficulty}/></div><StatusDropdown id={problem.id} value={problem.status as Status} size="xs" onUpdate={(status)=>setRows((current)=>current.map((row)=>row.id===problem.id ? {...row,status}:row))}/></li>)}</ul></section>;
}
