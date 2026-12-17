import type {
  AgenticLoopInteractionPort,
  ConversationStats,
  GuardrailResult,
  LlmMessage,
  LlmSelection,
  LlmSelectorService,
  LlmToolDefinition,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../application/index.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import { runLlmSelector } from './llm-selector.js';
import {
  writeHistory as writeConversationHistory,
  writeStats as writeConversationStats,
  writeSummary as writeConversationSummary,
  writeTools as writeToolCatalog,
  writeUsage as writeGlobalUsage,
} from './conversation-utils.js';
import {
  writeGuardrailRejection as writeGuardrailRejectionBlock,
} from './guardrails-utils.js';
import type { TerminalOutput } from './display-utils.js';

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';
const ANSI_PURPLE = '\u001B[35m';

/** Dependencies required by the Agentic Loop CLI interaction adapter. */
export interface AgenticLoopCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter: LlmUsageLimiterService;
  readonly tracker: LlmUsageTrackerService;
  readonly output?: Writable;
}

/** Adapts the shared CLI session to the Agentic Loop interaction port. */
export class AgenticLoopCliInteraction implements AgenticLoopInteractionPort {
  private readonly output: TerminalOutput;

  /** Creates an adapter using the menu's shared services and readline.
   *
   * @param dependencies Selector, usage services, and shared CLI I/O.
   */
  public constructor(
    private readonly dependencies: AgenticLoopCliInteractionDependencies,
  ) {
    this.output = (dependencies.output ?? process.stdout) as TerminalOutput;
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

  /** Reads one raw input line through the shared menu readline interface.
   *
   * @returns Input line or null when readline is closed or fails.
   */
  public async readInput(): Promise<string | null> {
    const prompt = `${this.colorLabel('yo:', ANSI_GREEN)} `;

    try {
      return await this.dependencies.readline.question(prompt);
    } catch {
      // Readline closure and input failures end the session cleanly.
      return null;
    }
  }

  /** Announces the commands available during the agent session. */
  public showCommands(): void {
    this.output.write(
      '\nComandos:\n\n' +
        `${this.colorCommand('/clear')}: limpia la conversación\n` +
        `${this.colorCommand('/stats')}: muestra sus estadísticas\n` +
        `${this.colorCommand('/tools')}: muestra las herramientas disponibles\n` +
        `${this.colorCommand('/usage')}: muestra el consumo global\n` +
        `${this.colorCommand('/history')}: muestra el historial confirmado\n` +
        `${this.colorCommand('/exit')}: regresa al menú ('/salida' también).\n\n`,
    );
  }

  /** Displays the compact command reminder between completed agent turns. */
  public showTurnCommands(): void {
    const commands = ['/clear', '/stats', '/tools', '/usage', '/history', '/exit']
      .map((command) => this.colorLabel(command, ANSI_GREEN))
      .join('  ');
    this.output.write(`\n\nComandos: ${commands}\n\n`);
  }

  /** Starts presenting a response before streamed chunks arrive.
   *
   * @param _question Sanitized question; the adapter does not repeat its contents.
   */
  public beginResponse(_question: string): void {
    this.output.write(`${this.colorLabel('agente:', ANSI_RED)} `);
  }

  /** Writes one streamed response chunk directly to the configured output.
   *
   * @param chunk Text chunk received from the provider-neutral LLM client.
   */
  public writeChunk(chunk: string): void {
    this.output.write(chunk);
  }

  /** Writes a safe user-facing notice on a separate line.
   *
   * @param message Safe notice selected by the application flow.
   */
  public writeNotice(message: string): void {
    this.output.write(`\n${message}\n`);
  }

  /** Presents the common safe rejection details for a blocked prompt.
   *
   * @param guardrail Rejected prompt details from the shared Guardrails service.
   */
  public writeGuardrailRejection(guardrail: GuardrailResult): void {
    writeGuardrailRejectionBlock(guardrail, (message) =>
      this.output.write(message),
    );
  }

  /** Displays statistics local to the current in-memory conversation.
   *
   * @param stats Defensive statistics view from the conversation service.
   */
  public writeStats(stats: ConversationStats): void {
    writeConversationStats(stats, (message) => this.output.write(message));
  }

  /** Displays the registered tool names, descriptions, and input schemas.
   *
   * @param definitions Tool definitions exposed to the LLM.
   */
  public writeTools(definitions: readonly LlmToolDefinition[]): void {
    writeToolCatalog(definitions, (message) => this.output.write(message));
  }

  /** Displays full confirmed user and assistant messages in chronological order.
   *
   * @param history Defensive view of completed conversation messages.
   */
  public writeHistory(history: readonly LlmMessage[]): void {
    writeConversationHistory(
      history,
      (message) => this.output.write(message),
      Boolean(this.output.isTTY),
    );
  }

  /** Presents global usage through the shared limiter and tracker formatter. */
  public writeUsage(): void {
    writeGlobalUsage(
      this.dependencies.limiter,
      this.dependencies.tracker,
      (message) => this.output.write(message),
    );
  }

  /** Displays the local turn and token totals when the agent session exits.
   *
   * @param stats Final statistics for this agent session.
   */
  public writeSummary(stats: ConversationStats): void {
    writeConversationSummary(stats, (message) => this.output.write(message));
  }

  /** Returns a colored label only when the configured output is a terminal.
   *
   * @param label Label displayed before user or assistant text.
   * @param color ANSI color code used for terminal output.
   * @returns Label with terminal color controls when supported.
   */
  private colorLabel(label: string, color: string): string {
    return this.output.isTTY ? `${color}${label}${ANSI_RESET}` : label;
  }

  /** Colors a command name only when output is an interactive terminal.
   *
   * @param command Command name displayed in the entry help.
   * @returns Command name with terminal color controls when supported.
   */
  private colorCommand(command: string): string {
    return this.colorLabel(command, ANSI_PURPLE);
  }
}
