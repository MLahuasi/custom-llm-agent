import {
  clearScreenDown,
  cursorTo,
} from 'node:readline';
import type { Writable } from 'node:stream';

/** Writes one display message to the selected CLI output. */
export type DisplayWrite = (message: string) => void;

/** Writable terminal stream with its TTY capability exposed. */
export type TerminalOutput = Writable & { readonly isTTY?: boolean };

const ANSI_RESET = '\u001B[0m';
const ANSI_PURPLE = '\u001B[35m';

/** Clears the visible terminal area without changing its scrollback history.
 *
 * @param output Output stream to clear when it represents a terminal.
 */
export function clearTerminal(output: TerminalOutput): void {
  // Avoid emitting terminal control sequences into redirected output.
  if (!output.isTTY) {
    return;
  }

  cursorTo(output, 0, 0);
  clearScreenDown(output);
}

/** Writes a centered purple use-case heading, separator, and its description.
 *
 * @param title Heading text displayed inside the border.
 * @param description Short explanation shown below the heading.
 * @param write Output callback used to render the display.
 */
export function writeCliHeader(
  title: string,
  description: string,
  write: DisplayWrite,
): void {
  const contentWidth = title.length + 2;
  const border = '═'.repeat(contentWidth);
  const heading = ` ${title} `;

  // Keep the heading's three-line frame sized to its displayed title.
  write(`${'-'.repeat(50)}\n`);
  write(`${ANSI_PURPLE}╔${border}╗\n`);
  write(`║${heading}║\n`);
  write(`╚${border}╝${ANSI_RESET}\n\n\n`);
  write(`${description}\n`);
}
