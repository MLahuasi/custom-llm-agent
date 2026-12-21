import {
  AppError,
  CUSTOM_TOOL_ERROR_CODES,
} from '../../../../src/shared/index.js';
import {
  CustomToolRegistryService,
  createToolBinding,
  executeRegisteredToolCalls,
} from '../../../../src/application/services/tools/index.js';
import type {
  CustomTool,
  ToolAction,
} from '../../../../src/application/services/tools/index.js';
import { describe, expect, it } from 'vitest';

/** Creates a minimal neutral tool for registry tests. */
function createTool(name: string, result: string): CustomTool {
  return {
    definition: {
      name,
      description: `Test tool ${name}`,
      inputSchema: { type: 'object', additionalProperties: false },
    },
    async execute() {
      return result;
    },
  };
}

describe('CustomToolRegistryService', () => {
  it('composes a typed action without coupling it to LLM call details', async () => {
    const received: number[] = [];
    const action: ToolAction<{ value: number }, { doubled: number }> = {
      async execute(argumentsValue) {
        received.push(argumentsValue.value);
        return { doubled: argumentsValue.value * 2 };
      },
    };
    const tool = createToolBinding({
      definition: {
        name: 'double_value',
        description: 'Double a numeric value.',
        inputSchema: { type: 'object', additionalProperties: false },
      },
      action,
      parse(value) {
        return typeof value.value === 'number'
          ? { value: value.value }
          : null;
      },
      serialize(result) {
        return JSON.stringify(result);
      },
      invalidArguments() {
        return JSON.stringify({ success: false, error: 'invalid_arguments' });
      },
    });

    await expect(tool.execute({
      id: 'double-call',
      name: 'double_value',
      arguments: { value: 4 },
    })).resolves.toBe(JSON.stringify({ doubled: 8 }));
    await expect(tool.execute({
      id: 'invalid-call',
      name: 'double_value',
      arguments: { value: '4' },
    })).resolves.toBe(JSON.stringify({
      success: false,
      error: 'invalid_arguments',
    }));

    expect(received).toEqual([4]);
  });

  it('freezes definitions and delegates calls through the shared execution policy', async () => {
    const registry = new CustomToolRegistryService([
      createTool('first', 'one'),
      createTool('second', 'two'),
    ]);

    expect(registry.definitions.map((definition) => definition.name)).toEqual([
      'first',
      'second',
    ]);
    expect(Object.isFrozen(registry.definitions)).toBe(true);

    const results = await executeRegisteredToolCalls(
      [
        { id: '2', name: 'second', arguments: {} },
        { id: '1', name: 'first', arguments: {} },
      ],
      registry,
    );

    expect(results).toEqual([
      { id: '2', name: 'second', content: 'two', isError: false },
      { id: '1', name: 'first', content: 'one', isError: false },
    ]);
  });

  it('rejects duplicate names during composition', () => {
    expect(
      () =>
        new CustomToolRegistryService([
          createTool('duplicate', 'one'),
          createTool('duplicate', 'two'),
        ]),
    ).toThrowError(
      expect.objectContaining({ code: CUSTOM_TOOL_ERROR_CODES.duplicateName }),
    );
  });

  it('returns a safe error for an unknown direct executor call', async () => {
    const registry = new CustomToolRegistryService([createTool('known', 'ok')]);
    const result = JSON.parse(
      (await registry.executor.execute({
        id: 'unknown-call',
        name: 'missing',
        arguments: {},
      })) as string,
    ) as { success: boolean; error: { code: string } };

    expect(result).toEqual({
      success: false,
      error: { code: CUSTOM_TOOL_ERROR_CODES.unknownTool },
    });
  });

  it('does not expose internal handler failures', async () => {
    const registry = new CustomToolRegistryService([
      {
        definition: { name: 'failing', inputSchema: {} },
        async execute() {
          throw new AppError('internal detail', 'INTERNAL_DETAIL');
        },
      },
    ]);

    const result = JSON.parse(
      (await registry.executor.execute({
        id: 'failure-call',
        name: 'failing',
        arguments: {},
      })) as string,
    ) as { success: boolean; error: { code: string } };

    expect(result).toEqual({
      success: false,
      error: { code: CUSTOM_TOOL_ERROR_CODES.executionFailed },
    });
  });
});
