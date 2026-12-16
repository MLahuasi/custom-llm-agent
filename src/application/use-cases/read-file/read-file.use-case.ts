import type {
  LlmClientFactory,
  LlmResponse,
  ReadFileInteractionPort,
  SourceFile,
  SourceFileReader,
} from '../../ports/index.js';
import type {
  GuardrailResult,
  GuardrailsService,
} from '../../services/index.js';
import {
  readFileConfigurationInvalidError,
  sourceFileEmptyError,
} from '../../../shared/index.js';
import { CODE_REVIEWER_PROMPT } from './prompts/index.js';

const REVIEW_QUESTION = 'Analiza este código fuente';

/** Maximum complete prompt size accepted by the fixed Read File example. */
export const DEFAULT_READ_FILE_MAX_INPUT_LENGTH = 16_000;

/** Per-request output-token budget for the fixed Read File review. */
const READ_FILE_MAX_OUTPUT_TOKENS = 4_096;

/** Result of a Read File execution. */
export type ReadFileResult =
  | {
      status: 'completed';
      sourceFile: SourceFile;
      response: LlmResponse;
    }
  | {
      status: 'rejected';
      guardrail: GuardrailResult;
    }
  | {
      status: 'cancelled';
    };

/** Orchestrates a guarded streaming review of the fixed source file. */
export class ReadFileUseCase {
  /** Creates a Read File use case with shared application dependencies.
   *
   * @param guardrails Service used to validate and sanitize the complete prompt.
   * @param factory Factory used to create the selected provider-neutral client.
   * @param sourceFileReader Reader for the fixed source file asset.
   * @param maxInputLength Maximum prompt size accepted by Guardrails.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
    private readonly sourceFileReader: SourceFileReader,
    private readonly maxInputLength: number,
  ) {
    if (!Number.isInteger(maxInputLength) || maxInputLength <= 0) {
      throw readFileConfigurationInvalidError();
    }
  }

  /** Runs the selected-model source review and streams its response.
   *
   * @param interaction Port that coordinates selection and streamed presentation.
   * @returns Completed, rejected, or cancelled execution result.
   */
  public async execute(
    interaction: ReadFileInteractionPort,
  ): Promise<ReadFileResult> {
    // Obtain the model before opening the fixed source asset.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Read the fixed source file and reject an empty asset before contacting an LLM.
    const sourceFile = await this.sourceFileReader.read();
    if (sourceFile.content.length === 0) {
      throw sourceFileEmptyError();
    }

    // Include the complete source in the user prompt without display line numbers.
    const prompt =
      `${REVIEW_QUESTION}\n` +
      `\`\`\`csharp\n${sourceFile.content}\n\`\`\``;

    // Reject oversized prompts before Guardrails can silently truncate them.
    if (prompt.length > this.maxInputLength) {
      return {
        status: 'rejected',
        guardrail: {
          safe: false,
          sanitized: '',
          code: 'GUARDRAIL_INPUT_TOO_LONG',
          reason: 'El archivo y la pregunta superan el límite configurado.',
        },
      };
    }

    // Validate the complete prompt before creating the provider client.
    const guardrail = this.guardrails.checkInput(prompt, this.maxInputLength);
    if (!guardrail.safe) {
      return { status: 'rejected', guardrail };
    }

    // Create the selected client only after the complete prompt passes validation.
    const client = this.factory.create(selection);
    interaction.presentSourceFile(sourceFile);
    interaction.beginResponse();

    // Stream exactly once without sending tools or a tool executor.
    const response = await client.stream({
      prompt: guardrail.sanitized,
      systemPrompt: CODE_REVIEWER_PROMPT,
      maxTokens: READ_FILE_MAX_OUTPUT_TOKENS,
      onChunk: (chunk) => {
        interaction.writeChunk(chunk);
      },
    });

    return {
      status: 'completed',
      sourceFile,
      response,
    };
  }
}
