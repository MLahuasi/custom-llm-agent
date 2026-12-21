import type {
  LlmUsage,
  LlmUsageLimiterService,
  LlmUsageSummary,
  LlmUsageTrackerService,
} from '../../../application/index.js';
import { CLI_COLORS, colorize } from './colors.js';

/** Writes one formatted usage line to the selected CLI output. */
export type UsageOutput = (line: string) => void;

/** Writes one completed LLM call's physical usage metrics.
 *
 * @param usage Metrics returned by the completed LLM request.
 * @param write Output callback used to render each line.
 */
export function writeLlmUsage(usage: LlmUsage, write: UsageOutput): void {
  const separator = '-'.repeat(50);

  // Keep per-call metrics consistent without affecting session accounting.
  write(separator);
  write(`🧾 Tokens Entrada: ${usage.inputTokens}`);
  write(`🧾 Tokens Salida: ${usage.outputTokens}`);
  write(`🏢 Proveedor: ${usage.provider}`);
  write(`🤖 Modelo: ${usage.model}`);
  write(`📡 Requests físicos: ${usage.providerRequests}`);
  write(separator);
}

/** Formats a duration in milliseconds using readable compound units.
 *
 * @param durationMs Duration to format, in milliseconds.
 * @returns A human-readable duration string.
 */
export function formatDuration(durationMs: number): string {
  const remainingMs = Math.max(0, Math.floor(durationMs));
  const milliseconds = remainingMs % 1_000;
  const totalSeconds = Math.floor(remainingMs / 1_000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const totalHours = Math.floor(totalMinutes / 60);
  const hours = totalHours % 24;
  const days = Math.floor(totalHours / 24);
  const parts: string[] = [];

  // Include only units that contribute to the readable duration.
  if (days > 0) {
    parts.push(`${days}d`);
  }
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  if (minutes > 0) {
    parts.push(`${minutes}m`);
  }
  if (seconds > 0) {
    parts.push(`${seconds}s`);
  }
  if (milliseconds > 0 || parts.length === 0) {
    parts.push(`${milliseconds}ms`);
  }

  return parts.join(' ');
}

/** Formats the configured rolling-window duration for CLI display.
 *
 * @param windowMs Rolling-window duration, in milliseconds.
 * @returns A human-readable window duration string.
 */
export function formatWindow(windowMs: number): string {
  return formatDuration(windowMs);
}

/** Returns the aggregate LLM usage recorded during the current session.
 *
 * @param tracker In-memory tracker containing the current session usage.
 * @returns The current session usage summary.
 */
export function getSessionUsage(
  tracker: LlmUsageTrackerService,
): LlmUsageSummary {
  return tracker.getSummary();
}

/** Reports whether the LLM limiter can accept another request.
 *
 * @param limiter In-memory limiter containing the current request window.
 * @returns True when at least one request remains available.
 */
export function hasAvailableLlmRequests(
  limiter: LlmUsageLimiterService,
): boolean {
  return limiter.getStats().remaining > 0;
}

/** Prints the current LLM request and token usage to the selected output.
 *
 * @param limiter In-memory limiter containing request-window statistics.
 * @param tracker In-memory tracker containing session usage and cost.
 * @param output Callback used to write each line without requiring a terminal.
 * @param isTTY Whether the output supports terminal styling.
 */
export function printLlmUsage(
  limiter: LlmUsageLimiterService,
  tracker: LlmUsageTrackerService,
  output: UsageOutput = console.log,
  isTTY = false,
): void {
  const limitStats = limiter.getStats();
  const usage = getSessionUsage(tracker);
  // Print the request section with the current rolling-window state.
  output('');
  output(colorize('📊 Requests', CLI_COLORS.cyan, isTTY));
  output(`   • Requests sesión: ${usage.providerRequests}`);
  output(`   • Requests últimos ${formatWindow(limitStats.windowMs)}: ${limitStats.used}`);
  output(`   • Requests disponibles: ${limitStats.remaining}`);

  if (limitStats.remaining === 0 && limitStats.retryAfterMs > 0) {
    output(`   • Próxima request disponible en: ${formatDuration(limitStats.retryAfterMs)}`);
  }

  // Print accumulated tokens independently from the request limiter.
  output('');
  output(colorize('🧠 Consumo acumulado', CLI_COLORS.purple, isTTY));
  output(`   • Tokens entrada: ${usage.inputTokens}`);
  output(`   • Tokens salida: ${usage.outputTokens}`);
  output(`   • Tokens totales: ${usage.inputTokens + usage.outputTokens}`);

  // Preserve unknown costs as N/D rather than presenting them as zero.
  output('');
  output(colorize('💰 Costo estimado', CLI_COLORS.yellow, isTTY));
  output(`   • Total sesión: ${formatCost(usage.totalCost)} USD`);

  const models = tracker.getSummaryByModel();
  if (models.length > 0) {
    output('');
    output(colorize('🤖 Consumo por modelo', CLI_COLORS.green, isTTY));

    for (const model of models) {
      output(`   • ${model.provider} / ${model.model}`);
      output(`     Requests sesión: ${model.providerRequests}`);
      output(
        `     Tokens: ${model.inputTokens} entrada / ${model.outputTokens} salida`,
      );
      output(`     Costo: ${formatCost(model.totalCost)} USD`);
    }
  }

  output('');
}

/** Formats a nullable cost without converting unknown values to zero.
 *
 * @param cost Cost in USD, or null when catalog prices are incomplete.
 * @returns Formatted cost or N/D.
 */
function formatCost(cost: number | null): string {
  return cost === null ? 'N/D' : `$${cost.toFixed(6)}`;
}
