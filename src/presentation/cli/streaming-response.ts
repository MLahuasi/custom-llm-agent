import type {
  LlmSelection,
  LlmSelectorService,
  StreamingResponseResult,
  StreamingResponseInteractionPort,
} from "../../application/index.js";
import { preview } from "../../application/index.js";
import { AppError } from "../../shared/index.js";
import { runLlmSelector } from "./llm-selector.js";
import type { Interface as ReadlineInterface } from "node:readline/promises";
import type { Writable } from "node:stream";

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
    while (true) {
      let question: string;

      try {
        question = await this.dependencies.readline.question(
          "Ingresa tu pregunta para validar el streaming: ",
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
      this.output.write("Debe ingresar una pregunta.\n");
    }
  }

  /** Starts the live response area before the first streamed chunk arrives.
   *
   * @param question Sanitized question being sent to the selected LLM.
   */
  public beginResponse(question: string): void {
    // Explain that this execution validates incremental delivery for the user experience.
    this.output.write("\n╔══════════════════════════╗\n");
    this.output.write("║    Streaming Response    ║\n");
    this.output.write("╚══════════════════════════╝\n");
    this.output.write(
      "⚡ Respuesta incremental para mejorar la experiencia de usuario.\n" +
        "🤖 Objetivo del agente: ayudar con documentación técnica, programación y análisis de código.\n\n",
    );
    this.output.write(`Pregunta: ${preview(question)}\n`);
    this.output.write("Respuesta en tiempo real: ");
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
  // Finish the live section with metrics only; response.text was already streamed.
  write("\n\n────────────────────────────────────────\n");
  write(`Pregunta: ${preview(result.sanitizedQuestion)}\n`);
  write(`🧾 Tokens Entrada: ${usage.inputTokens}\n`);
  write(`🧾 Tokens Salida: ${usage.outputTokens}\n`);
  write(`🏢 Proveedor: ${usage.provider}\n`);
  write(`🤖 Modelo: ${usage.model}\n`);
  write(`📡 Requests físicos: ${usage.providerRequests}\n`);
  write("────────────────────────────────────────\n");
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
  if (error instanceof AppError) {
    write(`${streamingErrorCause(error)}\n`);
    // Expose the sanitized provider explanation only when no specific category exists.
    if (
      (error.code === "LLM_STREAM_PROVIDER_ERROR" ||
        error.code === "LLM_PROVIDER_ERROR") &&
      typeof error.context?.providerMessage === "string"
    ) {
      write(`Detalle del proveedor: ${error.context.providerMessage}\n`);
    }
    write(`Código: ${error.code}\n`);
  } else {
    write("Causa: el proveedor no pudo iniciar o completar la respuesta.\n");
  }
  write("La respuesta parcial se conserva. No se muestran métricas finales.\n");
}

/**
 * Converts a normalized provider error into a safe explanation for the CLI user.
 * @param error Application error raised by the streaming use case.
 * @returns User-facing cause without provider payloads or credentials.
 */
function streamingErrorCause(error: AppError): string {
  switch (error.code) {
    case "LLM_PROVIDER_INVALID_REQUEST":
      return "Causa: el proveedor rechazó los parámetros de la solicitud.";
    case "LLM_PROVIDER_AUTHENTICATION_ERROR":
      return "Causa: las credenciales o permisos del proveedor no son válidos.";
    case "LLM_PROVIDER_MODEL_NOT_FOUND":
      return "Causa: el modelo seleccionado no está disponible para el proveedor.";
    case "LLM_PROVIDER_RATE_LIMITED":
      return "Causa: se alcanzó el límite de uso o la cuota del proveedor.";
    case "LLM_PROVIDER_UNAVAILABLE":
      return "Causa: el proveedor no está disponible temporalmente.";
    default:
      return "Causa: el proveedor no pudo iniciar o completar la respuesta.";
  }
}
