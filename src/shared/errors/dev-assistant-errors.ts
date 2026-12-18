import { AppError } from './app-error.js';

/** Stable error codes used by Dev Assistant issue validation and persistence. */
export const DEV_ASSISTANT_ERROR_CODES = {
  invalidIssue: 'DEV_ASSISTANT_INVALID_ISSUE',
  issuePathRejected: 'DEV_ASSISTANT_ISSUE_PATH_REJECTED',
  issueAlreadyExists: 'DEV_ASSISTANT_ISSUE_ALREADY_EXISTS',
  issuePersistenceFailed: 'DEV_ASSISTANT_ISSUE_PERSISTENCE_FAILED',
} as const;

/** Union of stable Dev Assistant error codes. */
export type DevAssistantErrorCode =
  (typeof DEV_ASSISTANT_ERROR_CODES)[keyof typeof DEV_ASSISTANT_ERROR_CODES];

/** Creates a safe error when an issue draft does not meet its contract.
 *
 * @returns Application error with a stable Dev Assistant code.
 */
export function devAssistantInvalidIssueError(): AppError {
  return new AppError(
    'Los datos del issue no cumplen los límites permitidos.',
    DEV_ASSISTANT_ERROR_CODES.invalidIssue,
  );
}

/** Creates a safe error when an issue destination escapes its fixed directory.
 *
 * @returns Application error with a stable Dev Assistant code.
 */
export function devAssistantIssuePathRejectedError(): AppError {
  return new AppError(
    'La ruta de persistencia del issue no está permitida.',
    DEV_ASSISTANT_ERROR_CODES.issuePathRejected,
  );
}

/** Creates a safe error when an issue filename is already occupied.
 *
 * @returns Application error with a stable Dev Assistant code.
 */
export function devAssistantIssueAlreadyExistsError(): AppError {
  return new AppError(
    'El archivo del issue ya existe y no será sobrescrito.',
    DEV_ASSISTANT_ERROR_CODES.issueAlreadyExists,
  );
}

/** Creates a safe error when local issue persistence cannot complete.
 *
 * @param cause Original failure retained for development diagnostics.
 * @returns Application error with a stable Dev Assistant code.
 */
export function devAssistantIssuePersistenceFailedError(
  cause?: unknown,
): AppError {
  return new AppError(
    'No se pudo guardar el issue local.',
    DEV_ASSISTANT_ERROR_CODES.issuePersistenceFailed,
    cause === undefined ? undefined : { cause },
  );
}
