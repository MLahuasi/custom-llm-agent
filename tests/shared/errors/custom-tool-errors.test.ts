import { describe, expect, it } from 'vitest';
import {
  CUSTOM_TOOL_ERROR_CODES,
  customToolDuplicateNameError,
  customToolInvalidArgumentsError,
  customToolInvalidConfigurationError,
  customToolPathRejectedError,
} from '../../../src/shared/errors/index.js';

describe('custom tool errors', () => {
  it('creates stable errors for configuration, names, arguments, and paths', () => {
    expect(customToolInvalidConfigurationError().code).toBe(
      CUSTOM_TOOL_ERROR_CODES.invalidConfiguration,
    );
    expect(customToolDuplicateNameError().code).toBe(
      CUSTOM_TOOL_ERROR_CODES.duplicateName,
    );
    expect(customToolInvalidArgumentsError().code).toBe(
      CUSTOM_TOOL_ERROR_CODES.invalidArguments,
    );
    expect(customToolPathRejectedError()).toMatchObject({
      code: CUSTOM_TOOL_ERROR_CODES.pathRejected,
      message: 'La ruta solicitada no está permitida.',
    });
  });
});
