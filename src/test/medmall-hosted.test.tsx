import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const { analyze } = vi.hoisted(() => ({ analyze: vi.fn() }));
vi.mock("@/lib/medmall-ai.functions", () => ({ analyzeBotanicalExcerpt: analyze }));
vi.mock("@tanstack/react-start", async (original) => ({ ...await original<object>(), useServerFn: (fn: unknown) => fn }));
import { Route } from "@/routes/document-scanner";
const Scanner = Route.options.component!;
function openScanner() { render(<QueryClientProvider client={new QueryClient()}><Scanner /></QueryClientProvider>); }
afterEach(() => { cleanup(); analyze.mockReset(); });
describe("hosted scanner analysis", () => {
  it("chooses a sample without a local request and sends only its excerpt on Analyze", async () => {
    analyze.mockResolvedValue({ model: "openai/gpt-6-luna", mentions: [], warnings: [], error: null });
    openScanner();
    fireEvent.change(screen.getByLabelText("Or load a sample document"), { target: { value: "Arabica coffee — caffeine.txt" } });
    expect(analyze).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Analyze with Lovable AI" }));
    expect(await screen.findByText("No explicit botanical relationships found. No fields were invented.")).toBeInTheDocument();
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze.mock.calls[0]?.[0]).toEqual({ data: { text: "Illustrative reference sample. Coffea arabica contains the compound caffeine." } });
    expect(screen.queryByText("Committed to HydraDB", { exact: true })).not.toBeInTheDocument();
  });
  it("preserves excerpt and sample review after a quota failure", async () => {
    analyze.mockResolvedValue({ model: "openai/gpt-6-luna", mentions: [], warnings: [], error: "Lovable AI credits are unavailable." });
    openScanner();
    fireEvent.change(screen.getByLabelText("Botanical excerpt for hosted AI"), { target: { value: "Laurus nobilis contains linalool." } });
    fireEvent.click(screen.getByRole("button", { name: "Analyze with Lovable AI" }));
    expect(await screen.findByText("Lovable AI credits are unavailable.")).toBeInTheDocument();
    expect(screen.getByLabelText("Botanical excerpt for hosted AI")).toHaveValue("Laurus nobilis contains linalool.");
    expect(within(screen.getByRole("table")).getByText("Devil's Claw")).toBeInTheDocument();
  });
});
