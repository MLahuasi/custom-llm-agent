import {
  DEV_ASSISTANT_SCENARIOS,
  DevAssistantUseCase,
  GuardrailsService,
} from '../../../../src/application/index.js';
import type {
  CustomToolRegistry,
  DevAssistantInteractionPort,
  DevAssistantScenario,
  LlmClient,
  LlmClientFactory,
  LlmRequest,
  LlmResponse,
} from '../../../../src/application/index.js';
import { describe, expect, it, vi } from 'vitest';

/** Creates the complete interaction port with overridable scenario behavior. */
function createInteraction(overrides: {
  selection?: DevAssistantInteractionPort['selectLlm'];
  question?: DevAssistantInteractionPort['askQuestion'];
} = {}): DevAssistantInteractionPort {
  return {
    selectEmbeddingModel: vi.fn(async () => null),
    selectLlm:
      overrides.selection ??
      vi.fn(async () => ({ provider: 'openai', model: 'gpt-test' })),
    askQuestion: overrides.question ?? vi.fn(async () => 'Explain the requested behavior.'),
    showScenario: vi.fn(),
    writeChunk: vi.fn(),
    writeNotice: vi.fn(),
    writeGuardrailRejection: vi.fn(),
    confirmIssue: vi.fn(async () => ({ status: 'cancelled' as const })),
    writeIssueCreated: vi.fn(),
    writeToolsUsed: vi.fn(),
    writeStats: vi.fn(),
    writeLlmUsage: vi.fn(),
    writeUsage: vi.fn(),
  };
}

/** Creates a valid response with optional output and tool metadata. */
function createResponse(overrides: Partial<LlmResponse> = {}): LlmResponse {
  return {
    text: 'The requested behavior is implemented in the application layer.',
    usage: {
      provider: 'openai',
      model: 'gpt-test',
      providerRequests: 1,
      inputTokens: 20,
      outputTokens: 12,
    },
    toolsUsed: ['read_file'],
    toolCallCount: 1,
    ...overrides,
  };
}

/** Creates the shared guardrails and neutral six-tool registry test doubles. */
function createDependencies(options: {
  stream?: (request: LlmRequest) => Promise<LlmResponse>;
  maxRequests?: number;
} = {}) {
  const requests: LlmRequest[] = [];
  const client: LlmClient = {
    ask: vi.fn(async () => createResponse()),
    stream: vi.fn(async (request) => {
      requests.push(request);
      return options.stream === undefined
        ? (await request.onChunk?.('streamed answer '), createResponse())
        : options.stream(request);
    }),
  };
  const factory: LlmClientFactory = { create: vi.fn(() => client) };
  const tools: CustomToolRegistry = {
    definitions: [
      {
        name: 'read_file',
        description: 'Read one source file.',
        inputSchema: { type: 'object' },
      },
    ],
    executor: { execute: vi.fn(async () => 'tool output') },
  };
  const guardrails = new GuardrailsService({
    maxInputLength: 1_000,
    rateLimit: {
      maxRequest: options.maxRequests ?? 10,
      windowMs: 60_000,
    },
  });
  const useCase = new DevAssistantUseCase(guardrails, factory, tools);
  return { useCase, factory, client, tools, guardrails, requests };
}

