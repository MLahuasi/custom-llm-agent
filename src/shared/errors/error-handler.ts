import { AppError } from './app-error.js';
import { envs } from '../config/index.js';

/** Minimal allowlisted fields written for an application error. */
interface ErrorLog {
  name: string;
  code: string;
  cause?: unknown;
}

/** Converts an arbitrary thrown value to a minimal, safe log record.
 *
 * @param error Value intercepted by an operational catch.
 * @returns Record containing only normalized name and stable code.
 */
function toErrorLog(error: unknown): ErrorLog {
  const development = envs.app.environment === 'dev';

  if (error instanceof AppError) {
    return {
      name: 'AppError',
      code: error.code,
      ...(development ? { cause: error.cause ?? error } : {}),
    };
  }

  if (error instanceof Error) {
    return {
      name: 'Error',
      code: "UNEXPECTED_ERROR",
      ...(development ? { cause: error } : {}),
    };
  }

  return {
    name: "UnknownError",
    code: "UNKNOWN_ERROR",
    ...(development ? { cause: error } : {}),
  };
}

/** Logs only normalized error identifiers and never propagates logging failures.
 *
 * @param error Value received by the application error boundary.
 */
export function handleError(error: unknown): void {
  if (envs.app.environment !== 'dev') {
    return;
  }

  try {
    console.error("Application error:", toErrorLog(error));
  } catch {
    // Logging must not interrupt cleanup or the caller's recovery flow.
  }
}
