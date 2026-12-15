import type { LlmSelection } from '../llm/index.js';

/** Provides the user interactions required by the Read File use case. */
export interface ReadFileInteractionPort {
  /** Selects the provider and model for the execution.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  selectLlm(): Promise<LlmSelection | null>;

  /** Presents the source file before the response starts streaming.
   *
   * @param sourceFile File metadata and complete source contents.
   */
  presentSourceFile(sourceFile: SourceFile): void;

  /** Starts presenting the response before streaming chunks are written. */
  beginResponse(): void;

  /** Writes one response chunk without transforming or duplicating it.
   *
   * @param chunk Text chunk received from the LLM.
   */
  writeChunk(chunk: string): void;
}

/** File content and relative identity used by the Read File interaction. */
export interface SourceFile {
  readonly content: string;
  readonly fileName: string;
  readonly filePath: string;
}
