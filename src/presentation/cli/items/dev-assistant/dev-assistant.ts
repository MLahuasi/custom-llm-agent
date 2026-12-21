import { CLI_COLORS, colorize, readlineQuestionOrNull } from '../../utils/index.js';
import type {
  ConversationStats,
  DevAssistantInteractionPort,
  DevAssistantScenario,
  DevAssistantScenarioResult,
  DevAssistantUseCase,
  GuardrailResult,
  IngestRagUseCase,
  LlmSelection,
  LlmSelectorService,
  LlmUsage,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  RagIndex,
} from '../../../../application/index.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import { handleError, getSafeErrorSummary } from '../../../../shared/index.js';
import { runLlmSelector } from '../../utils/index.js';
import {
  writeStats as writeConversationStats,
  writeUsage as writeGlobalUsage,
} from '../../utils/index.js';
import { writeGuardrailRejection as writeGuardrailRejectionBlock } from '../../utils/index.js';
import { writeLlmUsage as writeCallUsage } from '../../utils/index.js';
import { writeRagIngestResult } from '../../utils/index.js';
import type { TerminalOutput } from '../../utils/index.js';


const SCENARIO_PRESENTATION: Readonly<
  Record<DevAssistantScenario, { readonly title: string; readonly description: string }>
> = Object.freeze({
  'code-exploration': {
    title: '1. Exploración de código',
    description: 'Explora las fuentes de la aplicación con herramientas de solo lectura.',
  },
  'documentation-search': {
    title: '2. Búsqueda en documentación',
    description: 'Consulta documentación local indexada y responde con fuentes.',
  },
  'multi-tool-task': {
    title: '3. Tarea multi-tool',
    description: 'Combina las herramientas disponibles para investigar una tarea.',
  },
  'issue-recording': {
    title: '4. Registro de issues',
    description: 'Investiga un hallazgo y propone un issue local con confirmación.',
  },
});

const SCENARIO_OPTIONS: readonly {
  readonly value: string;
  readonly scenario: DevAssistantScenario;
  readonly label: string;
}[] = [
  { value: '1', scenario: 'code-exploration', label: 'Exploración de código' },
  { value: '2', scenario: 'documentation-search', label: 'Búsqueda en documentación' },
  { value: '3', scenario: 'multi-tool-task', label: 'Tarea multi-tool' },
  { value: '4', scenario: 'issue-recording', label: 'Registro de issues' },
];

/** RAG-backed services prepared after the user selects an embedding model. */
export interface DevAssistantCliSession {
  /** Four-scenario coordinator using the shared Guardrails and six-tool registry. */
  readonly useCase: DevAssistantUseCase;
  /** Shared atomic corpus ingestion operation. */
  readonly ingestion: IngestRagUseCase;
  /** Existing RAG index shared with Agentic Loop with RAG. */
  readonly ragIndex: RagIndex;
  /** Embedding model selected for this Dev Assistant visit. */
  readonly embeddingModel: string;
}

/** Dependencies for the Dev Assistant submenu and shared CLI interactions. */
export interface DevAssistantCliDependencies {
  /** Existing selector service used for the embedding and scenario chat models. */
  readonly selector: LlmSelectorService;
  /** Shared readline interface owned by the main menu. */
  readonly readline: ReadlineInterface;
  /** Shared usage limiter and process tracker. */
  readonly limiter: LlmUsageLimiterService;
  readonly tracker: LlmUsageTrackerService;
  /** Output receiving submenu and interaction presentation. */
  readonly output?: Writable;
  /** Opens shared RAG services after embedding selection and validation. */
  readonly initializeSession: (
    selection: LlmSelection,
  ) => Promise<DevAssistantCliSession>;
}

/** Shared CLI dependencies supplied by the main menu before deferred setup. */
export type DevAssistantMenuRunner = (
  dependencies: Omit<DevAssistantCliDependencies, 'initializeSession'>,
) => Promise<DevAssistantCliResult>;

/** Describes how the Dev Assistant submenu ended. */
export type DevAssistantCliResult =
  | { readonly status: 'returned' }
  | { readonly status: 'closed' }
  | { readonly status: 'cancelled' };

