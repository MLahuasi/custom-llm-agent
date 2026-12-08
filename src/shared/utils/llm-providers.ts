/** Provider identifiers supported by the current LLM adapters. */
export const SUPPORTED_LLM_PROVIDERS: ReadonlySet<string> = new Set([
  "anthropic",
  "gemini",
  "groq",
  "ollama",
  "openai",
]);
