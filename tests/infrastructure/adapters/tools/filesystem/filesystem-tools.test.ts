import {
  mkdir,
  mkdtemp,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FIND_FILE_DEFINITION,
  FindFileAction,
  LIST_FILES_DEFINITION,
  ListFilesAction,
  READ_FILE_DEFINITION,
  ReadFileAction,
  SearchFileContentAction,
  SEARCH_FILE_CONTENT_DEFINITION,
  createFileSystemToolRegistry,
  createFindFileTool,
  createListFilesTool,
  createReadFileTool,
  createSearchFileContentTool,
} from '../../../../../src/infrastructure/adapters/tools/index.js';
import * as toolAdapterExports from '../../../../../src/infrastructure/adapters/tools/index.js';
import { FileSystemToolContext } from '../../../../../src/infrastructure/adapters/tools/actions/filesystem/index.js';
import { CUSTOM_TOOL_ERROR_CODES } from '../../../../../src/shared/index.js';
import { describe, expect, it, afterEach } from 'vitest';

const temporaryDirectories: string[] = [];

/** Creates a temporary fixture root and records it for cleanup. */
async function createFixtureRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'custom-tools-'));
  temporaryDirectories.push(root);
  await mkdir(join(root, 'nested'));
  await mkdir(join(root, 'node_modules'));
  await mkdir(join(root, 'dist'));
  await mkdir(join(root, 'build'));
  await mkdir(join(root, 'coverage'));
  await mkdir(join(root, '.hidden-directory'));
  await writeFile(join(root, 'visible.ts'), 'alpha\nneedle\nomega\n', 'utf8');
  await writeFile(join(root, 'nested', 'target.txt'), 'nested target', 'utf8');
  await writeFile(join(root, 'node_modules', 'dependency.js'), 'needle', 'utf8');
  await writeFile(join(root, 'dist', 'generated.js'), 'needle', 'utf8');
  await writeFile(join(root, 'build', 'output.js'), 'needle', 'utf8');
  await writeFile(join(root, 'coverage', 'report.txt'), 'needle', 'utf8');
  await writeFile(join(root, '.hidden.txt'), 'needle', 'utf8');
  return root;
}

/** Creates a provider-neutral call for a filesystem tool. */
function toolCall(name: string, argumentsValue: Record<string, unknown>) {
  return { id: `${name}-test`, name, arguments: argumentsValue };
}

/** Parses a serialized filesystem result returned through the neutral contract. */
function parseResult(value: unknown): Record<string, any> {
  if (typeof value !== 'string') {
    throw new TypeError('Expected a serialized filesystem result.');
  }
  return JSON.parse(value) as Record<string, any>;
}

/** Creates the composed find_file adapter over shared filesystem context. */
function findFileTool(actions: FileSystemToolContext) {
  return createFindFileTool(new FindFileAction(actions));
}

/** Creates the composed read_file adapter over shared filesystem context. */
function readFileTool(actions: FileSystemToolContext) {
  return createReadFileTool(new ReadFileAction(actions));
}

/** Creates the composed search_file_content adapter over shared context. */
function searchFileContentTool(actions: FileSystemToolContext) {
  return createSearchFileContentTool(
    new SearchFileContentAction(actions),
  );
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {
    recursive: true,
    force: true,
  })));
});

