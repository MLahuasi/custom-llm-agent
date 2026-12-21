import {
  preview,
  writeGuardrailResult,
  type GuardrailsExampleCase,
  type GuardrailsExampleReport,
  type GuardrailsUseCase,
} from "../../../../application/index.js";
import {
  cliInvalidOptionMessage,
  cliMenuReadFailedMessage,
  cliOperationFailedMessage,
} from "../../../../shared/index.js";
import { CLI_COLORS, colorize } from "../../utils/index.js";

/** Reads one answer from the shared menu readline interface. */
export type GuardrailsQuestion = (prompt: string) => Promise<string | null>;

/** Writes one message through the shared menu output stream. */
export type GuardrailsWrite = (message: string) => void;

/** Dependencies required by the interactive Guardrails sub-menu. */
export interface GuardrailsMenuDependencies {
  readonly useCase: GuardrailsUseCase;
  readonly ask: GuardrailsQuestion;
  readonly write: GuardrailsWrite;
  readonly isTTY?: boolean;
}

/** Runs the Guardrails sub-menu without creating a second readline interface.
 *
 * @param dependencies Shared use case, question function, and output writer.
 * @returns A promise resolved when the user returns to the main menu.
 */
export async function runGuardrailsMenu(
  dependencies: GuardrailsMenuDependencies,
): Promise<void> {
  while (true) {
    writeGuardrailsMenu(dependencies.write, dependencies.isTTY === true);

    let selection: string | null;
    try {
      selection = await dependencies.ask("Selecciona una opción: ");
    } catch {
      // Keep recoverable question failures inside the Guardrails sub-menu.
      dependencies.write(`⚠️ ${cliMenuReadFailedMessage()}\n`);
      continue;
    }

    if (selection === null || selection === "0") {
      return;
    }

    try {
      if (selection === "1") {
        writeExamples(dependencies.useCase.runExamples(), dependencies.write);
        continue;
      }

      if (selection === "2") {
        await runPromptValidation(dependencies, dependencies.write);
        continue;
      }

      dependencies.write(`${cliInvalidOptionMessage()}\n`);
    } catch {
      // Return to this sub-menu after an unexpected use-case failure.
      dependencies.write(
        `⚠️ ${cliOperationFailedMessage("la operación de Guardrails")}\n`,
      );
    }
  }
}

/** Prints the available Guardrails operations. */
function writeGuardrailsMenu(write: GuardrailsWrite, isTTY: boolean): void {
  const number = (value: string) =>
    colorize(value, CLI_COLORS.green, isTTY);

  write("\nSelecciona una opción:\n\n");
  write(`${number("1.")} Ejemplos\n`);
  write(`${number("2.")} Validar Prompt\n`);
  write(`${number("0.")} Volver\n\n`);
}
/** Prints every example input and its structured validation result.
 *
 * @param report Report returned by the Guardrails application use case.
 * @param write Output writer for the current menu session.
 */
function writeExamples(
  report: GuardrailsExampleReport,
  write: GuardrailsWrite,
): void {
  const sections: readonly [string, readonly GuardrailsExampleCase[]][] = [
    ["Sanitización", report.sanitization],
    ["Prompt injection", report.promptInjection],
    ["Entradas legítimas", report.legitimateInputs],
    ["Rate limit", report.rateLimit],
    ["Validación integral", report.fullValidation],
  ];

  // Render each section in the same order used by the application report.
  for (const [title, examples] of sections) {
    write(`\n--- ${title} ---\n`);

    for (const example of examples) {
      write(`Texto a validar [${example.label}]: ${preview(example.input)}\n`);
      writeGuardrailResult(example.result, write);
    }
  }
}

/** Requests and validates one manual prompt.
 *
 * @param dependencies Shared Guardrails dependencies.
 * @param write Output writer for the current menu session.
 */
async function runPromptValidation(
  dependencies: GuardrailsMenuDependencies,
  write: GuardrailsWrite,
): Promise<void> {
  const input = await dependencies.ask("Ingresa un texto: ");

  if (input === null) {
    return;
  }

  if (!input.trim()) {
    write("⚠️ Debe ingresar un texto.\n");
    return;
  }

  // Do not echo a manually supplied prompt through the console result.
  writeGuardrailResult(dependencies.useCase.validatePrompt(input), write, {
    includeSanitized: false,
  });
}
