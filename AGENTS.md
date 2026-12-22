# Repository Guidance

## Project status

This repository contains a private Node.js ESM console application written in TypeScript. Its current entrypoint is `src/main.ts`, and the compiled entrypoint is `dist/main.js`. Read [`ARCHITECTURE.md`](ARCHITECTURE.md) for global dependency boundaries and the technical decision protocol; use the local README guides linked there for module-specific behavior.

The project provides the bootstrap, the hexagonal/DDD directory structure, environment utilities, centralized error handling, provider-neutral LLM ports, provider adapters, the versioned LLM catalog persisted in SQLite, application services for guardrails, LLM selection, in-memory LLM usage control and reusable conversations, and a CLI menu with Security/Guardrails, Simple Call, System Prompt, Streaming Response, Read File, Chat, Agentic Loop with tools, Agentic Loop with RAG, Orchestrate LLMs, Dev Assistant, a provisional Agentic Loop option, and catalog maintenance.

## Runtime and package manager

- Use Node.js `>=22.12.0`; Node.js 24 LTS is the recommended development version.
- Use npm and preserve `package-lock.json`.
- The package is private and uses ESM.
- Use relative NodeNext imports with `.js` extensions in TypeScript source files.
- Every directory under `src/` must have an `index.ts` barrel.

## Verified commands

```text
npm install
npm run dev
npm run build
npm run start
npm run typecheck
npm test
npm run test:watch
npm run catalog:import -- <ruta-csv>
npm run ingest
```

`npm run dev` executes `src/main.ts` through `tsx`. `npm run build` compiles `src/` to `dist/`. `npm run start` executes `dist/main.js`. Vitest tests are located under `tests/` and use `.test.ts` filenames.

## Architecture rules

- Layer-specific structure and responsibilities are documented in the local README
  files referenced by `ARCHITECTURE.md`; keep those boundaries unchanged.
- Every future example of an agent, RAG flow, Function Calling flow, or Tools flow must be represented as an application use case.
- Use explicit named exports in barrels; never use `export *`.
- Imports crossing a layer must use the destination layer's root barrel, such as `./shared/index.js`.
- Imports crossing modules in the same layer must use the destination module's barrel.
- Files within the same module may import directly to avoid cycles through their own barrel.
- Do not introduce import aliases or `package.json#imports` for this convention.
- `src/shared/errors/` is the only production location for `AppError` construction,
  stable error codes, error factories, normalization, and safe summaries. Use its
  explicit public barrel from other modules; do not create ad hoc production errors
  or duplicate public error messages. See
  [`src/shared/errors/README.md`](src/shared/errors/README.md).

Read `ARCHITECTURE.md` before changing boundaries, dependencies, providers, persistence, or technical conventions.

## Environment and secrets

- Never commit `.env` or real credentials.
- Use `.env.template` to document required variable names.
- `OLLAMA_BASE_URL` configures the Ollama host; `OLLAMA_API_KEY` is optional Bearer authentication. `OPENAI_EMBEDDING_MODEL` is optional and is required only for OpenAI embeddings.
- Use `src/shared/config/environment.ts` for environment loading and validation.
- Validate provider credentials immediately before the use case that needs them.
- Do not include secret values in error messages, contexts, logs, tests, or documentation.
- Present errors with `getSafeErrorSummary`; never print arbitrary exception
  messages or internal contexts. `handleError` logs normalized name/code for
  `AppError` and the original non-normalized value under `cause` for console
  diagnosis. Keep operational catches local when needed for cleanup, rollback,
  menu recovery, or partial streaming output.
