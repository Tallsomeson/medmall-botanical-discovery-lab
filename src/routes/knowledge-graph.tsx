import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BadgeCheck, ExternalLink, FileText, FlaskConical, Leaf, MapPin, Network, ShieldCheck, Target, X } from "lucide-react";
import { PageIntro, meta } from "@/components/PageIntro";
import { DISCOVERY_PATHS, GRAPH_EDGES, GRAPH_NODES, type GraphKind, type GraphNode } from "@/lib/medmall-data";
import { medmallApi, type LiveGraph } from "@/lib/medmall-api";

export const Route = createFileRoute("/knowledge-graph")({
  head: () => meta("Knowledge Network — Medmall", "Explore an interactive network of historical documents, African plants, compounds, and medical targets."),
  component: KnowledgeNetwork,
});

type Filter = "all" | GraphKind;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All Nodes" },
  { id: "document", label: "Documents" },
  { id: "plant", label: "Plants" },
  { id: "compound", label: "Chemicals" },
  { id: "target", label: "Diseases" },
];
const COLORS: Record<GraphKind, string> = { document: "var(--accent)", plant: "var(--primary)", compound: "var(--secondary)", target: "var(--target)" };
const KIND_LABELS: Record<GraphKind, string> = { document: "Historical document", plant: "Botanical plant", compound: "Chemical compound", target: "Medical target" };
const KINDS = Object.keys(KIND_LABELS) as GraphKind[];

function layoutGraph(graph: LiveGraph): GraphNode[] {
  const rows = new Map<GraphKind, number>();
  return graph.nodes.map((node) => {
    const row = rows.get(node.type) ?? 0;
    rows.set(node.type, row + 1);
    return {
      id: node.id, label: node.label, kind: node.type, properties: node.properties,
      meta: KIND_LABELS[node.type], x: 120 + KINDS.indexOf(node.type) * 255, y: 110 + row * 150,
    };
  });
}

