import type {
  LlmSelectorService,
  SimpleCallResult,
  SimpleCallInteractionPort,
} from '../../application/index.js';
import { preview } from '../../application/index.js';
import { runLlmSelector } from './llm-selector.js';
import { writeLlmUsage } from './usage-utils.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import type { TerminalOutput } from './display-utils.js';

/** Dependencies required by the Simple Call CLI interaction adapter. */
export interface SimpleCallCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Writes one Simple Call result without exposing a complete user prompt. */
export type SimpleCallWrite = (message: string) => void;

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';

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
    let firstPrompt = true;

    while (true) {
      let question: string;

      try {
        const prompt = this.colorLabel(
          'Ingresa tu pregunta:',
          ANSI_GREEN,
        );
        question = await this.dependencies.readline.question(
          `${firstPrompt ? '\n' : ''}${prompt} `,
        );
        firstPrompt = false;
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

  /** Adds terminal coloring to an interaction label when output is a TTY.
   *
   * @param label Text shown before user input.
   * @param color ANSI color sequence for terminal output.
   * @returns Colored or plain label according to the output destination.
   */
  private colorLabel(label: string, color: string): string {
    const terminalOutput = this.output as TerminalOutput;
    return terminalOutput.isTTY ? `${color}${label}${ANSI_RESET}` : label;
  }
}

/** Renders the response and physical usage returned by Simple Call.
 *
 * @param result Result returned by the Simple Call use case.
 * @param write Output callback owned by the current CLI session.
 */
export function writeSimpleCallResult(
  result: SimpleCallResult,
  write: SimpleCallWrite,
  isTTY = false,
): void {
  if (result.status === 'cancelled') {
    write('Simple Call cancelado.\n');
    return;
  }

  if (result.status === 'rejected') {
    write('\n\u001B[90m────────────────────────────────────────\u001B[0m\n');
    write('⚠️ La pregunta fue rechazada por Guardrails.\n');
    write('No se realizó ninguna llamada LLM.\n');
    if (result.guardrail.code) {
      write(`Código: ${result.guardrail.code}\n`);
    }
    if (result.guardrail.patternId) {
      write(`Patrón: ${result.guardrail.patternId}\n`);
    }
    if (result.guardrail.reason) {
      write(`Razón: ${preview(result.guardrail.reason)}\n`);
    }
    write(`Pregunta sanitizada: ${preview(result.guardrail.sanitized)}\n`);
    return;
  }

  const { response } = result;
  // Present only the agent response; never echo the user's question.
  const agentLabel = isTTY
    ? `\u001B[31mAgente:${ANSI_RESET}`
    : 'Agente:';
  write(`${agentLabel} ${response.text}\n`);
  writeLlmUsage(response.usage, (line) => write(`${line}\n`));
}
