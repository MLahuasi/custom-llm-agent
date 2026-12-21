import {
  createInterface,
  type Interface as ReadlineInterface,
} from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';
import type {
  GuardrailsUseCase,
  AgenticLoopRagInteractionPort,
  AgenticLoopRagResult,
  AgenticLoopUseCase,
  AutomaticEvaluationUseCase,
  ChatUseCase,
  ComparisonUseCase,
  DynamicModelSelectionUseCase,
  LlmSelectorService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  ReadFileUseCase,
  SimpleCallUseCase,
  StreamingResponseUseCase,
  SystemPromptUseCase,
} from '../../application/index.js';
import {
  runLlmCatalogMaintenance,
  type LlmCatalogMaintenanceDependencies,
} from './llm-catalog.js';
import {
  AppError,
  handleError,
  cliInvalidOptionMessage,
  cliMenuReadFailedMessage,
  cliOperationFailedMessage,
  cliOperationUnavailableMessage,
} from '../../shared/index.js';
import {
  clearTerminal,
  CLI_COLORS,
  colorize,
  writeCliHeader,
  type TerminalOutput,
} from './utils/index.js';
import { printLlmUsage } from './utils/index.js';
import { runGuardrailsMenu } from './guardrails.js';
import {
  SimpleCallCliInteraction,
  writeSimpleCallResult,
} from './simple-call.js';
import {
  SystemPromptCliInteraction,
  writeSystemPromptResult,
} from './system-prompt.js';
import {
  StreamingResponseCliInteraction,
  writeStreamingResponseError,
  writeStreamingResponseResult,
} from './streaming-response.js';
import {
  ReadFileCliInteraction,
  writeReadFileError,
  writeReadFileResult,
} from './read-file.js';
import { ChatCliInteraction } from './chat.js';
import { AgenticLoopCliInteraction } from './agentic-loop.js';
import { AgenticLoopRagCliInteraction } from './agentic-loop-rag.js';
import { runOrchestrateLlmMenu } from './orchestrate-llms/index.js';
import type { DevAssistantMenuRunner } from './dev-assistant.js';

/** A selectable entry in the provisional application menu. */
export interface MenuOption {
  readonly value: string;
  readonly label: string;
  readonly description: string;
}

/** The immutable list of provisional LLM examples shown by the CLI. */
export const MENU_OPTIONS: readonly MenuOption[] = Object.freeze([
  {
    value: '1',
    label: 'Security - Guardrails',
    description: '🛡️ Validar prompts y ejecutar ejemplos de Guardrails.',
  },
  {
    value: '2',
    label: 'Simple Call',
    description:
      '💬 Pregunta libre, sin prompt especializado. La respuesta depende del LLM y modelo seleccionados.',
  },
  {
    value: '3',
    label: 'System Prompt',
    description:
      '🧠 Code review sénior: busca bugs, riesgos de seguridad y mejoras relevantes. La respuesta depende del LLM y modelo seleccionados.',
  },
  {
    value: '4',
    label: 'Streaming Response',
    description:
      '⚡ Asistente de documentación técnica, programación y análisis de código; rechaza temas fuera de ese alcance. La respuesta depende del LLM y modelo seleccionados.',
  },
  {
    value: '5',
    label: 'Read file and call LLM',
    description:
      '📄 Code review sénior del archivo: busca bugs, riesgos de seguridad y mejoras relevantes, con respuesta en streaming. El resultado depende del LLM y modelo seleccionados.',
  },
  {
    value: '6',
    label: 'Chat',
    description:
      '💬 Conversación técnica en memoria con respuestas en streaming y comandos de sesión.',
  },
  {
    value: '7',
    label: 'Agentic Loop with tools',
    description:
      '🤖 Agente para analizar las fuentes de esta app. Solo puede explorar y leer archivos dentro de `src/`. Las rutas son relativas a `src/`.',
  },
  {
    value: '8',
    label: 'Agentic Loop with RAG',
    description:
      '📚 Conversa con documentación local mediante búsqueda semántica y respuestas con fuentes. Usa embeddings de OpenAI, selecciona un modelo de chat y ejecuta /ingest para indexar los documentos de muestra.',
  },
  {
    value: '9',
    label: 'Agentic Loop',
    description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
  },
  {
    value: '10',
    label: 'Orchestrate Llms',
    description:
      '🧭 Compara modelos, evalúa respuestas automáticamente y enruta solicitudes por categoría.',
  },
  {
    value: '11',
    label: 'Dev Assistant',
    description: '🧰 Asistente de desarrollo con exploración de código, documentación e issues locales.',
  },
  {
    value: '12',
    label: 'Mantenimiento: catálogo LLM',
    description: '📦 Previsualizar e importar el catálogo LLM desde CSV.',
  },
]);

