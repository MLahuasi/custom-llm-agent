import type {
  DevAssistantInteractionPort,
  DevAssistantScenario,
  DevAssistantScenarioResult,
  LlmClientFactory,
} from '../../ports/index.js';
import type {
  CustomToolRegistry,
  GuardrailsService,
} from '../../services/index.js';
import { CodeExplorationUseCase } from './code-exploration.use-case.js';
import { DocumentationSearchUseCase } from './documentation-search.use-case.js';
import { IssueRecordingUseCase } from './issue-recording.use-case.js';
import { MultiToolTaskUseCase } from './multi-tool-task.use-case.js';

/** Coordinates the four independent Dev Assistant scenario use cases. */
export class DevAssistantUseCase {
  private readonly scenarios: Readonly<
    Record<DevAssistantScenario, ScenarioExecutor>
  >;

  /** Composes scenario-specific use cases over shared process services.
   *
   * @param guardrails Shared heuristic prompt protection.
   * @param factory Provider-neutral chat client factory.
   * @param tools Shared six-tool registry.
   */
  public constructor(
    guardrails: GuardrailsService,
    factory: LlmClientFactory,
    tools: CustomToolRegistry,
  ) {
    const dependencies = { guardrails, factory, tools };
    this.scenarios = Object.freeze({
      'code-exploration': new CodeExplorationUseCase(dependencies),
      'documentation-search': new DocumentationSearchUseCase(dependencies),
      'multi-tool-task': new MultiToolTaskUseCase(dependencies),
      'issue-recording': new IssueRecordingUseCase(dependencies),
    });
  }

  /** Executes exactly one scenario without carrying history into another task.
   *
   * @param scenario Scenario selected from the Dev Assistant submenu.
   * @param interaction Shared interaction port for the selected task.
   * @returns Typed completion, rejection, cancellation or failure result.
   */
  public execute(
    scenario: DevAssistantScenario,
    interaction: DevAssistantInteractionPort,
  ): Promise<DevAssistantScenarioResult> {
    return this.scenarios[scenario].execute(interaction);
  }
}

/** Common execution contract implemented by each scenario-specific use case. */
interface ScenarioExecutor {
  /** Executes one isolated scenario through its interaction boundary. */
  execute(
    interaction: DevAssistantInteractionPort,
  ): Promise<DevAssistantScenarioResult>;
}
