import type { LlmClient } from './contracts.js';

/** Identifies the provider and model requested for a new LLM client. */
export interface LlmSelection {
  provider: string;
  model: string;
}

/** Creates provider-neutral LLM clients for an explicit provider and model selection. */
export interface LlmClientFactory {
  /** Creates a new LLM client for the requested selection. */
  create(selection: LlmSelection): LlmClient;
}
