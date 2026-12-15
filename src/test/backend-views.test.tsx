import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route as DocumentRoute } from "@/routes/document-scanner";
import { Route as DiscoveryRoute } from "@/routes/index";
import { Route as GraphRoute } from "@/routes/knowledge-graph";

vi.mock("@tanstack/react-start", async (original) => ({ ...await original<object>(), useServerFn: (fn: unknown) => fn }));

const DocumentScanner = DocumentRoute.options.component!;
const DiscoverySearch = DiscoveryRoute.options.component!;
const KnowledgeNetwork = GraphRoute.options.component!;

function mockApi(body: unknown, status = 200) {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("FastAPI-connected views", () => {
  it("posts the selected sample text and updates the pipeline from the ingest response", async () => {
    const fetch = mockApi({ status: "Committed to HydraDB", entities: 1, relations: 0 });
    render(<QueryClientProvider client={new QueryClient()}><DocumentScanner /></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText("Or load a sample document"), {
      target: { value: "Kalahari_Botanical_Notes_1911.txt" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ingest" }));
    expect(await screen.findByText("Committed to HydraDB")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("http://localhost:8000/api/ingest", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        title: "Kalahari_Botanical_Notes_1911.txt", year: 1895, region: "Kalahari",
        text_content: "Illustrative sample. Citrullus lanatus contains the compound citrulline.",
      }),
    }));
    expect(screen.getAllByText("COMPLETED")).toHaveLength(3);
  });

  it("loads live graph nodes and opens their properties", async () => {
    const fetch = mockApi({
      nodes: [{ id: "plant-1", type: "plant", label: "Live plant", properties: { family: "Example family" } }],
      edges: [],
    });
    render(<KnowledgeNetwork />);
    fireEvent.click(await screen.findByRole("button", { name: "Open Live plant details" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Example family");
    expect(fetch).toHaveBeenCalledWith("http://localhost:8000/api/graph", expect.any(Object));
  });

  it("passes a reviewer key only in the ingest authorization header", async () => {
    const fetch = mockApi({ status: "Committed to HydraDB" });
    render(<QueryClientProvider client={new QueryClient()}><DocumentScanner /></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText("OpenAI API key (optional)"), {
      target: { value: "test-reviewer-key" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ingest" }));
    expect(await screen.findByText("Committed to HydraDB")).toBeInTheDocument();
    const options = fetch.mock.calls[0]?.[1];
    expect(options.headers.Authorization).toBe("Bearer test-reviewer-key");
    expect(options.body).not.toContain("test-reviewer-key");
  });

  it("posts suggestion text and displays returned confidence, citation, and SMILES", async () => {
    const fetch = mockApi({
      path: ["Document", "Plant", "Compound", "Target"].map((type) => ({
        type, name: type === "Compound" ? "Citrulline" : `Live ${type}`,
      })),
      confidence_score: 0.94, provenance_quote: "A verbatim test citation", smiles: "CCO",
    });
    render(<DiscoverySearch />);
    const chip = screen.getByRole("button", { name: /Kalahari Melon/ });
    fireEvent.click(chip);
    expect(await screen.findByText("Live Target")).toBeInTheDocument();
    expect(screen.getByText("94%")).toBeInTheDocument();
    expect(screen.getByText("A verbatim test citation")).toBeInTheDocument();
    expect(screen.getByText("CCO")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("http://localhost:8000/api/search", expect.objectContaining({
      method: "POST", body: JSON.stringify({ prompt: chip.textContent }),
    }));
  });

  it("keeps the selected sample when the API returns an unrelated traversal", async () => {
    mockApi({ path: [{ type: "Compound", name: "Harpagoside" }] });
    render(<DiscoverySearch />);
    fireEvent.click(screen.getByRole("button", { name: /Kalahari Melon/ }));
    expect(await screen.findByText("No matching live traversal · Showing the selected sample")).toBeInTheDocument();
    expect(screen.getByText("Citrulline", { exact: true })).toBeInTheDocument();
  });

  it("keeps search samples interactive on HTTP 503", async () => {
    mockApi({ detail: "HydraDB is unavailable" }, 503);
    render(<DiscoverySearch />);
    fireEvent.click(screen.getByRole("button", { name: /Kalahari Melon/ }));
    expect(await screen.findByText("Live search unavailable · Showing sample")).toBeInTheDocument();
    expect(screen.getByText("Citrulline", { exact: true })).toBeInTheDocument();
  });
});