/** Runs the Dev Assistant submenu over shared RAG state and readline.
 *
 * @param dependencies Selector, shared CLI services and deferred RAG initializer.
 * @returns Whether the user returned, closed readline or cancelled selection.
 */
export async function runDevAssistantMenu(
  dependencies: DevAssistantCliDependencies,
): Promise<DevAssistantCliResult> {
  const output = (dependencies.output ?? process.stdout) as TerminalOutput;

  // Select embeddings before opening or validating the shared index schema.
  const embeddingSelection = await runLlmSelector({
    selector: dependencies.selector,
    readline: dependencies.readline,
    output,
    providerFilter: ['openai'],
    type: 'embedding',
  });
  if (embeddingSelection === null) {
    return { status: 'cancelled' };
  }

  const session = await dependencies.initializeSession(embeddingSelection);
  const interaction = new DevAssistantCliInteraction({
    selector: dependencies.selector,
    readline: dependencies.readline,
    limiter: dependencies.limiter,
    tracker: dependencies.tracker,
    output,
    embeddingSelection,
  });

  // Recheck index state after every ingestion so empty indexes keep scenarios locked.
  while (true) {
    let hasDocuments: boolean;
    try {
      hasDocuments = await session.ragIndex.hasDocuments();
    } catch (error) {
      handleError(error);
      interaction.writeNotice(
        `No se pudo consultar el índice RAG. ${getSafeErrorSummary(error).message}`,
      );
      return { status: 'returned' };
    }

    writeDevAssistantSubmenu(output, hasDocuments);
    const selection = await readMenuChoice(
      dependencies.readline,
      output,
      hasDocuments,
    );
    if (selection === null) {
      return { status: 'closed' };
    }
    if (selection === '6') {
      return { status: 'returned' };
    }
    if (selection === '5') {
      await runIngestion(session.ingestion, session.embeddingModel, interaction);
      continue;
    }

    const selectedScenario = SCENARIO_OPTIONS.find(
      ({ value }) => value === selection,
    );
    if (selectedScenario === undefined || !hasDocuments) {
      continue;
    }

    const result = await session.useCase.execute(
      selectedScenario.scenario,
      interaction,
    );
    presentScenarioOutcome(result, interaction);
  }
}

/** Adapts Dev Assistant interaction calls to shared CLI services and readline. */
export class DevAssistantCliInteraction implements DevAssistantInteractionPort {
  private readonly output: TerminalOutput;
  private responseStarted = false;

  /**
   * Creates an adapter using the menu's shared selector, output and usage state.
   *
   * @param dependencies Shared CLI services and the selected embedding model.
   */
  public constructor(
    private readonly dependencies: DevAssistantCliInteractionDependencies,
  ) {
    this.output = (dependencies.output ?? process.stdout) as TerminalOutput;
  }

  /** Returns the embedding model selected when entering Dev Assistant.
   *
   * @returns The active embedding selection.
   */
  public async selectEmbeddingModel(): Promise<LlmSelection | null> {
    return this.dependencies.embeddingSelection;
  }

  /** Runs the shared model selector for each independent scenario.
   *
   * @param _scenario Scenario that will use the selected chat model.
   * @returns Selected model or null when cancelled.
   */
  public async selectLlm(
    _scenario: DevAssistantScenario,
  ): Promise<LlmSelection | null> {
    return runLlmSelector({
      selector: this.dependencies.selector,
      readline: this.dependencies.readline,
      output: this.output,
    });
  }

  /** Requests one free-form scenario question through shared readline.
   *
   * @returns Input question or null when readline closes.
   */
  public async askQuestion(): Promise<string | null> {
    return readlineQuestionOrNull(
      this.dependencies.readline,
      `${this.colorLabel('yo:', CLI_COLORS.green)} `,
    );
  }

