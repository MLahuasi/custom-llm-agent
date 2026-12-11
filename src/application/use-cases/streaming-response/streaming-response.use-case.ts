import type {
  LlmClientFactory,
  LlmResponse,
  StreamingResponseInteractionPort,
} from '../../ports/index.js';
import type {
  GuardrailResult,
  GuardrailsService,
} from '../../services/index.js';
import { DOCUMENTATION_ASSISTANT_PROMPT } from './prompts/index.js';

/** Result of a Streaming Response execution. */
export type StreamingResponseResult =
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

/** Orchestrates one guarded, provider-neutral streaming response. */
export class StreamingResponseUseCase {
  /** Creates a Streaming Response use case with shared application dependencies.
   *
   * @param guardrails Service used to validate and sanitize the user question.
   * @param factory Factory used to create the selected provider-neutral client.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
  ) {}

  /** Runs the interactive Streaming Response flow.
   *
   * @param interaction Port that coordinates selection, input, and streaming output.
   * @returns Completed, rejected, or cancelled execution result.
   */
  public async execute(
    interaction: StreamingResponseInteractionPort,
  ): Promise<StreamingResponseResult> {
    // Obtain the model before asking for the question.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Keep asking until the interaction is cancelled or provides non-whitespace input.
    let question: string | null = null;
    do {
      question = await interaction.askQuestion();
      if (question === null) {
        return { status: 'cancelled' };
      }
    } while (question.trim().length === 0);

    // Validate the original question before creating a provider client.
    const guardrail = this.guardrails.checkInput(question);
    if (!guardrail.safe) {
      return { status: 'rejected', guardrail };
    }

    // Create the selected client only after the question has passed guardrails.
    const client = this.factory.create(selection);

    // Start the presentation before streaming so an empty response is still represented.
    interaction.beginResponse(guardrail.sanitized);

    // Stream exactly once with the sanitized question and specialized system prompt.
    const response = await client.stream({
      prompt: guardrail.sanitized,
      systemPrompt: DOCUMENTATION_ASSISTANT_PROMPT,
      onChunk: (chunk) => {
        interaction.writeChunk(chunk);
      },
    });

    return {
      status: 'completed',
      sanitizedQuestion: guardrail.sanitized,
      response,
    };
  }
}
