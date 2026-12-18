import type {
  DevAssistantInteractionPort,
  DevAssistantScenario,
  DevAssistantScenarioResult,
  LlmClientFactory,
} from '../../ports/index.js';
import type {
  CustomToolRegistry,
  GuardrailsService,
} from '../../services/index.js';
import { ConversationService } from '../../services/index.js';
import { getSafeErrorSummary, handleError } from '../../../shared/index.js';

/** Dependencies shared by the four independent Dev Assistant scenarios. */
export interface DevAssistantScenarioDependencies {
  /** Shared heuristic input policy applied before client creation. */
  readonly guardrails: GuardrailsService;
  /** Provider-neutral factory used after a scenario's model is selected. */
  readonly factory: LlmClientFactory;
  /** Six-tool registry shared across scenario executions. */
  readonly tools: CustomToolRegistry;
}

/** Runs one isolated, guarded, tool-enabled streaming scenario. */
export class DevAssistantScenarioUseCase {
  /**
   * Creates one configured scenario runner.
   *
   * @param scenario Stable scenario identifier returned in every outcome.
   * @param systemPrompt Scenario-specific instructions sent with the request.
   * @param dependencies Shared guardrails, client factory and tool registry.
   */
  public constructor(
    private readonly scenario: DevAssistantScenario,
    private readonly systemPrompt: string,
    private readonly dependencies: DevAssistantScenarioDependencies,
  ) {}

  /**
   * Selects a model, validates one question and streams one independent task.
   *
   * @param interaction Port for selection, question input and presentation.
   * @returns Completed, rejected, cancelled or safely failed scenario result.
   */
  public async execute(
    interaction: DevAssistantInteractionPort,
  ): Promise<DevAssistantScenarioResult> {
    // Introduce this scenario before selecting a model or requesting its question.
    interaction.showScenario(this.scenario);

    try {
      // Cancel before creating a client or asking for task input.
      const selection = await interaction.selectLlm(this.scenario);
      if (selection === null) {
        return { status: 'cancelled', scenario: this.scenario };
      }

      // Request one free-form task and treat a closed interaction as cancellation.
      const question = await interaction.askQuestion();
      if (question === null) {
        return { status: 'cancelled', scenario: this.scenario };
      }

      // Validate the complete question before creating a provider client.
      const guardrail = this.dependencies.guardrails.checkInput(question);
      if (!guardrail.safe) {
        interaction.writeGuardrailRejection(guardrail);
        return {
          status: 'rejected',
          scenario: this.scenario,
          guardrail,
        };
      }

      // Give this one-task execution a fresh client and conversation with no old history.
      const client = this.dependencies.factory.create(selection);
      const conversation = new ConversationService(
        (request) => client.stream(request),
        { systemPrompt: this.systemPrompt },
      );

      try {
        // Stream chunks once and use the shared registry's neutral tool executor.
        const response = await conversation.send(guardrail.sanitized, {
          tools: this.dependencies.tools.definitions,
          toolExecutor: this.dependencies.tools.executor,
          onChunk: (chunk) => interaction.writeChunk(chunk),
        });

        // Present final metrics and task statistics only after a completed response.
        interaction.writeToolsUsed(response.toolsUsed);
        interaction.writeStats(conversation.stats);
        interaction.writeLlmUsage(response.usage);
        return {
          status: 'completed',
          scenario: this.scenario,
          response,
          stats: conversation.stats,
        };
      } catch (error) {
        // Preserve any already-written chunks and omit completion-only metrics.
        handleError(error);
        return {
          status: 'failed',
          scenario: this.scenario,
          errorSummary: getSafeErrorSummary(error).message,
        };
      }
    } catch (error) {
      // Convert recoverable interaction or setup failures to the safe public result.
      handleError(error);
      return {
        status: 'failed',
        scenario: this.scenario,
        errorSummary: getSafeErrorSummary(error).message,
      };
    }
  }
}