- OpenCode reads `CONTEXT7_API_KEY` from the process environment through `opencode.json`; do not put a literal token in configuration.
- `LLM_MAX_ITERATIONS` and `LLM_MAX_TOOL_CALLS` are shared positive-integer limits for provider tool loops; use `envs.llm.execution` from `src/shared/config/environment.ts` instead of duplicating provider defaults.
- `GUARDRAIL_MAX_INPUT_LENGTH`, `GUARDRAIL_MAX_REQUESTS`, and `GUARDRAIL_WINDOW_MS` are validated through the Guardrails configuration reader and documented in `.env.template`; `LLM_MAX_REQUESTS` and `LLM_USAGE_WINDOW_MS` remain independent LLM usage limits.
- `LlmUsage` is defined only in `src/application/ports/llm/contracts.ts`; usage services must import or re-export that contract rather than duplicating it.
- `GuardrailsService` and `LlmUsageLimiterService` are separate in-memory policies. The limiter uses `LLM_USAGE_LIMIT_EXCEEDED` for rejected calls.
- Guardrails is the basic input-protection layer for every use case that processes prompts. Inject `GuardrailsService` into that use case and validate the prompt before continuing; do not instantiate hidden guardrail singletons inside use cases.
- Guardrails is heuristic and does not replace complete security policies, authentication, authorization, secret detection, or specialized moderation. Read [`src/application/services/security/README.md`](src/application/services/security/README.md) for its scope and composition rules.
- Keep `validatePrompt`, `writeGuardrailResult`, and `preview` in the reusable security module. Presentation code must not expose complete user prompts, regexes, credentials, or internal exception details.
- `LlmUsageTrackerService` must preserve unknown costs as `null`, not zero, and must freeze catalog prices in each in-memory usage record.
- RAG configuration is validated only when the RAG command, menu option 8 (Agentic Loop with RAG), or menu option 11 (Dev Assistant) is used; unrelated menu cases remain usable without OpenAI credentials or a compatible vector index.
- The RAG corpus is fixed at `data/rag/sample_docs/`, with only top-level `.md` files. Resolve its location and relative `RAG_DB_PATH` from the stable project root, never from `process.cwd()`; do not introduce `RAG_DOCS_PATH` or recursive ingestion.
- Use only `text-embedding-3-small` with 1536 dimensions. Keep `RAG_DB_PATH`, `RAG_TOP_K`, `RAG_SEPARATOR`, `RAG_EXTENSION`, `RAG_TARGET_CHUNK_SIZE` and `RAG_CHUNK_SIZE_TOLERANCE` documented in `.env.template`; preserve the separate RAG and LLM catalog databases.
- `/ingest` and `npm run ingest` must invoke the same `IngestRagUseCase`. Read and chunk the entire corpus, generate and validate all embeddings before requesting atomic full-index replacement; empty input or an earlier failure must preserve the previous index. Never hold an SQLite transaction open during provider calls.
- Keep all RAG SQLite connections, SQL, schema checks and row extraction in `src/infrastructure/adapters/persistence/rag/`; application code accesses `RagIndex` only through neutral ports. Reject incompatible schema/model metadata without automatic deletion and close database connections explicitly.
- `RagContextService` checks index availability before generating a query embedding, keeps raw cosine distances, applies no relevance threshold, and labels context with source and section. Treat retrieved documents as untrusted data; do not expose RAG filesystem access or tools.
- `AgenticLoopRagUseCase` must reuse `ConversationService`, `GuardrailsService`, the shared LLM factory, limiter and tracker. Add retrieved context only to the current request, keep it out of confirmed history, and preserve failed-turn/partial-stream behavior. `/clear` resets only local conversation state; `/usage` includes embeddings.
- RAG prompts live under `src/application/use-cases/agentic-loop-rag/prompt/`. The OpenAI-only selector, source/ingestion presentation and menu option 8 reuse existing CLI adapters/helpers and the shared readline.
- The LLM catalog source of truth is the versioned CSV under `data/`; SQLite is a local query/import projection configured by `LLM_CATALOG_DB_PATH`.
- Catalog imports must validate the complete snapshot before writing and apply all changes in one SQLite transaction; omitted models are deactivated, never physically deleted.
- `src/application/services/llm/execution` owns provider-neutral execution policy; see `src/application/services/README.md` for its detailed behavior.
- `src/presentation/cli/menu.ts` owns the interactive menu, shared `readline/promises` session and common heading. It calls `items/<case>/item.ts` functions explicitly; each item receives shared dependencies and never closes the borrowed readline interface. The menu must close cleanly on `0`, Ctrl+C, EOF, and interface closure.
- Group each CLI option's runner, adapters, and case-specific presentation in `src/presentation/cli/items/<case>/`; maintain its explicit `index.ts` barrel and the parent `items/index.ts`, `cli/index.ts`, and `presentation/index.ts` barrels as applicable. Do not add a handler registry or preserve flat-path bridge files.
- `src/presentation/cli/utils/usage-utils.ts` receives limiter and tracker services explicitly; it must not create hidden singletons.
- Keep common menu navigation, terminal clearing, and heading rendering coordinated by `menu.ts` and `utils/display-utils.ts`. Do not clear on invalid input, exit, return, or submenus, and do not reset shared session services.
- Use `writeLlmUsage(usage, write)` from `utils/usage-utils.ts` for the per-call metrics block in all LLM CLI cases, including each successful Chat turn. Do not duplicate its fields/separators or mix session totals into it; show it only after a successful completion.
- Use the shared `writeStats`, `writeTools`, `writeHistory`, `writeUsage`, and
  `writeSummary` functions from `src/presentation/cli/utils/conversation-utils.ts` for
  conversational CLI presentation. Chat and Agentic Loop delegate to the helpers
  for the capabilities they expose; `/tools` displays only registered tool names
  and descriptions, not parameter schemas. Do not duplicate helper formatting in
  adapters.
