import type {
  LlmSelection,
  LlmSelectorService,
  SystemPromptInteractionPort,
} from '../../application/index.js';
import { runLlmSelector } from './llm-selector.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies required by the System Prompt CLI interaction adapter. */
export interface SystemPromptCliInteractionDependencies {
  readonly selector: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly output?: Writable;
}

/** Adapts the shared CLI readline interface to the System Prompt port. */
export class SystemPromptCliInteraction
  implements SystemPromptInteractionPort
{
  private readonly output: Writable;

  /** Creates an interaction adapter using the menu's shared readline session.
   *
   * @param dependencies Selector and shared CLI input/output dependencies.
   */
  public constructor(
    private readonly dependencies: SystemPromptCliInteractionDependencies,
  ) {
    this.output = dependencies.output ?? process.stdout;
  }

  /** Runs the reusable provider and model selector.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  public async selectLlm(): Promise<LlmSelection | null> {
    return runLlmSelector({
      selector: this.dependencies.selector,
      readline: this.dependencies.readline,
      output: this.output,
    });
  }
}
