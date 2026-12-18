import type {
  DevAssistantInteractionPort,
  DevAssistantScenarioResult,
} from '../../ports/index.js';
import { ISSUE_RECORDING_PROMPT } from './prompts/index.js';
import {
  DevAssistantScenarioUseCase,
  type DevAssistantScenarioDependencies,
} from './scenario-use-case.js';

/** Executes one isolated task for investigating and recording local issues. */
export class IssueRecordingUseCase {
  private readonly scenario: DevAssistantScenarioUseCase;

  /** Creates the issue-recording scenario with shared session dependencies.
   *
   * @param dependencies Guardrails, client factory and six-tool registry.
   */
  public constructor(dependencies: DevAssistantScenarioDependencies) {
    this.scenario = new DevAssistantScenarioUseCase(
      'issue-recording',
      ISSUE_RECORDING_PROMPT,
      dependencies,
    );
  }

  /** Runs one selected, guarded and streamed issue-recording task.
   *
   * @param interaction Scenario selection and presentation boundary.
   * @returns Typed outcome for this independent task.
   */
  public execute(
    interaction: DevAssistantInteractionPort,
  ): Promise<DevAssistantScenarioResult> {
    return this.scenario.execute(interaction);
  }
}
