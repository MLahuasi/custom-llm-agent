import type { LlmToolDefinition } from '../../../../ports/llm/index.js';

/** Neutral schema exposed to a model for proposing a local issue. */
export const CREATE_ISSUE_DEFINITION: LlmToolDefinition = Object.freeze({
  name: 'create_issue',
  description:
    'Propose a local issue. The user must review and confirm the complete issue before it is saved.',
  inputSchema: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'Issue title, non-empty and at most 200 characters.',
      },
      description: {
        type: 'string',
        description: 'Issue description, non-empty and at most 8000 characters.',
      },
      labels: {
        type: 'array',
        items: { type: 'string' },
        maxItems: 10,
        description: 'Optional labels, each non-empty and at most 50 characters.',
      },
      priority: {
        type: 'string',
        enum: ['low', 'medium', 'high'],
        default: 'medium',
      },
    },
    required: ['title', 'description'],
    additionalProperties: false,
  },
});
