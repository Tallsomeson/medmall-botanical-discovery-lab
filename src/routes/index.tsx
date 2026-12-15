import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, BadgeCheck, Dna, FileText, FlaskConical, Leaf, Search, Sparkles, Target } from "lucide-react";
import { PageIntro, meta } from "@/components/PageIntro";
import { DISCOVERY_PATHS, findDiscoveryPath, type DiscoveryPath } from "@/lib/medmall-data";
import { medmallApi, type LiveSearch } from "@/lib/medmall-api";

export const Route = createFileRoute("/")({
  head: () => meta("Discovery Search — Medmall", "Trace traditional botanical knowledge through plants, compounds, and modern medicinal targets."),
  component: DiscoverySearch,
});

const QUICK_SEARCHES = [
  { label: "Devil's Claw (Sengaparile) → Harpagoside → COX-2 Inhibition", id: "devils-claw" },
  { label: "Kalahari Melon → Citrulline → Nitric Oxide Production", id: "kalahari-melon" },
  { label: "Hoodia Gordonii → P57 Compound → Hypothalamus Satiety", id: "hoodia" },
];

function DiscoverySearch() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<DiscoveryPath | null>(DISCOVERY_PATHS[0] ?? null);
  const [live, setLive] = useState<LiveSearch | null>(null);
  const [status, setStatus] = useState<"sample" | "loading" | "live" | "fallback" | "no-match">("sample");
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  async function runSearch(prompt: string, sample: DiscoveryPath | null) {
    if (!prompt.trim()) return;
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setResult(sample ?? DISCOVERY_PATHS[0] ?? null);
    setLive(null);
    setStatus("loading");
    try {
      const response = await medmallApi.search(prompt, AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]));
      if (controller.signal.aborted) return;
      if (sample && !response.path?.some((step) =>
        step.type.toLowerCase() === "compound" &&
        step.name.trim().toLowerCase() === sample.compound.trim().toLowerCase()
      )) {
        setStatus("no-match");
        return;
      }
      setLive(response);
      setStatus("live");
    } catch {
      if (!controller.signal.aborted) setStatus("fallback");
    }
  }

  function search(event: FormEvent) {
    event.preventDefault();
    void runSearch(query.trim(), findDiscoveryPath(query));
  }

  function chooseQuickSearch(id: string, label: string) {
    setQuery(label);
    void runSearch(label, DISCOVERY_PATHS.find((path) => path.id === id) ?? null);
  }

  return (
    <>
      <PageIntro eyebrow="Traditional knowledge → modern medicine" title="Discovery Search">
        Decoding Traditional Botanical Knowledge into Modern Medicine. Search across historical sources, species, molecules, and biological targets.
      </PageIntro>

      <form onSubmit={search} className="relative mx-auto max-w-5xl">
        <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
        <input
          aria-label="Search traditional medicinal knowledge"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="e.g., Which Kalahari plants contain compounds that inhibit joint inflammation?"
          className="h-16 w-full rounded-2xl border border-primary/30 bg-card py-4 pl-14 pr-32 text-sm shadow-glow outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/70 md:text-base"
        />
        <button type="submit" className="absolute right-2 top-2 inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:brightness-110">
          <Sparkles className="h-4 w-4" /> Trace path
        </button>
      </form>

      <div className="mx-auto mt-4 flex max-w-5xl flex-wrap gap-2">
        {QUICK_SEARCHES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => chooseQuickSearch(item.id, item.label)}
            className={`rounded-full border px-3 py-1.5 text-left font-mono text-[11px] transition ${result?.id === item.id ? "border-secondary/50 bg-secondary/10 text-secondary" : "border-border bg-card/60 text-muted-foreground hover:border-secondary/40 hover:text-secondary"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p role="status" className="mx-auto mt-4 max-w-5xl text-xs text-muted-foreground">
        {status === "loading" ? "Searching live graph · Showing sample"
          : status === "fallback" ? "Live search unavailable · Showing sample"
          : status === "no-match" ? "No matching live traversal · Showing the selected sample"
          : status === "live" ? "Live graph results" : "Sample result"}
      </p>
      {live?.path?.length ? <LivePath result={live} /> : status !== "live" && result ? <PathResult path={result} /> : (
        <section className="mx-auto mt-10 max-w-5xl rounded-2xl border border-dashed border-border bg-card/50 p-12 text-center">
          <Dna className="mx-auto mb-4 h-9 w-9 text-muted-foreground" />
          <h2 className="text-xl font-semibold">No matching traversal path</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">Try one of the three suggested searches above to explore a document-to-target connection.</p>
        </section>
      )}
    </>
  );
}

function LivePath({ result }: { result: LiveSearch }) {
  const path = result.path ?? [];
  return (
    <section className="mx-auto mt-8 max-w-6xl rounded-2xl border border-border bg-card p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{path.length - 1}-Hop Graph Traversal</h2>
        {result.confidence_score != null && <p className="text-sm text-primary">
          Confidence score <strong>{Math.round(result.confidence_score * 100)}%</strong>
        </p>}
      </div>
      <ol className="flex flex-col gap-2 lg:flex-row lg:items-center">
        {path.map((step, index) => <li key={`${index}-${step.name}`} className="flex min-w-0 flex-1 items-center gap-2">
          <div className="min-w-0 flex-1 rounded-xl border border-border bg-background/40 p-4">
            <p className="font-mono text-xs uppercase text-muted-foreground">{step.type}</p>
            <p className="break-words font-medium">{step.name}</p>
          </div>
          {index < path.length - 1 && <ArrowRight className="hidden h-4 w-4 shrink-0 text-muted-foreground lg:block" />}
        </li>)}
      </ol>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-accent/25 bg-accent/5 p-4">
          <h3 className="mb-2 text-sm font-medium text-accent">Historical source quote</h3>
          {result.provenance_quote ? <blockquote>{result.provenance_quote}</blockquote> : <p className="text-sm text-muted-foreground">No quote supplied.</p>}
          {result.source && <cite className="mt-2 block text-xs text-muted-foreground">{result.source}</cite>}
        </div>
        <div className="rounded-xl border border-secondary/25 bg-background/40 p-4">
          <h3 className="mb-2 text-sm font-medium text-secondary">PubChem SMILES</h3>
          {result.smiles ? <code className="break-all text-xs">{result.smiles}</code> : <p className="text-sm text-muted-foreground">No structure supplied.</p>}
          {result.cid != null && <a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${encodeURIComponent(result.cid)}`} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-secondary">PubChem CID {result.cid}</a>}
        </div>
      </div>
    </section>
  );
}

