import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { BadgeCheck, Check, ChevronDown, CloudUpload, Database, FileCheck2, FileText, LoaderCircle, ScanText } from "lucide-react";
import { toast } from "sonner";
import { PageIntro, meta } from "@/components/PageIntro";

export const Route = createFileRoute("/document-scanner")({
  head: () => meta("Document Scanner — Medmall", "Upload historical botanical documents and review extracted plants, ailments, and compounds."),
  component: DocumentScanner,
});

const SAMPLE_NAME = "Kalahari_Expedition_1895_Notes.txt";
const PIPELINE = [
  { title: "Optical Character Recognition", detail: "Document normalized · 100%" },
  { title: "SelfGraph Entity Extraction", detail: "6 plants, 4 ailments found" },
  { title: "GBIF Botanical Taxonomy Verification", detail: "Canonical match: 100%" },
  { title: "PubChem Molecular Compound Link", detail: "Linked 3 active CIDs" },
];
const INITIAL_ENTITIES = [
  { id: 1, plant: "Devil's Claw", latin: "Harpagophytum procumbens", use: "Rheumatism", compound: "Harpagoside", confidence: "High" },
  { id: 2, plant: "Kalahari Melon", latin: "Citrullus lanatus", use: "Dehydration", compound: "Citrulline", confidence: "High" },
  { id: 3, plant: "Hoodia", latin: "Hoodia gordonii", use: "Hunger", compound: "P57", confidence: "Review" },
  { id: 4, plant: "Sceletium", latin: "Sceletium tortuosum", use: "Not detected", compound: "Mesembrine", confidence: "Review" },
  { id: 5, plant: "Rooibos", latin: "Aspalathus linearis", use: "Not detected", compound: "Aspalathin", confidence: "High" },
  { id: 6, plant: "Bitter Aloe", latin: "Aloe ferox", use: "Wounds", compound: "Aloin", confidence: "Review" },
];
type EntityRow = (typeof INITIAL_ENTITIES)[number] & { checked: boolean; signed: boolean };
const freshRows = (): EntityRow[] => INITIAL_ENTITIES.map((entity) => ({ ...entity, checked: false, signed: false }));