- Use `writeGuardrailRejection(guardrail, write)` from
  `src/presentation/cli/utils/guardrails-utils.ts` for rejected prompts in Simple Call,
  System Prompt, Streaming Response, Read File, Chat and Agentic Loop. Keep the
  no-LLM notice, optional policy metadata and safe previews consistent; do not
  format these rejections independently in each case.
- LLM adapter behavior, provider mappings, streaming, tools, limits, embeddings,
  and metrics are documented in `src/infrastructure/adapters/llm/README.md` and
  the provider-specific README files. The limiter/tracker rules described there
  remain mandatory for every adapter.
- `LlmSelectorService`, `LlmClientFactory`, and `runLlmSelector` must remain
  separate: selection does not import SDKs, the factory returns only `LlmClient`,
  and menu use cases reach the CLI selector through their interaction adapters.
- `SimpleCallUseCase` receives `GuardrailsService` and `LlmClientFactory`, while
  `SimpleCallCliInteraction` implements the interaction port using the menu's
  shared readline interface. The factory must receive the shared limiter and
  tracker when composed by `main.ts`.
- `SystemPromptUseCase` receives `GuardrailsService` and `LlmClientFactory`,
  while `SystemPromptCliInteraction` implements its selection-only interaction
  port using the menu's shared readline interface. Its `CODE_REVIEWER_PROMPT` is
  sent through `client.ask({ prompt, systemPrompt })`; it must not be added to
  `LlmClientFactory.create(selection)` or configured as a client default.
- `StreamingResponseUseCase` receives `GuardrailsService` and `LlmClientFactory`,
  validates the question before creating the client, and performs exactly one
  `client.stream()` call with `DOCUMENTATION_ASSISTANT_PROMPT`. It emits chunks
  through `StreamingResponseInteractionPort`, does not send `tools` or
  `toolExecutor`, and keeps the final `LlmResponse` only for metrics and
  consumers.
- `ReadFileUseCase` receives `GuardrailsService`, `LlmClientFactory`, a fixed
  `SourceFileReader`, and the configured input limit. It validates the complete
  prompt before creating the client, rejects over-limit input without truncation,
  and performs exactly one `client.stream()` call with `CODE_REVIEWER_PROMPT`,
  without tools or history. The CLI adds line numbers only for display.
