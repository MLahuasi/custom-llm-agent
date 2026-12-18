import type {
  DevAssistantInteractionPort,
  DevAssistantScenarioResult,
} from '../../ports/index.js';
import { CODE_EXPLORATION_PROMPT } from './prompts/index.js';
import {
  DevAssistantScenarioUseCase,
  type DevAssistantScenarioDependencies,
} from './scenario-use-case.js';

/** Executes one isolated source-exploration task. */
export class CodeExplorationUseCase {
  private readonly scenario: DevAssistantScenarioUseCase;

  /** Creates the code-exploration scenario with shared session dependencies.
   *
   * @param dependencies Guardrails, client factory and six-tool registry.
   */
  public constructor(dependencies: DevAssistantScenarioDependencies) {
    this.scenario = new DevAssistantScenarioUseCase(
      'code-exploration',
      CODE_EXPLORATION_PROMPT,
      dependencies,
    );
  }

  /** Runs one selected, guarded and streamed code-exploration task.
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
