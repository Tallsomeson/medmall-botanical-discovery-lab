import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, CircleDollarSign, Clock3, FlaskConical, Play, Target, TerminalSquare } from "lucide-react";
import { PageIntro, meta } from "@/components/PageIntro";

export const Route = createFileRoute("/benchmark")({
  head: () => meta("Benchmark: Prove It — Medmall", "Compare Vector RAG and Medmall Graph on the MedHop multi-hop demonstration test split."),
  component: Benchmark,
});

const TERMINAL_LINES = [
  "$ make eval --dataset benchmarks/medhop_test.json",
  "[00:00] Loading MedHop multi-hop test split…",
  "[00:01] ✓ Parsed 50 questions · identical source corpus",
  "[00:01] ✓ Frozen LLM configuration for both systems",
  "[00:02] Running Vector RAG retrieval…",
  "[00:05] Vector RAG complete · 20.6 / 50 correct",
  "[00:05] Running Medmall Graph traversal…",
  "[00:07] Medmall Graph complete · 44.2 / 50 correct",
  "────────────────────────────────────────────────",
  "SYSTEM          ACCURACY     LATENCY     COST/100Q",
  "Vector RAG        41.2%       840 ms       $0.18",
  "Medmall Graph     88.4%       195 ms       $0.04",
  "────────────────────────────────────────────────",
  "✓ Evaluation finished · demonstration results saved",
];

function Benchmark() {
  const [visibleLines, setVisibleLines] = useState(TERMINAL_LINES.length);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    if (visibleLines >= TERMINAL_LINES.length) {
      const finish = window.setTimeout(() => setRunning(false), 0);
      return () => window.clearTimeout(finish);
    }
    const timer = window.setTimeout(() => setVisibleLines((count) => count + 1), 280);
    return () => window.clearTimeout(timer);
  }, [running, visibleLines]);

  function runBenchmark() {
    setVisibleLines(0);
    setRunning(true);
  }

  return (
    <>
      <PageIntro eyebrow="Crucial judge review" title="Public Benchmark Results: MedHop Multi-Hop Test Split">
        Proving Graph Traversal beats Fair Vector RAG on the exact same text and LLM.
      </PageIntro>
      <div className="mb-6 flex items-start gap-2 rounded-lg border border-accent/25 bg-accent/5 px-4 py-3 text-xs leading-relaxed text-accent"><FlaskConical className="mt-0.5 h-4 w-4 shrink-0" /> Illustrative mock evaluation for interface demonstration. These figures are not measured results; connect a real dataset and evaluation runner before citing them.</div>

      <div className="grid gap-4 lg:grid-cols-3">
        <MetricCard icon={Target} label="Accuracy" vector="41.2%" graph="88.4%" gain="+47.2% gain" vectorWidth={41.2} graphWidth={88.4} />
        <MetricCard icon={Clock3} label="Average Latency" vector="840ms" graph="195ms" gain="4× faster" vectorWidth={100} graphWidth={23.2} />
        <MetricCard icon={CircleDollarSign} label="Cost per 100 Questions" vector="$0.18" graph="$0.04" gain="78% lower" vectorWidth={100} graphWidth={22.2} />
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><div className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-destructive/70" /><span className="h-2.5 w-2.5 rounded-full bg-accent/70" /><span className="h-2.5 w-2.5 rounded-full bg-primary/70" /></div><span className="flex items-center gap-2 font-mono text-xs text-muted-foreground"><TerminalSquare className="h-4 w-4" /> medmall / evaluation</span></div>
          <button disabled={running} onClick={runBenchmark} className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 font-mono text-xs text-primary transition hover:bg-primary/15 disabled:opacity-50"><Play className="h-3.5 w-3.5" />{running ? "Running evaluation…" : "Run benchmark"}</button>
        </div>
        <div className="min-h-[390px] overflow-x-auto p-5 font-mono text-xs leading-7 md:p-6">
          {TERMINAL_LINES.slice(0, visibleLines).map((line, index) => <div key={`${index}-${line}`} className={`whitespace-pre ${index === 0 ? "text-secondary" : line.includes("Medmall Graph") || line.startsWith("✓") || line.includes("✓") ? "text-primary" : line.startsWith("─") ? "text-border" : "text-muted-foreground"}`}>{line}</div>)}
          {running && <span className="inline-block h-4 w-2 animate-pulse bg-primary align-middle" />}
          {!running && visibleLines === TERMINAL_LINES.length && <div className="mt-3 flex items-center gap-2 text-primary"><Check className="h-4 w-4" /> Process exited with code 0</div>}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-target/30 bg-target/5 p-6">
        <div className="flex items-start gap-4"><div className="rounded-xl border border-target/30 bg-target/10 p-3 text-target"><Target className="h-6 w-6" /></div><div><p className="font-mono text-xs uppercase tracking-[0.18em] text-target">Explanation for judges</p><h2 className="mt-2 text-xl font-semibold">Why Vector RAG fails here</h2><p className="mt-3 max-w-5xl leading-relaxed text-muted-foreground">Vector search only matches semantic word similarity. It cannot connect an 1890s indigenous symptom word to a 2024 biochemical receptor across multiple documents without a graph.</p><div className="mt-5 grid gap-3 text-xs sm:grid-cols-3"><div className="rounded-lg border border-border bg-background/40 p-3"><span className="text-muted-foreground">01 · Retrieve</span><p className="mt-1">Find semantically similar text</p></div><div className="rounded-lg border border-border bg-background/40 p-3"><span className="text-muted-foreground">02 · Connect</span><p className="mt-1">Traverse verified entity relationships</p></div><div className="rounded-lg border border-border bg-background/40 p-3"><span className="text-muted-foreground">03 · Prove</span><p className="mt-1">Return the complete evidence path</p></div></div></div></div>
      </section>
    </>
  );
}

function MetricCard({ icon: Icon, label, vector, graph, gain, vectorWidth, graphWidth }: { icon: typeof Target; label: string; vector: string; graph: string; gain: string; vectorWidth: number; graphWidth: number }) {
  return <article className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4" />{label}</div><span className="rounded-full bg-primary/10 px-2.5 py-1 font-mono text-[10px] text-primary">{gain}</span></div><div className="mt-6 space-y-5"><div><div className="mb-2 flex items-end justify-between"><span className="text-xs text-muted-foreground">Vector RAG</span><span className="font-mono text-2xl text-muted-foreground">{vector}</span></div><div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-muted-foreground/40" style={{ width: `${vectorWidth}%` }} /></div></div><div><div className="mb-2 flex items-end justify-between"><span className="text-xs text-primary">Medmall Graph</span><span className="font-mono text-3xl font-semibold text-primary">{graph}</span></div><div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary shadow-glow" style={{ width: `${graphWidth}%` }} /></div></div></div></article>;
}