function PathResult({ path }: { path: DiscoveryPath }) {
  const steps = [
    { kind: "Document", title: path.document, subtitle: path.documentMeta, icon: FileText, style: "border-accent/40 bg-accent/10 text-accent" },
    { kind: "Plant", title: path.plant, subtitle: path.latin, icon: Leaf, style: "border-primary/40 bg-primary/10 text-primary" },
    { kind: "Compound", title: path.compound, subtitle: `CID ${path.cid}`, icon: FlaskConical, style: "border-secondary/40 bg-secondary/10 text-secondary" },
    { kind: "Target", title: path.target, subtitle: "Medicinal pathway", icon: Target, style: "border-target/40 bg-target/10 text-target" },
  ];

  return (
    <section className="mx-auto mt-8 max-w-6xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
      <div className="flex flex-col gap-4 border-b border-border bg-background/30 p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
        <div>
          <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
            <BadgeCheck className="h-4 w-4" /> Direct Medicinal Connection Found
          </div>
          <h2 className="text-lg font-semibold md:text-xl">3-Hop Graph Traversal</h2>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <div className="relative h-11 w-11 rounded-full border-4 border-muted border-t-primary border-r-primary" />
          <div><div className="font-mono text-2xl font-semibold text-primary">{path.confidence}%</div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Confidence score</div></div>
        </div>
      </div>

      <div className="p-5 md:p-6">
        <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Fragment key={step.kind}>
                <div className={`min-w-0 flex-1 rounded-xl border p-4 ${step.style}`}>
                  <div className="mb-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider opacity-80"><Icon className="h-3.5 w-3.5" />{step.kind}</div>
                  <p className="break-words text-sm font-medium text-foreground">{step.title}</p>
                  <p className="mt-1 truncate font-mono text-[10px] opacity-80" title={step.subtitle}>{step.subtitle}</p>
                </div>
                {index < steps.length - 1 && <ArrowRight className="mx-auto h-4 w-4 shrink-0 rotate-90 text-muted-foreground lg:rotate-0" />}
              </Fragment>
            );
          })}
        </div>

        <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><BadgeCheck className="h-3.5 w-3.5 text-primary" /> Demonstration confidence · Taxonomy and compound references prepared for PubChem & GBIF verification.</p>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_330px]">
          <div className="rounded-xl border border-accent/25 bg-accent/5 p-5">
            <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent"><FileText className="h-4 w-4" /> Historical source quote</div>
            <blockquote className="border-l-2 border-accent pl-4 text-lg font-medium leading-relaxed text-foreground/90">“{path.quote}”</blockquote>
            <p className="mt-4 font-mono text-xs text-accent/80">{path.source}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {path.synonyms.map((synonym) => <span key={synonym} className="rounded-full border border-border bg-background/40 px-2.5 py-1 text-[11px] text-muted-foreground">{synonym}</span>)}
            </div>
          </div>

          <div className="rounded-xl border border-secondary/25 bg-background/50 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-secondary"><FlaskConical className="h-4 w-4" /> Structure preview</div>
              <span className="font-mono text-[10px] text-muted-foreground">2D schematic</span>
            </div>
            <MoleculeStructure />
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
              <div><p className="text-muted-foreground">Molecular weight</p><p className="mt-1 font-mono text-secondary">{path.weight}</p></div>
              <div><p className="text-muted-foreground">Formula</p><p className="mt-1 font-mono text-secondary">{path.formula}</p></div>
            </div>
            <a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${path.cid}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:underline">Open PubChem reference <ArrowRight className="h-3 w-3" /></a>
          </div>
        </div>
        <p className="mt-5 text-[11px] text-muted-foreground">Research demonstration only. Historical use and graph confidence do not establish clinical safety or efficacy.</p>
      </div>
    </section>
  );
}

