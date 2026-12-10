import type {
  LlmClientFactory,
  LlmResponse,
  SystemPromptInteractionPort,
} from '../../ports/index.js';
import type {
  GuardrailResult,
  GuardrailsService,
} from '../../services/index.js';
import { CODIGO_CON_PROBLEMAS } from './problematic-code.js';
import { CODE_REVIEWER_PROMPT } from './prompts/index.js';

/** Result of a System Prompt execution. */
export type SystemPromptResult =
  | {
      status: 'completed';
      problematicCode: string;
      response: LlmResponse;
    }
  | {
      status: 'rejected';
      guardrail: GuardrailResult;
    }
  | {
      status: 'cancelled';
    };

/** Orchestrates one guarded code review using a provider-neutral system prompt. */
export class SystemPromptUseCase {
  /** Creates a System Prompt use case with shared application dependencies.
   *
   * @param guardrails Service used to validate the fixed review prompt.
   * @param factory Factory used to create the selected provider-neutral client.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
  ) {}

  /** Runs the interactive System Prompt flow.
   *
   * @param interaction Port that coordinates model selection.
   * @returns Completed, rejected, or cancelled execution result.
   */
  public async execute(
    interaction: SystemPromptInteractionPort,
  ): Promise<SystemPromptResult> {
    // Obtain the model before building the fixed review prompt.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Build the prompt that contains the fixed problematic code sample.
    const prompt =
      `Revisa este código:\n` +
      `\`\`\`javascript\n${CODIGO_CON_PROBLEMAS}\`\`\``;

    // Validate the complete prompt before creating a provider client.
    const guardrail = this.guardrails.checkInput(prompt);
    if (!guardrail.safe) {
      return { status: 'rejected', guardrail };
    }

    // Create and invoke the selected client with the specialized system prompt.
    const client = this.factory.create(selection);
    const response = await client.ask({
      prompt: guardrail.sanitized,
      systemPrompt: CODE_REVIEWER_PROMPT,
    });

    return {
      status: 'completed',
      problematicCode: CODIGO_CON_PROBLEMAS,
      response,
    };
  }
}
