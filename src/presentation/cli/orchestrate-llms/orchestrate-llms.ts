import type {
  AutomaticEvaluationUseCase,
  ComparisonInteractionPort,
  ComparisonModelRole,
  ComparisonUseCase,
  ComparisonUseCaseResult,
  DynamicModelRole,
  DynamicModelSelectionUseCase,
  DynamicSelectionInteractionPort,
  EvaluationInteractionPort,
  EvaluationModelRole,
  LlmResponse,
  LlmSelection,
  LlmSelectorService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  GuardrailResult,
} from '../../../application/index.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import { cliInvalidOptionMessage } from '../../../shared/index.js';
import { runLlmSelector } from '../llm-selector.js';
import { writeGuardrailRejection } from '../guardrails-utils.js';
import { writeUsage as writeGlobalUsage } from '../conversation-utils.js';
import { writeLlmUsage } from '../usage-utils.js';
import type { TerminalOutput } from '../display-utils.js';

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';
const ANSI_YELLOW = '\u001B[33m';
const ANSI_ORANGE = '\u001B[38;5;208m';
const USE_CASE_SEPARATOR = '_'.repeat(50);

/** Writes a use-case heading, friendly summary, and supported session commands.
 *
 * @param output Destination stream used to determine TTY capability.
 * @param title Use-case title displayed in the heading.
 * @param description Friendly summary shown below the heading.
 * @param hasSessionCommands Whether the use case implements session commands.
 */
function writeUseCaseIntro(
  output: TerminalOutput,
  title: string,
  description: string,
  hasSessionCommands: boolean,
): void {
  const topBorder = `╔${'═'.repeat(title.length + 2)}╗`;
  const bottomBorder = `╚${'═'.repeat(title.length + 2)}╝`;
  const heading = `║ ${title} ║`;
  const colorHeading = (line: string): string =>
    output.isTTY ? `${ANSI_YELLOW}${line}${ANSI_RESET}` : line;
  output.write(
    `\n${USE_CASE_SEPARATOR}\n` +
      `${colorHeading(topBorder)}\n` +
      `${colorHeading(heading)}\n` +
      `${colorHeading(bottomBorder)}\n\n`,
  );
  output.write(`${description}\n`);

  // Show only commands handled by interactive sessions.
  if (hasSessionCommands) {
    const colorCommand = (command: string): string =>
      output.isTTY ? `${ANSI_ORANGE}${command}${ANSI_RESET}` : command;
    output.write(
      '\nComandos:\n' +
        `${colorCommand('/usage')}: muestra el consumo global\n` +
        `${colorCommand('/exit')} o ${colorCommand('/salida')}: regresa al submenú.\n`,
    );
  }
  output.write('\n');
}

/** Formats an Orchestrate submenu number in green only for terminal output.
 *
 * @param number Menu option number.
 * @param output Destination stream used to determine TTY capability.
 * @returns Green number for terminals, plain number for redirected output.
 */
function formatSubmenuNumber(number: number, output: TerminalOutput): string {
  return output.isTTY
    ? `${ANSI_GREEN}${number}${ANSI_RESET}`
    : String(number);
}

/** Dependencies shared by the Orchestrate LLMs CLI interaction adapter. */
export interface OrchestrateLlmCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter: LlmUsageLimiterService;
  readonly tracker: LlmUsageTrackerService;
  readonly output?: Writable;
}