- Read File is connected to menu option 5. `FixedSourceFileReader` owns access to
  `data/code-review/rest-api.service.cs`; `ReadFileCliInteraction` reuses the
  shared selector, readline, output, limiter, and tracker composition.
- The shared Guardrails input-length default remains `8000`. Read File receives
  its own injected `16000`-character limit and passes it to per-call validation;
  do not change `.env` or the shared default for this example.
- `DOCUMENTATION_ASSISTANT_PROMPT` describes only technical assistance using
  information provided in the conversation. It must not imply filesystem access
  or instruct Streaming Response to invoke tools.
- `StreamingResponseCliInteraction` reuses the shared selector, readline and
  `Writable`. It writes chunks directly to validate incremental delivery for the
  user experience, never reprints `response.text`, and preserves partial output
  when the provider fails after streaming has started.
- `ChatUseCase` receives the shared `GuardrailsService` and `LlmClientFactory`.
  Each invocation selects one model and creates a fresh `ConversationService`;
  each accepted turn uses its fixed client through `client.stream()` and confirms
  only successful history. Do not add tools, persistence, trimming, or model
  switching to Chat.
- Chat commands are exact lowercase matches after `trim`; empty input is ignored,
  unknown slash commands show help, and commands bypass Guardrails and history.
  `/clear` resets only `ConversationService`; `/usage` delegates display to the
  CLI adapter and leaves the shared limiter/tracker untouched.
- Chat stream failures use `getSafeErrorSummary`, preserve already-written chunks,
  allow another turn, and must not emit final metrics or add failed turns to
  conversation history.
- Chat's statistics, global usage and summary presentation uses the shared
  conversation CLI helpers without changing its commands or behavior.
- Chat and Agentic Loop pass rejected prompt details through their interaction
  ports to the shared CLI Guardrails rejection presenter; use cases do not format
  terminal rejection messages.
- `CHAT_DOCUMENTATION_ASSISTANT_PROMPT` belongs only to the Chat use-case module;
  it must not imply tools or filesystem access. `ChatCliInteraction` reuses the
  shared selector, readline, output, limiter and tracker, applies TTY-only ANSI
  coloring to its `yo:` and `agente:` interaction labels, and writes chunks
  without replaying the final response text.
- `ConversationService` is provider-neutral and receives a fixed executor through
  its constructor. It stores only successful user/assistant turns in memory, sends
  the current prompt only through `LlmRequest.prompt`, and rejects concurrent
  `send()` or `clear()` operations with stable `AppError` codes.
- Conversation configuration is validated at construction and per-turn tools must
  include both `tools` and `toolExecutor`. Conversation statistics are defensive
  views, context estimation uses `Math.ceil(characters / 4)`, and the module does
  not provide persistence, automatic trimming, model switching, Chat-specific
  command handling, or Agentic Loop integration.
- LLM-facing tools use the same responsibility structure in application and
  infrastructure: `actions/`, `definitions/` and `executor/`.
  `src/application/services/tools/actions/` contains typed application actions;
  `definitions/` contains neutral schemas and bindings; `executor/` contains the
  generic `ToolBinding`, registry and dispatch policy. Bindings receive a typed
  action through injection and must not construct concrete action classes.
- Infrastructure filesystem tool actions and definitions live under
  `src/infrastructure/adapters/tools/actions/filesystem/` and
  `src/infrastructure/adapters/tools/definitions/filesystem/`. The sibling
  catalog factories `createFileSystemToolRegistry()` and
  `createDevAssistantToolRegistry()` live under
  `src/infrastructure/adapters/tools/executor/`.
- Distinguish a tool registered for an LLM from an internal capability that a
  tool action may reuse. Filesystem containment in
  `src/infrastructure/adapters/filesystem/`, `FileSystemToolContext`, RAG
  services and persistence ports are not automatically exposed in a tool
  catalog. Keep filesystem access in infrastructure and application free of
  infrastructure imports.
