import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmCatalogReader } from '../../../../src/application/index.js';
import { LlmClientFactory } from '../../../../src/infrastructure/adapters/llm/llm-client.factory.js';
import { AnthropicClient } from '../../../../src/infrastructure/adapters/llm/anthropic/client.js';
import { GeminiClient } from '../../../../src/infrastructure/adapters/llm/gemini/client.js';
import { GroqClient } from '../../../../src/infrastructure/adapters/llm/groq/client.js';
import { OllamaClient } from '../../../../src/infrastructure/adapters/llm/ollama/client.js';
import { OpenAiClient } from '../../../../src/infrastructure/adapters/llm/openai/client.js';

/** Creates a catalog reader that accepts one active chat selection. */
function createCatalog(): LlmCatalogReader {
  return {
    findActiveModel: vi.fn().mockReturnValue({
      provider: 'test',
      model: 'test-model',
      type: 'chat',
      inputPricePerMillion: null,
      outputPricePerMillion: null,
      isActive: true,
      updatedAt: '2026-12-08T00:00:00.000Z',
    }),
  } as unknown as LlmCatalogReader;
}

describe('LlmClientFactory', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ['anthropic', 'ANTHROPIC_API_KEY', AnthropicClient],
    ['openai', 'OPENAI_API_KEY', OpenAiClient],
    ['gemini', 'GEMINI_API_KEY', GeminiClient],
    ['groq', 'GROQ_API_KEY', GroqClient],
  ] as const)('creates a new %s client without network access', (provider, variable, Client) => {
    vi.stubEnv(variable, 'configured');
    const factory = new LlmClientFactory(createCatalog());
    const selection = { provider, model: `${provider}-model` };

    const first = factory.create(selection);
    const second = factory.create(selection);

    expect(first).toBeInstanceOf(Client);
    expect(second).toBeInstanceOf(Client);
    expect(second).not.toBe(first);
  });

  it('creates Ollama without an API key and adds Bearer when configured', async () => {
    vi.stubEnv('OLLAMA_BASE_URL', 'http://ollama.test');
    vi.stubEnv('OLLAMA_API_KEY', 'configured');
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        model: 'ollama-model',
        message: { role: 'assistant', content: 'ok' },
        done: true,
        prompt_eval_count: 1,
        eval_count: 1,
      }),
      { headers: { 'content-type': 'application/json' } },
    ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const catalog = createCatalog();
    const factory = new LlmClientFactory(catalog);

    const client = factory.create({ provider: 'ollama', model: 'ollama-model' });
    expect(client).toBeInstanceOf(OllamaClient);
    await client.ask({ prompt: 'hello' });

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get('authorization')).toBe('Bearer configured');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shares limiter and tracker dependencies with every created client', async () => {
    vi.stubEnv('OLLAMA_BASE_URL', 'http://ollama.test');
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
      new Response(JSON.stringify({
        model: 'ollama-model',
        message: { role: 'assistant', content: 'ok' },
        done: true,
        prompt_eval_count: 2,
        eval_count: 3,
      }),
      { headers: { 'content-type': 'application/json' } },
      ));
    vi.stubGlobal('fetch', fetchMock);
    const limiter = { consume: vi.fn() };
    const tracker = { record: vi.fn() };
    const factory = new LlmClientFactory(createCatalog(), { limiter, tracker });

    const first = factory.create({ provider: 'ollama', model: 'first-model' });
    const second = factory.create({ provider: 'ollama', model: 'second-model' });
    await first.ask({ prompt: 'first' });
    await second.ask({ prompt: 'second' });

    expect(limiter.consume).toHaveBeenCalledTimes(2);
    expect(tracker.record).toHaveBeenCalledTimes(2);
    expect(tracker.record).toHaveBeenNthCalledWith(1, expect.objectContaining({
      provider: 'ollama',
      model: 'first-model',
      providerRequests: 1,
    }));
    expect(tracker.record).toHaveBeenNthCalledWith(2, expect.objectContaining({
      provider: 'ollama',
      model: 'second-model',
      providerRequests: 1,
    }));
  });

  it('raises safe stable errors for invalid provider, model, and configuration', () => {
    const catalog = createCatalog();
    const factory = new LlmClientFactory(catalog);

    expect(() => factory.create({ provider: 'unknown', model: 'model' })).toThrowError(
      expect.objectContaining({ code: 'LLM_PROVIDER_NOT_ENABLED' }),
    );
    vi.stubEnv('OPENAI_API_KEY', 'configured');
    (catalog.findActiveModel as ReturnType<typeof vi.fn>).mockReturnValue(undefined);
    expect(() => factory.create({ provider: 'openai', model: 'missing' })).toThrowError(
      expect.objectContaining({ code: 'LLM_MODEL_NOT_AVAILABLE' }),
    );
    (catalog.findActiveModel as ReturnType<typeof vi.fn>).mockReturnValue({ type: 'chat' });
    vi.unstubAllEnvs();
    expect(() => factory.create({ provider: 'openai', model: 'model' })).toThrowError(
      expect.objectContaining({
        code: 'LLM_INCOMPLETE_CONFIGURATION',
        message: expect.not.stringContaining('configured'),
      }),
    );
  });
});