function DocumentScanner() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState(SAMPLE_NAME);
  const [pipelineStep, setPipelineStep] = useState(4);
  const [rows, setRows] = useState<EntityRow[]>(freshRows);
  const [dragging, setDragging] = useState(false);
  const processing = pipelineStep < PIPELINE.length;
  const checkedCount = rows.filter((row) => row.checked && !row.signed).length;
  const signedCount = rows.filter((row) => row.signed).length;

  useEffect(() => {
    if (pipelineStep >= PIPELINE.length) return;
    const timer = window.setTimeout(() => setPipelineStep((step) => step + 1), 650);
    return () => window.clearTimeout(timer);
  }, [pipelineStep]);

  function runPipeline(name: string) {
    setFileName(name);
    setRows(freshRows());
    setPipelineStep(0);
  }

  function loadFile(file?: File) {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "txt") {
      toast.error("Choose a PDF or TXT document.");
      return;
    }
    if (file.size > 10_000_000) {
      toast.error("Keep demonstration uploads under 10 MB.");
      return;
    }
    runPipeline(file.name);
    toast.success(`${file.name} loaded into the demonstration pipeline.`);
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
        Upload expedition journals, missionary records, or ethnobotany field notes. Review every extracted connection before it enters the research graph.
      </PageIntro>
      <div className="mb-4 flex items-center gap-2 rounded-lg border border-accent/25 bg-accent/5 px-4 py-2.5 text-xs text-accent"><ScanText className="h-4 w-4" /> Interactive demonstration: uploads run a simulated extraction; no document is sent to a server.</div>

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
          <label htmlFor="sample-document" className="mt-5 block text-xs font-medium text-muted-foreground">Or load a sample document</label>
          <div className="relative mt-2">
            <FileText className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
            <select id="sample-document" value={fileName} onChange={(event) => runPipeline(event.target.value)} className="w-full appearance-none rounded-lg border border-input bg-background py-3 pl-10 pr-10 text-sm outline-none focus:border-accent/60">
              <option value={SAMPLE_NAME}>{SAMPLE_NAME}</option>
              <option value="Namaqualand_Field_Records_1908.txt">Namaqualand_Field_Records_1908.txt</option>
              <option value="Kalahari_Botanical_Notes_1911.txt">Kalahari_Botanical_Notes_1911.txt</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 md:p-6">
          <div className="mb-6 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><ScanText className="h-5 w-5 text-secondary" /> Live Processing Pipeline</h2><span className={`flex items-center gap-2 font-mono text-[10px] ${processing ? "text-secondary" : "text-primary"}`}>{processing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{processing ? "PROCESSING" : "COMPLETE"}</span></div>
          <div className="space-y-6">
            {PIPELINE.map((stage, index) => {
              const complete = index < pipelineStep;
              const active = index === pipelineStep;
              const progress = complete ? 100 : 0;
              return <div key={stage.title}>
                <div className="mb-2 flex items-start gap-3">
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] ${complete ? "border-primary bg-primary/10 text-primary" : active ? "border-secondary text-secondary" : "border-border text-muted-foreground"}`}>{complete ? <Check className="h-3.5 w-3.5" /> : index + 1}</span>
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{stage.title}</p><span className={`font-mono text-[10px] ${complete ? "text-primary" : active ? "text-secondary" : "text-muted-foreground"}`}>{complete ? "COMPLETED" : active ? "RUNNING" : "QUEUED"}</span></div><p className="mt-1 text-xs text-muted-foreground">{complete ? stage.detail : active ? "Analyzing document entities…" : "Waiting for previous stage"}</p></div>
                </div>
                <div className="ml-9 h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full transition-all duration-500 ${complete ? "bg-primary" : "bg-secondary"}`} style={{ width: `${progress}%` }} /></div>
              </div>;
            })}
          </div>
          <button disabled={processing} onClick={() => runPipeline(fileName)} className="mt-7 w-full rounded-lg border border-secondary/30 bg-secondary/5 py-2.5 text-sm font-medium text-secondary transition hover:bg-secondary/10 disabled:cursor-not-allowed disabled:opacity-40">Run extraction again</button>
        </section>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-center md:justify-between">
          <div><h2 className="flex items-center gap-2 font-semibold"><FileCheck2 className="h-5 w-5 text-accent" /> Extracted entities</h2><p className="mt-1 text-xs text-muted-foreground">Awaiting researcher sign-off before committing to HydraDB.</p></div>
          <div className="flex flex-wrap gap-2"><button disabled={!checkedCount || processing} onClick={signOffSelected} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">Sign off selected {checkedCount ? `(${checkedCount})` : ""}</button><button onClick={() => toast.info("Demonstration only: no database is connected, so nothing was committed.")} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-xs text-muted-foreground transition hover:text-foreground"><Database className="h-3.5 w-3.5" /> Commit preview</button></div>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead className="bg-background/30 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="w-12 p-4"><span className="sr-only">Select</span></th><th className="p-4">Botanical entity</th><th className="p-4">Traditional use</th><th className="p-4">Linked compound</th><th className="p-4">Confidence</th><th className="p-4">Review status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-border transition hover:bg-muted/20"><td className="p-4"><input type="checkbox" aria-label={`Select ${row.plant}`} checked={row.checked} disabled={row.signed || processing} onChange={() => setRows((current) => current.map((item) => item.id === row.id ? { ...item, checked: !item.checked } : item))} className="h-4 w-4 accent-[var(--primary)]" /></td><td className="p-4"><p className="font-medium text-primary">{row.plant}</p><p className="mt-0.5 text-xs italic text-muted-foreground">{row.latin}</p></td><td className="p-4 text-muted-foreground">{row.use}</td><td className="p-4 font-mono text-xs text-secondary">{row.compound}</td><td className="p-4"><span className={`rounded-full px-2 py-1 font-mono text-[10px] ${row.confidence === "High" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"}`}>{row.confidence}</span></td><td className="p-4">{row.signed ? <span className="inline-flex items-center gap-1.5 text-xs text-primary"><BadgeCheck className="h-4 w-4" /> Signed off</span> : <span className="text-xs text-muted-foreground">Needs sign-off</span>}</td></tr>)}</tbody></table></div>
        <div className="border-t border-border px-5 py-3 font-mono text-[10px] text-muted-foreground">6 ENTITIES · {signedCount} SIGNED OFF · DEMONSTRATION DATA</div>
      </section>
    </>
  );
}
