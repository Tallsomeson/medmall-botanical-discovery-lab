import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Search } from "lucide-react";
import { ALL_COMPOUNDS } from "@/lib/botany";
import { PageIntro, meta } from "@/components/PageIntro";

export const Route = createFileRoute("/drug-leads")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => meta("Drug Lead Search — Medmall", "Search botanical compounds by ailment, target or plant."),
  component: Leads,
});

function Leads() {
  const { q = "" } = Route.useSearch();
  const navigate = useNavigate({ from: "/drug-leads" });
  const term = q.trim().toLowerCase();
  const results = ALL_COMPOUNDS.filter((c) => !term || [c.name, c.target, c.activity, c.plant.common, c.plant.latin, ...c.plant.uses].some((s) => s.toLowerCase().includes(term)))
    .sort((a, b) => b.score - a.score);
  const quick = ["fever", "pain", "tumor", "malaria", "inflammation", "heart"];

  return (
    <>
      <PageIntro eyebrow="Module 03" title="Drug Lead Search">Query by ailment, biological target, compound or plant. Leads are ranked by evidence confidence.</PageIntro>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input aria-label="Search drug leads" value={q} onChange={(e) => navigate({ search: e.target.value ? { q: e.target.value } : {}, replace: true })}
          placeholder="e.g. malaria, tubulin, willow…" className="w-full rounded-xl border border-input bg-card py-3 pl-11 pr-4 outline-hidden focus:border-secondary/60 focus:shadow-glow-cyan" />
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        {quick.map((t) => <button key={t} onClick={() => navigate({ search: { q: t } })} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-secondary/50 hover:text-secondary">{t}</button>)}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-border text-left font-mono text-xs uppercase text-muted-foreground">
            <tr><th className="p-4">Compound</th><th className="p-4">Source plant</th><th className="p-4">Target</th><th className="p-4">Activity</th><th className="p-4">Confidence</th></tr>
          </thead>
          <tbody>
            {results.map((c) => (
              <tr key={c.name} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="p-4"><div className="font-medium text-secondary">{c.name}</div><div className="font-mono text-xs text-muted-foreground">{c.formula}</div></td>
                <td className="p-4"><div>{c.plant.common}</div><div className="text-xs italic text-muted-foreground">{c.plant.latin}</div></td>
                <td className="p-4 font-mono text-xs">{c.target}</td>
                <td className="p-4">{c.activity}</td>
                <td className="p-4"><div className="flex items-center gap-2"><div className="h-1.5 w-20 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${c.score * 100}%` }} /></div><span className="font-mono text-xs">{c.score.toFixed(2)}</span></div></td>
              </tr>
            ))}
            {results.length === 0 && <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">No leads match "{q}".</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