/** Dependencies used to create and render one menu session. */
export interface MenuDependencies {
  readonly input?: Readable;
  readonly output?: Writable;
  readonly readline?: ReadlineInterface;
  readonly guardrailsUseCase?: GuardrailsUseCase;
  readonly chatUseCase?: ChatUseCase;
  readonly comparisonUseCase?: ComparisonUseCase;
  readonly evaluationUseCase?: AutomaticEvaluationUseCase;
  readonly dynamicSelectionUseCase?: DynamicModelSelectionUseCase;
  readonly agenticLoopUseCase?: AgenticLoopUseCase;
  readonly runAgenticLoopRag?: (
    interaction: AgenticLoopRagInteractionPort,
  ) => Promise<AgenticLoopRagResult>;
  readonly runDevAssistant?: DevAssistantMenuRunner;
  readonly simpleCallUseCase?: SimpleCallUseCase;
  readonly systemPromptUseCase?: SystemPromptUseCase;
  readonly streamingResponseUseCase?: StreamingResponseUseCase;
  readonly readFileUseCase?: ReadFileUseCase;
  readonly selector?: LlmSelectorService;
  readonly limiter?: LlmUsageLimiterService;
  readonly tracker?: LlmUsageTrackerService;
  readonly catalogMaintenance?: LlmCatalogMaintenanceDependencies;
}

/** Runs the provisional interactive menu using one shared readline interface.
 *
 * @param dependencies Optional input, output, or readline dependencies.
 * @returns A promise resolved when the menu session finishes.
 */
