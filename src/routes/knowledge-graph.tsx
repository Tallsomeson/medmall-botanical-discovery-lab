import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PLANTS } from "@/lib/botany";
import { PageIntro, meta } from "@/components/PageIntro";

export const Route = createFileRoute("/knowledge-graph")({
  head: () => meta("Knowledge Graph — Medmall", "Explore links between plants, compounds and biological targets."),
  component: Graph,
});

type Node = { id: string; label: string; kind: "plant" | "compound" | "target"; x: number; y: number };

function Graph() {
  const [sel, setSel] = useState<string | null>(null);
  const { nodes, edges } = useMemo(() => {
    const nodes: Node[] = []; const edges: [string, string][] = [];
    const targets = [...new Set(PLANTS.flatMap((p) => p.compounds.map((c) => c.target)))];
    const comps = PLANTS.flatMap((p) => p.compounds);
    PLANTS.forEach((p, i) => nodes.push({ id: "p:" + p.id, label: p.common, kind: "plant", x: 110, y: 40 + i * (520 / PLANTS.length) }));
    comps.forEach((c, i) => nodes.push({ id: "c:" + c.name, label: c.name, kind: "compound", x: 450, y: 30 + i * (540 / comps.length) }));
    targets.forEach((t, i) => nodes.push({ id: "t:" + t, label: t, kind: "target", x: 790, y: 40 + i * (520 / targets.length) }));
    PLANTS.forEach((p) => p.compounds.forEach((c) => { edges.push(["p:" + p.id, "c:" + c.name]); edges.push(["c:" + c.name, "t:" + c.target]); }));
    return { nodes, edges };
  }, []);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const linked = new Set<string>();
  if (sel) {
    const walk = (id: string, dir: 0 | 1) => edges.forEach((e) => { if (e[dir] === id && !linked.has(e[1 - dir]!)) { linked.add(e[1 - dir]!); walk(e[1 - dir]!, dir); } });
    linked.add(sel); walk(sel, 0); walk(sel, 1);
  }
  const color = { plant: "var(--primary)", compound: "var(--secondary)", target: "var(--accent)" };
  const selNode = sel ? byId.get(sel) : undefined;

  return (
    <>
      <PageIntro eyebrow="Module 02" title="Knowledge Graph">Plants → active compounds → biological targets. Click any node to trace its lineage.</PageIntro>
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="overflow-x-auto rounded-xl border border-border bg-card p-2">
          <svg viewBox="-60 0 1040 580" className="min-w-[700px]">
            {edges.map(([a, b], i) => {
              const A = byId.get(a), B = byId.get(b); if (!A || !B) return null;
              const on = sel && linked.has(a) && linked.has(b);
              return <path key={i} d={`M${A.x},${A.y} C${(A.x + B.x) / 2},${A.y} ${(A.x + B.x) / 2},${B.y} ${B.x},${B.y}`} fill="none"
                stroke={on ? "var(--secondary)" : "var(--border)"} strokeWidth={on ? 2 : 1} opacity={sel && !on ? 0.3 : 1} />;
            })}
            {nodes.map((n) => {
              const dim = sel && !linked.has(n.id);
              return (
                <g key={n.id} role="button" tabIndex={0} aria-label={n.label} onClick={() => setSel(sel === n.id ? null : n.id)}
                  onKeyDown={(e) => e.key === "Enter" && setSel(sel === n.id ? null : n.id)} className="cursor-pointer" opacity={dim ? 0.25 : 1}>
                  <circle cx={n.x} cy={n.y} r={sel === n.id ? 9 : 6} fill={color[n.kind]} style={{ filter: `drop-shadow(0 0 6px ${color[n.kind]})` }} />
                  <text x={n.kind === "plant" ? n.x - 14 : n.x + 14} y={n.y + 4} textAnchor={n.kind === "plant" ? "end" : "start"} fontSize="12" fill="var(--foreground)">{n.label}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <aside className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 text-sm">
            <h2 className="mb-3 font-medium">Legend</h2>
            {(["plant", "compound", "target"] as const).map((k) => (
              <div key={k} className="mb-1.5 flex items-center gap-2 capitalize text-muted-foreground"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color[k] }} />{k}s</div>
            ))}
          </div>
          <div className="rounded-xl border border-border bg-card p-4 text-sm">
            <h2 className="mb-2 font-medium">Selection</h2>
            {selNode ? (
              <>
                <p className="font-mono text-secondary">{selNode.label}</p>
                <p className="mt-1 text-muted-foreground">{linked.size - 1} connected nodes</p>
                <button onClick={() => setSel(null)} className="mt-3 text-xs text-muted-foreground hover:text-foreground">Clear</button>
              </>
            ) : <p className="text-muted-foreground">Nothing selected.</p>}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <Stat n={PLANTS.length} l="plants" /><Stat n={nodes.filter((n) => n.kind === "compound").length} l="cmpds" /><Stat n={edges.length} l="edges" />
          </div>
        </aside>
      </div>
    </>
  );
}
function Stat({ n, l }: { n: number; l: string }) {
  return <div className="rounded-lg border border-border bg-card p-3"><div className="text-xl text-foreground">{n}</div><div className="text-[10px] uppercase text-muted-foreground">{l}</div></div>;
}
