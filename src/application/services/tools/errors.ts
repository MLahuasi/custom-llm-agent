/** Stable error codes used by custom-tool validation and dispatch. */
export const CUSTOM_TOOL_ERROR_CODES = {
  invalidConfiguration: 'CUSTOM_TOOL_INVALID_CONFIGURATION',
  duplicateName: 'CUSTOM_TOOL_DUPLICATE_NAME',
  invalidArguments: 'CUSTOM_TOOL_INVALID_ARGUMENTS',
  invalidCall: 'CUSTOM_TOOL_INVALID_CALL',
  executionFailed: 'CUSTOM_TOOL_EXECUTION_FAILED',
  fileTooLarge: 'CUSTOM_TOOL_FILE_TOO_LARGE',
  pathRejected: 'CUSTOM_TOOL_PATH_REJECTED',
  unknownTool: 'CUSTOM_TOOL_UNKNOWN_TOOL',
} as const;

/** Union of stable custom-tool error codes. */
export type CustomToolErrorCode =
  (typeof CUSTOM_TOOL_ERROR_CODES)[keyof typeof CUSTOM_TOOL_ERROR_CODES];
