import type {
  ChatInteractionPort,
  LlmClientFactory,
  LlmResponse,
} from '../../ports/index.js';
import type {
  GuardrailResult,
  GuardrailsService,
} from '../../services/index.js';
import { ConversationService } from '../../services/conversation/index.js';
import { getSafeErrorSummary } from '../../../shared/index.js';
import { CHAT_DOCUMENTATION_ASSISTANT_PROMPT } from './prompts/index.js';

/** Result of a Chat session. */
export type ChatResult =
  | { status: 'cancelled' }
  | { status: 'closed' }
  | { status: 'exited' };

/** Orchestrates a guarded in-memory chat session for one selected LLM. */
export class ChatUseCase {
  /** Creates Chat with the shared guardrails service and neutral client factory.
   *
   * @param guardrails Service used to validate each user question.
   * @param factory Factory used to create the selected provider-neutral client.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
  ) {}

  /** Runs a new interactive conversation until the interaction closes or exits.
   *
   * @param interaction Port that coordinates session input and streaming output.
   * @returns The reason the Chat session ended.
   */
  public async execute(interaction: ChatInteractionPort): Promise<ChatResult> {
    // Select the provider once and avoid creating a conversation on cancellation.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Fix one client and one conversation for the lifetime of this execution.
    const client = this.factory.create(selection);
    const conversation = new ConversationService(
      (request) => client.stream(request),
      { systemPrompt: CHAT_DOCUMENTATION_ASSISTANT_PROMPT },
    );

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

      // Handle known commands before guardrails so they never become LLM prompts.
      if (command === '/clear') {
        conversation.clear();
        interaction.writeNotice('La conversación y sus estadísticas fueron limpiadas.');
        continue;
      }
      if (command === '/stats') {
        interaction.writeStats(conversation.stats);
        continue;
      }
      if (command === '/usage') {
        interaction.writeUsage();
        continue;
      }
      if (command === '/exit' || command === '/salida') {
        interaction.writeSummary(conversation.stats);
        return { status: 'exited' };
      }
      if (command.startsWith('/')) {
        interaction.writeNotice(
          'Comandos disponibles: /clear, /stats, /usage, /exit, /salida.',
        );
        continue;
      }

      const guardrail = this.guardrails.checkInput(input);
      if (!guardrail.safe) {
        this.writeGuardrailNotice(interaction, guardrail);
        continue;
      }

      interaction.beginResponse(guardrail.sanitized);
      let response: LlmResponse;
      try {
        // Keep the confirmed history unchanged when a provider turn fails.
        response = await conversation.send(guardrail.sanitized, {
          onChunk: (chunk) => interaction.writeChunk(chunk),
        });
      } catch (error) {
        // Report only a registered safe summary and allow another user turn.
        const summary = getSafeErrorSummary(error);
        interaction.writeNotice(
          `La respuesta quedó incompleta. ${summary.message}`,
        );
        continue;
      }

      this.writeCompletedTurn(interaction, response);
    }
  }

  /** Reports a safe policy reason for a rejected prompt.
   *
   * @param interaction Port used to present the rejection.
   * @param guardrail Rejection returned by the shared guardrails service.
   */
  private writeGuardrailNotice(
    interaction: ChatInteractionPort,
    guardrail: GuardrailResult,
  ): void {
    interaction.writeNotice(
      guardrail.reason ?? 'La pregunta fue rechazada por Guardrails.',
    );
  }

  /** Presents normalized metrics after a successfully confirmed turn.
   *
   * @param interaction Port used to present turn metrics.
   * @param response Completed response returned by the conversation service.
   */
  private writeCompletedTurn(
    interaction: ChatInteractionPort,
    response: LlmResponse,
  ): void {
    interaction.writeTurnUsage(response.usage);
  }
}
