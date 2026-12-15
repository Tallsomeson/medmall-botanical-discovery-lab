import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { analyzeBotanicalExcerpt } from "@/lib/medmall-ai.functions";
import { AI_INPUT_LIMIT } from "@/lib/medmall-ai";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { BadgeCheck, Check, ChevronDown, CloudUpload, FileCheck2, FileText, LoaderCircle, ScanText } from "lucide-react";
import { toast } from "sonner";
import { PageIntro, meta } from "@/components/PageIntro";
import { medmallApi, type IngestResult } from "@/lib/medmall-api";

export const Route = createFileRoute("/document-scanner")({
  head: () => meta("Document Scanner — Medmall", "Upload historical botanical documents and review extracted plants, ailments, and compounds."),
  component: DocumentScanner,
});

const SAMPLE_NAME = "Kalahari_Expedition_1895_Notes.txt";
const REFERENCE_SAMPLES: Record<string, string> = {
  "Arabica coffee — caffeine.txt": "Illustrative reference sample. Coffea arabica contains the compound caffeine.",
  "Chili pepper — capsaicin.txt": "Illustrative reference sample. Capsicum annuum contains the compound capsaicin.",
  "Clove — eugenol.txt": "Illustrative reference sample. Syzygium aromaticum contains the compound eugenol.",
  "Bay leaf — linalool.txt": "Illustrative reference sample. Laurus nobilis contains the compound linalool.",
};
const SAMPLES: Record<string, string> = {
  [SAMPLE_NAME]: "Illustrative sample. Harpagoside from Harpagophytum procumbens is reported to inhibit COX-2.",
  "Namaqualand_Field_Records_1908.txt": "Illustrative sample. Hoodia gordonii contains the compound P57.",
  "Kalahari_Botanical_Notes_1911.txt": "Illustrative sample. Citrullus lanatus contains the compound citrulline.",
  ...REFERENCE_SAMPLES,
};
const PIPELINE = [
  "Prepare document text",
  "Extract entities and look up references",
  "Commit graph to HydraDB",
];
const INITIAL_ENTITIES = [
  { id: 1, plant: "Devil's Claw", latin: "Harpagophytum procumbens", use: "Rheumatism", compound: "Harpagoside", confidence: "High" },
  { id: 2, plant: "Kalahari Melon", latin: "Citrullus lanatus", use: "Dehydration", compound: "Citrulline", confidence: "High" },
  { id: 3, plant: "Hoodia", latin: "Hoodia gordonii", use: "Hunger", compound: "P57", confidence: "Review" },
  { id: 4, plant: "Sceletium", latin: "Sceletium tortuosum", use: "Not detected", compound: "Mesembrine", confidence: "Review" },
  { id: 5, plant: "Rooibos", latin: "Aspalathus linearis", use: "Not detected", compound: "Aspalathin", confidence: "High" },
  { id: 6, plant: "Bitter Aloe", latin: "Aloe ferox", use: "Wounds", compound: "Aloin", confidence: "Review" },
];
type EntityRow = Omit<(typeof INITIAL_ENTITIES)[number], "id"> & { id: number | string; checked: boolean; signed: boolean };
const freshRows = (): EntityRow[] => INITIAL_ENTITIES.map((entity) => ({ ...entity, checked: false, signed: false }));
const MAX_TEXT_LENGTH = 24000;

async function readDocument(file: File) {
  if (!file.name.toLowerCase().endsWith(".pdf")) return file.text();
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    let text = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("") + "\n";
      if (text.trim().length > MAX_TEXT_LENGTH) break;
    }
    return text;
  } finally {
    await task.destroy();
  }
}

function rowsFromResult(result: IngestResult): EntityRow[] {
  const nodes = result.nodes ?? [];
  const labels = new Map(nodes.map((node) => [node.id, node.label]));
  return nodes.filter((node) => node.type === "plant").map((plant) => ({
    id: plant.id, plant: plant.label, latin: "", use: "—",
    compound: (result.edges ?? []).filter((edge) => edge.source === plant.id && edge.label === "REPORTED_CONTAINS")
      .map((edge) => labels.get(edge.target)).filter(Boolean).join(", ") || "—",
    confidence: typeof plant.properties["gbif_match"] === "string" ? plant.properties["gbif_match"] : "—",
    checked: false, signed: false,
  }));
}

