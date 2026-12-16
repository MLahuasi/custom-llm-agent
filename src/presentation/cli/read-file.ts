import type {
  LlmSelection,
  LlmSelectorService,
  ReadFileInteractionPort,
  ReadFileResult,
  SourceFile,
} from '../../application/index.js';
import { preview } from '../../application/index.js';
import { getSafeErrorSummary } from '../../shared/index.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import { runLlmSelector } from './llm-selector.js';
import { writeLlmUsage } from './usage-utils.js';
import type { TerminalOutput } from './display-utils.js';

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';

/** Dependencies required by the Read File CLI interaction adapter. */
export interface ReadFileCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Adapts the shared CLI session to the Read File interaction port. */
export class ReadFileCliInteraction implements ReadFileInteractionPort {
  private readonly output: Writable;

  /** Creates an interaction adapter using the menu's shared readline session.
   *
   * @param dependencies Selector and shared CLI input/output dependencies.
   */
  public constructor(
    private readonly dependencies: ReadFileCliInteractionDependencies,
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

  /** Presents the complete source file with line numbers before the response.
   *
   * @param sourceFile File metadata and complete source contents.
   */
  public presentSourceFile(sourceFile: SourceFile): void {
    // Present the fixed review request once before the complete source contents.
    const promptLabel = this.colorLabel(
      'Analiza el siguiente archivo:',
      ANSI_GREEN,
    );
    this.output.write(`\n${promptLabel} ${sourceFile.filePath}\n\n`);
    this.output.write('Código fuente:\n\n');

    // Add display-only line numbers without changing the source sent to the LLM.
    const lines = getSourceLines(sourceFile.content);
    const numberWidth = String(lines.length).length;
    lines.forEach((line, index) => {
      this.output.write(
        `${String(index + 1).padStart(numberWidth, ' ')} | ${line}\n`,
      );
    });
  }

  /** Starts the live response area before the first streamed chunk arrives. */
  public beginResponse(): void {
    // Separate the displayed source from the streamed agent response.
    this.output.write(`\n${this.colorLabel('agente:', ANSI_RED)}\n`);
  }

  /** Writes one streamed chunk directly to the shared output stream.
   *
   * @param chunk Text chunk received from the provider-neutral LLM client.
   */
  public writeChunk(chunk: string): void {
    this.output.write(chunk);
  }

  /** Adds terminal coloring to a turn label only for TTY output.
   *
   * @param label Text displayed before the prompt or response.
   * @param color ANSI color sequence for terminal output.
   * @returns Colored or plain label according to the output destination.
   */
  private colorLabel(label: string, color: string): string {
    const terminalOutput = this.output as TerminalOutput;
    return terminalOutput.isTTY ? `${color}${label}${ANSI_RESET}` : label;
  }
}

/** Writes one Read File result without duplicating streamed response text. */
export type ReadFileWrite = (message: string) => void;

/** Renders the final state and file/provider metrics after the review.
 *
 * @param result Result returned by the Read File use case.
 * @param write Output callback owned by the current CLI session.
 */
export function writeReadFileResult(
  result: ReadFileResult,
  write: ReadFileWrite,
): void {
  if (result.status === 'cancelled') {
    write('\nRead File cancelado.\n');
    return;
  }

  if (result.status === 'rejected') {
    write('\n────────────────────────────────────────\n');
    write('⚠️ El archivo o la solicitud fueron rechazados por Guardrails.\n');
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
    return;
  }

  const { sourceFile, response } = result;
  const { usage } = response;
  const lines = getSourceLines(sourceFile.content);

  // Finish the live section with metadata only; response.text was already streamed.
  write('\n\n────────────────────────────────────────\n');
  write(`Archivo: ${sourceFile.filePath}\n`);
  write(`Líneas: ${lines.length}\n`);
  write(`Caracteres: ${sourceFile.content.length}\n`);
  writeLlmUsage(usage, (line) => write(`${line}\n`));
}

/** Writes a safe alert while preserving any source or response already printed.
 *
 * @param write Output callback owned by the current CLI session.
 * @param error Optional normalized error from reading or streaming.
 */
export function writeReadFileError(
  write: ReadFileWrite,
  error?: unknown,
): void {
  // Keep internal exception details and provider payloads out of the console.
  write('\n⚠️ No se pudo completar el análisis del archivo.\n');
  const summary = getSafeErrorSummary(error);
  write(`${summary.message}\n`);
  if (summary.code) {
    write(`Código: ${summary.code}\n`);
  }
  write('La salida parcial se conserva. No se muestran métricas finales.\n');
}

/**
 * Splits source content into logical lines without counting a terminal newline as
 * an additional empty line.
 *
 * @param content Complete source content.
 * @returns Display lines corresponding to the source's logical lines.
 */
function getSourceLines(content: string): string[] {
  const lines = content.split(/\r\n|\n|\r/u);
  if (
    lines.length > 1 &&
    lines[lines.length - 1] === '' &&
    /(?:\r\n|\n|\r)$/u.test(content)
  ) {
    lines.pop();
  }
  return lines;
}
