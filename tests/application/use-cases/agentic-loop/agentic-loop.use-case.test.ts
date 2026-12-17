import { describe, expect, it, vi } from "vitest";
import type {
  AgenticLoopInteractionPort,
  CustomToolRegistry,
  LlmClient,
  LlmClientFactory,
  LlmRequest,
  LlmResponse,
  LlmToolDefinition,
} from "../../../../src/application/index.js";
import {
  AgenticLoopUseCase,
  GuardrailsService,
} from "../../../../src/application/index.js";

const selection = { provider: "openai", model: "gpt-test" };

const toolDefinitions: readonly LlmToolDefinition[] = [
  {
    name: "read_file",
    description: "Read a source file.",
    inputSchema: { type: "object" },
  },
];

/** Creates a normalized LLM response for a successful conversation turn. */
function createResponse(text: string): LlmResponse {
  return {
    text,
    usage: {
      provider: selection.provider,
      model: selection.model,
      providerRequests: 1,
      inputTokens: 8,
      outputTokens: 7,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates an agent interaction double that yields configured input lines. */
function createInteraction(
  inputs: Array<string | null>,
): AgenticLoopInteractionPort {
  const readInput = vi.fn();
  for (const input of inputs) {
    readInput.mockResolvedValueOnce(input);
  }

  return {
    selectLlm: vi.fn().mockResolvedValue(selection),
    readInput,
    showCommands: vi.fn(),
    showTurnCommands: vi.fn(),
    beginResponse: vi.fn(),
    writeChunk: vi.fn(),
    writeNotice: vi.fn(),
    writeGuardrailRejection: vi.fn(),
    writeStats: vi.fn(),
    writeTools: vi.fn(),
    writeHistory: vi.fn(),
    writeUsage: vi.fn(),
    writeSummary: vi.fn(),
  };
}

/** Creates a provider-neutral client double for an agent session. */
function createClient(stream: LlmClient["stream"]): LlmClient {
  return {
    ask: vi.fn(),
    stream,
  };
}

/** Creates the registry contract passed to the agent use case. */
function createRegistry(): CustomToolRegistry {
  return {
    definitions: toolDefinitions,
    executor: { execute: vi.fn().mockResolvedValue({ ok: true }) },
  };
}

describe("AgenticLoopUseCase commands", () => {
  it("shows confirmed complete history and the registered tools on request", async () => {
    const interaction = createInteraction([
      "  ¿Qué contiene el archivo?  ",
      "  /history ",
      "/tools",
      "/exit",
    ]);
    const stream = vi.fn().mockImplementation(async (request: LlmRequest) => {
      await request.onChunk?.("respuesta completa");
      return createResponse("respuesta completa");
    });
    const factory = {
      create: vi.fn().mockReturnValue(createClient(stream)),
    } as unknown as LlmClientFactory;
    const guardrails = {
      checkInput: vi.fn().mockReturnValue({
        safe: true,
        sanitized: "¿Qué contiene el archivo?",
      }),
    } as unknown as GuardrailsService;

    const result = await new AgenticLoopUseCase(
      guardrails,
      factory,
      createRegistry(),
    ).execute(interaction);

    expect(result).toEqual({ status: "exited" });
    expect(interaction.writeTools).toHaveBeenNthCalledWith(1, toolDefinitions);
    expect(interaction.writeTools).toHaveBeenNthCalledWith(2, toolDefinitions);
    expect(interaction.writeHistory).toHaveBeenCalledWith([
      { role: "user", content: "¿Qué contiene el archivo?" },
      { role: "assistant", content: "respuesta completa" },
    ]);
    expect(interaction.writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ turns: 1 }),
    );
    expect(guardrails.checkInput).toHaveBeenCalledTimes(1);
    expect(stream).toHaveBeenCalledWith(
      expect.objectContaining({
        tools: toolDefinitions,
        toolExecutor: expect.any(Object),
      }),
    );
  });

  it("clears only local conversation state and delegates global usage unchanged", async () => {
    const interaction = createInteraction([
      "pregunta",
      "/stats",
      "/usage",
      "/clear",
      "/stats",
      "/history",
      "/usage",
      "/exit",
    ]);
    const stream = vi.fn().mockResolvedValue(createResponse("respuesta"));
    const factory = {
      create: vi.fn().mockReturnValue(createClient(stream)),
    } as unknown as LlmClientFactory;
    const guardrails = {
      checkInput: vi.fn().mockReturnValue({
        safe: true,
        sanitized: "pregunta",
      }),
    } as unknown as GuardrailsService;

    const result = await new AgenticLoopUseCase(
      guardrails,
      factory,
      createRegistry(),
    ).execute(interaction);

    expect(result).toEqual({ status: "exited" });
    expect(interaction.writeStats).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ turns: 1, providerRequests: 1 }),
    );
    expect(interaction.writeStats).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        turns: 0,
        providerRequests: 0,
        inputTokens: 0,
        outputTokens: 0,
        toolsUsedLastTurn: [],
      }),
    );
    expect(interaction.writeNotice).toHaveBeenCalledWith(
      "La conversación y sus estadísticas fueron limpiadas.",
    );
    expect(interaction.writeHistory).toHaveBeenCalledWith([]);
    expect(interaction.writeUsage).toHaveBeenCalledTimes(2);
    expect(interaction.writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ turns: 0 }),
    );
    expect(guardrails.checkInput).toHaveBeenCalledTimes(1);
    expect(stream).toHaveBeenCalledTimes(1);
  });

  it.each(["/exit", "/salida"])(
    "ends the session on the exact %s command without passing it to Guardrails",
    async (command) => {
      const interaction = createInteraction([` ${command} `]);
      const guardrails = {
        checkInput: vi.fn(),
      } as unknown as GuardrailsService;
      const factory = {
        create: vi.fn().mockReturnValue(createClient(vi.fn())),
      } as unknown as LlmClientFactory;

      const result = await new AgenticLoopUseCase(
        guardrails,
        factory,
        createRegistry(),
      ).execute(interaction);

      expect(result).toEqual({ status: "exited" });
      expect(interaction.writeSummary).toHaveBeenCalledWith(
        expect.objectContaining({ turns: 0 }),
      );
      expect(guardrails.checkInput).not.toHaveBeenCalled();
    },
  );

  it("ignores blank input and reports unknown slash commands without Guardrails", async () => {
    const interaction = createInteraction(["   ", "/Usage", null]);
    const guardrails = { checkInput: vi.fn() } as unknown as GuardrailsService;
    const factory = {
      create: vi.fn().mockReturnValue(createClient(vi.fn())),
    } as unknown as LlmClientFactory;

    const result = await new AgenticLoopUseCase(
      guardrails,
      factory,
      createRegistry(),
    ).execute(interaction);

    expect(result).toEqual({ status: "closed" });
    expect(guardrails.checkInput).not.toHaveBeenCalled();
    expect(interaction.writeNotice).toHaveBeenCalledWith(
      "Comandos disponibles: /clear, /stats, /tools, /usage, /history, /exit, /salida.",
    );
  });

  it("preserves partial output and only confirms successful turns after a stream failure", async () => {
    const interaction = createInteraction([
      "pregunta fallida",
      "pregunta posterior",
      "/stats",
      "/history",
      "/exit",
    ]);
    const requests: LlmRequest[] = [];
    const stream = vi.fn().mockImplementation(async (request: LlmRequest) => {
      requests.push(request);
      if (requests.length === 1) {
        await request.onChunk?.("fragmento parcial");
        throw new Error("secret-token=never-show-this");
      }

      await request.onChunk?.("respuesta completa");
      return createResponse("respuesta completa");
    });
    const factory = {
      create: vi.fn().mockReturnValue(createClient(stream)),
    } as unknown as LlmClientFactory;
    const guardrails = {
      checkInput: vi.fn((input: string) => ({
        safe: true,
        sanitized: input,
      })),
    } as unknown as GuardrailsService;

    const result = await new AgenticLoopUseCase(
      guardrails,
      factory,
      createRegistry(),
    ).execute(interaction);

    expect(result).toEqual({ status: "exited" });
    expect(interaction.writeChunk).toHaveBeenNthCalledWith(
      1,
      "fragmento parcial",
    );
    expect(interaction.writeChunk).toHaveBeenNthCalledWith(
      2,
      "respuesta completa",
    );
    expect(interaction.writeNotice).toHaveBeenCalledWith(
      "La respuesta quedó incompleta. Causa: ocurrió un error inesperado.",
    );
    expect(interaction.writeNotice).toHaveBeenLastCalledWith(
      expect.not.stringContaining("never-show-this"),
    );
    expect(requests[0]).toMatchObject({
      prompt: "pregunta fallida",
      history: [],
    });
    expect(requests[1]).toMatchObject({
      prompt: "pregunta posterior",
      history: [],
    });
    expect(interaction.writeStats).toHaveBeenCalledWith(
      expect.objectContaining({
        turns: 1,
        providerRequests: 1,
        inputTokens: 8,
        outputTokens: 7,
      }),
    );
    expect(interaction.writeHistory).toHaveBeenCalledWith([
      { role: "user", content: "pregunta posterior" },
      { role: "assistant", content: "respuesta completa" },
    ]);
    expect(interaction.showTurnCommands).toHaveBeenCalledTimes(1);
  });

  it("continues after a Guardrails rejection without adding it to conversation history", async () => {
    const interaction = createInteraction([
      "entrada rechazada",
      "pregunta válida",
      "/history",
      "/exit",
    ]);
    const stream = vi.fn().mockResolvedValue(createResponse("respuesta"));
    const factory = {
      create: vi.fn().mockReturnValue(createClient(stream)),
    } as unknown as LlmClientFactory;
    const guardrails = {
      checkInput: vi
        .fn()
        .mockReturnValueOnce({
          safe: false,
          sanitized: "entrada rechazada",
          code: "PROMPT_INJECTION_DETECTED",
          reason: "Reformula la pregunta.",
        })
        .mockReturnValueOnce({
          safe: true,
          sanitized: "pregunta válida",
        }),
    } as unknown as GuardrailsService;

    const result = await new AgenticLoopUseCase(
      guardrails,
      factory,
      createRegistry(),
    ).execute(interaction);

    expect(result).toEqual({ status: "exited" });
    expect(interaction.writeGuardrailRejection).toHaveBeenCalledWith(
      expect.objectContaining({
        safe: false,
        reason: "Reformula la pregunta.",
      }),
    );
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "pregunta válida", history: [] }),
    );
    expect(interaction.writeHistory).toHaveBeenCalledWith([
      { role: "user", content: "pregunta válida" },
      { role: "assistant", content: "respuesta" },
    ]);
    expect(interaction.showTurnCommands).toHaveBeenCalledTimes(1);
  });
});
