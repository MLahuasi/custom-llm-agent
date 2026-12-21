import type { GuardrailResult } from '../../../application/index.js';
import { preview } from '../../../application/index.js';
import type { DisplayWrite } from './display-utils.js';

/** Writes the shared safe presentation for a prompt rejected by Guardrails.
 *
 * @param guardrail Rejection details returned by the shared Guardrails service.
 * @param write Output callback owned by the current CLI session.
 */
export function writeGuardrailRejection(
  guardrail: GuardrailResult,
  write: DisplayWrite,
): void {
  write('\n\u001B[90m────────────────────────────────────────\u001B[0m\n');
  write('⚠️ La pregunta fue rechazada por Guardrails.\n');
  write('No se realizó ninguna llamada LLM.\n');
  if (guardrail.code) {
    write(`Código: ${guardrail.code}\n`);
  }
  if (guardrail.patternId) {
    write(`Patrón: ${guardrail.patternId}\n`);
  }
  if (guardrail.reason) {
    write(`Razón: ${preview(guardrail.reason)}\n`);
  }
  write(`Pregunta sanitizada: ${preview(guardrail.sanitized)}\n`);
}
