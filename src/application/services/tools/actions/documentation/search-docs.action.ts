import type { ToolAction } from '../contracts.js';
import type {
  SearchDocsActionDependencies,
  SearchDocsArguments,
  SearchDocsResult,
} from './contracts.js';
import {
  getSafeErrorSummary,
  handleError,
} from '../../../../../shared/index.js';

/** Performs guarded retrieval from the shared documentation index. */
export class SearchDocsAction
  implements ToolAction<SearchDocsArguments, SearchDocsResult>
{
  private readonly dependencies: SearchDocsActionDependencies;

  /**
   * Creates an action with the shared Guardrails and RAG services.
   *
   * @param dependencies Services required to validate and retrieve a query.
   */
  public constructor(dependencies: SearchDocsActionDependencies) {
    this.dependencies = dependencies;
  }

  /**
   * Validates the query before retrieving source-labelled documentation.
   *
   * @param argumentsValue Validated query and effective result limit.
   * @returns Typed retrieval outcome without serializing JSON.
   */
  public async execute(
    argumentsValue: SearchDocsArguments,
  ): Promise<SearchDocsResult> {
    try {
      // Reject unsafe queries before the retrieval service can request embeddings.
      const guardrail = this.dependencies.guardrails.checkInput(
        argumentsValue.query,
      );
      if (!guardrail.safe) {
        return {
          status: 'rejected',
          code: guardrail.code ?? 'GUARDRAIL_REJECTED',
        };
      }

      // Reuse retrieval and preserve the raw distance with source and section.
      const retrieval = await this.dependencies.ragContext.retrieve(
        guardrail.sanitized,
        argumentsValue.topK,
      );
      if (!retrieval.available) {
        return { status: 'empty_index' };
      }

      return {
        status: 'results',
        results: retrieval.results.map(({ chunk, distance }) => ({
          source: chunk.source,
          section: chunk.heading || 'Sin sección',
          distance,
          content: chunk.content,
        })),
      };
    } catch (error) {
      handleError(error);
      return {
        status: 'failed',
        errorSummary: getSafeErrorSummary(error).message,
      };
    }
  }
}