/** Adapts shared selector, readline, usage services, and output to all three flows. */
export class OrchestrateLlmCliInteraction
implements
  ComparisonInteractionPort,
  EvaluationInteractionPort,
  DynamicSelectionInteractionPort {
  private readonly output: TerminalOutput;

  /** Creates one adapter using the menu's shared infrastructure.
   *
   * @param dependencies Selector, usage services, and shared CLI I/O.
   */
  public constructor(
    private readonly dependencies: OrchestrateLlmCliInteractionDependencies,
  ) {
    this.output = (dependencies.output ?? process.stdout) as TerminalOutput;
  }

  /** Requests a valid competitor count, or returns null when selection is cancelled. */
  public async selectCompetitorCount(): Promise<number | null> {
    this.output.write('\nSelecciona el número de competidores (2–5):\n');
    while (true) {
      const answer = await this.readLine('Cantidad (0 para cancelar): ');
      if (answer === null || answer.trim() === '0') return null;
      const count = Number(answer.trim());
      if (Number.isInteger(count) && count >= 2 && count <= 5) return count;
      this.output.write(`${cliInvalidOptionMessage()}\n`);
    }
  }

  /** Announces the role and runs the shared provider/model selector.
   *
   * @param role Role whose provider and model are being selected.
   * @returns Selection, or null when the selector is cancelled.
   */
  public async selectModel(
    role: ComparisonModelRole | EvaluationModelRole | DynamicModelRole,
  ): Promise<LlmSelection | null> {
    this.output.write(`\nSeleccionando proveedor y modelo para: ${role}.\n`);
    return runLlmSelector({
      selector: this.dependencies.selector,
      readline: this.dependencies.readline,
      output: this.output,
    });
  }

  /** Writes the role label before its first streamed response chunk.
   *
   * @param role Role whose response is about to stream.
   */
  public writeStreamStart(role: ComparisonModelRole): void {
    const label =
      role === 'pregunta común'
        ? this.colorLabel('agente:', ANSI_RED)
        : role === 'juez de la comparación'
          ? this.colorLabel('juez:', ANSI_RED)
          : this.colorLabel(`competidor#${role.slice('competidor '.length)}:`, ANSI_RED);
    this.output.write(`\n${label} `);
  }

  /** Writes a streamed response chunk directly to the configured output.
   *
   * @param _role Role associated with the chunk.
   * @param chunk Incremental provider text.
   */
  public writeStreamChunk(_role: ComparisonModelRole, chunk: string): void {
    this.output.write(chunk);
  }

  /** Terminates a streamed response with a line break.
   *
   * @param _role Role whose response finished.
   */
  public writeStreamEnd(_role: ComparisonModelRole): void {
    this.output.write('\n');
  }

  /** Displays the evaluation greeting supplied by the application use case.
   *
   * @param greeting Greeting text defined by the application.
   */
  public showGreeting(greeting: string): void {
    this.output.write(`\n${greeting}\n`);
  }

  /** Reads one session line through the menu's shared readline interface. */
  public async readInput(): Promise<string | null> {
    return this.readLine(`${this.colorLabel('yo:', ANSI_GREEN)} `);
  }

  /** Displays commands available in the active orchestration session. */
  public showCommands(): void {
    this.output.write(
      '\nComandos:\n' +
        `${this.colorCommand('/usage')}: muestra el consumo global\n` +
        `${this.colorCommand('/exit')} o ${this.colorCommand('/salida')}: regresa al submenú.\n\n`,
    );
  }

  /** Presents a safe notice selected by an application use case.
   *
   * @param message Safe user-facing notice.
   */
  public writeNotice(message: string): void {
    this.output.write(`\n${message}\n`);
  }

  /** Delegates Guardrails rejection output to the shared presenter.
   *
   * @param guardrail Rejected prompt details from the shared Guardrails service.
   */
  public writeGuardrailRejection(guardrail: GuardrailResult): void {
    writeGuardrailRejection(guardrail, (message) => this.output.write(message));
  }

  /** Presents a candidate only after the evaluation use case releases it.
   *
   * @param response Completed responder output.
   * @param corrected Whether this response is the single unreevaluated correction.
   */
  public writeResponse(response: LlmResponse, corrected: boolean): void {
    const suffix = corrected ? ' (corregida; no reevaluada)' : '';
    this.output.write(`\n${this.colorLabel('Bilbo:', ANSI_RED)}${suffix}\n`);
    this.output.write(`${response.text}\n`);
  }

  /** Presents one completed LLM call's metrics with its orchestration role.
   *
   * @param role Role associated with the completed call.
   * @param response Response containing normalized usage metrics.
   */
  public writeLlmUsage(role: string, response: LlmResponse): void {
    this.output.write(`\nConsumo de la llamada: ${role}\n`);
    writeLlmUsage(response.usage, (line) => this.output.write(`${line}\n`));
  }

  /** Presents global limiter and tracker usage through shared CLI helpers. */
  public writeUsage(): void {
    writeGlobalUsage(
      this.dependencies.limiter,
      this.dependencies.tracker,
      (message) => this.output.write(message),
    );
  }

  /** Presents a routed response with its category and selected model.
   *
   * @param category Task category chosen by the router.
   * @param selection Model selection used for the response.
   * @param response Completed responder output.
   */
  public writeRoutedResponse(
    category: 'general' | 'code' | 'reasoning',
    selection: LlmSelection,
    response: LlmResponse,
  ): void {
    this.output.write(`\nCategoría: ${category}\n`);
    this.output.write(`Modelo: ${selection.provider} / ${selection.model}\n`);
    this.output.write(`${this.colorLabel('agente:', ANSI_RED)} ${response.text}\n`);
  }

  /** Reads a line and treats readline closure as a cancelled interaction. */
  private async readLine(prompt: string): Promise<string | null> {
    try {
      return await this.dependencies.readline.question(prompt);
    } catch {
      return null;
    }
  }

  /** Adds terminal coloring only when the output is a TTY.
   *
   * @param label Text label shown in the terminal.
   * @param color ANSI color code.
   * @returns Label with optional terminal color controls.
   */
  private colorLabel(label: string, color: string): string {
    return this.output.isTTY ? `${color}${label}${ANSI_RESET}` : label;
  }

  /** Colors command labels only for an interactive terminal.
   *
   * @param command Command label.
   * @returns Command with optional terminal color controls.
   */
  private colorCommand(command: string): string {
    return this.colorLabel(command, ANSI_ORANGE);
  }
}