export async function runMenu(
  dependencies: MenuDependencies = {},
): Promise<void> {
  const output = dependencies.output ?? process.stdout;
  const readline = dependencies.readline ?? createInterface({
    input: dependencies.input ?? process.stdin,
    output,
  });
  let closed = false;
  let resolveClosed: (() => void) | undefined;
  const closedPromise = new Promise<void>((resolve) => {
    resolveClosed = resolve;
  });

  const handleClose = (): void => {
    closed = true;
    resolveClosed?.();
  };
  const handleSigint = (): void => {
    // Closing the interface resolves any pending question without leaving stdin active.
    readline.close();
  };

  readline.once('close', handleClose);
  readline.on('SIGINT', handleSigint);

  try {
    // Keep the main menu and every provisional sub-menu on the same interface.
    while (true) {
      writeMainMenu(output);
      let selection: string | null;

      try {
        selection = await askQuestion(
          readline,
          closedPromise,
          'Selecciona una opción: ',
        );
      } catch {
        // Keep recoverable input failures inside the menu session.
        output.write(`${cliMenuReadFailedMessage()}\n`);
        continue;
      }

      if (selection === null || closed) {
        return;
      }

      if (selection === '0') {
        return;
      }

      const option = MENU_OPTIONS.find(({ value }) => value === selection);
      if (!option) {
        output.write(`${cliInvalidOptionMessage()}\n`);
        continue;
      }

      // Start each valid menu route with a consistent display before its flow.
      clearTerminal(output as TerminalOutput);
      writeCliHeader(
        option.label,
        option.description,
        (message) => output.write(message),
        (output as TerminalOutput).isTTY === true,
      );

      if (selection === '11') {
        if (
          !dependencies.runDevAssistant ||
          !dependencies.selector ||
          !dependencies.limiter ||
          !dependencies.tracker
        ) {
          output.write(`${cliOperationUnavailableMessage('Dev Assistant')}\n`);
          continue;
        }

        try {
          const result = await dependencies.runDevAssistant({
            selector: dependencies.selector,
            readline,
            limiter: dependencies.limiter,
            tracker: dependencies.tracker,
            output,
          });
          if (result.status === 'closed') {
            return;
          }
          printSessionUsage(dependencies, output);
        } catch (error: unknown) {
          // Keep deferred RAG setup and scenario failures inside the shared menu.
          handleError(error);
          output.write(`${cliOperationFailedMessage('Dev Assistant')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      if (selection === '12') {
        if (!dependencies.catalogMaintenance) {
          output.write(`${cliOperationUnavailableMessage('El mantenimiento del catálogo')}\n`);
          continue;
        }

        await runLlmCatalogMaintenance(
          dependencies.catalogMaintenance,
          (prompt) => askQuestion(readline, closedPromise, prompt),
          (message) => output.write(message),
        );
        printSessionUsage(dependencies, output);
        continue;
      }

      if (selection === '1') {
        if (!dependencies.guardrailsUseCase) {
          output.write('Los Guardrails no están disponibles.\n');
          continue;
        }

        await runGuardrailsMenu({
          useCase: dependencies.guardrailsUseCase,
          ask: (prompt) => askQuestion(readline, closedPromise, prompt),
          write: (message) => output.write(message),
          isTTY: (output as TerminalOutput).isTTY === true,
        });
        printSessionUsage(dependencies, output);
        continue;
      }

      if (selection === '2') {
        if (!dependencies.simpleCallUseCase || !dependencies.selector) {
          output.write(`${cliOperationUnavailableMessage('Simple Call')}\n`);
          continue;
        }

        try {
          const interaction = new SimpleCallCliInteraction({
            selector: dependencies.selector,
            readline,
            output,
          });
          const result = await dependencies.simpleCallUseCase.execute(interaction);
          writeSimpleCallResult(
            result,
            (message) => output.write(message),
            (output as TerminalOutput).isTTY === true,
          );
          printSessionUsage(dependencies, output);
        } catch (error: unknown) {
          // Keep provider and factory failures inside the interactive menu.
          handleError(error);
          output.write(`⚠️ ${cliOperationFailedMessage('Simple Call')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      if (
        selection === '3' &&
        dependencies.systemPromptUseCase &&
        dependencies.selector
      ) {
        try {
          const interaction = new SystemPromptCliInteraction({
            selector: dependencies.selector,
            readline,
            output,
          });
          const result = await dependencies.systemPromptUseCase.execute(
            interaction,
          );
          writeSystemPromptResult(
            result,
            (message) => output.write(message),
            (output as TerminalOutput).isTTY === true,
          );
          printSessionUsage(dependencies, output);
        } catch (error: unknown) {
          // Keep provider and factory failures inside the interactive menu.
          handleError(error);
          output.write(`⚠️ ${cliOperationFailedMessage('System Prompt')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      if (
        selection === '4' &&
        dependencies.streamingResponseUseCase &&
        dependencies.selector
      ) {
        try {
          const interaction = new StreamingResponseCliInteraction({
            selector: dependencies.selector,
            readline,
            output,
          });
          const result = await dependencies.streamingResponseUseCase.execute(
            interaction,
          );
          writeStreamingResponseResult(
            result,
            (message) => output.write(message),
            (output as TerminalOutput).isTTY === true,
          );
          printSessionUsage(dependencies, output);
        } catch (error) {
          // Keep partial streamed output and return safely to the main menu.
          handleError(error);
          writeStreamingResponseError((message) => output.write(message), error);
        }
        continue;
      }

      if (
        selection === '5' &&
        dependencies.readFileUseCase &&
        dependencies.selector
      ) {
        try {
          const interaction = new ReadFileCliInteraction({
            selector: dependencies.selector,
            readline,
            output,
          });
          const result = await dependencies.readFileUseCase.execute(interaction);
          writeReadFileResult(
            result,
            (message) => output.write(message),
            (output as TerminalOutput).isTTY === true,
          );
          printSessionUsage(dependencies, output);
        } catch (error: unknown) {
          // Keep file and provider failures inside the shared interactive menu.
          handleError(error);
          writeReadFileError((message) => output.write(message), error);
        }
        continue;
      }

      if (selection === '6') {
        if (
          !dependencies.chatUseCase ||
          !dependencies.selector ||
          !dependencies.limiter ||
          !dependencies.tracker
        ) {
          output.write(`${cliOperationUnavailableMessage('Chat')}\n`);
          continue;
        }

        try {
          const interaction = new ChatCliInteraction({
            selector: dependencies.selector,
            readline,
            limiter: dependencies.limiter,
            tracker: dependencies.tracker,
            output,
          });
          const result = await dependencies.chatUseCase.execute(interaction);
          if (result.status === 'closed') {
            return;
          }
          printSessionUsage(dependencies, output);
        } catch (error: unknown) {
          // Keep client construction and other session setup failures in the menu.
          handleError(error);
          output.write(`⚠️ ${cliOperationFailedMessage('Chat')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      if (selection === '7') {
        if (
          !dependencies.agenticLoopUseCase ||
          !dependencies.selector ||
          !dependencies.limiter ||
          !dependencies.tracker
        ) {
          output.write(`${cliOperationUnavailableMessage('Agentic Loop with tools')}\n`);
          continue;
        }

        try {
          const interaction = new AgenticLoopCliInteraction({
            selector: dependencies.selector,
            readline,
            limiter: dependencies.limiter,
            tracker: dependencies.tracker,
            output,
          });
          const result = await dependencies.agenticLoopUseCase.execute(interaction);
          if (result.status === 'closed') {
            return;
          }
          if (result.status === 'exited') {
            printSessionUsage(dependencies, output);
          }
        } catch (error: unknown) {
          // Keep session setup failures within the shared interactive menu.
          handleError(error);
          output.write(`${cliOperationFailedMessage('Agentic Loop with tools')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      if (selection === '8') {
        if (
          !dependencies.runAgenticLoopRag ||
          !dependencies.selector ||
          !dependencies.limiter ||
          !dependencies.tracker
        ) {
          output.write(`${cliOperationUnavailableMessage('Agentic Loop with RAG')}\n`);
          continue;
        }

        try {
          const interaction = new AgenticLoopRagCliInteraction({
            selector: dependencies.selector,
            readline,
            limiter: dependencies.limiter,
            tracker: dependencies.tracker,
            output,
          });
          const result = await dependencies.runAgenticLoopRag(interaction);
          if (result.status === 'closed') {
            return;
          }
          if (result.status === 'exited') {
            printSessionUsage(dependencies, output);
          }
        } catch (error: unknown) {
          // Keep RAG configuration and provider failures inside the shared menu.
          handleError(error);
          output.write(`${cliOperationFailedMessage('Agentic Loop with RAG')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      if (selection === '10') {
        if (
          !dependencies.comparisonUseCase ||
          !dependencies.evaluationUseCase ||
          !dependencies.dynamicSelectionUseCase ||
          !dependencies.selector ||
          !dependencies.limiter ||
          !dependencies.tracker
        ) {
          output.write(`${cliOperationUnavailableMessage('Orchestrate LLMs')}\n`);
          continue;
        }

        try {
          const closedBySubmenu = await runOrchestrateLlmMenu({
            comparisonUseCase: dependencies.comparisonUseCase,
            evaluationUseCase: dependencies.evaluationUseCase,
            dynamicSelectionUseCase: dependencies.dynamicSelectionUseCase,
            selector: dependencies.selector,
            readline,
            limiter: dependencies.limiter,
            tracker: dependencies.tracker,
            output,
          });
          if (closedBySubmenu) return;
          printSessionUsage(dependencies, output);
        } catch (error: unknown) {
          // Keep orchestration setup failures within the shared interactive menu.
          handleError(error);
          output.write(`⚠️ ${cliOperationFailedMessage('Orchestrate LLMs')}\n`);
          if (error instanceof AppError) {
            output.write(`Código: ${error.code}\n`);
          }
        }
        continue;
      }

      // The selected use cases remain provisional until their future specs.
      output.write(`\nCaso seleccionado: ${option.label}\n`);

      try {
        const returnToMenu = await askQuestion(
          readline,
          closedPromise,
          'Presiona Enter para regresar al menú principal.',
        );

        if (returnToMenu === null || closed) {
          return;
        }

        printSessionUsage(dependencies, output);
      } catch {
        // Keep recoverable sub-menu failures from terminating the main menu.
        output.write(`${cliMenuReadFailedMessage()}\n`);
      }
    }
  } finally {
    readline.removeListener('SIGINT', handleSigint);
    readline.close();
  }
}

/** Prints usage when the application supplied the shared session services.
 *
 * @param dependencies Services shared by the current menu session.
 * @param output Stream receiving the formatted usage summary.
 */
function printSessionUsage(
  dependencies: MenuDependencies,
  output: Writable,
): void {
  const { limiter, tracker } = dependencies;

  // Keep the menu independently testable when no application services are needed.
  if (!limiter || !tracker) {
    return;
  }

  printLlmUsage(
    limiter,
    tracker,
    (line) => output.write(`${line}\n`),
    (output as TerminalOutput).isTTY === true,
  );
}

/** Reads one answer while also observing interface closure.
 *
 * @param readline Shared readline interface used by the menu.
 * @param closedPromise Promise resolved when readline closes.
 * @param prompt Text displayed before waiting for input.
 * @returns The answer, or null when the interface closed before an answer arrived.
 */
async function askQuestion(
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  prompt: string,
): Promise<string | null> {
  return Promise.race([
    readline.question(prompt),
    closedPromise.then(
      () =>
        new Promise<null>((resolve) => {
          // Let a line already received resolve before treating EOF as the answer.
          setImmediate(() => resolve(null));
        }),
    ),
  ]);
}

/** Writes the complete main menu to the configured output stream.
 *
 * @param output Stream receiving the rendered menu.
 */
function writeMainMenu(output: Writable): void {
  const isTTY = (output as TerminalOutput).isTTY === true;
  // Render the application banner and the current use-case section.
  output.write(`\n${colorize('╔══════════════════════════╗', CLI_COLORS.cyan, isTTY)}\n`);
  output.write(`${colorize('║        IA Agents         ║', CLI_COLORS.cyan, isTTY)}\n`);
  output.write(`${colorize('╚══════════════════════════╝', CLI_COLORS.cyan, isTTY)}\n`);
  output.write(`\n${colorize('Seleccione un caso de uso:', CLI_COLORS.orange, isTTY)}\n\n`);
  for (const option of MENU_OPTIONS) {
    if (option.value === '12') {
      output.write(`${colorize('────────────────────────────────────────', CLI_COLORS.gray, isTTY)}\n`);
    }
    output.write(`${colorize(option.value, CLI_COLORS.green, isTTY)}. ${option.label}\n`);
  }
  output.write(`${colorize('────────────────────────────────────────', CLI_COLORS.gray, isTTY)}\n`);
  output.write(`${colorize('0', CLI_COLORS.green, isTTY)}. Salir\n`);
}
