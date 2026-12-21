import type { LlmToolCall } from '../../../ports/index.js';
import type { CustomTool, ToolBinding } from './contracts.js';

/**
 * Adapts a typed action and its definition to the existing custom-tool contract.
 *
 * @param binding Definition, parser, serializer and action for one tool.
 * @returns Provider-neutral custom tool suitable for registry composition.
 */
export function createToolBinding<TArguments, TResult>(
  binding: ToolBinding<TArguments, TResult>,
): CustomTool {
  return {
    definition: binding.definition,
    async execute(call: LlmToolCall): Promise<unknown> {
      // Validate the provider payload before invoking the typed action.
      const argumentsValue = binding.parse(call.arguments);
      if (argumentsValue === null) {
        return binding.invalidArguments();
      }

      // Keep result adaptation outside the action and reusable across tools.
      return binding.serialize(await binding.action.execute(argumentsValue));
    },
  };
}
