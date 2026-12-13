import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { FileText, FlaskConical, Leaf, ScrollText } from "lucide-react";
import { decodeText, SAMPLE_TEXT } from "@/lib/botany";
import { useUploadedDocument } from "@/lib/doc-store";
import { PageIntro, meta } from "@/components/PageIntro";

export const Route = createFileRoute("/")({
  head: () => meta("Document Decoder — Medmall", "Extract plants, ailments and candidate compounds from historical herbal texts."),
  component: Decoder,
});

function Decoder() {
  const uploaded = useUploadedDocument();
  const [text, setText] = useState(SAMPLE_TEXT);
  const [source, setSource] = useState("Sample: Apothecary herbal, 1785");
  useEffect(() => { if (uploaded) { setText(uploaded.text); setSource(uploaded.name); } }, [uploaded]);
  const findings = useMemo(() => decodeText(text), [text]);

  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">Decoding traditional botanical knowledge into modern pharmaceutical discoveries.</p>
      <PageIntro eyebrow="Module 01" title="Document Decoder">
        Paste or upload a historical remedy text. Medmall identifies the plants it names, the ailments they treated, and the known active compounds behind them.
      </PageIntro>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-accent/25 bg-card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="flex min-w-0 items-center gap-2 font-medium text-accent"><ScrollText className="h-4 w-4 shrink-0" /><span className="truncate">{source}</span></h2>
            <button onClick={() => { setText(SAMPLE_TEXT); setSource("Sample: Apothecary herbal, 1785"); }} className="shrink-0 text-xs text-muted-foreground hover:text-foreground">Reset sample</button>
          </div>
          <label htmlFor="doc" className="sr-only">Source text</label>
          <textarea id="doc" value={text} onChange={(e) => { setText(e.target.value); setSource("Edited text"); }}
            className="h-96 w-full resize-none rounded-lg border border-input bg-background/60 p-4 font-mono text-sm leading-relaxed text-foreground/90 outline-hidden focus:border-accent/60" />
          <p className="mt-2 font-mono text-xs text-muted-foreground">{text.length.toLocaleString()} chars · {text.split(/\s+/).filter(Boolean).length} tokens</p>
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Extracted entities</h2>
            <span className="font-mono text-xs text-primary">{findings.length} plant{findings.length === 1 ? "" : "s"} found</span>
          </div>
          {findings.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
              <FileText className="mx-auto mb-3 h-8 w-8" />No known botanicals detected in this text yet.
            </div>
          )}
          {findings.map((f) => (
            <article key={f.plant.id} className="rounded-xl border border-border bg-card p-4 transition hover:border-primary/40">
              <div className="flex items-start gap-3">
                <span className="rounded-lg bg-primary/10 p-2 text-primary"><Leaf className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium">{f.plant.common} <span className="italic text-muted-foreground">· {f.plant.latin}</span></h3>
                  <p className="mt-1 text-sm text-muted-foreground">"{f.snippet}"</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {f.ailments.map((a) => <span key={a} className="rounded-md bg-accent/10 px-2 py-0.5 text-xs text-accent">{a}</span>)}
                    {f.plant.compounds.map((c) => (
                      <span key={c.name} className="inline-flex items-center gap-1 rounded-md bg-secondary/10 px-2 py-0.5 font-mono text-xs text-secondary"><FlaskConical className="h-3 w-3" />{c.name}</span>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
          {findings.length > 0 && (
            <Link to="/knowledge-graph" className="inline-block text-sm text-secondary hover:underline">View these links in the Knowledge Graph →</Link>
          )}
        </section>
      </div>
    </>
  );
}
