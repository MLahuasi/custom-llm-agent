import type {
  AgenticLoopRagInteractionPort,
  LlmClientFactory,
} from '../../ports/index.js';
import type {
  GuardrailsService,
  RagContextService,
} from '../../services/index.js';
import { ConversationService } from '../../services/index.js';
import type { IngestRagUseCase } from '../ingest-rag/index.js';
import { buildRagPrompt, RAG_SYSTEM_PROMPT } from './prompt/index.js';
import type { AgenticLoopRagResult } from './agentic-loop-rag.result.js';
import {
  getSafeErrorSummary,
  handleError,
} from '../../../shared/index.js';

/** Orchestrates a guarded RAG conversation over one selected OpenAI model. */
export class AgenticLoopRagUseCase {
  private embeddingModel = '';

  /**
   * Creates a RAG session with shared conversation, retrieval and ingestion services.
   *
   * @param guardrails Service used to validate each question.
   * @param factory Factory used to create the selected provider-neutral client.
   * @param ragContext Service used to retrieve evidence for each current turn.
   * @param ingestion Reusable full-corpus ingestion operation for `/ingest`.
   */
  public constructor(
    private readonly guardrails: GuardrailsService,
    private readonly factory: LlmClientFactory,
    private readonly ragContext: RagContextService,
    private readonly ingestion: IngestRagUseCase,
  ) {}

  /**
   * Runs a new interactive RAG conversation until it closes or exits.
   *
   * @param interaction Port that coordinates session input and presentation.
   * @returns The reason the RAG session ended.
   */
  public async execute(
    interaction: AgenticLoopRagInteractionPort,
  ): Promise<AgenticLoopRagResult> {
    // Select the embedding model independently from the model used to answer.
    const embeddingSelection = await interaction.selectEmbeddingModel();
    if (embeddingSelection === null) {
      return { status: 'cancelled' };
    }
    this.embeddingModel = embeddingSelection.model;

    // Select one chat model for the session and avoid client creation on cancellation.
    const selection = await interaction.selectLlm();
    if (selection === null) {
      return { status: 'cancelled' };
    }

    // Keep one fixed client and a fresh in-memory conversation for this execution.
    const client = this.factory.create(selection);
    let currentContext = '';
    const conversation = new ConversationService(
      (request) =>
        client.stream({
          ...request,
          prompt: buildRagPrompt(currentContext, request.prompt),
        }),
      { systemPrompt: RAG_SYSTEM_PROMPT },
    );

    interaction.showCommands();

    // Process exact commands before guardrails and preserve turns sequentially.
    while (true) {
      const input = await interaction.readInput();
      if (input === null) {
        return { status: 'closed' };
      }

      if (input.trim().length === 0) {
        continue;
      }

      const command = input.trim();
      if (command === '/ingest') {
        await this.ingest(interaction);
        continue;
      }
      if (/^\/ingest\s/u.test(command)) {
        interaction.writeNotice('Uso: /ingest');
        continue;
      }
      if (command === '/clear') {
        conversation.clear();
        interaction.writeNotice('La conversación y sus estadísticas fueron limpiadas.');
        continue;
      }
      if (command === '/stats') {
        interaction.writeStats(conversation.stats);
        continue;
      }
      if (command === '/usage') {
        interaction.writeUsage();
        continue;
      }
      if (command === '/history') {
        interaction.writeHistory(conversation.history);
        continue;
      }
      if (command === '/exit' || command === '/salida') {
        interaction.writeSummary(conversation.stats);
        return { status: 'exited' };
      }
      if (command.startsWith('/')) {
        interaction.writeNotice(
          'Comandos disponibles: /ingest, /clear, /stats, /usage, /history, /exit, /salida.',
        );
        continue;
      }

      const guardrail = this.guardrails.checkInput(input);
      if (!guardrail.safe) {
        interaction.writeGuardrailRejection(guardrail);
        continue;
      }

      let retrieval;
      try {
        // Retrieve before sending; an empty index must not embed, call chat or confirm a turn.
        retrieval = await this.ragContext.retrieve(guardrail.sanitized);
      } catch (error) {
        handleError(error);
        interaction.writeNotice(
          `No se pudo recuperar documentación. ${getSafeErrorSummary(error).message}`,
        );
        continue;
      }

      if (!retrieval.available) {
        interaction.writeNotice(
          'El índice RAG está vacío. Ejecuta /ingest o npm run ingest para indexar la documentación.',
        );
        continue;
      }

      interaction.writeSources(retrieval.results);
      interaction.beginResponse(guardrail.sanitized);
      currentContext = retrieval.context;
      try {
        // ConversationService confirms the sanitized question only after a completed stream.
        await conversation.send(guardrail.sanitized, {
          onChunk: (chunk) => interaction.writeChunk(chunk),
        });
      } catch (error) {
        handleError(error);
        interaction.writeNotice(
          `La respuesta quedó incompleta. ${getSafeErrorSummary(error).message}`,
        );
        continue;
      } finally {
        // Never retain one turn's retrieved evidence for later history or requests.
        currentContext = '';
      }

      interaction.showTurnCommands();
    }
  }

  /**
   * Runs explicit re-ingestion without resetting the conversation or global usage.
   *
   * @param interaction Interaction used to report safe completion or failure.
   * @returns Nothing after the result has been presented.
   */
  private async ingest(
    interaction: AgenticLoopRagInteractionPort,
  ): Promise<void> {
    try {
      // Reuse the same application ingestion operation as the standalone command.
      interaction.writeIngestResult(
        await this.ingestion.execute(this.embeddingModel),
      );
    } catch (error) {
      handleError(error);
      interaction.writeNotice(
        `No se pudo completar la ingesta. ${getSafeErrorSummary(error).message}`,
      );
    }
  }
}