describe('filesystem custom tools', () => {
  it('keeps filesystem capabilities internal to the LLM tool surface', () => {
    expect('FileSystemToolContext' in toolAdapterExports).toBe(false);
    expect('EXCLUDED_DIRECTORY_NAMES' in toolAdapterExports).toBe(false);
    expect('isPathContained' in toolAdapterExports).toBe(false);
  });

  it('exposes the four neutral definitions with the agreed names and schemas', () => {
    expect([
      LIST_FILES_DEFINITION,
      FIND_FILE_DEFINITION,
      READ_FILE_DEFINITION,
      SEARCH_FILE_CONTENT_DEFINITION,
    ].map((definition) => definition.name)).toEqual([
      'list_files',
      'find_file',
      'read_file',
      'search_file_content',
    ]);
    expect(READ_FILE_DEFINITION.inputSchema).toMatchObject({
      required: ['file_path'],
      additionalProperties: false,
    });
    expect(SEARCH_FILE_CONTENT_DEFINITION.inputSchema).toMatchObject({
      required: ['searchText'],
      additionalProperties: false,
      properties: {
        path: {
          description: expect.stringContaining('do not prefix with src'),
        },
      },
    });
    expect(READ_FILE_DEFINITION.inputSchema).toMatchObject({
      properties: {
        file_path: {
          description: expect.stringContaining('do not prefix with src/'),
        },
      },
    });
  });

  it('lists visible files and filters by extension', async () => {
    const root = await createFixtureRoot();
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const result = parseResult(
      await createListFilesTool(new ListFilesAction(actions)).execute(
        toolCall('list_files', { extension: '.ts' }),
      ),
    );
    expect(result).toMatchObject({ success: true, operation: 'list_files', files: ['visible.ts'] });
  });

  it('finds an exact filename without traversing excluded directories', async () => {
    const root = await createFixtureRoot();
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const result = parseResult(
      await findFileTool(actions).execute(
        toolCall('find_file', { file_name: 'target.txt' }),
      ),
    );
    expect(result).toMatchObject({ success: true, files: ['nested/target.txt'] });
  });

  it('reads files and rejects directories and files over the configured limit', async () => {
    const root = await createFixtureRoot();
    await writeFile(join(root, 'large.txt'), '123456789012345678901234567890', 'utf8');
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 20,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const content = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: 'visible.ts' }),
      ),
    );
    const directory = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: 'nested' }),
      ),
    );
    const large = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: 'large.txt' }),
      ),
    );

    expect(content).toMatchObject({ success: true, content: 'alpha\nneedle\nomega\n' });
    expect(directory.success).toBe(false);
    expect(large.success).toBe(false);
  });

  it('returns line numbers and bounded context for content matches', async () => {
    const root = await createFixtureRoot();
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const result = parseResult(
      await searchFileContentTool(actions).execute(
        toolCall('search_file_content', {
          searchText: 'needle',
          path: 'visible.ts',
        }),
      ),
    );
    expect(result.matches).toEqual([{
      filePath: 'visible.ts',
      line: 2,
      text: 'needle',
      context: { before: ['alpha'], after: ['omega'] },
    }]);
  });

  it('preserves per-operation ordering, truncation, and safe error codes', async () => {
    const root = await createFixtureRoot();
    await writeFile(join(root, 'alpha.txt'), 'needle\n', 'utf8');
    await writeFile(join(root, 'beta.txt'), 'needle\n', 'utf8');
    await writeFile(join(root, 'large.txt'), 'this file is over the limit', 'utf8');
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 20,
      maxSearchResults: 1,
      maxFileResults: 1,
      contextLines: 1,
    });

    const list = parseResult(
      await createListFilesTool(new ListFilesAction(actions)).execute(
        toolCall('list_files', {}),
      ),
    );
    const search = parseResult(
      await searchFileContentTool(actions).execute(
        toolCall('search_file_content', { searchText: 'needle' }),
      ),
    );
    const large = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: 'large.txt' }),
      ),
    );
    const missing = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: 'missing.txt' }),
      ),
    );
    const invalid = parseResult(
      await findFileTool(actions).execute(
        toolCall('find_file', { file_name: '../alpha.txt' }),
      ),
    );

    expect(list).toMatchObject({
      files: ['alpha.txt'],
      truncated: true,
    });
    expect(search).toMatchObject({
      matches: [{ filePath: 'alpha.txt', line: 1 }],
      truncated: true,
    });
    expect(large.error.code).toBe(CUSTOM_TOOL_ERROR_CODES.fileTooLarge);
    expect(missing.error.code).toBe(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    expect(invalid.error.code).toBe(CUSTOM_TOOL_ERROR_CODES.invalidArguments);
  });

  it('rejects invalid arguments before filesystem access', async () => {
    const root = await createFixtureRoot();
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const list = parseResult(
      await createListFilesTool(new ListFilesAction(actions)).execute(
        toolCall('list_files', { path: 42 }),
      ),
    );
    const find = parseResult(
      await findFileTool(actions).execute(
        toolCall('find_file', { file_name: '' }),
      ),
    );
    const read = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: '../missing' }),
      ),
    );
    const search = parseResult(
      await searchFileContentTool(actions).execute(
        toolCall('search_file_content', { searchText: '' }),
      ),
    );

    expect(list.success).toBe(false);
    expect(find.success).toBe(false);
    expect(read.success).toBe(false);
    expect(search.success).toBe(false);
  });

  it('rejects traversal outside the root and external symlinks', async () => {
    const root = await createFixtureRoot();
    const outside = await mkdtemp(join(tmpdir(), 'custom-tools-outside-'));
    temporaryDirectories.push(outside);
    await writeFile(join(outside, 'secret.txt'), 'secret', 'utf8');
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const traversal = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: '../secret.txt' }),
      ),
    );
    expect(traversal.success).toBe(false);

    if (process.platform !== 'win32') {
      await symlink(join(outside, 'secret.txt'), join(root, 'external-link.txt'));
      const linked = parseResult(
        await readFileTool(actions).execute(
          toolCall('read_file', { file_path: 'external-link.txt' }),
        ),
      );
      expect(linked.success).toBe(false);
    }
  });

  it('blocks traversal through every filesystem tool', async () => {
    const root = await createFixtureRoot();
    const outside = await mkdtemp(join(tmpdir(), 'custom-tools-outside-'));
    temporaryDirectories.push(outside);
    await writeFile(join(outside, 'secret.txt'), 'needle', 'utf8');
    const outsidePath = `../${basename(outside)}`;
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const results = await Promise.all([
      createListFilesTool(new ListFilesAction(actions)).execute(
        toolCall('list_files', { path: outsidePath }),
      ),
      findFileTool(actions).execute(
        toolCall('find_file', {
          file_name: 'secret.txt',
          path: outsidePath,
        }),
      ),
      readFileTool(actions).execute(
        toolCall('read_file', {
          file_path: `${outsidePath}/secret.txt`,
        }),
      ),
      searchFileContentTool(actions).execute(
        toolCall('search_file_content', {
          searchText: 'needle',
          path: outsidePath,
        }),
      ),
    ]);

    expect(results.map((result) => parseResult(result).success)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('blocks external symlinks through every filesystem tool', async () => {
    if (process.platform === 'win32') {
      return;
    }

    const root = await createFixtureRoot();
    const outside = await mkdtemp(join(tmpdir(), 'custom-tools-outside-'));
    temporaryDirectories.push(outside);
    await writeFile(join(outside, 'secret.txt'), 'needle', 'utf8');
    await symlink(outside, join(root, 'external-link'), 'dir');
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const results = await Promise.all([
      createListFilesTool(new ListFilesAction(actions)).execute(
        toolCall('list_files', { path: 'external-link' }),
      ),
      findFileTool(actions).execute(
        toolCall('find_file', {
          file_name: 'secret.txt',
          path: 'external-link',
        }),
      ),
      readFileTool(actions).execute(
        toolCall('read_file', {
          file_path: 'external-link/secret.txt',
        }),
      ),
      searchFileContentTool(actions).execute(
        toolCall('search_file_content', {
          searchText: 'needle',
          path: 'external-link',
        }),
      ),
    ]);

    expect(results.map((result) => parseResult(result).success)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('rejects direct access to hidden and excluded paths', async () => {
    const root = await createFixtureRoot();
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    const hidden = parseResult(
      await readFileTool(actions).execute(
        toolCall('read_file', { file_path: '.hidden.txt' }),
      ),
    );
    const dependency = parseResult(
      await createListFilesTool(new ListFilesAction(actions)).execute(
        toolCall('list_files', { path: 'node_modules' }),
      ),
    );
    const generated = parseResult(
      await searchFileContentTool(actions).execute(
        toolCall('search_file_content', {
          searchText: 'needle',
          path: 'dist',
        }),
      ),
    );
    const build = parseResult(
      await findFileTool(actions).execute(
        toolCall('find_file', { file_name: 'output.js', path: 'build' }),
      ),
    );
    const coverage = parseResult(
      await findFileTool(actions).execute(
        toolCall('find_file', { file_name: 'report.txt', path: 'coverage' }),
      ),
    );

    expect(hidden.success).toBe(false);
    expect(dependency.success).toBe(false);
    expect(generated.success).toBe(false);
    expect(build.success).toBe(false);
    expect(coverage.success).toBe(false);
  });

  it('composes each filesystem handler as a neutral custom tool', async () => {
    const root = await createFixtureRoot();
    const actions = new FileSystemToolContext({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    expect(
      parseResult(
        await createListFilesTool(new ListFilesAction(actions)).execute(
          toolCall('list_files', {}),
        ),
      ).success,
    ).toBe(true);
    expect(
      parseResult(
        await findFileTool(actions).execute(
          toolCall('find_file', { file_name: 'visible.ts' }),
        ),
      ).success,
    ).toBe(true);
    expect(
      parseResult(
        await readFileTool(actions).execute(
          toolCall('read_file', { file_path: 'visible.ts' }),
        ),
      ).success,
    ).toBe(true);
    expect(
      parseResult(
        await searchFileContentTool(actions).execute(
          toolCall('search_file_content', { searchText: 'needle' }),
        ),
      ).success,
    ).toBe(true);
  });

  it('connects the filesystem tools to the application registry and executor', async () => {
    const root = await createFixtureRoot();
    const registry = createFileSystemToolRegistry({
      projectRoot: root,
      maxFileSize: 100,
      maxSearchResults: 10,
      maxFileResults: 10,
      contextLines: 1,
    });

    expect(registry.definitions.map((definition) => definition.name)).toEqual([
      'list_files',
      'find_file',
      'read_file',
      'search_file_content',
    ]);

    const result = parseResult(
      (await registry.executor.execute(toolCall('read_file', { file_path: 'visible.ts' }))) as string,
    );
    expect(result).toMatchObject({
      success: true,
      operation: 'read_file',
      filePath: 'visible.ts',
    });
  });

  it('keeps the application source root absolute and rejects paths above src', async () => {
    const projectRoot = resolve(
      dirname(fileURLToPath(import.meta.url)),
      '../../../../../src',
    );
    const registry = createFileSystemToolRegistry({
      projectRoot,
      maxFileSize: 1_048_576,
      maxSearchResults: 100,
      maxFileResults: 1_000,
      contextLines: 2,
    });
    const originalDirectory = process.cwd();

    try {
      process.chdir(tmpdir());
      const allowed = parseResult(
        (await registry.executor.execute(
          toolCall('read_file', { file_path: 'application/index.ts' }),
        )) as string,
      );
      const outside = parseResult(
        (await registry.executor.execute(
          toolCall('read_file', { file_path: '../README.md' }),
        )) as string,
      );

      expect(allowed).toMatchObject({
        success: true,
        operation: 'read_file',
        filePath: 'application/index.ts',
      });
      expect(outside.success).toBe(false);
    } finally {
      process.chdir(originalDirectory);
    }
  });
});
