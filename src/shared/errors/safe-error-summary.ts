import { AppError } from "./app-error.js";
import { CLI_ERROR_CODES } from "./cli-errors.js";
import { CONVERSATION_ERROR_CODES } from "./conversation-errors.js";
import { CUSTOM_TOOL_ERROR_CODES } from "./custom-tool-errors.js";
import { ENVIRONMENT_ERROR_CODES } from "./environment-errors.js";
import { FILE_ERROR_CODES } from "./file-errors.js";
import { GUARDRAIL_ERROR_CODES } from "./guardrail-errors.js";
import { LLM_ERROR_CODES, type LlmErrorCode } from "./llm-errors.js";
import { CSV_ERROR_CODES } from "./csv-errors.js";
import { SQLITE_ERROR_CODES } from "./sqlite-errors.js";
import { RAG_ERROR_CODES } from "./rag-errors.js";
import { DEV_ASSISTANT_ERROR_CODES } from "./dev-assistant-errors.js";

/** Safe error information suitable for reuse by presentation adapters. */
export interface SafeErrorSummary {
  readonly message: string;
  readonly code?: string;
}

const SAFE_ERROR_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  [LLM_ERROR_CODES.emptyResponse]:
    "Causa: el LLM devolvió una respuesta vacía.",
  [LLM_ERROR_CODES.invalidLimit]:
    "Causa: el límite configurado para LLM no es válido.",
  [LLM_ERROR_CODES.invalidResponse]:
    "Causa: el proveedor LLM devolvió una respuesta no válida.",
  [LLM_ERROR_CODES.maxIterationsExceeded]:
    "Causa: se superó el límite de iteraciones del LLM.",
  [LLM_ERROR_CODES.maxToolCallsExceeded]:
    "Causa: se superó el límite de llamadas a tools.",
  [LLM_ERROR_CODES.providerInvalidRequest]:
    "Causa: el proveedor rechazó los parámetros de la solicitud.",
  [LLM_ERROR_CODES.providerAuthenticationError]:
    "Causa: las credenciales o permisos del proveedor no son válidos.",
  [LLM_ERROR_CODES.providerModelNotFound]:
    "Causa: el modelo seleccionado no está disponible para el proveedor.",
  [LLM_ERROR_CODES.providerRateLimited]:
    "Causa: se alcanzó el límite de uso o la cuota del proveedor.",
  [LLM_ERROR_CODES.providerUnavailable]:
    "Causa: el proveedor no está disponible temporalmente.",
  [LLM_ERROR_CODES.providerError]:
    "Causa: el proveedor no pudo completar la solicitud.",
  [LLM_ERROR_CODES.streamProviderError]:
    "Causa: el proveedor no pudo iniciar o completar la respuesta.",
  [LLM_ERROR_CODES.invalidConfiguration]:
    "Causa: la configuración del LLM no es válida.",
  [LLM_ERROR_CODES.usageLimitExceeded]:
    "Causa: se alcanzó el límite de uso de LLM.",
  [LLM_ERROR_CODES.embeddingInvalidResponse]:
    "Causa: el proveedor de embeddings devolvió una respuesta no válida.",
  [LLM_ERROR_CODES.embeddingProviderError]:
    "Causa: no se pudo completar la solicitud de embeddings.",
  [LLM_ERROR_CODES.embeddingModelNotConfigured]:
    "Causa: el modelo de embeddings no está configurado.",
  [LLM_ERROR_CODES.embeddingInvalidInput]:
    "Causa: la entrada para embeddings no es válida.",
  [CLI_ERROR_CODES.providerNotEnabled]:
    "Causa: el proveedor seleccionado no está habilitado.",
  [CLI_ERROR_CODES.modelNotAvailable]:
    "Causa: el modelo seleccionado no está disponible.",
  [CLI_ERROR_CODES.invalidModelType]:
    "Causa: el tipo del modelo seleccionado no es compatible.",
  [CLI_ERROR_CODES.incompleteConfiguration]:
    "Causa: la configuración del proveedor está incompleta.",
  [CLI_ERROR_CODES.selectionUnavailable]:
    "Causa: no hay modelos de LLM disponibles para seleccionar.",
  [CLI_ERROR_CODES.inputUnavailable]:
    "Causa: no se pudo leer la entrada de la consola.",
  [CLI_ERROR_CODES.invalidOption]:
    "Causa: la opción seleccionada no es válida.",
  [FILE_ERROR_CODES.invalidConfiguration]:
    "Causa: la configuración del caso de uso no es válida.",
  [FILE_ERROR_CODES.emptySource]: "Causa: el archivo de ejemplo está vacío.",
  [FILE_ERROR_CODES.sourceUnavailable]:
    "Causa: no se pudo leer el archivo de ejemplo.",
  [ENVIRONMENT_ERROR_CODES.variableMissing]:
    "Causa: falta una variable de entorno obligatoria.",
  [CONVERSATION_ERROR_CODES.emptyPrompt]:
    "Causa: el mensaje de la conversación está vacío.",
  [CONVERSATION_ERROR_CODES.invalidConfiguration]:
    "Causa: la configuración de la conversación no es válida.",
  [CONVERSATION_ERROR_CODES.invalidToolConfiguration]:
    "Causa: las tools y su ejecutor deben configurarse juntos.",
  [CONVERSATION_ERROR_CODES.sendInProgress]:
    "Causa: ya hay una operación de conversación en curso.",
  [CUSTOM_TOOL_ERROR_CODES.invalidConfiguration]:
    "Causa: la configuración de las tools no es válida.",
  [CUSTOM_TOOL_ERROR_CODES.duplicateName]:
    "Causa: hay nombres de tools duplicados.",
  [CUSTOM_TOOL_ERROR_CODES.invalidArguments]:
    "Causa: los argumentos de la tool no son válidos.",
  [CUSTOM_TOOL_ERROR_CODES.invalidCall]:
    "Causa: la llamada a la tool no es válida.",
  [CUSTOM_TOOL_ERROR_CODES.executionFailed]:
    "Causa: no se pudo completar la ejecución de la tool.",
  [CUSTOM_TOOL_ERROR_CODES.fileTooLarge]:
    "Causa: el archivo supera el tamaño permitido.",
  [CUSTOM_TOOL_ERROR_CODES.pathRejected]:
    "Causa: la ruta solicitada no está permitida.",
  [CUSTOM_TOOL_ERROR_CODES.unknownTool]:
    "Causa: la tool solicitada no está registrada.",
  [GUARDRAIL_ERROR_CODES.promptInjectionDetected]:
    "Causa: el mensaje contiene patrones no permitidos.",
  [GUARDRAIL_ERROR_CODES.rateLimitExceeded]:
    "Causa: se alcanzó el límite de solicitudes.",
  [GUARDRAIL_ERROR_CODES.inputTooLong]:
    "Causa: la entrada supera el límite configurado.",
  [GUARDRAIL_ERROR_CODES.invalidConfiguration]:
    "Causa: la configuración de Guardrails no es válida.",
  [GUARDRAIL_ERROR_CODES.duplicatePatternId]:
    "Causa: hay identificadores de patrones duplicados.",
  [CSV_ERROR_CODES.readFailed]:
    "Causa: no se pudo leer el archivo CSV del catálogo.",
  [CSV_ERROR_CODES.parseFailed]:
    "Causa: la sintaxis del archivo CSV del catálogo no es válida.",
  [CSV_ERROR_CODES.invalidHeaders]:
    "Causa: la cabecera del archivo CSV del catálogo no es válida.",
  [CSV_ERROR_CODES.invalidRow]:
    "Causa: una fila del archivo CSV del catálogo no es válida.",
  [SQLITE_ERROR_CODES.duplicateModel]:
    "Causa: el catálogo contiene un modelo duplicado.",
  [SQLITE_ERROR_CODES.invalidSnapshot]:
    "Causa: la copia del catálogo no es válida.",
  [SQLITE_ERROR_CODES.invalidPrice]:
    "Causa: el catálogo contiene un precio no válido.",
  [SQLITE_ERROR_CODES.schemaUnsupported]:
    "Causa: la versión de la base de datos no es compatible.",
  [SQLITE_ERROR_CODES.seedReadFailed]:
    "Causa: no se pudo leer el archivo base del catálogo.",
  [RAG_ERROR_CODES.invalidConfiguration]:
    "Causa: la configuración de RAG no es válida.",
  [RAG_ERROR_CODES.corpusUnavailable]:
    "Causa: no se pudo leer el corpus de documentación RAG.",
  [RAG_ERROR_CODES.corpusEmpty]:
    "Causa: el corpus de documentación RAG está vacío.",
  [RAG_ERROR_CODES.indexUnavailable]:
    "Causa: no se pudo acceder al índice RAG.",
  [RAG_ERROR_CODES.indexIncompatible]:
    "Causa: el índice RAG no es compatible con la configuración actual.",
  [RAG_ERROR_CODES.invalidEmbedding]:
    "Causa: el proveedor de embeddings devolvió un vector no válido.",
  [DEV_ASSISTANT_ERROR_CODES.invalidIssue]:
    "Causa: los datos del issue no cumplen los límites permitidos.",
  [DEV_ASSISTANT_ERROR_CODES.issuePathRejected]:
    "Causa: la ruta de persistencia del issue no está permitida.",
  [DEV_ASSISTANT_ERROR_CODES.issueAlreadyExists]:
    "Causa: el archivo del issue ya existe y no será sobrescrito.",
  [DEV_ASSISTANT_ERROR_CODES.issuePersistenceFailed]:
    "Causa: no se pudo guardar el issue local.",
});

/** Converts an unknown failure into a safe message and optional stable code.
 *
 * @param error Error received from an application or infrastructure operation.
 * @returns User-facing summary that never includes internal exception details.
 */
export function getSafeErrorSummary(
  error: unknown,
  fallbackCode?: LlmErrorCode,
): SafeErrorSummary {
  if (error instanceof AppError) {
    return {
      message: getSafeMessage(error.code),
      code: error.code,
    };
  }

  if (fallbackCode !== undefined) {
    return {
      message: getSafeMessage(fallbackCode),
      code: fallbackCode,
    };
  }

  return {
    message: "Causa: ocurrió un error inesperado.",
  };
}

/** Selects a registered public message without consulting object prototypes.
 *
 * @param code Error code to resolve.
 * @returns Registered safe message or a generic public fallback.
 */
function getSafeMessage(code: string): string {
  return Object.hasOwn(SAFE_ERROR_MESSAGES, code)
    ? SAFE_ERROR_MESSAGES[code]
    : "Causa: la operación no pudo completarse.";
}