function MoleculeStructure() {
  return (
    <svg viewBox="0 0 280 145" className="my-3 h-36 w-full" role="img" aria-label="Stylized chemical structure preview">
      <g fill="none" stroke="var(--secondary)" strokeWidth="2">
        <path d="M45 76 75 58 105 76 105 110 75 128 45 110Z" />
        <path d="m105 76 35-20 35 20v34l-35 20-35-20" />
        <path d="m175 76 34-20 34 20v34l-34 20-34-20" opacity=".65" />
        <path d="m75 58 0-28m30 98 0 12m70-84 0-24m34 98 0 10" />
        <path d="m51 79 24-14 24 14m47 1 28-17m41 17 24-14" opacity=".55" />
      </g>
      <g fill="var(--secondary)" fontSize="11" fontFamily="var(--font-mono)">
        <text x="65" y="24">OH</text><text x="99" y="145">OH</text><text x="163" y="25">O</text><text x="198" y="145">OH</text><text x="238" y="67">O</text>
      </g>
      <g fill="var(--secondary)">
        {[[45,76],[75,58],[105,76],[105,110],[75,128],[45,110],[140,56],[175,76],[175,110],[140,130],[209,56],[243,76],[243,110],[209,130]].map(([cx,cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" />)}
      </g>
    </svg>
  );
}
