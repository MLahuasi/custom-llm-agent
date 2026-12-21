import { isAbsolute, relative, sep } from 'node:path';

/**
 * Checks whether a canonical candidate path is the root or one of its descendants.
 *
 * @param root Canonical boundary root.
 * @param candidate Canonical path to check.
 * @returns Whether the candidate remains within the root.
 */
export function isPathContained(root: string, candidate: string): boolean {
  const relativeCandidate = relative(root, candidate);
  return !(
    relativeCandidate === '..' ||
    relativeCandidate.startsWith(`..${sep}`) ||
    isAbsolute(relativeCandidate)
  );
}
