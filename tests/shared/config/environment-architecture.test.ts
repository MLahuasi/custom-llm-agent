/// <reference types="node" />

import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SOURCE_ROOT = join(process.cwd(), "src");
const CENTRAL_ENVIRONMENT_MODULE = join(
  SOURCE_ROOT,
  "shared",
  "config",
  "environment.ts",
);
const PROCESS_ENV_ACCESS = /\bprocess\.env\b/u;

/**
 * Finds TypeScript source files beneath a directory.
 *
 * @param directory Directory to scan recursively.
 * @returns Absolute paths of TypeScript source files.
 */
async function listTypeScriptFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = join(directory, entry.name);
      if (entry.isDirectory()) {
        return listTypeScriptFiles(entryPath);
      }
      return entry.isFile() && entry.name.endsWith(".ts") ? [entryPath] : [];
    }),
  );
  return nestedFiles.flat();
}

describe("centralized environment architecture", () => {
  it("limits process environment access to the central configuration module", async () => {
    const sourceFiles = await listTypeScriptFiles(SOURCE_ROOT);
    const violations: string[] = [];

    for (const filePath of sourceFiles) {
      if (filePath === CENTRAL_ENVIRONMENT_MODULE) {
        continue;
      }

      const source = await readFile(filePath, "utf8");
      if (PROCESS_ENV_ACCESS.test(source)) {
        violations.push(relative(SOURCE_ROOT, filePath).split(sep).join("/"));
      }
    }

    expect(violations).toEqual([]);
  });
});