describe('DevAssistantUseCase', () => {
  it('runs every scenario with a fresh one-task stream and the shared tools', async () => {
    for (const scenario of DEV_ASSISTANT_SCENARIOS) {
      const dependencies = createDependencies();
      const interaction = createInteraction();

      const result = await dependencies.useCase.execute(scenario, interaction);

      expect(result.status).toBe('completed');
      expect(result.scenario).toBe(scenario);
      expect(interaction.showScenario).toHaveBeenCalledWith(scenario);
      expect(dependencies.factory.create).toHaveBeenCalledWith({
        provider: 'openai',
        model: 'gpt-test',
      });
      expect(dependencies.client.stream).toHaveBeenCalledTimes(1);
      expect(dependencies.requests[0]).toMatchObject({
        prompt: 'Explain the requested behavior.',
        history: [],
        tools: dependencies.tools.definitions,
        toolExecutor: dependencies.tools.executor,
      });
      expect(dependencies.requests[0]?.systemPrompt).toContain(
        scenario === 'documentation-search'
          ? 'search_docs'
          : scenario === 'issue-recording'
            ? 'create_issue'
            : scenario === 'multi-tool-task'
              ? 'search_file_content'
              : 'src/',
      );
      expect(interaction.writeChunk).toHaveBeenCalledWith('streamed answer ');
      expect(interaction.writeToolsUsed).toHaveBeenCalledWith(['read_file']);
      expect(interaction.writeStats).toHaveBeenCalledWith(
        expect.objectContaining({ turns: 1, toolCallsLastTurn: 1 }),
      );
      expect(interaction.writeLlmUsage).toHaveBeenCalledWith(
        createResponse().usage,
      );
    }
  });

  it('does not ask for a question or create a client when model selection is cancelled', async () => {
    const dependencies = createDependencies();
    const interaction = createInteraction({
      selection: vi.fn(async () => null),
    });

    await expect(
      dependencies.useCase.execute('code-exploration', interaction),
    ).resolves.toEqual({
      status: 'cancelled',
      scenario: 'code-exploration',
    });
    expect(interaction.askQuestion).not.toHaveBeenCalled();
    expect(dependencies.factory.create).not.toHaveBeenCalled();
  });

  it('validates the question before creating a client and returns rejection details', async () => {
    const dependencies = createDependencies({ maxRequests: 0 });
    const interaction = createInteraction();

    const result = await dependencies.useCase.execute(
      'documentation-search',
      interaction,
    );

    expect(result.status).toBe('rejected');
    expect(interaction.writeGuardrailRejection).toHaveBeenCalledWith(
      expect.objectContaining({
        safe: false,
        code: 'GUARDRAIL_RATE_LIMIT_EXCEEDED',
      }),
    );
    expect(dependencies.factory.create).not.toHaveBeenCalled();
  });

  it('treats question-input closure as cancellation without invoking the model', async () => {
    const dependencies = createDependencies();
    const interaction = createInteraction({
      question: vi.fn(async () => null),
    });

    await expect(
      dependencies.useCase.execute('multi-tool-task', interaction),
    ).resolves.toEqual({
      status: 'cancelled',
      scenario: 'multi-tool-task',
    });
    expect(dependencies.factory.create).not.toHaveBeenCalled();
  });

  it('preserves streamed chunks and suppresses completion metrics after failure', async () => {
    const dependencies = createDependencies({
      stream: async (request) => {
        await request.onChunk?.('partial response');
        throw new Error('private provider detail');
      },
    });
    const interaction = createInteraction();

    const result = await dependencies.useCase.execute(
      'issue-recording',
      interaction,
    );

    expect(result).toEqual({
      status: 'failed',
      scenario: 'issue-recording',
      errorSummary: 'Causa: ocurrió un error inesperado.',
    });
    expect(interaction.writeChunk).toHaveBeenCalledWith('partial response');
    expect(interaction.writeToolsUsed).not.toHaveBeenCalled();
    expect(interaction.writeStats).not.toHaveBeenCalled();
    expect(interaction.writeLlmUsage).not.toHaveBeenCalled();
  });

  it('does not retain conversation history between separate scenario executions', async () => {
    const dependencies = createDependencies();
    const firstInteraction = createInteraction();
    const secondInteraction = createInteraction();

    await dependencies.useCase.execute('code-exploration', firstInteraction);
    await dependencies.useCase.execute('multi-tool-task', secondInteraction);

    expect(dependencies.requests).toHaveLength(2);
    expect(dependencies.requests.map(({ history }) => history)).toEqual([[], []]);
  });

  it('exposes all four scenario identifiers in the public contract', () => {
    expect(DEV_ASSISTANT_SCENARIOS).toEqual<readonly DevAssistantScenario[]>([
      'code-exploration',
      'documentation-search',
      'multi-tool-task',
      'issue-recording',
    ]);
  });
});
