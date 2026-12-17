import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmCatalogModel, LlmCatalogReader } from '../../../../../src/application/index.js';
import { LlmSelectorService } from '../../../../../src/application/index.js';

/** Builds a catalog row for selector tests. */
function model(
  provider: string,
  name: string,
  type: LlmCatalogModel['type'] = 'chat',
  isActive = true,
  inputPricePerMillion: number | null = null,
  outputPricePerMillion: number | null = null,
): LlmCatalogModel {
  return {
    provider,
    model: name,
    type,
    inputPricePerMillion,
    outputPricePerMillion,
    isActive,
    updatedAt: '2026-12-08T00:00:00.000Z',
  };
}

describe('LlmSelectorService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('filters providers by configured credentials and sorts selections', () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
    vi.stubEnv('OLLAMA_BASE_URL', 'http://ollama.test');

    const catalog = {
      listActiveModels: vi.fn().mockReturnValue([
        model('openai', 'zeta'),
        model('openai', 'alpha'),
        model('ollama', 'llama'),
        model('anthropic', 'claude'),
        model('openai', 'inactive', 'chat', false),
        model('openai', 'embedding', 'embedding'),
      ]),
    } as unknown as LlmCatalogReader;
    const service = new LlmSelectorService(catalog);

    expect(service.listAvailableSelections()).toEqual([
      { provider: 'ollama', model: 'llama' },
      { provider: 'openai', model: 'alpha' },
      { provider: 'openai', model: 'zeta' },
    ]);
    expect(catalog.listActiveModels).toHaveBeenCalledWith({ type: 'chat' });
  });

  it('enables Ollama with a URL and without an API key', () => {
    vi.stubEnv('OLLAMA_BASE_URL', 'http://ollama.test');

    const catalog = {
      listActiveModels: () => [model('ollama', 'llama')],
    } as unknown as LlmCatalogReader;

    expect(new LlmSelectorService(catalog).listAvailableProviders()).toEqual(['ollama']);
  });

  it('orders models by input price and places unknown prices last', () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
    const catalog = {
      listActiveModels: () => [
        model('openai', 'unknown', 'chat', true, null, null),
        model('openai', 'expensive', 'chat', true, 3, 8),
        model('openai', 'cheap', 'chat', true, 1, 4),
      ],
    } as unknown as LlmCatalogReader;

    expect(new LlmSelectorService(catalog).listAvailableModelOptions('openai'))
      .toEqual([
        expect.objectContaining({ model: 'cheap', inputPricePerMillion: 1 }),
        expect.objectContaining({ model: 'expensive', inputPricePerMillion: 3 }),
        expect.objectContaining({ model: 'unknown', inputPricePerMillion: null }),
      ]);
  });

  it('filters model options by embedding type when requested', () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
    const catalog = {
      listActiveModels: vi.fn().mockReturnValue([
        model('openai', 'chat-model'),
        model('openai', 'text-embedding-3-small', 'embedding'),
        model('openai', 'text-embedding-3-large', 'embedding'),
      ]),
    } as unknown as LlmCatalogReader;

    expect(
      new LlmSelectorService(catalog).listAvailableModelOptions(
        'openai',
        'embedding',
      ).map(({ model: name }) => name),
    ).toEqual(['text-embedding-3-large', 'text-embedding-3-small']);
    expect(catalog.listActiveModels).toHaveBeenCalledWith({ type: 'embedding' });
  });
});
