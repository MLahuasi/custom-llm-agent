/** Outcome of an Agentic Loop RAG session. */
export type AgenticLoopRagResult =
  | { status: 'cancelled' }
  | { status: 'closed' }
  | { status: 'exited' };
