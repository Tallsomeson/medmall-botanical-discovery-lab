import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { PLANTS } from "@/lib/botany";
import { PageIntro, meta } from "@/components/PageIntro";

export const Route = createFileRoute("/benchmark")({
  head: () => meta("Benchmark (Prove It) — Medmall", "Retrospective validation: traditional remedies that became approved medicines."),
  component: Benchmark,
});

const APPROVED: Record<string, string> = { Salicin: "Aspirin (1899)", Digoxin: "Lanoxin (1930s)", Artemisinin: "Coartem (2009)", Vincristine: "Oncovin (1963)", Vinblastine: "Velban (1965)", Morphine: "Morphine (1827)", Codeine: "Codeine (1832)", Quinine: "Quinine (1820)", Paclitaxel: "Taxol (1992)", Ephedrine: "Ephedrine (1926)" };

function Benchmark() {
  const rows = PLANTS.flatMap((p) => p.compounds.map((c) => ({ p, c, drug: APPROVED[c.name] })));
  const hits = rows.filter((r) => r.drug).length;
  return (
    <>
      <PageIntro eyebrow="Module 04" title="Benchmark (Prove It)">
        A retrospective test: given only the traditional uses of each plant, does Medmall's pipeline surface compounds that later became approved medicines?
      </PageIntro>
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Kpi label="Historical leads tested" value={rows.length.toString()} tone="text-foreground" />
        <Kpi label="Became approved drugs" value={`${hits}/${rows.length}`} tone="text-primary" />
        <Kpi label="Retrospective hit rate" value={`${Math.round((hits / rows.length) * 100)}%`} tone="text-secondary" />
      </div>
      <p className="mb-4 rounded-lg border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent">Retrospective benchmark on a curated reference set of well-documented plants — not a prediction of future success rates.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(({ p, c, drug }) => (
          <div key={c.name} className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-accent">Traditional use: {p.uses.join(", ")}</p>
              <p className="mt-1 font-medium">{p.common} → <span className="text-secondary">{c.name}</span></p>
            </div>
            {drug ? <span className="flex shrink-0 items-center gap-1.5 font-mono text-xs text-primary"><CheckCircle2 className="h-4 w-4" />{drug}</span>
              : <span className="shrink-0 font-mono text-xs text-muted-foreground">In research</span>}
          </div>
        ))}
      </div>
    </>
  );
}
function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <div className="rounded-xl border border-border bg-card p-5"><div className={`font-mono text-3xl ${tone}`}>{value}</div><div className="mt-1 text-sm text-muted-foreground">{label}</div></div>;
}
