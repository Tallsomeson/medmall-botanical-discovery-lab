import { Link } from "@tanstack/react-router";
import { Github } from "lucide-react";
import { LogoMark } from "./Logo";

const TABS = [
  { to: "/", label: "Discovery Search" },
  { to: "/knowledge-graph", label: "Knowledge Network" },
  { to: "/document-scanner", label: "Document Scanner" },
  { to: "/benchmark", label: "Benchmark: Prove It" },
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center gap-6 px-4 md:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Medmall home">
          <span className="drop-shadow-[0_0_10px_var(--primary)]"><LogoMark /></span>
          <div><span className="block text-lg font-semibold tracking-tight">Medmall</span><span className="hidden font-mono text-[8px] uppercase tracking-[0.22em] text-muted-foreground sm:block">Botanical intelligence</span></div>
        </Link>
        <nav className="hidden flex-1 justify-center xl:flex" aria-label="Primary navigation">
          <div className="flex gap-1 rounded-xl border border-border bg-card/70 p-1">
            {TABS.map((tab) => (
              <Link key={tab.to} to={tab.to} activeOptions={{ exact: true }}
                className="rounded-lg px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
                activeProps={{ className: "bg-muted !text-foreground shadow-[inset_0_-2px_0_var(--primary)]" }}>
                {tab.label}
              </Link>
            ))}
          </div>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1.5 font-mono text-[10px] text-primary md:flex" title="Demonstration graph status">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-primary" /></span>
            <span className="hidden 2xl:inline">Live Graph: 1,420 Nodes Active</span><span className="2xl:hidden">Live Graph</span>
          </span>
          <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[10px] text-muted-foreground sm:flex"><Github className="h-3.5 w-3.5" /> GitHub Sync</span>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 xl:hidden" aria-label="Mobile navigation">
        {TABS.map((tab) => (
          <Link key={tab.to} to={tab.to} activeOptions={{ exact: true }}
            className="shrink-0 rounded-lg px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground"
            activeProps={{ className: "bg-muted !text-foreground" }}>{tab.label}</Link>
        ))}
      </nav>
    </header>
  );
}
