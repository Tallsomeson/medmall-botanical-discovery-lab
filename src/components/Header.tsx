import { Link, useNavigate } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { LogoMark } from "./Logo";
import { setPendingDocument } from "@/lib/doc-store";

const TABS = [
  { to: "/", label: "Document Decoder" },
  { to: "/knowledge-graph", label: "Knowledge Graph" },
  { to: "/drug-leads", label: "Drug Lead Search" },
  { to: "/benchmark", label: "Benchmark (Prove It)" },
] as const;

export function Header() {
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return undefined;
    if (file.size > 2_000_000) return toast.error("File too large — max 2 MB of text.");
    const text = await file.text();
    if (!text.trim()) return toast.error("That file has no readable text.");
    setPendingDocument({ name: file.name, text });
    toast.success(`Loaded ${file.name}`);
    navigate({ to: "/" });
    return undefined;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="rounded-lg drop-shadow-[0_0_8px_var(--primary)]"><LogoMark /></span>
          <span className="text-lg font-semibold tracking-tight">Medmall</span>
        </Link>
        <nav className="hidden flex-1 justify-center lg:flex">
          <div className="flex gap-1 rounded-xl border border-border bg-card p-1">
            {TABS.map((t) => (
              <Link key={t.to} to={t.to} activeOptions={{ exact: true }}
                className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "bg-muted !text-foreground shadow-[inset_0_-2px_0_var(--primary)]" }}>
                {t.label}
              </Link>
            ))}
          </div>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs text-primary sm:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            HydraDB Active
          </span>
          <button onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-glow transition hover:brightness-110">
            <Upload className="h-4 w-4" /> Upload Document
          </button>
          <input ref={fileRef} type="file" accept=".txt,.md,.csv,text/plain" className="hidden" onChange={onFile} />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 lg:hidden">
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} activeOptions={{ exact: true }}
            className="shrink-0 rounded-md px-3 py-1 text-xs text-muted-foreground"
            activeProps={{ className: "bg-muted !text-foreground" }}>{t.label}</Link>
        ))}
      </nav>
    </header>
  );
}
