/**
 * Checks whether a value is a non-null, non-array object record.
 *
 * @param value Candidate value.
 * @returns Whether the value can be accessed as a record.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
