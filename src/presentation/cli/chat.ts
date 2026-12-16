import type {
  ChatInteractionPort,
  ConversationStats,
  LlmSelection,
  LlmSelectorService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../application/index.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import { runLlmSelector } from './llm-selector.js';
import { printLlmUsage } from './usage-utils.js';
import type { TerminalOutput } from './display-utils.js';

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';
const ANSI_PURPLE = '\u001B[35m';

/** Dependencies required by the Chat CLI interaction adapter. */
export interface ChatCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter: LlmUsageLimiterService;
  readonly tracker: LlmUsageTrackerService;
  readonly output?: Writable;
}

/** Adapts the shared CLI session to the Chat interaction port. */
export class ChatCliInteraction implements ChatInteractionPort {
  private readonly output: TerminalOutput;

  /** Creates a Chat adapter using the menu's shared services and readline.
   *
   * @param dependencies Selector, usage services, and shared CLI I/O.
   */
  public constructor(
    private readonly dependencies: ChatCliInteractionDependencies,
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
      // Readline closure and input failures end the chat session cleanly.
      return null;
    }
  }

  /** Announces the commands available during the chat session. */
  public showCommands(): void {
    this.output.write(
      '\nComandos:\n\n' +
        `\t${this.colorCommand('/clear')}: limpia la conversación\n` +
        `\t${this.colorCommand('/stats')}: muestra sus estadísticas\n` +
        `\t${this.colorCommand('/usage')}: muestra el consumo global\n` +
        `\t${this.colorCommand('/exit')}: regresa al menú.\n\n`,
    );
  }

  /** Displays the compact command reminder between completed chat turns. */
  public showTurnCommands(): void {
    const commands = ['/clear', '/stats', '/usage', '/exit']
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

  /** Displays statistics local to the current in-memory conversation.
   *
   * @param stats Defensive statistics view from the conversation service.
   */
  public writeStats(stats: ConversationStats): void {
    this.output.write('\n📊 Estadísticas de la conversación\n');
    this.output.write(`   • Turnos: ${stats.turns}\n`);
    this.output.write(`   • Requests físicos: ${stats.providerRequests}\n`);
    this.output.write(`   • Tokens entrada: ${stats.inputTokens}\n`);
    this.output.write(`   • Tokens salida: ${stats.outputTokens}\n`);
    this.output.write(
      `   • Contexto estimado: ${stats.estimatedContextTokens} tokens\n`,
    );
    this.output.write(`   • Tools último turno: ${stats.toolCallsLastTurn}\n`);
    this.output.write(
      `   • Nombres de tools: ${
        stats.toolsUsedLastTurn.length > 0
          ? stats.toolsUsedLastTurn.join(', ')
          : 'ninguna'
      }\n\n`,
    );
  }

  /** Presents global usage through the shared limiter and tracker formatter. */
  public writeUsage(): void {
    printLlmUsage(
      this.dependencies.limiter,
      this.dependencies.tracker,
      (line) => this.output.write(`${line}\n`),
    );
  }

  /** Displays the local turn and token totals when Chat exits.
   *
   * @param stats Final statistics for this chat session.
   */
  public writeSummary(stats: ConversationStats): void {
    this.output.write('\nResumen de la conversación\n');
    this.output.write(`   • Turnos: ${stats.turns}\n`);
    this.output.write(`   • Tokens entrada: ${stats.inputTokens}\n`);
    this.output.write(`   • Tokens salida: ${stats.outputTokens}\n\n`);
  }

  /** Returns a colored label only when the configured output is a terminal.
   *
   * @param label Label displayed before user or assistant text.
   * @param color ANSI color code used for a terminal output.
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
