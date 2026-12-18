import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DevAssistantIssueDraft } from '../../../../../src/application/index.js';
import { MarkdownIssuePersistenceAdapter } from '../../../../../src/infrastructure/index.js';
import { DEV_ASSISTANT_ERROR_CODES } from '../../../../../src/shared/index.js';
import { afterEach, describe, expect, it } from 'vitest';

const temporaryDirectories: string[] = [];

/** Creates an isolated project root tracked for cleanup after each test. */
async function createProjectRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'dev-assistant-issues-'));
  temporaryDirectories.push(root);
  return root;
}

/** Creates a valid issue draft for persistence tests. */
function createIssueDraft(
  overrides: Partial<DevAssistantIssueDraft> = {},
): DevAssistantIssueDraft {
  return {
    title: 'Review startup behavior',
    description: 'Investigate and document the startup behavior.',
    priority: 'medium',
    ...overrides,
  };
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true }),
  ));
});

describe('MarkdownIssuePersistenceAdapter', () => {
  it('assigns the next consecutive filename without overwriting existing issues', async () => {
    const projectRoot = await createProjectRoot();
    const issueDirectory = join(projectRoot, 'data', 'dev-assistant', 'issues');
    await mkdir(issueDirectory, { recursive: true });
    await writeFile(join(issueDirectory, 'issue-001.md'), 'original issue', 'utf8');
    const adapter = new MarkdownIssuePersistenceAdapter(projectRoot);

    await expect(adapter.saveIssue(createIssueDraft())).resolves.toEqual({
      relativePath: 'data/dev-assistant/issues/issue-002.md',
    });
    await expect(
      readFile(join(issueDirectory, 'issue-001.md'), 'utf8'),
    ).resolves.toBe('original issue');
    await expect(
      readFile(join(issueDirectory, 'issue-002.md'), 'utf8'),
    ).resolves.toContain('# Review startup behavior');
  });

  it('resolves concurrent filename collisions through exclusive creation', async () => {
    const projectRoot = await createProjectRoot();
    const adapter = new MarkdownIssuePersistenceAdapter(projectRoot);

    const receipts = await Promise.all([
      adapter.saveIssue(createIssueDraft({ title: 'First issue' })),
      adapter.saveIssue(createIssueDraft({ title: 'Second issue' })),
    ]);

    expect(receipts.map(({ relativePath }) => relativePath).sort()).toEqual([
      'data/dev-assistant/issues/issue-001.md',
      'data/dev-assistant/issues/issue-002.md',
    ]);
    const contents = await Promise.all(
      receipts.map(({ relativePath }) =>
        readFile(join(projectRoot, relativePath), 'utf8'),
      ),
    );
    expect(contents).toEqual(
      expect.arrayContaining([
        expect.stringContaining('# First issue'),
        expect.stringContaining('# Second issue'),
      ]),
    );
  });

  it('rejects an issue directory symlink that escapes the project root', async () => {
    const projectRoot = await createProjectRoot();
    const outsideRoot = await createProjectRoot();
    await symlink(outsideRoot, join(projectRoot, 'data'), 'junction');
    const adapter = new MarkdownIssuePersistenceAdapter(projectRoot);

    await expect(adapter.saveIssue(createIssueDraft())).rejects.toMatchObject({
      code: DEV_ASSISTANT_ERROR_CODES.issuePathRejected,
    });
    await expect(readdir(outsideRoot)).resolves.toEqual([]);
  });

  it('rejects invalid issue field limits before creating files', async () => {
    const projectRoot = await createProjectRoot();
    const adapter = new MarkdownIssuePersistenceAdapter(projectRoot);

    await expect(
      adapter.saveIssue(createIssueDraft({ title: 'x'.repeat(201) })),
    ).rejects.toMatchObject({
      code: DEV_ASSISTANT_ERROR_CODES.invalidIssue,
    });
  });
});
