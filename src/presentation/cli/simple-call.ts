import type {
  LlmSelectorService,
  SimpleCallResult,
  SimpleCallInteractionPort,
} from '../../application/index.js';
import { preview } from '../../application/index.js';
import { runLlmSelector } from './llm-selector.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies required by the Simple Call CLI interaction adapter. */
export interface SimpleCallCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Writes one Simple Call result without exposing a complete user prompt. */
export type SimpleCallWrite = (message: string) => void;

const ANSI_RESET = '\u001B[0m';
const ANSI_BLUE = '\u001B[34m';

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

/** Renders the response and physical usage returned by Simple Call.
 *
 * @param result Result returned by the Simple Call use case.
 * @param write Output callback owned by the current CLI session.
 */
export function writeSimpleCallResult(
  result: SimpleCallResult,
  write: SimpleCallWrite,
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
  const { usage } = response;
  // Present the completed call with a clear banner and a compact statistics block.
  write('\n╔═══════════════════════╗\n');
  write('║    Simple Call LLM    ║\n');
  write('╚═══════════════════════╝\n');
  write('✅ Enviando pregunta ...\n\n');
  write(`${ANSI_BLUE}Pregunta:${ANSI_RESET} ${preview(result.sanitizedQuestion)}\n`);
  write(`${ANSI_BLUE}Respuesta:${ANSI_RESET} ${response.text}\n`);
  write(`${'-'.repeat(50)}\n`);
  write(`🧾 Tokens Entrada: ${usage.inputTokens}\n`);
  write(`🧾 Tokens Salida: ${usage.outputTokens}\n`);
  write(`🏢 Proveedor: ${usage.provider}\n`);
  write(`🤖 Modelo: ${usage.model}\n`);
  write(`📡 Requests físicos: ${usage.providerRequests}\n`);
  write(`${'-'.repeat(50)}\n`);
}