function DocumentScanner() {
  const inputRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  const [fileName, setFileName] = useState(SAMPLE_NAME);
  const [file, setFile] = useState<File>();
  const [apiKey, setApiKey] = useState("");
  const [excerpt, setExcerpt] = useState(SAMPLES[SAMPLE_NAME] ?? "");
  const analyze = useServerFn(analyzeBotanicalExcerpt);
  const hosted = useMutation({ mutationFn: analyze, retry: false });
  const [pipelineStep, setPipelineStep] = useState(0);
  const [status, setStatus] = useState<"sample" | "ready" | "processing" | "complete" | "fallback">("sample");
  const [message, setMessage] = useState("Showing sample entities.");
  const [liveResult, setLiveResult] = useState<IngestResult | null>(null);
  const [rows, setRows] = useState<EntityRow[]>(freshRows);
  const [dragging, setDragging] = useState(false);
  const processing = status === "processing";
  const checkedCount = rows.filter((row) => row.checked && !row.signed).length;
  const signedCount = rows.filter((row) => row.signed).length;

  useEffect(() => () => inFlight.current?.abort(), []);

  async function runPipeline(name: string, upload?: File) {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setFileName(name);
    setRows(freshRows());
    setLiveResult(null);
    setStatus("processing");
    setMessage("Preparing document text · Showing sample entities.");
    setPipelineStep(0);
    try {
      const text = (upload ? await readDocument(upload) : SAMPLES[name])?.trim();
      if (controller.signal.aborted) return;
      if (!text) throw new Error("No selectable text found. Use a text-based PDF or TXT file.");
      if (text.length > MAX_TEXT_LENGTH) throw new Error("The API accepts up to 24,000 characters per document.");
      setPipelineStep(1);
      setMessage("Waiting for FastAPI · Showing sample entities.");
      const metadata = !upload && Object.hasOwn(REFERENCE_SAMPLES, name)
        ? { year: 2026, region: "Reference sample" } : undefined;
      const result = await medmallApi.ingest(name, text, AbortSignal.any([controller.signal, AbortSignal.timeout(120000)]), apiKey.trim(), metadata);
      if (controller.signal.aborted) return;
      setRows(rowsFromResult(result));
      setLiveResult(result);
      setPipelineStep(PIPELINE.length);
      setStatus("complete");
      setMessage(result.status);
    } catch (error) {
      if (controller.signal.aborted) return;
      setStatus("fallback");
      setMessage(`${error instanceof Error ? error.message : "Ingest unavailable."} Showing sample entities.`);
    }
  }

  function loadFile(file?: File) {
    if (!file || hosted.isPending) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "txt") {
      toast.error("Choose a PDF or TXT document.");
      return;
    }
    if (file.size > 10_000_000) {
      toast.error("Keep demonstration uploads under 10 MB.");
      return;
    }
    inFlight.current?.abort();
    setFile(file);
    setFileName(file.name);
    hosted.reset();
    setRows(freshRows());
    setLiveResult(null);
    setPipelineStep(0);
    setStatus("ready");
    setMessage(`${file.name} is ready to ingest.`);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    loadFile(event.dataTransfer.files[0]);
  }

  function signOffSelected() {
    setRows((current) => current.map((row) => row.checked ? { ...row, checked: false, signed: true } : row));
    toast.success(`${checkedCount} ${checkedCount === 1 ? "entity" : "entities"} signed off for review.`);
  }

  return (
    <>
      <PageIntro eyebrow="Historical text ingestion" title="Document Scanner">
        Upload expedition journals, missionary records, or ethnobotany field notes for extraction and review.
      </PageIntro>
      <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-accent/25 bg-accent/5 px-4 py-2.5 text-xs text-accent"><ScanText className="h-4 w-4" />{message}</div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 md:p-6">
          <div className="mb-5 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><CloudUpload className="h-5 w-5 text-primary" /> Source document</h2><span className="font-mono text-[10px] text-muted-foreground">PDF / TXT · MAX 10 MB</span></div>
          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center transition ${dragging ? "border-primary bg-primary/10" : "border-border bg-background/40 hover:border-primary/40"}`}
          >
            <div className="mb-4 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-primary shadow-glow"><CloudUpload className="h-8 w-8" /></div>
            <h3 className="font-medium">Drop a historical document here</h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">Upload historical expedition journals, missionary records, or ethnobotany field notes in PDF or TXT.</p>
            <button onClick={() => inputRef.current?.click()} className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110">Browse files</button>
            <input ref={inputRef} type="file" accept=".pdf,.txt,application/pdf,text/plain" className="hidden" onChange={(event) => { loadFile(event.target.files?.[0]); event.target.value = ""; }} />
          </div>
          <label htmlFor="extraction-key" className="mt-5 block text-xs font-medium text-muted-foreground">OpenAI API key (optional)</label>
          <input id="extraction-key" type="password" autoComplete="off" spellCheck={false} maxLength={512}
            value={apiKey} onChange={(event) => setApiKey(event.target.value)}
            aria-describedby="extraction-key-help"
            className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent/60" />
          <p id="extraction-key-help" className="mt-2 text-xs text-muted-foreground">Leave blank to use the default extraction mode. When you supply a key, document text is sent to OpenAI and usage is billed to your account. Medmall does not save the key.</p>
          <label htmlFor="sample-document" className="mt-5 block text-xs font-medium text-muted-foreground">Or load a sample document</label>
          <div className="relative mt-2">
            <FileText className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
            <select id="sample-document" disabled={processing || hosted.isPending} value={file ? "" : fileName} onChange={(event) => { if (event.target.value) { setFile(undefined); setFileName(event.target.value); setExcerpt(SAMPLES[event.target.value] ?? ""); hosted.reset(); setStatus("sample"); setMessage("Showing sample entities. Choose hosted AI analysis or local Ingest."); setRows(freshRows()); setLiveResult(null); setPipelineStep(0); } }} className="w-full appearance-none rounded-lg border border-input bg-background py-3 pl-10 pr-10 text-sm outline-none focus:border-accent/60">
              <option value="" disabled>Choose an illustrative sample</option>
              {Object.keys(SAMPLES).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <label htmlFor="hosted-excerpt" className="mt-5 block text-xs font-medium text-muted-foreground">Botanical excerpt for hosted AI</label>
          <textarea id="hosted-excerpt" value={excerpt} disabled={hosted.isPending} maxLength={AI_INPUT_LIMIT} onChange={(event) => { setExcerpt(event.target.value); hosted.reset(); }} rows={5} className="mt-2 w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus:border-secondary/60" />
          <p className="mt-2 text-xs text-muted-foreground">{excerpt.length} / {AI_INPUT_LIMIT} characters · Anonymous hosted demo · No API key needed. One AI call per analysis; three per minute, best effort. No HydraDB write.</p>
          <p className="mt-2 text-xs text-muted-foreground">Clicking Analyze sends this excerpt to Lovable AI, GBIF and PubChem. Medmall does not save documents; AI request content may be retained in project AI logs. Use public, non-sensitive text only.</p>
          <button disabled={hosted.isPending || processing || !excerpt.trim()} onClick={() => hosted.mutate({ data: { text: excerpt } })} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground disabled:opacity-40">{hosted.isPending && <LoaderCircle className="h-4 w-4 animate-spin" />}{hosted.isPending ? "Analyzing with Lovable AI…" : "Analyze with Lovable AI"}</button>
          {file && <button disabled={hosted.isPending || processing} onClick={async () => { try { const text = await readDocument(file); if (text.length > AI_INPUT_LIMIT) { toast.error("Paste a short excerpt of up to 3,000 characters for hosted analysis."); return; } setExcerpt(text); hosted.reset(); } catch { toast.error("Could not read the document text."); } }} className="mt-3 text-xs text-secondary">Use uploaded text in excerpt editor</button>}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 md:p-6">
          <div className="mb-6 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><ScanText className="h-5 w-5 text-secondary" /> Live Processing Pipeline</h2><span className="flex items-center gap-2 font-mono text-[10px] text-secondary">{processing && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{status.toUpperCase()}</span></div>
          <div className="space-y-6">
            {PIPELINE.map((stage, index) => {
              const complete = index < pipelineStep;
              const active = processing && index === pipelineStep;
              const progress = complete ? 100 : 0;
              return <div key={stage}>
                <div className="mb-2 flex items-start gap-3">
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] ${complete ? "border-primary bg-primary/10 text-primary" : active ? "border-secondary text-secondary" : "border-border text-muted-foreground"}`}>{complete ? <Check className="h-3.5 w-3.5" /> : index + 1}</span>
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{stage}</p><span className={`font-mono text-[10px] ${complete ? "text-primary" : active ? "text-secondary" : "text-muted-foreground"}`}>{complete ? "COMPLETED" : active ? "RUNNING" : "QUEUED"}</span></div></div>
                </div>
                <div className="ml-9 h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full transition-all duration-500 ${complete ? "bg-primary" : "bg-secondary"}`} style={{ width: `${progress}%` }} /></div>
              </div>;
            })}
          </div>
          <button disabled={processing || hosted.isPending} onClick={() => void runPipeline(fileName, file)} className="mt-7 w-full rounded-lg border border-secondary/30 bg-secondary/5 py-2.5 text-sm font-medium text-secondary transition hover:bg-secondary/10 disabled:cursor-not-allowed disabled:opacity-40">Ingest</button>
        </section>
      </div>

      <section aria-label="Hosted AI results" className="mt-6 rounded-2xl border border-secondary/25 bg-card p-5 md:p-6">
        <h2 className="font-semibold text-secondary">Hosted AI analysis · Not committed to HydraDB</h2>
        <div role="status" className="mt-3 text-sm text-muted-foreground">{hosted.isPending ? "Extracting explicit claims and checking live GBIF / PubChem references…" : hosted.error ? "Hosted analysis failed. Your excerpt and labeled sample preview are still available." : hosted.data?.error ?? (hosted.data ? (hosted.data.mentions.length ? "Real model response · Source quotes validated verbatim." : "No explicit botanical relationships found. No fields were invented.") : "Choose a sample or paste an excerpt, then Analyze with Lovable AI.")}</div>
        {hosted.data && <p className="mt-2 font-mono text-xs text-muted-foreground">Model: {hosted.data.model}</p>}
        {hosted.data?.warnings.map((warning) => <p key={warning} className="mt-3 text-sm text-accent">{warning}</p>)}
        <div className="mt-4 space-y-4">{hosted.data?.mentions.map((mention, index) => <article key={index} className="rounded-xl border border-border bg-background/40 p-4">
          <div className="flex flex-wrap gap-3"><h3 className="font-semibold text-primary">{mention.plant}</h3>{mention.compound && <span className="font-mono text-secondary">{mention.compound}</span>}</div>
          <p className="mt-2 text-xs text-muted-foreground">Molecular target: {mention.target ?? "Not explicitly stated"}</p>
          <blockquote className="mt-3 border-l-2 border-accent pl-3 text-sm text-accent">{mention.quote}</blockquote>
          <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2"><div><dt className="text-muted-foreground">GBIF taxonomy match</dt><dd className="mt-1">{mention.taxonomy.status}{mention.taxonomy.name ? ` · ${mention.taxonomy.name}` : ""}{mention.taxonomy.family ? ` · ${mention.taxonomy.family}` : ""}</dd>{mention.taxonomy.key && <a className="text-primary underline" href={`https://www.gbif.org/species/${mention.taxonomy.key}`} target="_blank" rel="noreferrer">GBIF species record</a>}</div><div><dt className="text-muted-foreground">PubChem lookup</dt><dd className="mt-1">{mention.chemical?.status ?? "No explicit compound"}</dd>{mention.chemical?.cid && <a className="text-secondary underline" href={`https://pubchem.ncbi.nlm.nih.gov/compound/${mention.chemical.cid}`} target="_blank" rel="noreferrer">PubChem CID {mention.chemical.cid}</a>}</div><div className="sm:col-span-2"><dt className="text-muted-foreground">SMILES</dt><dd className="mt-1 break-all font-mono text-secondary">{mention.chemical?.smiles ?? "Not available"}</dd></div></dl>
        </article>)}</div>
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-center md:justify-between">
          <div><h2 className="flex items-center gap-2 font-semibold"><FileCheck2 className="h-5 w-5 text-accent" /> Extracted entities</h2><p className="mt-1 text-xs text-muted-foreground">{liveResult ? "Live ingestion result · Sign-off is tracked locally." : "Sample entities available for review."}</p></div>
          <button disabled={!checkedCount || processing} onClick={signOffSelected} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">Sign off selected {checkedCount ? `(${checkedCount})` : ""}</button>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead className="bg-background/30 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="w-12 p-4"><span className="sr-only">Select</span></th><th className="p-4">Botanical entity</th><th className="p-4">Traditional use</th><th className="p-4">Linked compound</th><th className="p-4">Confidence</th><th className="p-4">Review status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-border transition hover:bg-muted/20"><td className="p-4"><input type="checkbox" aria-label={`Select ${row.plant}`} checked={row.checked} disabled={row.signed || processing} onChange={() => setRows((current) => current.map((item) => item.id === row.id ? { ...item, checked: !item.checked } : item))} className="h-4 w-4 accent-[var(--primary)]" /></td><td className="p-4"><p className="font-medium text-primary">{row.plant}</p><p className="mt-0.5 text-xs italic text-muted-foreground">{row.latin}</p></td><td className="p-4 text-muted-foreground">{row.use}</td><td className="p-4 font-mono text-xs text-secondary">{row.compound}</td><td className="p-4"><span className={`rounded-full px-2 py-1 font-mono text-[10px] ${row.confidence === "High" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"}`}>{row.confidence}</span></td><td className="p-4">{row.signed ? <span className="inline-flex items-center gap-1.5 text-xs text-primary"><BadgeCheck className="h-4 w-4" /> Signed off</span> : <span className="text-xs text-muted-foreground">Needs sign-off</span>}</td></tr>)}</tbody></table></div>
        <div className="border-t border-border px-5 py-3 font-mono text-[10px] text-muted-foreground">{liveResult ? `${liveResult.entities ?? rows.length} ENTITIES · ${liveResult.relations ?? 0} RELATIONSHIPS` : `${rows.length} SAMPLE ENTITIES`} · {signedCount} SIGNED OFF</div>
      </section>
    </>
  );
}
