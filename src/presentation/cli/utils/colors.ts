/** ANSI color sequences used by the CLI presentation layer. */
export const CLI_COLORS = Object.freeze({
  reset: '\u001B[0m',
  black: '\u001B[30m',
  red: '\u001B[31m',
  green: '\u001B[32m',
  yellow: '\u001B[33m',
  blue: '\u001B[34m',
  purple: '\u001B[35m',
  cyan: '\u001B[36m',
  gray: '\u001B[90m',
  orange: '\u001B[38;5;208m',
});

/** Applies an ANSI color only when the output supports terminal styling.
 *
 * @param value Text to present.
 * @param color ANSI color sequence from `CLI_COLORS`.
 * @param isTTY Whether the destination is an interactive terminal.
 * @returns Colored text for TTY output, or plain text otherwise.
 */
export function colorize(value: string, color: string, isTTY: boolean): string {
  return isTTY ? `${color}${value}${CLI_COLORS.reset}` : value;
}
