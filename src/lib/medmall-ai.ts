import { z } from "zod";

export const AI_INPUT_LIMIT = 3000;
export const AI_MODEL = "openai/gpt-6-luna";
const name = z.string().min(1).max(300);
export const analysisInput = z.object({ text: z.string().min(1).max(AI_INPUT_LIMIT).refine((text) => text.trim().length > 0, "Enter an excerpt.") });
export const mentionSchema = z.object({
  plant: name, compound: name.nullable(), target: name.nullable(), quote: z.string().min(1).max(AI_INPUT_LIMIT),
}).strict();
export const extractionSchema = z.object({ mentions: z.array(mentionSchema).max(8) }).strict();
export type Mention = z.infer<typeof mentionSchema>;
export type Reference = { status: "EXACT" | "FUZZY" | "MATCHED" | "UNMATCHED" | "AMBIGUOUS" | "UNAVAILABLE"; name?: string; family?: string; key?: number; cid?: number; smiles?: string };
export type AnalysisResult = { model: string; mentions: (Mention & { taxonomy: Reference; chemical: Reference | null })[]; warnings: string[]; error: string | null };

export function validateExtraction(value: unknown, text: string): Mention[] {
  const parsed = extractionSchema.parse(value);
  for (const mention of parsed.mentions) {
    if (!text.includes(mention.quote) || [mention.plant, mention.compound, mention.target].some((name) => name && !mention.quote.toLowerCase().includes(name.toLowerCase())) || (mention.target && !mention.compound)) {
      throw new Error("The model returned unsupported evidence. No result was accepted; try a clearer excerpt.");
    }
  }
  return parsed.mentions;
}

export type LimitEntry = { count: number; expires: number };
export function allowAnalysis(entries: Map<string, LimitEntry>, visitor: string, now: number): boolean {
  for (const [key, entry] of entries) if (entry.expires <= now) entries.delete(key);
  const entry = entries.get(visitor);
  if (entry && entry.count >= 3) return false;
  if (entry) entry.count++;
  else {
    if (entries.size >= 1000) return false;
    entries.set(visitor, { count: 1, expires: now + 60_000 });
  }
  return true;
}
