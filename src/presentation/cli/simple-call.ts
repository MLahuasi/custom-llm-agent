import type {
  LlmSelectorService,
  SimpleCallInteractionPort,
} from '../../application/index.js';
import { runLlmSelector } from './llm-selector.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies required by the Simple Call CLI interaction adapter. */
export interface SimpleCallCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Adapts the shared CLI readline interface to the Simple Call port. */
export class SimpleCallCliInteraction implements SimpleCallInteractionPort {
  private readonly output: Writable;

  /** Creates an interaction adapter using the menu's shared readline session.
   *
   * @param dependencies Selector and shared CLI input/output dependencies.
   */
  public constructor(
    private readonly dependencies: SimpleCallCliInteractionDependencies,
  ) {
    this.output = dependencies.output ?? process.stdout;
  }

  /** Runs the reusable provider and model selector.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  public async selectLlm() {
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
        question = await this.dependencies.readline.question('Ingresa tu pregunta: ');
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
}
