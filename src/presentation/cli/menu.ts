import {
  createInterface,
  type Interface as ReadlineInterface,
} from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';

/** A selectable entry in the provisional application menu. */
export interface MenuOption {
  readonly value: string;
  readonly label: string;
}

/** The immutable list of provisional LLM examples shown by the CLI. */
export const MENU_OPTIONS: readonly MenuOption[] = Object.freeze([
  { value: '1', label: 'Simple Call' },
  { value: '2', label: 'System Prompt' },
  { value: '3', label: 'Streaming Response' },
  { value: '4', label: 'Chat' },
  { value: '5', label: 'Read file and call LLM' },
  { value: '6', label: 'Agentic Loop with tools' },
  { value: '7', label: 'Agentic Loop with RAG' },
  { value: '8', label: 'Agentic Loop' },
  { value: '9', label: 'Orchestrate Llms' },
  { value: '10', label: 'Security - Guardrails' },
]);

/** Dependencies used to create and render one menu session. */
export interface MenuDependencies {
  readonly input?: Readable;
  readonly output?: Writable;
  readonly readline?: ReadlineInterface;
}

/** Runs the provisional interactive menu using one shared readline interface.
 *
 * @param dependencies Optional input, output, or readline dependencies.
 * @returns A promise resolved when the menu session finishes.
 */
export async function runMenu(
  dependencies: MenuDependencies = {},
): Promise<void> {
  const output = dependencies.output ?? process.stdout;
  const readline = dependencies.readline ?? createInterface({
    input: dependencies.input ?? process.stdin,
    output,
  });

  try {
    // Keep the main menu and every provisional sub-menu on the same interface.
    while (true) {
      writeMainMenu(output);
      const selection = (await readline.question('Selecciona una opción: ')).trim();

      if (selection === '0') {
        return;
      }

      const option = MENU_OPTIONS.find(({ value }) => value === selection);
      if (!option) {
        output.write('Opción inválida. Inténtalo nuevamente.\n');
        continue;
      }

      // The selected use cases remain provisional until their future specs.
      output.write(`\nCaso seleccionado: ${option.label}\n`);
      await readline.question('Presiona Enter para regresar al menú principal.');
    }
  } finally {
    readline.close();
  }
}

/** Writes the complete main menu to the configured output stream.
 *
 * @param output Stream receiving the rendered menu.
 */
function writeMainMenu(output: Writable): void {
  // Render the exact option names agreed by the specification.
  output.write('\n=== Custom LLM Agent ===\n');
  for (const option of MENU_OPTIONS) {
    output.write(`${option.value}. ${option.label}\n`);
  }
  output.write('0. Salir\n');
}
