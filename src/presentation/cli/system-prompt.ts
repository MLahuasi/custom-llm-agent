import type {
  LlmSelection,
  LlmSelectorService,
  SystemPromptResult,
  SystemPromptInteractionPort,
} from '../../application/index.js';
import { preview } from '../../application/index.js';
import { runLlmSelector } from './llm-selector.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies required by the System Prompt CLI interaction adapter. */
export interface SystemPromptCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Adapts the shared CLI readline interface to the System Prompt port. */
export class SystemPromptCliInteraction
  implements SystemPromptInteractionPort
{
  private readonly output: Writable;

  /** Creates an interaction adapter using the menu's shared readline session.
   *
   * @param dependencies Selector and shared CLI input/output dependencies.
   */
  public constructor(
    private readonly dependencies: SystemPromptCliInteractionDependencies,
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
}

/** Writes one System Prompt result without exposing the internal system prompt. */
export type SystemPromptWrite = (message: string) => void;

const ANSI_RESET = '\u001B[0m';
const ANSI_BLUE = '\u001B[34m';

/** Renders the code review response and physical usage returned by the use case.
 *
 * @param result Result returned by the System Prompt use case.
 * @param write Output callback owned by the current CLI session.
 */
export function writeSystemPromptResult(
  result: SystemPromptResult,
  write: SystemPromptWrite,
): void {
  if (result.status === 'cancelled') {
    write('System Prompt cancelado.\n');
    return;
  }

  if (result.status === 'rejected') {
    write('\n\u001B[90m────────────────────────────────────────\u001B[0m\n');
    write('⚠️ El código fue rechazado por Guardrails.\n');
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
    write(`Prompt sanitizado: ${preview(result.guardrail.sanitized)}\n`);
    return;
  }

  const { response } = result;
  const { usage } = response;
  // Present the fixed code sample once before the complete review response.
  write('\n╔══════════════════════════╗\n');
  write('║      System Prompt       ║\n');
  write('╚══════════════════════════╝\n');
  write('🧠 System prompt configurado para analizar código fuente.\n\n');
  write('✅ Ejecutando revisión ...\n\n');
  write(`${ANSI_BLUE}Código con problemas:${ANSI_RESET}\n`);
  write(`\`\`\`javascript\n${result.problematicCode}\`\`\`\n`);
  write(`${ANSI_BLUE}Respuesta:${ANSI_RESET} ${response.text}\n`);
  write(`${'-'.repeat(50)}\n`);
  write(`🧾 Tokens Entrada: ${usage.inputTokens}\n`);
  write(`🧾 Tokens Salida: ${usage.outputTokens}\n`);
  write(`🏢 Proveedor: ${usage.provider}\n`);
  write(`🤖 Modelo: ${usage.model}\n`);
  write(`📡 Requests físicos: ${usage.providerRequests}\n`);
  write(`${'-'.repeat(50)}\n`);
}
