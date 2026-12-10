import type {
  LlmClientFactory,
  LlmResponse,
  SimpleCallInteractionPort,
} from '../../ports/index.js';
import type {
  GuardrailResult,
  GuardrailsService,
} from '../../services/index.js';

/** Result of a Simple Call execution. */
export type SimpleCallResult =
  | {
      status: 'completed';
      sanitizedQuestion: string;
      response: LlmResponse;
    }
  | {
      status: 'rejected';
      guardrail: GuardrailResult;
    }
  | {
      status: 'cancelled';
    };

/** Orchestrates one guarded, provider-neutral Simple Call execution. */
export class SimpleCallUseCase {
  /** Creates a Simple Call use case with shared application dependencies.
   *
   * @param guardrails Service used to validate and sanitize the user question.
   * @param factory Factory used to create the selected provider-neutral client.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
  ) {}

  /** Runs the interactive Simple Call flow.
   *
   * @param interaction Port that coordinates model selection and question input.
   * @returns Completed, rejected, or cancelled execution result.
   */
  public async execute(
    interaction: SimpleCallInteractionPort,
  ): Promise<SimpleCallResult> {
    // Obtain the model before asking for the question.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Stop the flow when the user closes or cancels the question prompt.
    const question = await interaction.askQuestion();
    if (question === null) {
      return { status: 'cancelled' };
    }

    // Validate the original question before creating a provider client.
    const guardrail = this.guardrails.checkInput(question);
    if (!guardrail.safe) {
      return { status: 'rejected', guardrail };
    }

    // Create and invoke the selected client with the sanitized prompt only.
    const client = this.factory.create(selection);
    const response = await client.ask({ prompt: guardrail.sanitized });

    return {
      status: 'completed',
      sanitizedQuestion: guardrail.sanitized,
      response,
    };
  }
}
