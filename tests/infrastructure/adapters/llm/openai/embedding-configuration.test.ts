import { describe, expect, it, vi } from 'vitest';
import type OpenAI from 'openai';
import { OpenAiClient } from '../../../../../src/infrastructure/adapters/llm/openai/client.js';
import { createOpenAiEmbeddingClient } from '../../../../../src/infrastructure/adapters/llm/openai/embedding-client.factory.js';

/** Creates an OpenAI SDK mock with chat and embedding endpoints. */
function createSdkMock() {
  return {
    responses: { create: vi.fn() },
    embeddings: { create: vi.fn() },
  } as unknown as OpenAI & {
    responses: { create: ReturnType<typeof vi.fn> };
    embeddings: { create: ReturnType<typeof vi.fn> };
  };
}

describe('OpenAiClient embedding configuration', () => {
  it('constructs an embedding port behind the infrastructure factory', () => {
    const client = createOpenAiEmbeddingClient({
      apiKey: 'test-api-key',
      embeddingModel: 'embedding-test-model',
    });

    expect(client).toBeInstanceOf(OpenAiClient);
    expect(client.generateEmbedding).toEqual(expect.any(Function));
    expect(client.generateEmbeddings).toEqual(expect.any(Function));
  });

  it('allows chat without an embedding model and rejects embeddings safely', async () => {
    const sdk = createSdkMock();
    sdk.responses.create.mockResolvedValue({
      output: [],
      output_text: 'ok',
      usage: { input_tokens: 1, output_tokens: 1 },
    });
    const client = new OpenAiClient(sdk, 'gpt-test', undefined);

    await expect(client.ask({ prompt: 'hello' })).resolves.toMatchObject({ text: 'ok' });
    await expect(client.generateEmbedding('hello')).rejects.toMatchObject({
      code: 'EMBEDDING_MODEL_NOT_CONFIGURED',
    });
    expect(sdk.embeddings.create).not.toHaveBeenCalled();
  });
});
