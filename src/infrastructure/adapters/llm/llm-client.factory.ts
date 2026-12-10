import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import Groq from 'groq-sdk';
import type { Fetch } from 'ollama';
import OpenAI from 'openai';
import type {
  LlmCatalogReader,
  LlmClient,
  LlmClientFactory as LlmClientFactoryPort,
  LlmSelection,
  LlmExecutionDependencies,
} from '../../../application/index.js';
import {
  incompleteConfigurationError,
  modelNotAvailableError,
  providerNotEnabledError,
} from '../../../application/services/llm-selection/index.js';
import {
  ENVIRONMENT_VARIABLES,
  optionalEnv,
} from '../../../shared/index.js';
import { AnthropicClient } from './anthropic/client.js';
import { GeminiClient } from './gemini/client.js';
import { GroqClient } from './groq/client.js';
import { OllamaClient } from './ollama/client.js';
import { OpenAiClient } from './openai/client.js';

/** Creates provider-neutral clients from validated catalog selections. */
export class LlmClientFactory implements LlmClientFactoryPort {
  /** Creates a factory backed by the active model catalog.
   *
   * @param catalog Reader used to validate active chat models.
   * @param dependencies Optional shared policies for limiting and tracking calls.
   */
  public constructor(
    private readonly catalog: LlmCatalogReader,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {}

  /** Creates a new provider adapter for one active chat model.
   *
   * @param selection Provider and model to instantiate.
   * @returns A newly constructed provider-neutral LLM client.
   */
  public create(selection: LlmSelection): LlmClient {
    // Reject unknown providers before reading provider credentials or constructing SDKs.
    if (!isSupportedProvider(selection.provider)) {
      throw providerNotEnabledError(selection.provider);
    }

    // Validate the catalog identity before creating any provider client.
    const catalogModel = this.catalog.findActiveModel(
      selection.provider,
      selection.model,
      'chat',
    );
    if (!catalogModel) {
      throw modelNotAvailableError(selection.provider, selection.model);
    }

    // Build a fresh adapter on every call and keep SDK types inside infrastructure.
    switch (selection.provider) {
      case 'anthropic':
        return this.createAnthropic(selection.model);
      case 'openai':
        return this.createOpenAi(selection.model);
      case 'gemini':
        return this.createGemini(selection.model);
      case 'groq':
        return this.createGroq(selection.model);
      case 'ollama':
        return this.createOllama(selection.model);
    }
  }

  /** Creates an Anthropic adapter using the current API key.
   *
   * @param model Anthropic model identifier.
   * @returns Newly constructed Anthropic adapter.
   */
  private createAnthropic(model: string): LlmClient {
    // Read the credential immediately before constructing the provider SDK.
    const apiKey = this.requiredConfiguration(
      'anthropic',
      ENVIRONMENT_VARIABLES.anthropicApiKey,
    );
    return new AnthropicClient(
      new Anthropic({ apiKey }),
      model,
      undefined,
      this.dependencies,
    );
  }

  /** Creates an OpenAI adapter using the current API key.
   *
   * @param model OpenAI model identifier.
   * @returns Newly constructed OpenAI adapter.
   */
  private createOpenAi(model: string): LlmClient {
    // Read the credential immediately before constructing the provider SDK.
    const apiKey = this.requiredConfiguration(
      'openai',
      ENVIRONMENT_VARIABLES.openAiApiKey,
    );
    // Embedding configuration is optional and does not affect chat client creation.
    const embeddingModel = optionalEnv(ENVIRONMENT_VARIABLES.openAiEmbeddingModel);
    return new OpenAiClient(
      new OpenAI({ apiKey }),
      model,
      embeddingModel,
      undefined,
      this.dependencies,
    );
  }

  /** Creates a Gemini adapter using the current API key.
   *
   * @param model Gemini model identifier.
   * @returns Newly constructed Gemini adapter.
   */
  private createGemini(model: string): LlmClient {
    // Read the credential immediately before constructing the provider SDK.
    const apiKey = this.requiredConfiguration(
      'gemini',
      ENVIRONMENT_VARIABLES.geminiApiKey,
    );
    return new GeminiClient(
      new GoogleGenAI({ apiKey }),
      model,
      undefined,
      this.dependencies,
    );
  }

  /** Creates a Groq adapter using the current API key.
   *
   * @param model Groq model identifier.
   * @returns Newly constructed Groq adapter.
   */
  private createGroq(model: string): LlmClient {
    // Read the credential immediately before constructing the provider SDK.
    const apiKey = this.requiredConfiguration(
      'groq',
      ENVIRONMENT_VARIABLES.groqApiKey,
    );
    return new GroqClient(
      new Groq({ apiKey }),
      model,
      undefined,
      this.dependencies,
    );
  }

  /** Creates an Ollama adapter using the current base URL.
   *
   * @param model Ollama model identifier.
   * @returns Newly constructed Ollama adapter.
   */
  private createOllama(model: string): LlmClient {
    // Read the host immediately before constructing the provider adapter.
    const host = this.requiredConfiguration(
      'ollama',
      ENVIRONMENT_VARIABLES.ollamaBaseUrl,
    );

    // Add authentication only when an optional key is configured.
    const apiKey = optionalEnv(ENVIRONMENT_VARIABLES.ollamaApiKey);
    if (apiKey) {
      return new OllamaClient(
        host,
        model,
        {},
        createBearerFetch(apiKey),
        this.dependencies,
      );
    }

    return new OllamaClient(host, model, {}, fetch, this.dependencies);
  }

  /** Reads required provider configuration without exposing its value.
   *
   * @param provider Provider requiring configuration.
   * @param variableName Environment variable name to read.
   * @returns The configured, non-blank value.
   */
  private requiredConfiguration(provider: string, variableName: string): string {
    // Treat absent and blank values identically while preserving safe error context.
    const value = optionalEnv(variableName);
    if (!value) {
      throw incompleteConfigurationError(provider, variableName);
    }

    return value;
  }
}

/** Checks whether a provider has a supported infrastructure adapter.
 *
 * @param provider Provider identifier to inspect.
 * @returns True when the provider has a factory branch.
 */
function isSupportedProvider(provider: string): provider is
  | 'anthropic'
  | 'openai'
  | 'gemini'
  | 'groq'
  | 'ollama' {
  return (
    provider === 'anthropic' ||
    provider === 'openai' ||
    provider === 'gemini' ||
    provider === 'groq' ||
    provider === 'ollama'
  );
}

/** Creates an Ollama fetch implementation that adds a Bearer authorization header.
 *
 * @param apiKey Optional Ollama API key already validated as non-blank.
 * @returns Fetch implementation that preserves request options and adds authentication.
 */
function createBearerFetch(apiKey: string): Fetch {
  return (input, init) => {
    // Copy caller headers before adding authentication without mutating the request.
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${apiKey}`);

    return fetch(input, { ...init, headers });
  };
}
