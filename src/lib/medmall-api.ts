import { z } from "zod";

const BASE_URL = "http://localhost:8000";
const kind = z.enum(["document", "plant", "compound", "target"]);
const node = z.object({
  id: z.string(),
  label: z.string(),
  type: kind,
  color: z.string().optional(),
  properties: z.record(z.string(), z.unknown()).default({}),
});
const graph = z.object({
  nodes: z.array(node),
  edges: z.array(z.object({ source: z.string(), target: z.string(), label: z.string().optional() })),
});
const search = z.object({
  path: z.array(z.object({ type: z.string(), name: z.string() })).nullish(),
  confidence_score: z.number().min(0).max(1).nullish(),
  provenance_quote: z.string().nullish(),
  source: z.string().nullish(),
  smiles: z.string().nullish(),
  cid: z.union([z.string(), z.number()]).nullish(),
});
const ingest = z.object({
  status: z.string(),
  document_id: z.string().optional(),
  entities: z.number().optional(),
  relations: z.number().optional(),
  nodes: z.array(node).optional(),
  edges: graph.shape.edges.optional(),
});

export type LiveGraph = z.infer<typeof graph>;
export type LiveSearch = z.infer<typeof search>;
export type IngestResult = z.infer<typeof ingest>;

const benchmarkMetrics = z.object({
  accuracy_pct: z.number(),
  mean_query_ms: z.number(),
  mean_index_ms: z.number(),
  mean_api_usd: z.number(),
});
const benchmark = z.object({
  report: z.object({
    split: z.string(),
    model: z.string(),
    evaluated: z.number(),
    size: z.number(),
    smoke_run: z.boolean(),
    summary: z.object({ vector: benchmarkMetrics, graph: benchmarkMetrics }),
  }).nullable(),
  blockers: z.array(z.string()),
});

async function request<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal, body?: object, apiKey?: string) {
  const response = await fetch(`${BASE_URL}/api/${path}`, {
    signal,
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey && { Authorization: `Bearer ${apiKey}` }) },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === "string" ? error.detail : `Request failed (HTTP ${response.status}).`);
  }
  return schema.parse(await response.json());
}

export const medmallApi = {
  benchmark: (signal: AbortSignal) => request("benchmark", benchmark, signal),
  graph: (signal: AbortSignal) => request("graph", graph, signal),
  ingest: (title: string, text_content: string, signal: AbortSignal, apiKey?: string,
    metadata = { year: 1895, region: "Kalahari" }) =>
    request("ingest", ingest, signal, { title, ...metadata, text_content }, apiKey),
  search: (prompt: string, signal: AbortSignal) => request("search", search, signal, { prompt }),
};
