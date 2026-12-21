/** Provider-neutral operation that receives typed arguments and returns typed data. */
export interface ToolAction<TArguments, TResult> {
  /**
   * Executes one validated operation.
   *
   * @param argumentsValue Typed arguments for the action.
   * @returns Typed action result.
   */
  execute(argumentsValue: TArguments): Promise<TResult>;
}
