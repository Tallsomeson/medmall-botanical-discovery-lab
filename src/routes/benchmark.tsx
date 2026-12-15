import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { PageIntro, meta } from "@/components/PageIntro";
import { medmallApi } from "@/lib/medmall-api";

export const Route = createFileRoute("/benchmark")({
  head: () => meta("Benchmark: Prove It — Medmall", "View measured MedHop benchmark results and run status."),
  component: Benchmark,
});

function Benchmark() {
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ["benchmark-report"],
    queryFn: ({ signal }) => medmallApi.benchmark(AbortSignal.any([signal, AbortSignal.timeout(8000)])),
    retry: false,
    refetchInterval: 15000,
  });
  const report = data?.report;

  return (
    <>
      <PageIntro eyebrow="MedHop development split" title="Public Benchmark Results">
        Compare vector RAG and HydraDB using the same documents and answer model.
      </PageIntro>

      <section className="rounded-2xl border border-border bg-card p-5 md:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{report ? "Latest completed run" : "Benchmark status"}</h2>
          <button type="button" onClick={() => void refetch()} disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {isPending && <p role="status" className="text-muted-foreground">Checking for benchmark results…</p>}
        {isError && <p role="status" className="text-accent">Could not read benchmark status from FastAPI at localhost:8000.{report ? " Showing the last loaded report." : ""}</p>}
        {data && !report && (
          <div role="status" className="space-y-3 text-sm">
            <p className="font-medium">No completed benchmark report</p>
            {data.blockers.length > 0 ? (
              <ul className="list-disc space-y-2 pl-5 text-accent">
                {data.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
              </ul>
            ) : <p className="text-muted-foreground">The local prerequisites passed. The results will appear after the evaluation finishes.</p>}
            <p className="text-muted-foreground">Run <code className="font-mono text-secondary">make eval</code> from the repository root when ready.</p>
          </div>
        )}

        {report && (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {report.split} · {report.evaluated} of {report.size} questions · {report.model}
              {report.smoke_run && " · Smoke run"}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    {["System", "Accuracy", "Query latency", "Index time", "API cost / question"].map((label) =>
                      <th key={label} scope="col" className="p-3 font-medium">{label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {(["vector", "graph"] as const).map((system) => {
                    const metrics = report.summary[system];
                    return (
                      <tr key={system} className="border-b border-border last:border-0">
                        <th scope="row" className="p-3 font-medium">{system === "vector" ? "Vector RAG" : "HydraDB graph"}</th>
                        <td className="p-3 font-mono">{metrics.accuracy_pct.toFixed(1)}%</td>
                        <td className="p-3 font-mono">{metrics.mean_query_ms.toFixed(1)} ms</td>
                        <td className="p-3 font-mono">{metrics.mean_index_ms.toFixed(1)} ms</td>
                        <td className="p-3 font-mono">${metrics.mean_api_usd.toFixed(6)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}
