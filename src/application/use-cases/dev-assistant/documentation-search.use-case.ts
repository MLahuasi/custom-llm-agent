import type {
  DevAssistantInteractionPort,
  DevAssistantScenarioResult,
} from '../../ports/index.js';
import { DOCUMENTATION_SEARCH_PROMPT } from './prompts/index.js';
import {
  DevAssistantScenarioUseCase,
  type DevAssistantScenarioDependencies,
} from './scenario-use-case.js';

/** Executes one isolated documentation-search task. */
export class DocumentationSearchUseCase {
  private readonly scenario: DevAssistantScenarioUseCase;

  /** Creates the documentation-search scenario with shared session dependencies.
   *
   * @param dependencies Guardrails, client factory and six-tool registry.
   */
  public constructor(dependencies: DevAssistantScenarioDependencies) {
    this.scenario = new DevAssistantScenarioUseCase(
      'documentation-search',
      DOCUMENTATION_SEARCH_PROMPT,
      dependencies,
    );
  }

  /** Runs one selected, guarded and streamed documentation-search task.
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
