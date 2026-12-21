import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  clearTerminal,
  writeCliHeader,
  type TerminalOutput,
} from '../../../src/presentation/index.js';

/** Collects text written to a stream for display assertions. */
function createOutput(isTTY?: boolean): {
  readonly output: TerminalOutput;
  readonly text: () => string;
} {
  const chunks: string[] = [];
  const output = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(chunk.toString());
      callback();
    },
  }) as TerminalOutput;

  if (isTTY !== undefined) {
    Object.defineProperty(output, 'isTTY', { value: isTTY });
  }

  return { output, text: () => chunks.join('') };
}

describe('CLI display utilities', () => {
  it('clears the visible area only for terminal output', () => {
    const terminal = createOutput(true);
    const redirected = createOutput(false);

    clearTerminal(terminal.output);
    clearTerminal(redirected.output);

    expect(terminal.text()).toContain('\u001B[');
    expect(redirected.text()).toBe('');
  });

  it('writes a 50-character separator and a centered purple use-case header', () => {
    const lines: string[] = [];

    writeCliHeader('Simple Call', 'Descripción breve.', (line) => {
      lines.push(line);
    }, true);

    expect(lines[0]).toBe(`${'-'.repeat(50)}\n`);
    expect(lines.join('')).toContain('\u001B[35m╔═════════════╗');
    expect(lines.join('')).toContain('║ Simple Call ║');
    expect(lines.join('')).toContain(`╚═════════════╝\u001B[0m\n\n\nDescripción breve.\n`);
  });

  it('adapts the frame width to longer titles', () => {
    const lines: string[] = [];

    writeCliHeader('Streaming Response', 'Descripción.', (line) => {
      lines.push(line);
    });

    expect(lines.join('')).toContain('║ Streaming Response ║');
    expect(lines.join('')).toContain('╔════════════════════╗');
  });
});
