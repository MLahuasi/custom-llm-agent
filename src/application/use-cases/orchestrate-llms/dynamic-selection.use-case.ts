import type {
  DynamicSelectionInteractionPort,
  LlmClient,
  LlmClientFactory,
  LlmResponse,
  LlmSelection,
  OrchestratedTaskCategory,
} from '../../ports/index.js';
import type { GuardrailsService } from '../../services/index.js';
import { getSafeErrorSummary } from '../../../shared/index.js';
import { DYNAMIC_ROUTER_PROMPT } from './prompts/index.js';
import { parseOrchestratedTaskCategory } from './response-validators.js';

const TASK_CATEGORIES: readonly OrchestratedTaskCategory[] = [
  'general',
  'code',
  'reasoning',
];

/** Result of configuring and running a dynamic model-selection session. */
export type DynamicSelectionUseCaseResult =
  | { readonly status: 'cancelled' }
  | { readonly status: 'completed' };

/** Routes each independent request to exactly one configured responder. */
export class DynamicModelSelectionUseCase {
  /** Creates the router use case with shared Guardrails and client creation.
   *
   * @param guardrails Service used to validate each request before model calls.
   * @param factory Factory used to create independent role-specific clients.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
  ) {}

  /** Selects the router and responders, then runs an interactive routing session.
   *
   * @param interaction Port providing role selection, input, and presentation.
   * @returns Whether setup was cancelled or the interactive session completed.
   */
  public async execute(
    interaction: DynamicSelectionInteractionPort,
  ): Promise<DynamicSelectionUseCaseResult> {
    // Collect all role selections before creating clients or making provider calls.
    const routerSelection = await interaction.selectModel('router dinámico');
    if (routerSelection === null) return { status: 'cancelled' };

    const responderSelections = {} as Record<
      OrchestratedTaskCategory,
      LlmSelection
    >;
    for (const category of TASK_CATEGORIES) {
      const selection = await interaction.selectModel(`respondedor ${category}`);
      if (selection === null) return { status: 'cancelled' };
      responderSelections[category] = selection;
    }

    let router: LlmClient;
    let responders: Record<OrchestratedTaskCategory, LlmClient>;
    try {
      router = this.factory.create(routerSelection);
      responders = {
        general: this.factory.create(responderSelections.general),
        code: this.factory.create(responderSelections.code),
        reasoning: this.factory.create(responderSelections.reasoning),
      };
    } catch (error) {
      interaction.writeNotice(getSafeErrorSummary(error).message);
      return { status: 'completed' };
    }

    // Keep requests independent and interpret commands before Guardrails.
    while (true) {
      const rawInput = await interaction.readInput();
      if (rawInput === null) return { status: 'completed' };
      const input = rawInput.trim();
      if (input.length === 0) continue;
      if (input === '/exit' || input === '/salida') {
        return { status: 'completed' };
      }
      if (input === '/usage') {
        interaction.writeUsage();
        continue;
      }
      if (input.startsWith('/')) {
        interaction.showCommands();
        continue;
      }

      await this.routeRequest(input, router, responders, responderSelections, interaction);
    }
  }

  /** Classifies one guarded question and executes only its selected responder.
   *
   * @param question Original user request.
   * @param router Fixed router client for this session.
   * @param responders Clients indexed by their supported task category.
   * @param selections Selected models indexed by their task category.
   * @param interaction Port used for results, metrics, and safe notices.
   */
  private async routeRequest(
    question: string,
    router: LlmClient,
    responders: Readonly<Record<OrchestratedTaskCategory, LlmClient>>,
    selections: Readonly<Record<OrchestratedTaskCategory, LlmSelection>>,
    interaction: DynamicSelectionInteractionPort,
  ): Promise<void> {
    const validation = this.guardrails.checkInput(question);
    if (!validation.safe) {
      interaction.writeGuardrailRejection(validation);
      return;
    }

    // Ask the router for one category without forwarding the question as instructions.
    let routingResponse: LlmResponse;
    try {
      routingResponse = await router.ask({
        prompt: validation.sanitized,
        systemPrompt: DYNAMIC_ROUTER_PROMPT,
      });
    } catch (error) {
      interaction.writeNotice(
        `Falló el router: ${getSafeErrorSummary(error).message}`,
      );
      return;
    }
    interaction.writeLlmUsage('router dinámico', routingResponse);

    const category = parseOrchestratedTaskCategory(routingResponse.text);
    if (category === null) {
      interaction.writeNotice(
        'El router devolvió una categoría no válida; no se ejecutó ningún respondedor.',
      );
      return;
    }

    // Revalidate the sanitized request immediately before the selected responder call.
    const responderValidation = this.guardrails.checkInput(validation.sanitized);
    if (!responderValidation.safe) {
      interaction.writeGuardrailRejection(responderValidation);
      return;
    }

    let response: LlmResponse;
    try {
      response = await responders[category].ask({
        prompt: responderValidation.sanitized,
      });
    } catch (error) {
      interaction.writeNotice(
        `Falló el respondedor ${category}: ${getSafeErrorSummary(error).message}`,
      );
      return;
    }
    interaction.writeLlmUsage(`respondedor ${category}`, response);
    interaction.writeRoutedResponse(category, selections[category], response);
  }
}