/** Dependencies used to run the Orchestrate LLMs sub-menu. */
export interface OrchestrateLlmMenuDependencies
  extends OrchestrateLlmCliInteractionDependencies {
  readonly comparisonUseCase: ComparisonUseCase;
  readonly evaluationUseCase: AutomaticEvaluationUseCase;
  readonly dynamicSelectionUseCase: DynamicModelSelectionUseCase;
}

/** Runs the three Orchestrate LLMs flows on the shared menu readline interface.
 *
 * @param dependencies Use cases, shared services, and CLI I/O.
 * @returns Whether the parent menu should close because readline was closed.
 */
export async function runOrchestrateLlmMenu(
  dependencies: OrchestrateLlmMenuDependencies,
): Promise<boolean> {
  const interaction = new OrchestrateLlmCliInteraction(dependencies);
  const output = (dependencies.output ?? process.stdout) as TerminalOutput;

  // Keep returning to this sub-menu until the user selects its return option.
  while (true) {
    output.write(
      '\nOrchestrate LLMs\n' +
        `${formatSubmenuNumber(1, output)}. Comparación de modelos\n` +
        `${formatSubmenuNumber(2, output)}. Evaluación automática\n` +
        `${formatSubmenuNumber(3, output)}. Selección dinámica de modelos\n` +
        `${formatSubmenuNumber(4, output)}. Volver\n`,
    );
    let choice: string | null;
    try {
      choice = await dependencies.readline.question('Selecciona una opción: ');
    } catch {
      return true;
    }

    if (choice === null) return true;
    if (choice.trim() === '4') return false;
    if (choice.trim() === '1') {
      writeUseCaseIntro(
        output,
        '1. Comparación de modelos',
        '🧪 Genera una pregunta común, compara las respuestas de varios modelos y pide a un juez que las ordene.',
        false,
      );
      const result = await dependencies.comparisonUseCase.execute(interaction);
      writeComparisonResult(result, (message) => output.write(message), interaction);
      continue;
    }
    if (choice.trim() === '2') {
      writeUseCaseIntro(
        output,
        '2. Evaluación automática',
        '🧙 Conversa con Bilbo: un evaluador revisa cada respuesta y, si hace falta, Bilbo intenta corregirla una vez.',
        true,
      );
      await dependencies.evaluationUseCase.execute(interaction);
      continue;
    }
    if (choice.trim() === '3') {
      writeUseCaseIntro(
        output,
        '3. Selección dinámica de modelos',
        '🧭 Un router clasifica cada consulta como general, de código o de razonamiento y la envía al modelo correspondiente.',
        true,
      );
      await dependencies.dynamicSelectionUseCase.execute(interaction);
      continue;
    }

    output.write(`${cliInvalidOptionMessage()}\n`);
  }
}

/** Presents comparison results and metrics without exposing provider exceptions.
 *
 * @param result Result returned by ComparisonUseCase.
 * @param write Output callback.
 * @param interaction Shared adapter used for common Guardrails and metrics output.
 */
function writeComparisonResult(
  result: ComparisonUseCaseResult,
  write: (message: string) => void,
  interaction: OrchestrateLlmCliInteraction,
): void {
  if (result.status === 'cancelled') {
    write('Selección cancelada; no se realizaron llamadas LLM.\n');
    return;
  }

  if (result.status === 'rejected') {
    write(`\nEtapa detenida: ${result.stage}.\n`);
    interaction.writeGuardrailRejection(result.guardrail);
  } else if (result.status === 'failed') {
    write(`\nFalló la etapa ${result.stage}: ${result.errorSummary}\n`);
  }

  if ('competitors' in result) {
    for (const competitorResult of result.competitors) {
      if (competitorResult.status === 'failed' && competitorResult.guardrail) {
        interaction.writeGuardrailRejection(competitorResult.guardrail);
      } else if (competitorResult.status === 'failed') {
        write(`No disponible: ${competitorResult.errorSummary}\n`);
      }
    }
  }

  // Report usage for every completed role, including calls preceding a later failure.
  for (const completedCall of result.completedCalls) {
    interaction.writeLlmUsage(completedCall.role, completedCall.response);
  }

  if (result.status === 'completed') {
    if (result.rankingError) {
      write(`\n${result.rankingError}\n`);
    } else if (result.ranking === null) {
      write('\nNo se generó un ranking: se requieren al menos dos respuestas válidas.\n');
    } else {
      write('\nRanking:\n');
      for (const entry of [...result.ranking.ranking].sort((left, right) => left.rank - right.rank)) {
        write(`${entry.rank}. ${entry.competitorId}\n`);
      }
    }
  }
}
