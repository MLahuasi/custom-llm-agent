import { describe, expect, it } from 'vitest';
import type { GuardrailResult } from '../../../src/application/index.js';
import { writeGuardrailRejection } from '../../../src/presentation/index.js';

describe('writeGuardrailRejection', () => {
  it('renders the shared metadata and bounded safe previews', () => {
    const output: string[] = [];
    const result: GuardrailResult = {
      safe: false,
      sanitized: `pregunta ${'x'.repeat(140)}`,
      code: 'PROMPT_INJECTION_DETECTED',
      patternId: 'es.ignore-instructions',
      reason: `rechazada ${'y'.repeat(140)}`,
    };

    writeGuardrailRejection(result, (message) => output.push(message), true);

    const text = output.join('');
    expect(text).toContain(
      '\n\u001B[90m────────────────────────────────────────\u001B[0m\n',
    );
    expect(text).toContain('⚠️ La pregunta fue rechazada por Guardrails.');
    expect(text).toContain('No se realizó ninguna llamada LLM.');
    expect(text).toContain('Código: PROMPT_INJECTION_DETECTED');
    expect(text).toContain('Patrón: es.ignore-instructions');
    expect(text).toContain(
      `Razón: ${`rechazada ${'y'.repeat(140)}`.slice(0, 117)}...`,
    );
    expect(text).toContain(
      `Pregunta sanitizada: ${`pregunta ${'x'.repeat(140)}`.slice(0, 117)}...`,
    );
    expect(text).not.toContain('x'.repeat(140));
    expect(text).not.toContain('y'.repeat(140));
  });

  it('omits optional metadata when Guardrails did not provide it', () => {
    const output: string[] = [];

    writeGuardrailRejection(
      { safe: false, sanitized: '' },
      (message) => output.push(message),
    );

    const text = output.join('');
    expect(text).toContain('Pregunta sanitizada: \n');
    expect(text).not.toContain('Código:');
    expect(text).not.toContain('Patrón:');
    expect(text).not.toContain('Razón:');
  });
});
