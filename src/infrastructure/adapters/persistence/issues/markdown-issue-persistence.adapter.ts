import { mkdir, open, realpath, readdir, stat, unlink } from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import type {
  DevAssistantIssueDraft,
  DevAssistantIssuePersistencePort,
  DevAssistantIssueReceipt,
} from '../../../../application/index.js';
import {
  AppError,
  devAssistantInvalidIssueError,
  devAssistantIssuePathRejectedError,
  devAssistantIssuePersistenceFailedError,
} from '../../../../shared/index.js';

const ISSUE_DIRECTORY_PARTS = ['data', 'dev-assistant', 'issues'] as const;
const ISSUE_FILENAME_PATTERN = /^issue-(\d+)\.md$/u;

/** Persists confirmed issue drafts as exclusively created Markdown files. */
export class MarkdownIssuePersistenceAdapter
implements DevAssistantIssuePersistencePort {
  private readonly projectRoot: string;

  /**
   * Creates the adapter for an explicitly supplied stable project root.
   *
   * @param projectRoot Absolute or composition-relative project root.
   */
  public constructor(projectRoot: string) {
    if (typeof projectRoot !== 'string' || projectRoot.trim().length === 0) {
      throw devAssistantIssuePathRejectedError();
    }

    this.projectRoot = resolve(projectRoot);
  }

  /** Validates and exclusively writes an issue in the fixed project directory.
   *
   * @param issue Confirmed issue draft.
   * @returns Receipt with the project-relative path of the created file.
   */
  public async saveIssue(
    issue: DevAssistantIssueDraft,
  ): Promise<DevAssistantIssueReceipt> {
    validateIssue(issue);

    try {
      // Resolve each fixed directory component and reject external symlink targets.
      const directory = await this.ensureIssueDirectory();
      const canonicalDirectory = await realpath(directory);
      const canonicalRoot = await realpath(this.projectRoot);
      assertContainedPath(canonicalRoot, canonicalDirectory);

      // Derive the next sequence from existing issue files; exclusive creation
      // below resolves races without ever replacing an existing file.
      const entries = await readdir(canonicalDirectory, { withFileTypes: true });
      let nextSequence = getNextSequence(entries.map((entry) => entry.name));
      while (true) {
        const filename = `issue-${String(nextSequence).padStart(3, '0')}.md`;
        const filePath = resolve(canonicalDirectory, filename);
        assertContainedPath(canonicalRoot, filePath);

        let file: FileHandle;
        try {
          file = await open(filePath, 'wx', 0o600);
        } catch (error) {
          if (getErrorCode(error) === 'EEXIST') {
            nextSequence += 1;
            continue;
          }
          throw error;
        }

        try {
          await file.writeFile(formatIssue(issue), { encoding: 'utf8' });
          await file.close();
        } catch (error) {
          await file.close().catch(() => undefined);
          await unlink(filePath).catch(() => undefined);
          throw error;
        }

        return {
          relativePath: `data/dev-assistant/issues/${filename}`,
        };
      }
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw devAssistantIssuePersistenceFailedError(error);
    }
  }

  /**
   * Creates the fixed issue directory one component at a time and verifies each
   * canonical destination before proceeding to a child path.
   *
   * @returns Lexical path to the fixed issue directory.
   */
  private async ensureIssueDirectory(): Promise<string> {
    const canonicalRoot = await realpath(this.projectRoot);
    let currentPath = canonicalRoot;

    for (const part of ISSUE_DIRECTORY_PARTS) {
      const candidate = resolve(currentPath, part);
      try {
        await mkdir(candidate, { mode: 0o700 });
      } catch (error) {
        if (getErrorCode(error) !== 'EEXIST') {
          throw error;
        }
      }

      // Check the resolved directory before creating any nested component.
      const canonicalCandidate = await realpath(candidate);
      assertContainedPath(canonicalRoot, canonicalCandidate);
      if (!(await stat(canonicalCandidate)).isDirectory()) {
        throw devAssistantIssuePathRejectedError();
      }
      currentPath = canonicalCandidate;
    }

    return currentPath;
  }
}

/**
 * Rejects issue drafts that violate the approved field limits.
 *
 * @param issue Draft to validate before persistence.
 * @returns Nothing when all issue fields satisfy the contract.
 */
function validateIssue(issue: DevAssistantIssueDraft): void {
  if (
    typeof issue !== 'object' ||
    issue === null ||
    typeof issue.title !== 'string' ||
    issue.title.trim().length === 0 ||
    issue.title.length > 200 ||
    typeof issue.description !== 'string' ||
    issue.description.trim().length === 0 ||
    issue.description.length > 8000 ||
    !['low', 'medium', 'high'].includes(issue.priority) ||
    (issue.labels !== undefined &&
      (!Array.isArray(issue.labels) ||
        issue.labels.length > 10 ||
        issue.labels.some(
          (label) =>
            typeof label !== 'string' ||
            label.trim().length === 0 ||
            label.length > 50,
        )))
  ) {
    throw devAssistantInvalidIssueError();
  }
}

/**
 * Formats a validated issue without allowing the model to choose its destination.
 *
 * @param issue Validated issue content.
 * @returns Markdown document to persist.
 */
function formatIssue(issue: DevAssistantIssueDraft): string {
  const labels = issue.labels?.length
    ? issue.labels.map((label) => `\`${label.replaceAll('`', '\\`')}\``).join(', ')
    : 'None';

  return [
    `# ${issue.title}`,
    '',
    `**Priority:** ${issue.priority}`,
    `**Labels:** ${labels}`,
    '',
    issue.description,
    '',
  ].join('\n');
}

/**
 * Finds the first sequence after the largest well-formed issue filename.
 *
 * @param filenames Existing directory entries.
 * @returns Positive sequence number for the next issue file.
 */
function getNextSequence(filenames: readonly string[]): number {
  let maximum = 0;
  for (const filename of filenames) {
    const match = ISSUE_FILENAME_PATTERN.exec(filename);
    if (match !== null) {
      maximum = Math.max(maximum, Number(match[1]));
    }
  }
  return maximum + 1;
}

/**
 * Confirms that a canonical candidate is the project root or a descendant.
 *
 * @param root Canonical project root.
 * @param candidate Canonical destination.
 * @returns Nothing when the candidate stays within the project.
 */
function assertContainedPath(root: string, candidate: string): void {
  const relativeCandidate = relative(root, candidate);
  if (
    relativeCandidate === '..' ||
    relativeCandidate.startsWith(`..${sep}`) ||
    isAbsolute(relativeCandidate)
  ) {
    throw devAssistantIssuePathRejectedError();
  }
}

/**
 * Reads a stable filesystem error code without exposing its original message.
 *
 * @param error Failure returned by a filesystem operation.
 * @returns Node.js error code or undefined for an unrecognized failure.
 */
function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }
  return undefined;
}