  /** Presents a yellow framed heading and description for one scenario.
   *
   * @param scenario Scenario whose title and description are displayed.
   */
  public showScenario(scenario: DevAssistantScenario): void {
    const presentation = SCENARIO_PRESENTATION[scenario];
    const width = presentation.title.length;
    this.responseStarted = false;
    this.output.write(
      `\n${colorize(`╔${'═'.repeat(width + 2)}╗`, CLI_COLORS.yellow, this.output.isTTY === true)}\n` +
        `${colorize(`║ ${presentation.title} ║`, CLI_COLORS.yellow, this.output.isTTY === true)}\n` +
        `${colorize(`╚${'═'.repeat(width + 2)}╝`, CLI_COLORS.yellow, this.output.isTTY === true)}\n` +
        `${presentation.description}\n\n`,
    );
  }

  /** Writes the first agent label and each provider chunk exactly once.
   *
   * @param chunk Text chunk received from the selected LLM.
   */
  public writeChunk(chunk: string): void {
    if (!this.responseStarted) {
      this.output.write(`${this.colorLabel('agente:', CLI_COLORS.red)} `);
      this.responseStarted = true;
    }
    this.output.write(chunk);
  }

  /** Writes a safe notice on its own line.
   *
   * @param message Safe message selected by the application flow.
   */
  public writeNotice(message: string): void {
    this.output.write(`\n${message}\n`);
  }

  /** Presents a shared Guardrails rejection without exposing the full prompt.
   *
   * @param guardrail Rejected input result returned by Guardrails.
   */
  public writeGuardrailRejection(guardrail: GuardrailResult): void {
    writeGuardrailRejectionBlock(guardrail, (message) =>
      this.output.write(message),
      this.output.isTTY === true,
    );
  }

  /** Presents the complete issue draft and requires an explicit affirmative answer.
   *
   * @param issue Validated title, description, labels and priority.
   * @returns Confirmation or cancellation when readline closes or user declines.
   */
  public async confirmIssue(
    issue: Parameters<DevAssistantInteractionPort['confirmIssue']>[0],
  ): Promise<Awaited<ReturnType<DevAssistantInteractionPort['confirmIssue']>>> {
    this.output.write('\nIssue propuesto\n');
    this.output.write(`Título: ${issue.title}\n`);
    this.output.write(`Descripción:\n${issue.description}\n`);
    this.output.write(
      `Etiquetas: ${issue.labels?.join(', ') ?? 'ninguna'}\n`,
    );
    this.output.write(`Prioridad: ${issue.priority}\n`);
    const answer = await readlineQuestionOrNull(
      this.dependencies.readline,
      '¿Confirmas su creación? [s/N]: ',
    );
    if (answer === null) {
      return { status: 'cancelled' };
    }
    const normalizedAnswer = answer.trim().toLocaleLowerCase();
    return normalizedAnswer === 's' || normalizedAnswer === 'si' || normalizedAnswer === 'sí'
      ? { status: 'confirmed' }
      : { status: 'cancelled' };
  }

  /** Announces the relative path of a persisted issue.
   *
   * @param receipt Relative path returned by the fixed persistence adapter.
   */
  public writeIssueCreated(
    receipt: Parameters<DevAssistantInteractionPort['writeIssueCreated']>[0],
  ): void {
    this.output.write(`Issue guardado en ${receipt.relativePath}\n`);
  }

  /** Presents the tool names used in a completed task.
   *
   * @param names Registered tool names returned by the LLM.
   */
  public writeToolsUsed(names: readonly string[]): void {
    this.output.write(
      `\nHerramientas utilizadas: ${names.length > 0 ? names.join(', ') : 'ninguna'}\n`,
    );
  }

  /** Presents statistics for the completed one-task conversation.
   *
   * @param stats Defensive statistics snapshot.
   */
  public writeStats(stats: ConversationStats): void {
    writeConversationStats(stats, (message) => this.output.write(message));
  }

  /** Presents normalized metrics for one completed LLM call.
   *
   * @param usage Usage returned by the completed provider operation.
   */
  public writeLlmUsage(usage: LlmUsage): void {
    writeCallUsage(usage, (line) => this.output.write(`${line}\n`));
  }

