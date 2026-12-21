import type { ToolAction } from '../contracts.js';
import {
  devAssistantInvalidIssueError,
  getSafeErrorSummary,
  handleError,
} from '../../../../../shared/index.js';
import type {
  CreateIssueActionDependencies,
  CreateIssueArguments,
  CreateIssueResult,
} from './contracts.js';

/** Confirms and persists issue drafts with serialized interaction access. */
export class CreateIssueAction
  implements ToolAction<CreateIssueArguments, CreateIssueResult>
{
  private readonly dependencies: CreateIssueActionDependencies;
  private confirmationQueue: Promise<void> = Promise.resolve();

  /**
   * Creates an action with issue confirmation and persistence boundaries.
   *
   * @param dependencies Interaction and persistence services.
   */
  public constructor(dependencies: CreateIssueActionDependencies) {
    this.dependencies = dependencies;
  }

  /**
   * Confirms one complete issue before saving it, serializing concurrent calls.
   *
   * @param argumentsValue Validated issue draft.
   * @returns Created, cancelled, or safely failed result.
   */
  public execute(
    argumentsValue: CreateIssueArguments,
  ): Promise<CreateIssueResult> {
    // Serialize each complete confirmation-and-save operation on shared readline.
    const operation = this.confirmationQueue.then(() =>
      this.executeProposal(argumentsValue),
    );
    this.confirmationQueue = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  /**
   * Performs one confirmation and persistence operation.
   *
   * @param issue Validated issue draft to present.
   * @returns Typed creation, cancellation, or safe failure outcome.
   */
  private async executeProposal(
    issue: CreateIssueArguments,
  ): Promise<CreateIssueResult> {
    try {
      // Ask for explicit confirmation before crossing the persistence boundary.
      const confirmation =
        await this.dependencies.interaction.confirmIssue(issue);
      if (confirmation.status === 'cancelled') {
        return { status: 'cancelled' };
      }

      // Report persistence immediately so a later LLM failure cannot hide the saved file.
      const receipt = await this.dependencies.persistence.saveIssue(issue);
      this.dependencies.interaction.writeIssueCreated(receipt);
      return { status: 'created', receipt };
    } catch (error) {
      handleError(error);
      return {
        status: 'failed',
        errorSummary: getSafeErrorSummary(error).message,
      };
    }
  }
}

/**
 * Creates the safe result for malformed provider-supplied issue arguments.
 *
 * @returns Typed failure matching the established issue validation error.
 */
export function invalidCreateIssueArguments(): CreateIssueResult {
  const error = devAssistantInvalidIssueError();
  handleError(error);
  return {
    status: 'failed',
    errorSummary: getSafeErrorSummary(error).message,
  };
}
