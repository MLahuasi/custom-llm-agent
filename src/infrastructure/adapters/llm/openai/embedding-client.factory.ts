import OpenAI from 'openai';
import type {
  EmbeddingClient,
  LlmExecutionDependencies,
} from '../../../../application/index.js';
import { OpenAiClient } from './client.js';

/** Configuration required to construct an OpenAI-only embedding adapter. */
export interface OpenAiEmbeddingClientOptions {
  readonly apiKey: string;
  readonly embeddingModel: string;
  readonly dependencies?: LlmExecutionDependencies;
}

/** Creates an embedding port while keeping OpenAI SDK construction in infrastructure.
 *
 * @param options Credential, embedding model, and optional shared execution policies.
 * @returns Provider-neutral embedding client.
 */
export function createOpenAiEmbeddingClient(
  options: OpenAiEmbeddingClientOptions,
): EmbeddingClient {
  const sdkClient = new OpenAI({ apiKey: options.apiKey });
  return new OpenAiClient(
    sdkClient,
    '',
    options.embeddingModel,
    undefined,
    options.dependencies,
  );
}
