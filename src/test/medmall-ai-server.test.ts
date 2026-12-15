import { webcrypto } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
const { stream } = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", async (original) => ({ ...await original<object>(), streamResponse: stream }));
import { analyzeExcerpt } from "@/lib/medmall-ai.server";
const text = "Coffea arabica contains caffeine.";
function modelResponse() {
  stream.mockResolvedValue((async function* () {
    yield { type: "response.output_text.delta", delta: JSON.stringify({ mentions: [{ plant: "Coffea arabica", compound: "caffeine", target: null, quote: text }] }) };
    yield { type: "response.completed" };
  })());
  vi.stubGlobal("crypto", webcrypto);
}
afterEach(() => { vi.unstubAllGlobals(); stream.mockReset(); });
describe("hosted scientific enrichment", () => {
  it("keeps valid evidence when references fail and makes exactly one model call", async () => {
    modelResponse();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Reference offline")));
    const result = await analyzeExcerpt(text, "offline-test");
    expect(result.mentions[0]?.quote).toBe(text);
    expect(result.mentions[0]?.taxonomy.status).toBe("UNAVAILABLE");
    expect(result.mentions[0]?.chemical?.status).toBe("UNAVAILABLE");
    expect(result.warnings).toHaveLength(1);
    expect(stream).toHaveBeenCalledTimes(1);
  });
  it("leaves ambiguous compound identifiers empty rather than choosing one", async () => {
    modelResponse();
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ rank: "SPECIES", matchType: "EXACT", canonicalName: "Coffea arabica", usageKey: 1 })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ PropertyTable: { Properties: [{ CID: 1 }, { CID: 2 }] } }))));
    const result = await analyzeExcerpt(text, "ambiguous-test");
    expect(result.mentions[0]?.taxonomy.status).toBe("EXACT");
    expect(result.mentions[0]?.chemical).toEqual({ status: "AMBIGUOUS" });
  });
});