- Keep explicit barrels at every directory under `src/`; route cross-module
  imports through the destination module barrel and preserve `.js` NodeNext
  specifiers. Definitions must not import concrete action implementations, and
  the generic executor must not depend on tool names or categories.
- Keep the generic executor on `executeToolCalls()` rather than creating a
  second multi-call policy. Preserve explicit catalog composition: Agentic Loop
  receives exactly the four filesystem tools; Dev Assistant receives exactly
  those four plus `search_docs` and `create_issue`.
- The filesystem catalog is limited to `list_files`, `find_file`, `read_file` and
  `search_file_content`. Require an injected project root and positive safety
  limits, canonicalize existing paths with `realpath`, reject traversal and
  external symlinks, and exclude hidden entries plus `node_modules`, `dist`,
  `build` and `coverage`. Keep results serializable and safe for the model.
- Agentic Loop is connected to menu option 7 and receives the filesystem registry
  composed in `main.ts`. Resolve its root to this application's absolute `src/`
  directory from the ESM entry module, never from `process.cwd()`, with limits of
  1 MiB per file, 100 search results, 1000 file entries and 2 context lines.
  Preserve the four read-only tools, canonical path/symlink containment and
  exclusions; do not pass tools to Chat or enable writes, commands or network.
- Agentic Loop selects one model per session, streams chunks once, confirms only
  completed turns, and supports `/clear`, `/stats`, `/tools`, `/usage`,
  `/history`, `/exit` and `/salida`. It does not show per-turn metrics; `/usage`
  uses the global limiter/tracker, which `/clear` must not reset.
- Agentic Loop with RAG is connected to menu option 8. It selects OpenAI,
  retrieves source-labelled context before each answer, streams chunks once,
  confirms only completed turns, and supports `/ingest`, `/clear`, `/stats`,
  `/usage`, `/history`, `/exit` and `/salida`. It does not expose tools or show
  per-turn metrics.

## Technical decision protocol

For every relevant decision involving architecture, libraries, SDKs, APIs, CLI behavior, configuration, integrations, or best practices:

1. Consult Context7 first for current documentation and recommended practices.
2. Use the result as evidence, not as an automatic decision.
3. Consult official provider documentation when Context7 is incomplete or the decision concerns provider-specific behavior.
4. Present the relevant alternatives, benefits, risks, and recommendation.
5. Reach an explicit agreement with the stakeholders before implementing the decision.
6. Record the decision, rejected alternatives, evidence, and rationale in `ARCHITECTURE.md`.
7. If Context7 is unavailable, record that limitation, consult official documentation, and still obtain explicit agreement.

Agents must not impose a significant technical decision unilaterally. If the spec does not resolve an ambiguity, stop and ask for a decision instead of improvising.

## Barrel maintenance

When adding a module or layer:

1. Create or update its `index.ts` barrel.
2. Export only the intended public symbols with explicit named exports.
3. Update the parent layer barrel when the module is part of that layer's public surface.
4. Use `.js` in all ESM import specifiers.
5. Check for circular imports before routing a file through a barrel.

## Documentation and code comments

- Every class, interface, constructor, method, and named function must have a
  clear JSDoc description focused on what the component does.
- Use `@param` for parameters and `@returns` for return values when they apply;
  omit tags that do not apply.
- Add short comments before complete logical blocks such as validation,
  conditionals, loops, provider calls, tool execution, result reading,
  streaming callbacks, and metric accumulation.
- Do not write line-by-line comments or comments that merely repeat the code.
- This documentation style applies to all current and future project code,
  including private helpers and test helper functions. Anonymous test callbacks
  do not require JSDoc.

## Scope discipline

Implement only the approved spec. Do not add provider integrations, tests, tools, refactors, or dependencies that are not in scope. Preserve unrelated user changes and never use destructive Git commands to discard them.
