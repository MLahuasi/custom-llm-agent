import type {
  DevAssistantInteractionPort,
  DevAssistantScenarioResult,
} from '../../ports/index.js';
import { MULTI_TOOL_TASK_PROMPT } from './prompts/index.js';
import {
  DevAssistantScenarioUseCase,
  type DevAssistantScenarioDependencies,
} from './scenario-use-case.js';

/** Executes one isolated task that may coordinate multiple available tools. */
export class MultiToolTaskUseCase {
  private readonly scenario: DevAssistantScenarioUseCase;

  /** Creates the multi-tool scenario with shared session dependencies.
   *
   * @param dependencies Guardrails, client factory and six-tool registry.
   */
  public constructor(dependencies: DevAssistantScenarioDependencies) {
    this.scenario = new DevAssistantScenarioUseCase(
      'multi-tool-task',
      MULTI_TOOL_TASK_PROMPT,
      dependencies,
    );
  }

  /** Runs one selected, guarded and streamed multi-tool task.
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
