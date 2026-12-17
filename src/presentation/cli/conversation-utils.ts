import type {
  ConversationStats,
  LlmMessage,
  LlmToolDefinition,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../application/index.js';
import { printLlmUsage } from './usage-utils.js';
import type { DisplayWrite } from './display-utils.js';

const ANSI_RESET = '\u001B[0m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';

/** Writes conversation statistics shared by conversational CLI adapters.
 *
 * @param stats Defensive statistics view from the conversation service.
 * @param write Output callback used to render the statistics.
 */
export function writeStats(
  stats: ConversationStats,
  write: DisplayWrite,
): void {
  write('\n📊 Estadísticas de la conversación\n');
  write(`   • Turnos: ${stats.turns}\n`);
  write(`   • Requests físicos: ${stats.providerRequests}\n`);
  write(`   • Tokens entrada: ${stats.inputTokens}\n`);
  write(`   • Tokens salida: ${stats.outputTokens}\n`);
  write(`   • Contexto estimado: ${stats.estimatedContextTokens} tokens\n`);
  write(`   • Tools último turno: ${stats.toolCallsLastTurn}\n`);
  write(
    `   • Nombres de tools: ${
      stats.toolsUsedLastTurn.length > 0
        ? stats.toolsUsedLastTurn.join(', ')
        : 'ninguna'
    }\n\n`,
  );
}

/** Writes the available tool definitions and their input schemas.
 *
 * @param definitions Tool definitions exposed to the LLM.
 * @param write Output callback used to render the catalog.
 */
export function writeTools(
  definitions: readonly LlmToolDefinition[],
  write: DisplayWrite,
): void {
  write('\nHerramientas disponibles\n');
  for (const definition of definitions) {
    write(`\n• ${definition.name}\n`);
    write(`  Descripción: ${definition.description ?? 'Sin descripción.'}\n`);
    write(`  Parámetros: ${JSON.stringify(definition.inputSchema, null, 2)}\n`);
  }
  write('\n');
}

/** Writes confirmed conversation messages without exposing internal messages.
 *
 * @param history Defensive view of completed conversation messages.
 * @param write Output callback used to render the history.
 * @param isTTY Whether role labels should include terminal colors.
 */
export function writeHistory(
  history: readonly LlmMessage[],
  write: DisplayWrite,
  isTTY = false,
): void {
  const visibleMessages = history.filter(
    (message) => message.role === 'user' || message.role === 'assistant',
  );

  if (visibleMessages.length === 0) {
    write('\nEl historial está vacío.\n\n');
    return;
  }

  write('\nHistorial confirmado\n');
  for (const message of visibleMessages) {
    const isUser = message.role === 'user';
    const label = isUser ? 'yo:' : 'agente:';
    const color = isUser ? ANSI_GREEN : ANSI_RED;
    write(`\n${isTTY ? `${color}${label}${ANSI_RESET}` : label}\n`);
    write(`${message.content}\n`);
  }
  write('\n');
}

/** Writes global usage from the shared limiter and tracker.
 *
 * @param limiter Shared limiter containing request-window state.
 * @param tracker Shared tracker containing process-wide usage totals.
 * @param write Output callback used to render formatted usage lines.
 */
export function writeUsage(
  limiter: LlmUsageLimiterService,
  tracker: LlmUsageTrackerService,
  write: DisplayWrite,
): void {
  printLlmUsage(limiter, tracker, (line) => write(`${line}\n`));
}

/** Writes a compact local summary when a conversational CLI session exits.
 *
 * @param stats Final statistics for the conversation session.
 * @param write Output callback used to render the summary.
 */
export function writeSummary(
  stats: ConversationStats,
  write: DisplayWrite,
): void {
  write('\nResumen de la conversación\n');
  write(`   • Turnos: ${stats.turns}\n`);
  write(`   • Tokens entrada: ${stats.inputTokens}\n`);
  write(`   • Tokens salida: ${stats.outputTokens}\n\n`);
}
