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
    // Show the requested activity immediately after the case header.
    this.output.write('\n╔══════════════════════════╗\n');
    this.output.write('║        Read File         ║\n');
    this.output.write('╚══════════════════════════╝\n');
    this.output.write('Analizar codigo fuente y responder en streaming\n\n');
    this.output.write(`Archivo: ${sourceFile.filePath}\n`);
    this.output.write('Código fuente:\n');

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
    this.output.write('\nRespuesta en streaming:\n');
  }

  /** Writes one streamed chunk directly to the shared output stream.
   *
   * @param chunk Text chunk received from the provider-neutral LLM client.
   */
  public writeChunk(chunk: string): void {
    this.output.write(chunk);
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
  write(`🧾 Tokens Entrada: ${usage.inputTokens}\n`);
  write(`🧾 Tokens Salida: ${usage.outputTokens}\n`);
  write(`🏢 Proveedor: ${usage.provider}\n`);
  write(`🤖 Modelo: ${usage.model}\n`);
  write(`📡 Requests físicos: ${usage.providerRequests}\n`);
  write('────────────────────────────────────────\n');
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
