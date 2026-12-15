import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { analysisInput } from "./medmall-ai";
import { analyzeExcerpt } from "./medmall-ai.server";

export const analyzeBotanicalExcerpt = createServerFn({ method: "POST" })
  .inputValidator((input) => analysisInput.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    // Published edge supplies this header. Missing identity shares one conservative bucket.
    return analyzeExcerpt(data.text, getRequestHeader("cf-connecting-ip") ?? "unknown");
  });
