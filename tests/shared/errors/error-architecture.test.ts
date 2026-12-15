/// <reference types="node" />

import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = join(process.cwd(), 'src');
const LEGACY_ERRORS_ROOT = join(SOURCE_ROOT, 'shared', 'utils', 'errors');
const ERROR_CONSTRUCTION_PATTERN = /\bnew\s+[A-Za-z_$][\w$]*Error\s*\(/u;
const LEGACY_IMPORT_PATTERN = /shared[\\/](?:utils[\\/])errors[\\/]/u;

/** Lists TypeScript source files below a directory.
 *
 * @param directory Directory to scan recursively.
 * @returns Absolute paths of TypeScript source files.
 */
async function listTypeScriptFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nestedFiles = await Promise.all(entries.map(async (entry) => {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listTypeScriptFiles(entryPath);
    }
    return entry.isFile() && entry.name.endsWith('.ts') ? [entryPath] : [];
  }));
  return nestedFiles.flat();
}

describe('centralized error architecture', () => {
  it('keeps explicit error construction inside shared/errors', async () => {
    const sourceFiles = await listTypeScriptFiles(SOURCE_ROOT);
    const violations: string[] = [];

    for (const filePath of sourceFiles) {
      const relativePath = relative(SOURCE_ROOT, filePath);
      const segments = relativePath.split(sep);
      if (segments[0] === 'shared' && segments[1] === 'errors') {
        continue;
      }

      const source = await readFile(filePath, 'utf8');
      if (ERROR_CONSTRUCTION_PATTERN.test(source)) {
        violations.push(relativePath);
      }
    }

    expect(violations).toEqual([]);
  });

  it('removes the legacy error module and its import paths', async () => {
    expect(existsSync(LEGACY_ERRORS_ROOT)).toBe(false);

    const sourceFiles = await listTypeScriptFiles(SOURCE_ROOT);
    const legacyImports: string[] = [];
    for (const filePath of sourceFiles) {
      const source = await readFile(filePath, 'utf8');
      if (LEGACY_IMPORT_PATTERN.test(source)) {
        legacyImports.push(relative(SOURCE_ROOT, filePath));
      }
    }

    expect(legacyImports).toEqual([]);
  });
});
