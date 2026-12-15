import { describe, expect, it } from "vitest";
import { analysisInput, allowAnalysis, validateExtraction, type LimitEntry } from "@/lib/medmall-ai";
const text = "Coffea arabica contains the compound caffeine.";
const mention = { plant: "Coffea arabica", compound: "caffeine", target: null, quote: text };
describe("anonymous extraction evidence rules", () => {
  it("accepts explicit coffee evidence and leaves its target empty", () => {
    expect(validateExtraction({ mentions: [mention] }, text)).toEqual([mention]);
  });
  it("rejects a quote not occurring verbatim", () => {
    expect(() => validateExtraction({ mentions: [{ ...mention, quote: text.toLowerCase() }] }, text)).toThrow();
  });
  it("rejects entity names absent from the quote", () => {
    expect(() => validateExtraction({ mentions: [{ ...mention, compound: "eugenol" }] }, text)).toThrow();
  });
  it("rejects targets without linked compounds", () => {
    expect(() => validateExtraction({ mentions: [{ plant: "Coffea arabica", compound: null, target: "COX-2", quote: "Coffea arabica mentions COX-2." }] }, "Coffea arabica mentions COX-2.")).toThrow();
  });
  it("permits honest empty results", () => {
    expect(validateExtraction({ mentions: [] }, "Nothing botanical here.")).toEqual([]);
  });
  it("limits hosted inputs to 3000 nonblank characters", () => {
    expect(analysisInput.safeParse({ text: "x".repeat(3000) }).success).toBe(true);
    expect(analysisInput.safeParse({ text: "x".repeat(3001) }).success).toBe(false);
    expect(analysisInput.safeParse({ text: "   " }).success).toBe(false);
  });
  it("allows three analyses per address per minute and resets after expiry", () => {
    const entries = new Map<string, LimitEntry>();
    expect([0, 1, 2, 3].map((now) => allowAnalysis(entries, "a", now))).toEqual([true, true, true, false]);
    expect(allowAnalysis(entries, "b", 4)).toBe(true);
    expect(allowAnalysis(entries, "a", 60000)).toBe(true);
  });
});
