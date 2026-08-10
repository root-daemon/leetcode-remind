"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  Lightbulb,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { DifficultyChip, StatusChip } from "@/components/chips";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { leetcodeUrl } from "@/lib/leetcode/url";
import {
  filterPatternSections,
  type PatternGroup,
  type PatternLibraryData,
  type PatternProblem,
  type PatternSection,
  type PatternTier,
} from "@/lib/problems/pattern-library";
import { cn } from "@/lib/utils";

const TIERS: PatternTier[] = ["Foundation", "Core techniques", "Advanced"];

export function PatternLibrary({ data }: { data: PatternLibraryData }) {
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [status, setStatus] = useState("");
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    () => new Set(data.sections.map((section) => section.category.id)),
  );
  const [openPatterns, setOpenPatterns] = useState<Set<string>>(() => {
    const first = data.sections[0]?.patterns[0]?.id;
    return new Set(first ? [first] : []);
  });

  const filtered = useMemo(
    () => filterPatternSections(data.sections, { query, difficulty, status }),
    [data.sections, difficulty, query, status],
  );
  const visibleCount = filtered.reduce((sum, section) => sum + section.total, 0);
  const filtersActive = Boolean(query || difficulty || status);

  function toggleCategory(id: string) {
    setOpenCategories((current) => toggleSet(current, id));
  }

  function togglePattern(id: string) {
    setOpenPatterns((current) => toggleSet(current, id));
  }

  function jumpTo(section: PatternSection) {
    setOpenCategories((current) => new Set(current).add(section.category.id));
    const firstPattern = section.patterns[0]?.id;
    if (firstPattern) setOpenPatterns((current) => new Set(current).add(firstPattern));
    requestAnimationFrame(() => {
      document
        .getElementById(categoryDomId(section.category.id))
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function clearFilters() {
    setQuery("");
    setDifficulty("");
    setStatus("");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Solved-problem atlas"
        title="Pattern Library"
        description="Recognize the shape, recall the template, then reconnect it to problems you have already solved."
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-accent/20 bg-accent/5 px-3 py-2 text-xs text-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Python quick-reference
          </div>
        }
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Pattern library summary">
        <SummaryStat label="Covered problems" value={data.total} tone="text-accent" />
        <SummaryStat label="Recognized patterns" value={data.patternCount} tone="text-info" />
        <SummaryStat label="Done" value={data.done} tone="text-zinc-100" />
        <SummaryStat label="Revisit" value={data.revisit} tone="text-amber-300" />
      </section>

      <PatternMap sections={data.sections} onSelect={jumpTo} />

      <Panel className="sticky top-16 z-30 p-3 shadow-xl shadow-bg/50 md:top-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search pattern library</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search patterns, problems, notes…"
              className="w-full rounded-xl border border-border bg-bg py-2.5 pl-9 pr-9 text-sm outline-none transition placeholder:text-muted/65 focus:border-accent/50 focus:ring-2 focus:ring-accent/10"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition hover:bg-white/5 hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </label>
          <FilterSelect
            label="Difficulty"
            value={difficulty}
            onChange={setDifficulty}
            options={["Easy", "Medium", "Hard"]}
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={["Done", "Revisit"]}
          />
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl border border-border px-3 py-2 text-xs text-muted transition hover:border-accent/30 hover:text-zinc-100"
            >
              Clear
            </button>
          ) : null}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 px-1 text-[11px] text-muted">
          <span>{visibleCount} of {data.total} covered problems shown</span>
          <span>{filtered.length} sections</span>
        </div>
      </Panel>

      {filtered.length === 0 ? (
        <NoMatches onClear={clearFilters} />
      ) : (
        <div className="space-y-4">
          {filtered.map((section) => (
            <CategorySection
              key={section.category.id}
              section={section}
              open={openCategories.has(section.category.id) || filtersActive}
              openPatterns={openPatterns}
              forcePatternOpen={Boolean(query)}
              onToggleCategory={toggleCategory}
              onTogglePattern={togglePattern}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PatternMap({
  sections,
  onSelect,
}: {
  sections: PatternSection[];
  onSelect: (section: PatternSection) => void;
}) {
  const mapped = sections.filter((section) => section.category.id !== "other-patterns");
  if (mapped.length === 0) return null;

  return (
    <section
      className="overflow-hidden rounded-2xl border border-border bg-[#0d1524] p-4 shadow-[inset_0_0_60px_-24px_rgba(45,212,191,0.28)] sm:p-5"
      style={{
        backgroundImage: "radial-gradient(rgba(139,155,176,.14) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
      aria-labelledby="pattern-map-heading"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="pattern-map-heading" className="text-sm font-semibold text-zinc-100">
            Your solved-pattern map
          </h2>
          <p className="mt-1 text-xs text-muted">Choose a node to jump into its revision cards.</p>
        </div>
        <span className="rounded-full border border-border bg-bg/80 px-2.5 py-1 font-mono text-[10px] text-muted">
          {mapped.length} active categories
        </span>
      </div>

      <div className="space-y-5">
        {TIERS.map((tier) => {
          const tierSections = mapped.filter((section) => section.category.tier === tier);
          if (tierSections.length === 0) return null;
          return (
            <div key={tier} className="relative">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted/75">
                {tier}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {tierSections.map((section) => (
                  <button
                    key={section.category.id}
                    type="button"
                    onClick={() => onSelect(section)}
                    className="group rounded-xl border border-slate-600/70 bg-slate-800/90 p-3 text-left shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:border-accent/60 hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="block text-xs font-semibold leading-tight text-zinc-100 group-hover:text-white">
                      {section.category.title}
                    </span>
                    <span className="mt-2 block h-1 overflow-hidden rounded-full bg-black/35">
                      <span
                        className="block h-full rounded-full bg-gradient-to-r from-accent to-info"
                        style={{ width: `${Math.max(14, (section.done / section.total) * 100)}%` }}
                      />
                    </span>
                    <span className="mt-1.5 block font-mono text-[9px] text-slate-300">
                      {section.total} solved · {section.patterns.length} patterns
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CategorySection({
  section,
  open,
  openPatterns,
  forcePatternOpen,
  onToggleCategory,
  onTogglePattern,
}: {
  section: PatternSection;
  open: boolean;
  openPatterns: Set<string>;
  forcePatternOpen: boolean;
  onToggleCategory: (id: string) => void;
  onTogglePattern: (id: string) => void;
}) {
  const contentId = `${categoryDomId(section.category.id)}-content`;
  return (
    <section
      id={categoryDomId(section.category.id)}
      className="scroll-mt-36 overflow-hidden rounded-2xl border border-border bg-panel/60"
    >
      <button
        type="button"
        onClick={() => onToggleCategory(section.category.id)}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-white/[0.025] sm:p-5"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent/10 font-mono text-xs text-accent">
          {section.category.id === "other-patterns"
            ? "··"
            : String(section.category.order + 1).padStart(2, "0")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold tracking-tight text-zinc-100">
            {section.category.title}
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            {section.patterns.length} pattern{section.patterns.length === 1 ? "" : "s"} · {section.total} covered
          </span>
        </span>
        {section.revisit > 0 ? (
          <span className="hidden rounded-full border border-warn/25 bg-warn/10 px-2 py-1 text-[10px] text-amber-300 sm:inline-flex">
            {section.revisit} revisit
          </span>
        ) : null}
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted transition", open && "rotate-180")} />
      </button>

      {open ? (
        <div id={contentId} className="space-y-3 border-t border-border p-3 sm:p-4">
          {section.patterns.map((group) => (
            <PatternCard
              key={group.id}
              group={group}
              open={forcePatternOpen || openPatterns.has(group.id)}
              onToggle={() => onTogglePattern(group.id)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function PatternCard({ group, open, onToggle }: { group: PatternGroup; open: boolean; onToggle: () => void }) {
  const definition = group.definition;
  const contentId = `${patternDomId(group.id)}-content`;
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-bg/65">
      <button
        id={patternDomId(group.id)}
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex w-full items-start gap-3 p-4 text-left transition hover:bg-white/[0.025]"
      >
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-info/10 text-info">
          {definition ? <Lightbulb className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4 text-amber-300" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-zinc-100">{group.title}</span>
            {!definition ? (
              <span className="rounded-full border border-warn/20 bg-warn/10 px-2 py-0.5 text-[9px] uppercase tracking-wide text-amber-300">
                From tracker
              </span>
            ) : null}
          </span>
          <span className="mt-1 block text-xs text-muted">
            {group.problems.length} solved example{group.problems.length === 1 ? "" : "s"}
            {definition ? ` · ${definition.cues.slice(0, 2).join(" · ")}` : " · Review your notes and problem context"}
          </span>
        </span>
        <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-muted transition", open && "rotate-180")} />
      </button>

      {open ? (
        <div id={contentId} className="border-t border-border">
          {definition ? <CheatSheet group={group} /> : <UnknownPatternNote group={group} />}
          <ProblemList problems={group.problems} />
        </div>
      ) : null}
    </article>
  );
}

function CheatSheet({ group }: { group: PatternGroup }) {
  const definition = group.definition!;
  return (
    <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.9fr)] lg:p-5">
      <div className="space-y-4">
        <div>
          <SectionLabel icon={Lightbulb}>Recognition cues</SectionLabel>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {definition.cues.map((cue) => (
              <span key={cue} className="rounded-full border border-info/15 bg-info/5 px-2.5 py-1 text-[11px] text-sky-200/85">
                {cue}
              </span>
            ))}
          </div>
        </div>
        <div>
          <SectionLabel icon={Sparkles}>Core idea</SectionLabel>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{definition.intuition}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Time" value={definition.time} />
          <Metric label="Space" value={definition.space} />
        </div>
        <div>
          <SectionLabel icon={AlertTriangle}>Watch for</SectionLabel>
          <ul className="mt-2 space-y-1.5 text-xs leading-5 text-muted">
            {definition.pitfalls.map((pitfall) => (
              <li key={pitfall} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-warn" />
                {pitfall}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <CodeTemplate title={group.title} code={definition.template} />
    </div>
  );
}

function UnknownPatternNote({ group }: { group: PatternGroup }) {
  return (
    <div className="border-b border-border bg-warn/[0.035] p-4 text-sm leading-6 text-zinc-300">
      <div className="flex gap-3">
        <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-amber-300" />
        <p>
          This tracker label does not match a canonical cheat sheet yet. The problems remain grouped exactly as recorded; use their “Why it matters” and notes below as the revision source.
        </p>
      </div>
    </div>
  );
}

function CodeTemplate({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-[#08101c]">
      <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
          <Code2 className="h-3.5 w-3.5 text-accent" />
          Python template
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy ${title} Python template`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-[10px] text-muted transition hover:border-accent/30 hover:text-zinc-100"
        >
          {copied ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="max-h-[28rem] overflow-auto p-4 font-mono text-[11px] leading-5 text-sky-100 sm:text-xs">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ProblemList({ problems }: { problems: PatternProblem[] }) {
  return (
    <div className="border-t border-border">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h4 className="text-xs font-medium text-zinc-200">Your solved examples</h4>
        <span className="font-mono text-[10px] text-muted">{problems.length} rows</span>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-y border-border bg-white/[0.02] font-mono text-[10px] uppercase tracking-wide text-muted">
            <tr>
              <th className="w-14 px-4 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">Problem</th>
              <th className="w-28 px-3 py-2 font-medium">Difficulty</th>
              <th className="w-28 px-3 py-2 font-medium">Status</th>
              <th className="w-20 px-3 py-2 text-right font-medium">Tries</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {problems.map((problem) => (
              <ProblemTableRow key={problem.id} problem={problem} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-border md:hidden">
        {problems.map((problem) => (
          <ProblemMobileRow key={problem.id} problem={problem} />
        ))}
      </div>
    </div>
  );
}

function ProblemTableRow({ problem }: { problem: PatternProblem }) {
  const url = leetcodeUrl(problem.leetcodeSlug);
  return (
    <tr className={cn("align-top transition hover:bg-white/[0.02]", problem.status.toLowerCase() === "revisit" && "bg-warn/[0.025]")}>
      <td className="px-4 py-3 font-mono text-[10px] text-muted">{problem.problemNumber ?? "·"}</td>
      <td className="px-3 py-3">
        <ProblemTitle problem={problem} url={url} />
        <ProblemContext problem={problem} />
      </td>
      <td className="px-3 py-3"><DifficultyChip value={problem.difficulty} /></td>
      <td className="px-3 py-3"><StatusChip value={problem.status} /></td>
      <td className="px-3 py-3 text-right font-mono text-[11px] text-muted">{problem.tries}</td>
    </tr>
  );
}

function ProblemMobileRow({ problem }: { problem: PatternProblem }) {
  const url = leetcodeUrl(problem.leetcodeSlug);
  return (
    <article className={cn("p-4", problem.status.toLowerCase() === "revisit" && "bg-warn/[0.025]")}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 font-mono text-[10px] text-muted">{problem.problemNumber ?? "·"}</span>
        <div className="min-w-0 flex-1">
          <ProblemTitle problem={problem} url={url} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <DifficultyChip value={problem.difficulty} />
            <StatusChip value={problem.status} />
            <span className="text-[10px] text-muted">{problem.tries} tries</span>
          </div>
          <ProblemContext problem={problem} />
        </div>
      </div>
    </article>
  );
}

function ProblemTitle({ problem, url }: { problem: PatternProblem; url: string | null }) {
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-start gap-1.5 font-medium text-zinc-100 transition hover:text-info hover:underline"
    >
      <span>{problem.question}</span>
      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
    </a>
  ) : (
    <span className="font-medium text-zinc-100">{problem.question}</span>
  );
}

function ProblemContext({ problem }: { problem: PatternProblem }) {
  const hasContext = problem.whyItMatters || problem.notes;
  return (
    <div className="mt-1.5 space-y-1">
      <p className="text-[10px] text-muted">
        {problem.topic || "Uncategorized"}
        {problem.pattern ? ` · ${problem.pattern}` : ""}
        {problem.leetcodeId ? ` · LC #${problem.leetcodeId}` : ""}
      </p>
      {hasContext ? (
        <details className="group/context">
          <summary className="cursor-pointer list-none text-[10px] text-info/80 hover:text-info">
            <span className="group-open/context:hidden">Show tracker context</span>
            <span className="hidden group-open/context:inline">Hide tracker context</span>
          </summary>
          <div className="mt-2 space-y-2 rounded-lg border border-border bg-panel/60 p-2.5 text-[11px] leading-5 text-zinc-300">
            {problem.whyItMatters ? <p><span className="text-muted">Why it matters:</span> {problem.whyItMatters}</p> : null}
            {problem.notes ? <p><span className="text-muted">Notes:</span> {problem.notes}</p> : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <Panel className="p-4">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={cn("mt-1 text-2xl font-semibold tracking-tight", tone)}>{value}</div>
    </Panel>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label>
      <span className="sr-only">Filter by {label.toLowerCase()}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-zinc-200 outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/10 sm:w-36"
      >
        <option value="">All {label.toLowerCase()}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function SectionLabel({ icon: Icon, children }: { icon: typeof Lightbulb; children: React.ReactNode }) {
  return (
    <h4 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
      <Icon className="h-3.5 w-3.5 text-accent" />
      {children}
    </h4>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-panel/60 p-3">
      <div className="font-mono text-[9px] uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-xs font-medium text-zinc-200">{value}</div>
    </div>
  );
}

function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <Panel className="grid min-h-52 place-items-center p-6 text-center">
      <div>
        <Search className="mx-auto h-6 w-6 text-muted" />
        <h2 className="mt-3 text-sm font-medium text-zinc-100">No matching solved problems</h2>
        <p className="mt-1 text-xs text-muted">Try a broader phrase or clear the difficulty and status filters.</p>
        <button
          type="button"
          onClick={onClear}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-accent/25 bg-accent/10 px-3 py-2 text-xs text-accent transition hover:bg-accent/15"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Clear filters
        </button>
      </div>
    </Panel>
  );
}

function toggleSet(current: Set<string>, value: string): Set<string> {
  const next = new Set(current);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function categoryDomId(id: string) {
  return `pattern-category-${id.replace(/[^a-z0-9-]/gi, "-")}`;
}

function patternDomId(id: string) {
  return `pattern-card-${id.replace(/[^a-z0-9-]/gi, "-")}`;
}
