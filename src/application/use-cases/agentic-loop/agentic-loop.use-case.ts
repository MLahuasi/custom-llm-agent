import type {
  AgenticLoopInteractionPort,
  LlmClientFactory,
} from '../../ports/index.js';
import type {
  CustomToolRegistry,
  GuardrailResult,
  GuardrailsService,
} from '../../services/index.js';
import { ConversationService } from '../../services/index.js';
import { getSafeErrorSummary, handleError } from '../../../shared/index.js';
import {
  AGENTIC_LOOP_DOCUMENTATION_ASSISTANT_PROMPT,
} from './prompts/index.js';
import type { AgenticLoopResult } from './agentic-loop.result.js';

/** Orchestrates a guarded, tool-enabled streaming conversation session. */
export class AgenticLoopUseCase {
  /** Creates the agent session with shared guardrails, client factory and tools.
   *
   * @param guardrails Service used to validate each user question.
   * @param factory Factory used to create the selected provider-neutral client.
   * @param tools Read-only custom tools available to the agent.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
    private readonly tools: CustomToolRegistry,
  ) {}

  /** Runs a new interactive agent conversation until it closes or exits.
   *
   * @param interaction Port that coordinates session input and streaming output.
   * @returns The reason the Agentic Loop session ended.
   */
  public async execute(
    interaction: AgenticLoopInteractionPort,
  ): Promise<AgenticLoopResult> {
    // Select the provider once and avoid creating a conversation on cancellation.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Fix one client and conversation for the lifetime of this session.
    const client = this.factory.create(selection);
    const conversation = new ConversationService(
      (request) => client.stream(request),
      { systemPrompt: AGENTIC_LOOP_DOCUMENTATION_ASSISTANT_PROMPT },
    );

    interaction.writeTools(this.tools.definitions);
    interaction.showCommands();

    // Process sequential inputs against the same confirmed conversation history.
    while (true) {
      const input = await interaction.readInput();
      if (input === null) {
        return { status: 'closed' };
      }

      if (input.trim().length === 0) {
        continue;
      }

      const command = input.trim();

      // Handle session commands before guardrails so they never become prompts.
      if (command === '/clear') {
        conversation.clear();
        interaction.writeNotice('La conversación y sus estadísticas fueron limpiadas.');
        continue;
      }
      if (command === '/stats') {
        interaction.writeStats(conversation.stats);
        continue;
      }
      if (command === '/tools') {
        interaction.writeTools(this.tools.definitions);
        continue;
      }
      if (command === '/usage') {
        interaction.writeUsage();
        continue;
      }
      if (command === '/history') {
        interaction.writeHistory(conversation.history);
        continue;
      }
      if (command === '/exit' || command === '/salida') {
        interaction.writeSummary(conversation.stats);
        return { status: 'exited' };
      }
      if (command.startsWith('/')) {
        interaction.writeNotice(
          'Comandos disponibles: /clear, /stats, /tools, /usage, /history, /exit, /salida.',
        );
        continue;
      }

      const guardrail = this.guardrails.checkInput(input);
      if (!guardrail.safe) {
        this.writeGuardrailNotice(interaction, guardrail);
        continue;
      }

      interaction.beginResponse(guardrail.sanitized);
      try {
        // Keep confirmed history unchanged when the provider or tool loop fails.
        await conversation.send(guardrail.sanitized, {
          tools: this.tools.definitions,
          toolExecutor: this.tools.executor,
          onChunk: (chunk) => interaction.writeChunk(chunk),
        });
      } catch (error) {
        // Report only a registered safe summary and allow another user turn.
        handleError(error);
        const summary = getSafeErrorSummary(error);
        interaction.writeNotice(
          `La respuesta quedó incompleta. ${summary.message}`,
        );
        continue;
      }

      interaction.showTurnCommands();
    }
  }

  /** Reports a safe policy reason for a rejected prompt.
   *
   * @param interaction Port used to present the rejection.
   * @param guardrail Rejection returned by the shared guardrails service.
   */
  private writeGuardrailNotice(
    interaction: AgenticLoopInteractionPort,
    guardrail: GuardrailResult,
  ): void {
    interaction.writeNotice(
      guardrail.reason ?? 'La pregunta fue rechazada por Guardrails.',
    );
  }
}
