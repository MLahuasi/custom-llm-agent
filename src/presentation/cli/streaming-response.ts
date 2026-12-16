import type {
  LlmSelection,
  LlmSelectorService,
  StreamingResponseResult,
  StreamingResponseInteractionPort,
} from "../../application/index.js";
import { preview } from "../../application/index.js";
import {
  AppError,
  getSafeErrorSummary,
  LLM_ERROR_CODES,
} from "../../shared/index.js";
import { runLlmSelector } from "./llm-selector.js";
import { writeLlmUsage } from "./usage-utils.js";
import type { Interface as ReadlineInterface } from "node:readline/promises";
import type { Writable } from "node:stream";

const ANSI_RESET = "\u001B[0m";
const ANSI_GREEN = "\u001B[32m";
const ANSI_RED = "\u001B[31m";

/** Dependencies required by the Streaming Response CLI interaction adapter. */
export interface StreamingResponseCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Adapts the shared CLI session to the Streaming Response interaction port. */
export class StreamingResponseCliInteraction implements StreamingResponseInteractionPort {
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
    let firstPrompt = true;

    while (true) {
      let question: string;

      try {
        question = await this.dependencies.readline.question(
          `${firstPrompt ? "\n" : ""}${this.colorLabel(
            "Ingresa tu pregunta:",
            ANSI_GREEN,
          )} `,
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
      this.output.write("Debe ingresar una pregunta.\n");
    }
  }

  /** Adds terminal coloring to the question label only for TTY output.
   *
   * @param label Text shown before user input.
   * @param color ANSI color sequence for terminal output.
   * @returns Colored or plain label according to the output destination.
   */
  private colorLabel(label: string, color: string): string {
    const terminalOutput = this.output as Writable & { readonly isTTY?: boolean };
    return terminalOutput.isTTY ? `${color}${label}${ANSI_RESET}` : label;
  }

  /** Starts the live response area before the first streamed chunk arrives.
   *
   * @param _question Sanitized question; it is not repeated in the output.
   */
  public beginResponse(_question: string): void {
    // Keep the live response distinct from input without echoing the question.
    const agentLabel = this.colorLabel("agente:", ANSI_RED);
    this.output.write(`\n${agentLabel}\n`);
  }

  /** Writes one streamed chunk directly to the shared output stream.
   *
   * @param chunk Text chunk received from the provider-neutral LLM client.
   */
  public writeChunk(chunk: string): void {
    this.output.write(chunk);
  }
}

/** Writes one Streaming Response result without duplicating streamed text. */
export type StreamingResponseWrite = (message: string) => void;

/** Renders the final state and metrics after a Streaming Response execution.
 *
 * @param result Result returned by the Streaming Response use case.
 * @param write Output callback owned by the current CLI session.
 */
export function writeStreamingResponseResult(
  result: StreamingResponseResult,
  write: StreamingResponseWrite,
): void {
  if (result.status === "cancelled") {
    write("\nStreaming Response cancelado.\n");
    return;
  }

  if (result.status === "rejected") {
    write("\n\u001B[90m────────────────────────────────────────\u001B[0m\n");
    write("⚠️ La pregunta fue rechazada por Guardrails.\n");
    write("No se realizó ninguna llamada LLM.\n");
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

  const { usage } = result.response;
  // Finish the live section with metrics only; response and question were already shown.
  write("\n\n────────────────────────────────────────\n");
  writeLlmUsage(usage, (line) => write(`${line}\n`));
}

/** Writes a safe alert after a provider failure that may have emitted chunks.
 *
 * @param write Output callback owned by the current CLI session.
 */
export function writeStreamingResponseError(
  write: StreamingResponseWrite,
  error?: unknown,
): void {
  // The partial response remains visible; only a safe recovery message is added.
  write("\n⚠️ No se pudo completar el streaming.\n");
  const summary = getSafeErrorSummary(error, LLM_ERROR_CODES.streamProviderError);
  write(`${summary.message}\n`);
  if (error instanceof AppError) {
    // Expose the sanitized provider explanation only when no specific category exists.
    if (
      (error.code === LLM_ERROR_CODES.streamProviderError ||
        error.code === LLM_ERROR_CODES.providerError) &&
      typeof error.context?.providerMessage === "string"
    ) {
      write(`Detalle del proveedor: ${error.context.providerMessage}\n`);
    }
  }
  if (summary.code) {
    write(`Código: ${summary.code}\n`);
  }
  write("La respuesta parcial se conserva. No se muestran métricas finales.\n");
}
