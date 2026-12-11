import type {
  LlmSelection,
  LlmSelectorService,
  StreamingResponseInteractionPort,
} from '../../application/index.js';
import { preview } from '../../application/index.js';
import { runLlmSelector } from './llm-selector.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies required by the Streaming Response CLI interaction adapter. */
export interface StreamingResponseCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Adapts the shared CLI session to the Streaming Response interaction port. */
export class StreamingResponseCliInteraction
  implements StreamingResponseInteractionPort
{
  private readonly output: Writable;

  /** Creates an interaction adapter using the menu's shared readline session.
   *
   * @param dependencies Selector and shared CLI input/output dependencies.
   */
  public constructor(
    private readonly dependencies: StreamingResponseCliInteractionDependencies,
  ) {
    this.output = dependencies.output ?? process.stdout;
  }

  /** Runs the reusable provider and model selector.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  public async selectLlm(): Promise<LlmSelection | null> {
    return runLlmSelector({
      selector: this.dependencies.selector,
      readline: this.dependencies.readline,
      output: this.output,
    });
  }

  /** Reads one question through the shared menu readline interface.
   *
   * @returns Trimmed question or null when readline is closed or fails.
   */
  public async askQuestion(): Promise<string | null> {
    while (true) {
      let question: string;

      try {
        question = await this.dependencies.readline.question(
          'Ingresa tu pregunta para validar el streaming: ',
        );
      } catch {
        // Readline closure and input failures return control to the menu safely.
        return null;
      }

      const trimmedQuestion = question.trim();
      if (trimmedQuestion.length > 0) {
        return trimmedQuestion;
      }

      // Empty input is retried without reaching guardrails or an LLM client.
      this.output.write('Debe ingresar una pregunta.\n');
    }
  }

  /** Starts the live response area before the first streamed chunk arrives.
   *
   * @param question Sanitized question being sent to the selected LLM.
   */
  public beginResponse(question: string): void {
    // Explain that this execution validates incremental delivery for the user experience.
    this.output.write('\n╔══════════════════════════╗\n');
    this.output.write('║    Streaming Response    ║\n');
    this.output.write('╚══════════════════════════╝\n');
    this.output.write(
      '⚡ Validando respuesta incremental para mejorar la experiencia de usuario.\n\n',
    );
    this.output.write(`Pregunta: ${preview(question)}\n`);
    this.output.write('Respuesta en tiempo real: ');
  }

  /** Writes one streamed chunk directly to the shared output stream.
   *
   * @param chunk Text chunk received from the provider-neutral LLM client.
   */
  public writeChunk(chunk: string): void {
    this.output.write(chunk);
  }
}
