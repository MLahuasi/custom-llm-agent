import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  GuardrailsService,
  executeRegisteredToolCalls,
} from '../../../../src/application/index.js';
import type {
  LlmToolCall,
  RagContextService,
} from '../../../../src/application/index.js';
import { createDevAssistantToolRegistry } from '../../../../src/infrastructure/index.js';
import type { DevAssistantToolRegistryOptions } from '../../../../src/infrastructure/index.js';
import { describe, expect, it, vi } from 'vitest';

/** Creates a complete six-tool registry rooted in a temporary source directory. */
async function createRegistry(projectRoot: string) {
  await writeFile(join(projectRoot, 'example.ts'), 'export const answer = 42;\n');
  const options: DevAssistantToolRegistryOptions = {
    filesystem: {
      projectRoot,
      maxFileSize: 1024 * 1024,
      maxSearchResults: 100,
      maxFileResults: 1000,
      contextLines: 2,
    },
    rag: {
      ragContext: {
        retrieve: vi.fn(async () => ({
          available: true,
          results: [],
          context: '',
        })),
      } as unknown as RagContextService,
      defaultTopK: 5,
    },
    guardrails: new GuardrailsService({
      maxInputLength: 1_000,
      rateLimit: { maxRequest: 10, windowMs: 60_000 },
    }),
    issue: {
      interaction: {
        confirmIssue: vi.fn(async () => ({ status: 'cancelled' as const })),
        writeIssueCreated: vi.fn(),
      },
      persistence: {
        saveIssue: vi.fn(async () => ({
          relativePath: 'data/dev-assistant/issues/issue-001.md',
        })),
      },
    },
  };

  return { registry: createDevAssistantToolRegistry(options), options };
}

/** Creates one neutral invocation for the requested tool and arguments. */
function call(
  name: string,
  arguments_: Record<string, unknown>,
): LlmToolCall {
  return { id: `${name}-call`, name, arguments: arguments_ };
}

describe('createDevAssistantToolRegistry', () => {
  it('characterizes the complete six-tool catalog and argument schemas', async () => {
    const projectRoot = await mkdtemp(join(tmpdir(), 'dev-assistant-schema-'));

    try {
      const { registry } = await createRegistry(projectRoot);

      expect(registry.definitions.map(({ name, inputSchema }) => ({
        name,
        inputSchema,
      }))).toEqual([
        {
          name: 'list_files',
          inputSchema: expect.objectContaining({
            type: 'object',
            properties: expect.objectContaining({
              path: expect.objectContaining({ type: 'string' }),
              extension: expect.objectContaining({ type: 'string' }),
            }),
            additionalProperties: false,
          }),
        },
        {
          name: 'find_file',
          inputSchema: expect.objectContaining({
            required: ['file_name'],
            additionalProperties: false,
          }),
        },
        {
          name: 'read_file',
          inputSchema: expect.objectContaining({
            required: ['file_path'],
            additionalProperties: false,
          }),
        },
        {
          name: 'search_file_content',
          inputSchema: expect.objectContaining({
            required: ['searchText'],
            additionalProperties: false,
          }),
        },
        {
          name: 'search_docs',
          inputSchema: expect.objectContaining({
            required: ['query'],
            additionalProperties: false,
          }),
        },
        {
          name: 'create_issue',
          inputSchema: expect.objectContaining({
            required: ['title', 'description'],
            additionalProperties: false,
          }),
        },
      ]);
    } finally {
      await rm(projectRoot, { recursive: true, force: true });
    }
  });

  it('composes and dispatches exactly the six approved tools through shared policy', async () => {
    const projectRoot = await mkdtemp(join(tmpdir(), 'dev-assistant-tools-'));

    try {
      const { registry, options } = await createRegistry(projectRoot);
      expect(registry.definitions.map(({ name }) => name)).toEqual([
        'list_files',
        'find_file',
        'read_file',
        'search_file_content',
        'search_docs',
        'create_issue',
      ]);

      const results = await executeRegisteredToolCalls(
        [
          call('list_files', {}),
          call('find_file', { file_name: 'example.ts' }),
          call('read_file', { file_path: 'example.ts' }),
          call('search_file_content', { searchText: 'answer' }),
          call('search_docs', { query: 'How is the answer exported?' }),
          call('create_issue', {
            title: 'Document the example',
            description: 'Explain the exported answer.',
          }),
        ],
        registry,
      );

      expect(results).toHaveLength(6);
      expect(results.map(({ name }) => name)).toEqual([
        'list_files',
        'find_file',
        'read_file',
        'search_file_content',
        'search_docs',
        'create_issue',
      ]);
      expect(results.every(({ isError }) => !isError)).toBe(true);
      expect(JSON.parse(results[2]!.content)).toMatchObject({
        content: 'export const answer = 42;\n',
      });
      expect(options.rag.ragContext.retrieve).toHaveBeenCalledWith(
        'How is the answer exported?',
        5,
      );
      expect(options.issue.interaction.confirmIssue).toHaveBeenCalledTimes(1);
      expect(options.issue.persistence.saveIssue).not.toHaveBeenCalled();
    } finally {
      await rm(projectRoot, { recursive: true, force: true });
    }
  });
});
