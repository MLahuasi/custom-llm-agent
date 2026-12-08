import type {
  LlmUsageLimiterService,
  LlmUsageSummary,
  LlmUsageTrackerService,
} from '../../application/index.js';

/** Writes one formatted usage line to the selected CLI output. */
export type UsageOutput = (line: string) => void;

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
 */
export function printLlmUsage(
  limiter: LlmUsageLimiterService,
  tracker: LlmUsageTrackerService,
  output: UsageOutput = console.log,
): void {
  const limitStats = limiter.getStats();
  const usage = getSessionUsage(tracker);
  const cost = usage.totalCost === null
    ? 'not available'
    : `$${usage.totalCost.toFixed(6)}`;

  // Print a stable summary that can be shown after every provisional menu option.
  output('LLM usage:');
  output(`Session requests: ${usage.providerRequests}`);
  output(`Window: ${formatWindow(limitStats.windowMs)}`);
  output(
    `Available requests: ${limitStats.remaining}/${limitStats.maxRequests}`,
  );
  output(`Input tokens: ${usage.inputTokens}`);
  output(`Output tokens: ${usage.outputTokens}`);
  output(`Estimated cost: ${cost}`);
}
