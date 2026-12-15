import { describe, expect, it } from 'vitest';
import {
  CLI_ERROR_CODES,
  catalogImportUsageMessage,
  cliInputUnavailableMessage,
  cliInvalidOptionMessage,
  cliMenuReadFailedMessage,
  cliOperationFailedMessage,
  cliOperationUnavailableMessage,
  incompleteConfigurationError,
  invalidModelTypeError,
  llmCatalogImportFailedMessage,
  llmCatalogPreviewRejectedMessage,
  llmCatalogSourceRejectedMessage,
  modelNotAvailableError,
  providerNotEnabledError,
  selectionUnavailableError,
} from '../../../src/shared/errors/index.js';

describe('CLI errors and messages', () => {
  it('creates selection errors with stable codes and safe messages', () => {
    expect(providerNotEnabledError('secret-provider')).toMatchObject({
      code: CLI_ERROR_CODES.providerNotEnabled,
      message: 'El proveedor LLM seleccionado no está habilitado.',
      context: { provider: 'secret-provider' },
    });
    expect(modelNotAvailableError('openai', 'private-model')).toMatchObject({
      code: CLI_ERROR_CODES.modelNotAvailable,
      message: 'El modelo LLM seleccionado no está disponible para el proveedor.',
      context: { provider: 'openai', model: 'private-model' },
    });
    expect(invalidModelTypeError('embedding')).toMatchObject({
      code: CLI_ERROR_CODES.invalidModelType,
      context: { type: 'embedding' },
    });
    expect(incompleteConfigurationError('openai', 'OPENAI_API_KEY')).toMatchObject({
      code: CLI_ERROR_CODES.incompleteConfiguration,
      context: { provider: 'openai', variableName: 'OPENAI_API_KEY' },
    });
    expect(selectionUnavailableError().code).toBe(
      CLI_ERROR_CODES.selectionUnavailable,
    );
  });

  it('returns reusable Spanish messages for CLI and catalog operations', () => {
    expect(cliInputUnavailableMessage()).toContain('leer la entrada');
    expect(cliInvalidOptionMessage()).toContain('Opción inválida');
    expect(cliMenuReadFailedMessage()).toContain('entrada del menú');
    expect(cliOperationFailedMessage('Read File')).toContain('Read File');
    expect(cliOperationUnavailableMessage('Read File')).toContain('no está disponible');
    expect(catalogImportUsageMessage()).toContain('catalog:import');
    expect(llmCatalogSourceRejectedMessage()).toContain('validar');
    expect(llmCatalogPreviewRejectedMessage()).toContain('no se aplicaron cambios');
    expect(llmCatalogImportFailedMessage()).toContain('No se conservaron cambios parciales');
  });
});
