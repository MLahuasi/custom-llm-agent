import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmCatalogModel, LlmCatalogReader } from '../../../../src/application/index.js';
import { LlmSelectorService } from '../../../../src/application/index.js';

/** Builds a catalog row for selector tests. */
function model(
  provider: string,
  name: string,
  type: LlmCatalogModel['type'] = 'chat',
  isActive = true,
): LlmCatalogModel {
  return {
    provider,
    model: name,
    type,
    inputPricePerMillion: null,
    outputPricePerMillion: null,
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
});
