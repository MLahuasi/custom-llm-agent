import type {
  AgenticLoopRagInteractionPort,
  ConversationStats,
  GuardrailResult,
  LlmMessage,
  LlmSelection,
  LlmSelectorService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  RagIngestResult,
  RagSearchResult,
} from '../../application/index.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';
import { runLlmSelector } from './llm-selector.js';
import {
  writeHistory as writeConversationHistory,
  writeStats as writeConversationStats,
  writeSummary as writeConversationSummary,
  writeUsage as writeGlobalUsage,
} from './conversation-utils.js';
import {
  writeGuardrailRejection as writeGuardrailRejectionBlock,
} from './guardrails-utils.js';
import {
  writeRagIngestResult as writeIngestSummary,
  writeRagSources as writeSourcesSummary,
} from './rag-utils.js';
import type { TerminalOutput } from './display-utils.js';

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';
const ANSI_PURPLE = '\u001B[35m';

/** Dependencies required by the Agentic Loop RAG CLI interaction adapter. */
export interface AgenticLoopRagCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter: LlmUsageLimiterService;
  readonly tracker: LlmUsageTrackerService;
  readonly output?: Writable;
}

/** Adapts the shared CLI session to the Agentic Loop RAG interaction port. */
export class AgenticLoopRagCliInteraction
implements AgenticLoopRagInteractionPort {
  private readonly output: TerminalOutput;

  /**
   * Creates an adapter using the menu's shared services and readline interface.
   *
   * @param dependencies Selector, usage services and shared CLI I/O.
   */
  public constructor(
    private readonly dependencies: AgenticLoopRagCliInteractionDependencies,
  ) {
    this.output = (dependencies.output ?? process.stdout) as TerminalOutput;
  }

  /** Runs the shared selector over all enabled chat providers.
   *
   * @returns Selected chat model or null when the interaction is cancelled.
   */
  public async selectLlm(): Promise<LlmSelection | null> {
    return runLlmSelector({
      selector: this.dependencies.selector,
      readline: this.dependencies.readline,
      output: this.output,
    });
  }

  /** Runs the shared selector restricted to OpenAI embedding models.
   *
   * @returns Selected OpenAI embedding model or null when the interaction is cancelled.
   */
  public async selectEmbeddingModel(): Promise<LlmSelection | null> {
    return runLlmSelector({
      selector: this.dependencies.selector,
      readline: this.dependencies.readline,
      output: this.output,
      providerFilter: ['openai'],
      type: 'embedding',
    });
  }

  /** Reads one raw input line through the menu's shared readline interface.
   *
   * @returns Input line or null when readline closes or fails.
   */
  public async readInput(): Promise<string | null> {
    try {
      return await this.dependencies.readline.question(
        `${this.colorLabel('yo:', ANSI_GREEN)} `,
      );
    } catch {
      // Readline closure and input failures end the session cleanly.
      return null;
    }
  }

  /** Announces the commands available during the RAG session. */
  public showCommands(): void {
    this.output.write(
      '\nComandos:\n\n' +
        `${this.colorCommand('/ingest')}: reconstruye el índice documental\n` +
        `${this.colorCommand('/clear')}: limpia la conversación local\n` +
        `${this.colorCommand('/stats')}: muestra sus estadísticas\n` +
        `${this.colorCommand('/usage')}: muestra el consumo global\n` +
        `${this.colorCommand('/history')}: muestra el historial confirmado\n` +
        `${this.colorCommand('/exit')}: regresa al menú ('/salida' también).\n\n`,
    );
  }

  /** Displays the compact command reminder after a completed RAG answer. */
  public showTurnCommands(): void {
    const commands = ['/ingest', '/clear', '/stats', '/usage', '/history', '/exit']
      .map((command) => this.colorLabel(command, ANSI_GREEN))
      .join('  ');
    this.output.write(`\n\nComandos: ${commands}\n\n`);
  }

  /** Starts presenting the assistant response before streaming begins.
   *
   * @param _question Sanitized question; the adapter does not repeat its contents.
   */
  public beginResponse(_question: string): void {
    this.output.write(`${this.colorLabel('agente:', ANSI_RED)} `);
  }

  /** Presents unique filenames and sections used for the current answer.
   *
   * @param results Retrieved chunks in nearest-first order.
   */
  public writeSources(results: readonly RagSearchResult[]): void {
    writeSourcesSummary(results, (message) => this.output.write(message));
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
   * @param guardrail Rejected prompt details from shared Guardrails.
   */
  public writeGuardrailRejection(guardrail: GuardrailResult): void {
    writeGuardrailRejectionBlock(guardrail, (message) =>
      this.output.write(message),
    );
  }

  /** Presents aggregate counts after successful full-corpus ingestion.
   *
   * @param result Document and chunk counts from the ingestion use case.
   */
  public writeIngestResult(result: RagIngestResult): void {
    writeIngestSummary(result, (message) => this.output.write(message));
  }

  /** Displays statistics local to the current conversation.
   *
   * @param stats Defensive statistics view from the conversation service.
   */
  public writeStats(stats: ConversationStats): void {
    writeConversationStats(stats, (message) => this.output.write(message));
  }

  /** Displays confirmed user and assistant messages in chronological order.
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

  /** Displays local turn and token totals when the RAG session exits.
   *
   * @param stats Final statistics for this conversation.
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
