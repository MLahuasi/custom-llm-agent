/** Outcome of an Agentic Loop session. */
export type AgenticLoopResult =
  | { status: 'cancelled' }
  | { status: 'closed' }
  | { status: 'exited' };
