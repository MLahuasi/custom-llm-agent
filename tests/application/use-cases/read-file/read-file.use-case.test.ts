import { describe, expect, it, vi } from 'vitest';
import type {
  GuardrailResult,
  LlmClient,
  LlmClientFactory,
  LlmRequest,
  LlmResponse,
  ReadFileInteractionPort,
  SourceFile,
  SourceFileReader,
} from '../../../../src/application/index.js';
import { GuardrailsService } from '../../../../src/application/index.js';
import {
  CODE_REVIEWER_PROMPT,
  ReadFileUseCase,
} from '../../../../src/application/use-cases/read-file/index.js';

const selection = { provider: 'openai', model: 'gpt-test' };
const sourceFile: SourceFile = {
  content: 'public class Sample { }',
  fileName: 'rest-api.service.cs',
  filePath: 'data/code-review/rest-api.service.cs',
};

/** Creates a normalized response for the Read File use case tests. */
function createResponse(): LlmResponse {
  return {
    text: 'La clase contiene un ejemplo.',
    usage: {
      provider: selection.provider,
      model: selection.model,
      providerRequests: 1,
      inputTokens: 10,
      outputTokens: 7,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates an interaction double with a configurable model selection. */
function createInteraction(
  selectedLlm = selection,
): ReadFileInteractionPort {
  return {
    selectLlm: vi.fn().mockResolvedValue(selectedLlm),
    presentSourceFile: vi.fn(),
    beginResponse: vi.fn(),
    writeChunk: vi.fn(),
  };
}

/** Creates a source reader double for the fixed example file. */
function createSourceFileReader(
  file: SourceFile = sourceFile,
): SourceFileReader {
  return { read: vi.fn().mockResolvedValue(file) };
}

/** Creates a neutral LLM client with a configurable streaming implementation. */
function createClient(stream: LlmClient['stream']): LlmClient {
  return {
    ask: vi.fn(),
    stream,
  };
}

/** Creates Guardrails that accept the complete prompt unchanged. */
function createSafeGuardrails(): GuardrailsService {
  return {
    checkInput: vi.fn().mockImplementation((prompt: string) => ({
      safe: true,
      sanitized: prompt,
    })),
  } as unknown as GuardrailsService;
}

/** Creates a factory that returns the supplied neutral client. */
function createFactory(client: LlmClient): LlmClientFactory {
  return {
    create: vi.fn().mockReturnValue(client),
  } as unknown as LlmClientFactory;
}

describe('ReadFileUseCase', () => {
  it('returns cancelled without reading or validating when selection is cancelled', async () => {
    const interaction = createInteraction(null);
    const reader = createSourceFileReader();
    const guardrails = { checkInput: vi.fn() } as unknown as GuardrailsService;
    const factory = { create: vi.fn() } as unknown as LlmClientFactory;

    const result = await new ReadFileUseCase(
      guardrails,
      factory,
      reader,
      16_000,
    ).execute(interaction);

    expect(result).toEqual({ status: 'cancelled' });
    expect(reader.read).not.toHaveBeenCalled();
    expect(guardrails.checkInput).not.toHaveBeenCalled();
    expect(factory.create).not.toHaveBeenCalled();
  });

  it('rejects a complete prompt exceeding the injected limit without truncating or calling Guardrails', async () => {
    const interaction = createInteraction();
    const reader = createSourceFileReader();
    const guardrails = { checkInput: vi.fn() } as unknown as GuardrailsService;
    const factory = { create: vi.fn() } as unknown as LlmClientFactory;

    const result = await new ReadFileUseCase(
      guardrails,
      factory,
      reader,
      20,
    ).execute(interaction);

    expect(result).toEqual({
      status: 'rejected',
      guardrail: {
        safe: false,
        sanitized: '',
        code: 'GUARDRAIL_INPUT_TOO_LONG',
        reason: 'El archivo y la pregunta superan el límite configurado.',
      },
    });
    expect(guardrails.checkInput).not.toHaveBeenCalled();
    expect(factory.create).not.toHaveBeenCalled();
    expect(interaction.presentSourceFile).not.toHaveBeenCalled();
  });

  it('returns the Guardrails rejection without creating a client', async () => {
    const interaction = createInteraction();
    const guardrail: GuardrailResult = {
      safe: false,
      sanitized: 'prompt sanitizado',
      code: 'PROMPT_INJECTION_DETECTED',
      patternId: 'en.ignore-instructions',
      reason: 'Prompt rejected.',
    };
    const guardrails = {
      checkInput: vi.fn().mockReturnValue(guardrail),
    } as unknown as GuardrailsService;
    const factory = { create: vi.fn() } as unknown as LlmClientFactory;

    const result = await new ReadFileUseCase(
      guardrails,
      factory,
      createSourceFileReader(),
      16_000,
    ).execute(interaction);

    expect(result).toEqual({ status: 'rejected', guardrail });
    expect(factory.create).not.toHaveBeenCalled();
    expect(interaction.presentSourceFile).not.toHaveBeenCalled();
    expect(interaction.beginResponse).not.toHaveBeenCalled();
  });

  it('rejects empty source files before validation or client creation', async () => {
    const interaction = createInteraction();
    const emptyFile: SourceFile = { ...sourceFile, content: '' };
    const guardrails = { checkInput: vi.fn() } as unknown as GuardrailsService;
    const factory = { create: vi.fn() } as unknown as LlmClientFactory;

    await expect(
      new ReadFileUseCase(
        guardrails,
        factory,
        createSourceFileReader(emptyFile),
        16_000,
      ).execute(interaction),
    ).rejects.toMatchObject({ code: 'SOURCE_FILE_EMPTY' });

    expect(guardrails.checkInput).not.toHaveBeenCalled();
    expect(factory.create).not.toHaveBeenCalled();
  });

  it('validates before creating the client and streams the complete source once without tools', async () => {
    const interaction = createInteraction();
    const response = createResponse();
    const stream = vi.fn().mockImplementation(async (request: LlmRequest) => {
      await request.onChunk?.('Revisión ');
      await request.onChunk?.('completada.');
      return response;
    });
    const client = createClient(stream);
    const guardrails = createSafeGuardrails();
    const factory = createFactory(client);

    const result = await new ReadFileUseCase(
      guardrails,
      factory,
      createSourceFileReader(),
      16_000,
    ).execute(interaction);

    const expectedPrompt =
      `Analiza este código fuente\n` +
      `\`\`\`csharp\n${sourceFile.content}\n\`\`\``;
    expect(result).toEqual({
      status: 'completed',
      sourceFile,
      response,
    });
    expect(guardrails.checkInput).toHaveBeenCalledWith(expectedPrompt, 16_000);
    expect(factory.create).toHaveBeenCalledWith(selection);
    expect(guardrails.checkInput.mock.invocationCallOrder[0]).toBeLessThan(
      factory.create.mock.invocationCallOrder[0],
    );
    expect(interaction.presentSourceFile).toHaveBeenCalledWith(sourceFile);
    expect(interaction.beginResponse).toHaveBeenCalledTimes(1);
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream).toHaveBeenCalledWith({
      prompt: expectedPrompt,
      systemPrompt: CODE_REVIEWER_PROMPT,
      maxTokens: 4_096,
      onChunk: expect.any(Function),
    });
    expect(interaction.writeChunk).toHaveBeenNthCalledWith(1, 'Revisión ');
    expect(interaction.writeChunk).toHaveBeenNthCalledWith(2, 'completada.');
  });

  it('streams a prompt above the shared default using the use-case limit without truncating', async () => {
    const interaction = createInteraction();
    const largeSource: SourceFile = {
      ...sourceFile,
      content: 'x'.repeat(9_000),
    };
    const response = createResponse();
    const stream = vi.fn().mockResolvedValue(response);
    const client = createClient(stream);
    const guardrails = new GuardrailsService({
      maxInputLength: 8_000,
      rateLimit: { maxRequest: 2, windowMs: 1_000 },
    });
    const factory = createFactory(client);

    const result = await new ReadFileUseCase(
      guardrails,
      factory,
      createSourceFileReader(largeSource),
      16_000,
    ).execute(interaction);

    const streamedPrompt = stream.mock.calls[0]?.[0].prompt;
    expect(result.status).toBe('completed');
    expect(streamedPrompt).toBe(
      `Analiza este código fuente\n\`\`\`csharp\n${largeSource.content}\n\`\`\``,
    );
    expect(streamedPrompt).not.toContain('Excedía el límite');
    expect(guardrails.remaining).toBe(1);
  });
});