function KnowledgeNetwork() {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [liveGraph, setLiveGraph] = useState<LiveGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const nodes = liveGraph ? layoutGraph(liveGraph) : GRAPH_NODES;
  const edges = liveGraph?.edges.map((edge) => [edge.source, edge.target, edge.label] as const)
    ?? GRAPH_EDGES.map(([source, target]) => [source, target, undefined] as const);
  const canvasHeight = nodes.reduce((height, node) => Math.max(height, node.y + 110), 650);
  const selected = nodes.find((node) => node.id === selectedId);
  const hovered = nodes.find((node) => node.id === hoveredId);
  const visibleNodes = filter === "all" ? nodes : nodes.filter((node) => node.kind === filter);
  const visibleIds = new Set(visibleNodes.map((node) => node.id));
  const byId = new Map(nodes.map((node) => [node.id, node]));

  useEffect(() => {
    const controller = new AbortController();
    void medmallApi.graph(AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
      .then((graph) => { if (!controller.signal.aborted) setLiveGraph(graph); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) { if (event.key === "Escape") setSelectedId(null); }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <>
      <PageIntro eyebrow="Connected evidence explorer" title="Knowledge Network">
        Trace documents, plants, compounds, and targets. Hover for a quick preview; select a node to inspect its evidence and provenance.
      </PageIntro>

      <section className="relative overflow-hidden rounded-2xl border border-border bg-card/70">
        <div className="absolute left-4 right-4 top-4 z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-background/90 p-1 shadow-xl backdrop-blur">
            {FILTERS.map((item) => (
              <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-lg px-3 py-1.5 text-xs transition ${filter === item.id ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-primary/30 bg-background/90 px-3 py-1.5 font-mono text-[10px] text-primary md:flex"><Network className="h-3.5 w-3.5" /> {nodes.length} entities · {edges.length} relationships</div>
        </div>

        <p role="status" className="px-5 pt-20 text-xs text-muted-foreground md:pt-16">{loading ? "Loading live graph · Showing samples" : liveGraph ? "Live graph" : "Local API unavailable · Showing samples"}</p>
        <div className="relative max-h-[680px] overflow-auto">
          {!visibleNodes.length && <p className="p-8 text-center text-sm text-muted-foreground">No nodes to display.</p>}
          <svg viewBox={`0 0 1010 ${canvasHeight}`} className="w-full min-w-[850px]" role="img" aria-label="Interactive medicinal knowledge graph">
            <defs>
              <pattern id="network-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="var(--border)" strokeWidth=".6" opacity=".45" /></pattern>
            </defs>
            <rect width="1010" height={canvasHeight} fill="url(#network-grid)" />
            {edges.map(([fromId, toId, label]) => {
              const from = byId.get(fromId);
              const to = byId.get(toId);
              if (!from || !to || !visibleIds.has(fromId) || !visibleIds.has(toId)) return null;
              const active = !!selected && (selected.id === fromId || selected.id === toId || (!!selected.pathId && selected.pathId === from.pathId));
              const middle = (from.x + to.x) / 2;
              return <path key={`${fromId}-${toId}-${label ?? ""}`} d={`M${from.x},${from.y} C${middle},${from.y} ${middle},${to.y} ${to.x},${to.y}`} fill="none" stroke={active ? COLORS[from.kind] : "var(--border)"} strokeWidth={active ? 3 : 1.5} opacity={selected && !active ? 0.25 : 0.9} className="transition-all">{label && <title>{label}</title>}</path>;
            })}
            {visibleNodes.map((node) => {
              const active = selected?.id === node.id || (!!selected?.pathId && selected.pathId === node.pathId);
              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open ${node.label} details`}
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedId(node.id); }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.id)}
                  onBlur={() => setHoveredId(null)}
                  className="cursor-pointer outline-none"
                  opacity={selected && !active ? 0.35 : 1}
                >
                  <circle cx={node.x} cy={node.y} r="43" fill={COLORS[node.kind]} opacity={active ? 0.14 : 0.05} />
                  <circle cx={node.x} cy={node.y} r={active ? 33 : 29} fill="var(--card)" stroke={COLORS[node.kind]} strokeWidth={active ? 3 : 2} style={{ filter: `drop-shadow(0 0 9px ${COLORS[node.kind]})` }} className="transition-all" />
                  <NodeIcon node={node} />
                  <text x={node.x} y={node.y + 54} textAnchor="middle" fill="var(--foreground)" fontSize="13" fontWeight="500">{node.label.length > 27 ? `${node.label.slice(0, 25)}…` : node.label}</text>
                  <text x={node.x} y={node.y + 72} textAnchor="middle" fill={COLORS[node.kind]} fontSize="9" fontFamily="var(--font-mono)" letterSpacing="1">{node.kind.toUpperCase()}</text>
                </g>
              );
            })}
          </svg>

          {hovered && visibleIds.has(hovered.id) && (
            <div className="pointer-events-none absolute z-20 hidden w-64 rounded-xl border border-border bg-popover p-4 shadow-2xl sm:block" style={{ left: `${(hovered.x / 1010) * 100}%`, top: `${(hovered.y / canvasHeight) * 100}%`, transform: "translate(-50%, -100%)" }}>
              <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: COLORS[hovered.kind] }}>{KIND_LABELS[hovered.kind]}</p>
              <p className="mt-1 text-sm font-semibold">{hovered.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hovered.meta}</p>
              <p className="mt-3 text-[10px] text-muted-foreground">Click to open full details →</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-4">{(Object.keys(COLORS) as GraphKind[]).map((kind) => <span key={kind} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: COLORS[kind] }} />{KIND_LABELS[kind]}</span>)}</div>
          <span className="font-mono text-[10px]">Select a node · ESC to close</span>
        </div>
      </section>

      {selected && <DetailsDrawer node={selected} onClose={() => setSelectedId(null)} />}
    </>
  );
}

function NodeIcon({ node }: { node: GraphNode }) {
  const common = { x: node.x - 10, y: node.y - 14, width: 20, height: 28 };
  if (node.kind === "plant") return <path d={`M${node.x - 10} ${node.y + 10}C${node.x - 10} ${node.y - 10} ${node.x} ${node.y - 14} ${node.x + 12} ${node.y - 14}C${node.x + 12} ${node.y + 4} ${node.x + 2} ${node.y + 12} ${node.x - 10} ${node.y + 10}ZM${node.x - 10} ${node.y + 10}L${node.x + 4} ${node.y - 4}`} fill="none" stroke={COLORS.plant} strokeWidth="2" />;
  if (node.kind === "compound") return <g fill="none" stroke={COLORS.compound} strokeWidth="2"><path d={`M${node.x} ${node.y - 13}l12 7v14l-12 7-12-7V-6Z`} transform={`translate(0 ${node.y + 6})`} opacity="0" /><circle cx={node.x} cy={node.y - 8} r="5" /><circle cx={node.x - 10} cy={node.y + 8} r="5" /><circle cx={node.x + 10} cy={node.y + 8} r="5" /><path d={`M${node.x - 4} ${node.y - 4}l-4 7m14-7 4 7m-14 5h12`} /></g>;
  if (node.kind === "target") return <g fill="none" stroke={COLORS.target} strokeWidth="2"><circle cx={node.x} cy={node.y} r="12" /><circle cx={node.x} cy={node.y} r="5" /><path d={`M${node.x} ${node.y - 18}v6m0 24v6m-18-18h6m24 0h6`} /></g>;
  return <g {...common} fill="none" stroke={COLORS.document} strokeWidth="2"><path d={`M${node.x - 9} ${node.y - 13}h13l6 6v20h-19Z`} /><path d={`M${node.x + 4} ${node.y - 13}v6h6m-14 5h10m-10 5h10`} /></g>;
}

function DetailsDrawer({ node, onClose }: { node: GraphNode; onClose: () => void }) {
  const path = DISCOVERY_PATHS.find((item) => item.id === node.pathId);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`${node.label} details`}>
      <button aria-label="Close details" onClick={onClose} className="absolute inset-0 bg-background/75 backdrop-blur-sm" />
      <aside className="relative h-full w-full max-w-md overflow-y-auto border-l border-border bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><span className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: COLORS[node.kind] }}>{KIND_LABELS[node.kind]}</span><h2 className="mt-2 text-2xl font-semibold">{node.label}</h2><p className="mt-1 text-sm italic text-muted-foreground">{node.kind === "plant" && path ? path.plant : node.meta}</p></div>
          <button autoFocus onClick={onClose} aria-label="Close panel" className="rounded-lg border border-border p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>

        {path ? <div className="mt-7 space-y-5">
          {node.kind === "plant" && <>
            <DetailBlock title="Local synonyms" icon={Leaf}><div className="flex flex-wrap gap-2">{path.synonyms.map((name) => <span key={name} className="rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">{name}</span>)}</div></DetailBlock>
            <DetailBlock title="Botanical taxonomy" icon={BadgeCheck}><dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-muted-foreground">Family</dt><dd className="mt-1">{path.family}</dd></div><div><dt className="text-xs text-muted-foreground">Taxonomy ID</dt><dd className="mt-1 font-mono text-primary">{path.taxonomyId}</dd></div></dl></DetailBlock>
            <DetailBlock title="Extracted chemical compounds" icon={FlaskConical}><a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${path.cid}`} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg border border-secondary/25 bg-secondary/5 p-3 text-sm text-secondary transition hover:bg-secondary/10"><span>{path.compound}<span className="ml-2 font-mono text-[10px] opacity-70">CID {path.cid}</span></span><ExternalLink className="h-4 w-4" /></a></DetailBlock>
            <DetailBlock title="Verified Indigenous origin" icon={MapPin}><p className="text-sm leading-relaxed">{path.origin}</p><div className="mt-3 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs text-primary"><ShieldCheck className="h-5 w-5" /><span><strong className="block">Nagoya Protocol provenance</strong>Demonstration stamp · researcher verification required</span></div></DetailBlock>
          </>}
          {node.kind === "document" && <DetailBlock title="Archived source" icon={FileText}><blockquote className="border-l-2 border-accent pl-3 text-sm leading-relaxed">“{path.quote}”</blockquote><p className="mt-3 font-mono text-xs text-accent">{path.source}</p></DetailBlock>}
          {node.kind === "compound" && <DetailBlock title="Molecular identity" icon={FlaskConical}><dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-muted-foreground">Formula</dt><dd className="mt-1 font-mono text-secondary">{path.formula}</dd></div><div><dt className="text-xs text-muted-foreground">Weight</dt><dd className="mt-1 font-mono text-secondary">{path.weight}</dd></div></dl><a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${path.cid}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs text-secondary hover:underline">Open PubChem CID {path.cid}<ExternalLink className="h-3.5 w-3.5" /></a></DetailBlock>}
          {node.kind === "target" && <DetailBlock title="Pathway context" icon={Target}><p className="text-sm leading-relaxed">{path.targetDetail}</p><p className="mt-2 text-xs text-muted-foreground">Connected through {path.compound}, extracted from {path.latin}.</p></DetailBlock>}
          <div className="rounded-xl border border-border bg-background/40 p-4"><p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Connected medicinal path</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{path.document} <span className="text-foreground">→</span> {path.latin} <span className="text-foreground">→</span> {path.compound} <span className="text-foreground">→</span> {path.target}</p></div>
        </div> : <DetailBlock title="Node properties" icon={FileText}>
          <dl className="space-y-4 text-sm">
            {Object.entries(node.properties ?? {}).filter(([, value]) => value != null).map(([key, value]) =>
              <div key={key}><dt className="capitalize text-muted-foreground">{key.replaceAll("_", " ")}</dt>
                <dd className="break-all">{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd></div>
            )}
          </dl>
          {!Object.values(node.properties ?? {}).some((value) => value != null) && <p className="text-sm text-muted-foreground">No additional properties.</p>}
        </DetailBlock>}
      </aside>
    </div>
  );
}

function DetailBlock({ title, icon: Icon, children }: { title: string; icon: typeof Leaf; children: React.ReactNode }) {
  return <section><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-muted-foreground" />{title}</h3>{children}</section>;
}
