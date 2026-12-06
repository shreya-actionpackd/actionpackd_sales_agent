import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { defineAgent } from "eve";
import { defineDynamic } from "eve/models";

export default defineAgent({
  defaultTools: false,
  model: defineDynamic(() => {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("AI not connected. Set OPENROUTER_API_KEY to enable the sales agent.");
    }
    const modelId = process.env.OPENROUTER_MODEL || "openai/gpt-4.1-mini";
    const openrouter = createOpenAICompatible({
      name: "openrouter",
      baseURL: "https://openrouter.ai/api/v1",
      apiKey,
    });
    const tokens = Number(process.env.OPENROUTER_CONTEXT_TOKENS || 128_000);
    return {
      model: openrouter.chatModel(modelId),
      modelContextWindowTokens: Number.isFinite(tokens) && tokens > 0 ? tokens : 128_000,
    };
  }),
});