  /** Presents process-wide limiter and tracker usage. */
  public writeUsage(): void {
    writeGlobalUsage(
      this.dependencies.limiter,
      this.dependencies.tracker,
      (message) => this.output.write(message),
      this.output.isTTY === true,
    );
  }

  /** Returns a label colored only for an interactive terminal.
   *
   * @param label Text rendered before an interaction.
   * @param color ANSI color escape applied only in TTY mode.
   * @returns Plain or ANSI-colored label.
   */
  private colorLabel(label: string, color: string): string {
    return colorize(label, color, this.output.isTTY === true);
  }
}

/** Shared CLI interaction dependencies plus the active embedding selection. */
export interface DevAssistantCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter: LlmUsageLimiterService;
  readonly tracker: LlmUsageTrackerService;
  readonly output?: Writable;
  readonly embeddingSelection: LlmSelection;
}

/** Renders the Dev Assistant options with green numbers only on TTY output.
 *
 * @param output Configured CLI output.
 * @param hasDocuments Whether the shared index currently contains chunks.
 */
function writeDevAssistantSubmenu(
  output: TerminalOutput,
  hasDocuments: boolean,
): void {
  output.write('\nDev Assistant\n');
  output.write('────────────────────────────────────────\n');
  if (hasDocuments) {
    for (const option of SCENARIO_OPTIONS) {
      output.write(`${colorNumber(option.value, output)}. ${option.label}\n`);
    }
  } else {
    output.write('El índice RAG está vacío; primero ingesta la documentación.\n');
  }
  output.write(`${colorNumber('5', output)}. Ingestar documentación\n`);
  output.write(`${colorNumber('6', output)}. Volver\n`);
}

/**
 * Reads a valid submenu option while keeping invalid choices in the submenu.
 *
 * @param readline Shared menu input.
 * @param output Configured CLI output.
 * @param hasDocuments Whether scenario options are currently enabled.
 * @returns Selected option or null when readline closes.
 */
async function readMenuChoice(
  readline: ReadlineInterface,
  output: Writable,
  hasDocuments: boolean,
): Promise<string | null> {
  const allowed = hasDocuments
    ? new Set(['1', '2', '3', '4', '5', '6'])
    : new Set(['5', '6']);
  while (true) {
    const rawAnswer = await readlineQuestionOrNull(
      readline,
      'Selecciona una opción: ',
    );
    if (rawAnswer === null) {
      return null;
    }
    const answer = rawAnswer.trim();
    if (allowed.has(answer)) {
      return answer;
    }
    output.write('Opción no válida. Selecciona una opción disponible.\n');
  }
}

/**
 * Executes shared full-corpus ingestion and safely recovers on failure.
 *
 * @param ingestion Existing atomic RAG ingestion use case.
 * @param embeddingModel Model selected for this Dev Assistant visit.
 * @param interaction Output boundary for completion and failure notices.
 */
async function runIngestion(
  ingestion: IngestRagUseCase,
  embeddingModel: string,
  interaction: DevAssistantCliInteraction,
): Promise<void> {
  try {
    const result = await ingestion.execute(embeddingModel);
    writeRagIngestResult(result, (message) => interaction.writeNotice(message));
  } catch (error) {
    handleError(error);
    interaction.writeNotice(
      `No se pudo completar la ingesta. ${getSafeErrorSummary(error).message}`,
    );
  }
}

/**
 * Presents a safe outcome for a completed, cancelled or failed scenario.
 *
 * @param result Typed scenario result returned by the application.
 * @param interaction Shared Dev Assistant interaction adapter.
 */
function presentScenarioOutcome(
  result: DevAssistantScenarioResult,
  interaction: DevAssistantCliInteraction,
): void {
  if (result.status === 'failed') {
    interaction.writeNotice(`La tarea no pudo completarse. ${result.errorSummary}`);
  }
}

/**
 * Applies green terminal color to one submenu number when output is a TTY.
 *
 * @param value Menu number.
 * @param output Configured CLI output.
 * @returns Number with optional ANSI color controls.
 */
function colorNumber(value: string, output: TerminalOutput): string {
  return colorize(value, CLI_COLORS.green, output.isTTY === true);
}
