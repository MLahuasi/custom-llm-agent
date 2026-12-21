# Architecture

## Purpose

This repository is a private Node.js ESM console application for learning how to build custom LLM agents. It follows Hexagonal Architecture and Domain-Driven Design (DDD). Every future example is an application use case.

## Runtime conventions

- Node.js `>=22.12.0` is required.
- Node.js 24 LTS is the recommended development runtime.
- npm is the package manager and `package-lock.json` is preserved.
- TypeScript uses `target: ES2022`, `module: NodeNext`, `moduleResolution: NodeNext`, and strict checking.
- Internal imports use relative paths with `.js` extensions.

## Barrel modules

Every directory under `src/` has an `index.ts` barrel. Barrels define the public surface of a layer or module.

- Use named exports explicitly; do not use `export *`.
- Consumers crossing a layer must import from the layer root barrel, such as `./shared/index.js`.
- Consumers crossing modules in the same layer must import from the destination module barrel.
- Files inside the same module may import one another directly to avoid cycles through their own barrel.
- Every ESM import must use an explicit `.js` extension, including imports that target a compiled barrel.
- Do not introduce aliases or `package.json#imports` for this convention.

The current public shared surface is exported by `src/shared/index.ts`, which
delegates explicit exports to `src/shared/utils/index.ts` and
`src/shared/errors/index.ts`.

## Layers

### Domain

Path: `src/domain`

See [`src/domain/README.md`](src/domain/README.md) for the domain module details
and rules.

### Application

Paths: `src/application/use-cases`, `src/application/ports`, `src/application/services`

See [`src/application/use-cases/README.md`](src/application/use-cases/README.md),
[`src/application/ports/README.md`](src/application/ports/README.md), and
[`src/application/services/README.md`](src/application/services/README.md) for
module details and rules. Input-security details are documented in
[`src/application/services/security/README.md`](src/application/services/security/README.md).

### Infrastructure

Path: `src/infrastructure/adapters`

See [`src/infrastructure/adapters/README.md`](src/infrastructure/adapters/README.md)
for infrastructure module details and rules.

### Presentation

Path: `src/presentation/cli`

See [`src/presentation/cli/README.md`](src/presentation/cli/README.md) for
presentation details and rules.

The CLI is organized by use case under `src/presentation/cli/items/`. Each item
module groups its explicit menu runner, CLI adapters and case-specific
presentation behind named barrels. `menu.ts` owns the shared readline session,
main-menu navigation and common heading, then invokes each `run*Item` directly.
A handler registry was rejected because explicit calls keep the menu's ordering,
dependencies and close behavior visible without introducing a dispatch framework.
Reusable input, terminal display, usage, conversation, Guardrails and RAG helpers
live under `src/presentation/cli/utils/`. The `cli/index.ts` and
`presentation/index.ts` barrels preserve public exports while old flat adapter
paths are retired.

### Shared

Path: `src/shared`

See [`src/shared/README.md`](src/shared/README.md) for shared module details and
rules. Centralized error definitions and their usage rules are documented in
[`src/shared/errors/README.md`](src/shared/errors/README.md).

## Informative dependency diagram

```text
                         ┌──────────────────────┐
                         │  Presentation / CLI  │
                         └──────────┬───────────┘
                                    │ input ports
                                    ▼
                         ┌──────────────────────┐
                         │ Application Use Cases│
                         └───────┬────────┬─────┘
                                 │        │ output ports
                                 │        ▼
                                 │  ┌──────────────────────┐
                                 │  │ Infrastructure        │
                                 │  │ LLM / Persistence     │
                                 │  └──────────┬───────────┘
                                 │             │
                                 ▼             │
                         ┌──────────────────────┐
                         │       Domain         │
                         └──────────────────────┘

        ┌────────────────────────────────────────────────────┐
        │ Shared: configuration, errors and cross-cutting code│
        └────────────────────────────────────────────────────┘
```

## Dependency direction

Dependencies point inward:

```text
presentation -> application -> domain
infrastructure -> application ports
shared -> reusable technical concerns
```

The domain does not depend on infrastructure. Use cases depend on ports, and adapters implement those ports. This keeps providers replaceable and makes use cases testable without network calls.

## Provider boundaries

Provider-specific behavior, supported operations, SDK mappings, streaming, tools,
limits, and metrics are documented in
[`src/infrastructure/adapters/llm/README.md`](src/infrastructure/adapters/llm/README.md)
and its provider READMEs. Each provider must have a separate adapter. Provider
credentials are retrieved through the deferred provider groups in
`src/shared/config/environment.ts` immediately before the relevant use case runs.
That module is the only production component allowed to read the process
environment; provider-specific request and error types must not cross into the
domain.

## Persistence boundaries

See [`src/infrastructure/adapters/persistence/README.md`](src/infrastructure/adapters/persistence/README.md)
for persistence technologies and module rules. The LLM catalog and RAG vector
index are the current functional persistence adapters.

The catalog source of truth is the versioned CSV under `data/`. The SQLite adapter
creates `llm_models` and `llm_catalog_state`, tracks schema compatibility through
`PRAGMA user_version`, and applies complete snapshots in one synchronous
transaction. The configurable path is `LLM_CATALOG_DB_PATH`; the default is
`data/llm-catalog.sqlite`. A new database loads the seed once, while omitted rows
are deactivated without physical deletion.

## Errors

`src/shared/errors/` is the sole production module for application error
definitions and policy. `AppError` carries a stable code and optional cause or
context; family-specific factories keep public messages and codes reusable.
`getSafeErrorSummary` maps registered codes to safe presentation messages and
uses generic fallbacks for unknown failures. `handleError` does not rethrow or
terminate the process: it logs nothing unless `APP_ENV=dev`, in which case it
logs original errors and normalized error causes for operator diagnosis.
Presentation must not print arbitrary exception messages or internal contexts. Operational
`try/catch` blocks remain local when needed for cleanup, transactions, recovery,
or preserving partial streaming output.

The families are grouped by responsibility: CLI and selection, conversations,
CSV catalog input, SQLite catalog persistence, custom tools, environment,
fixed-file use cases, Guardrails, and LLM/provider/embedding operations.
`index.ts` exports the intended public symbols explicitly. Architecture tests
guard against explicit production error construction outside this module and
against reintroducing the legacy `src/shared/utils/errors/` path.

## Environment configuration

`.env` is local and ignored by Git; `.env.template` documents the existing
configuration names without real secrets. `src/shared/config/environment.ts`
exports the typed, deferred `envs` groups and `loadEnvironment`. Each application
entry explicitly loads `.env` from the stable project root without overriding
values already present in the process. Configuration is read only through this
module in production; consumers use their relevant `envs` group rather than
reading `process.env` or using generic environment helpers.

```text
Application entry (main / CLI script)
        │ loadEnvironment() — stable project-root .env, no process override
        ▼
src/shared/config/environment.ts
        │ deferred envs access; validate when the feature is used
        ├── envs.providers.*       → provider selection and client factory
        ├── envs.llm.*             → execution and usage limits
        ├── envs.guardrails        → input and request limits
        ├── envs.database.*        → catalog and RAG database paths
        └── envs.app / envs.rag   → diagnostics and RAG behavior
```

The menu reads `GUARDRAIL_MAX_INPUT_LENGTH` (characters, default `8000`),
`GUARDRAIL_MAX_REQUESTS` (requests, default `20`) and `GUARDRAIL_WINDOW_MS`
(milliseconds, default `600000`) through `envs.guardrails`.
`LLM_MAX_REQUESTS` and `LLM_USAGE_WINDOW_MS` remain independent LLM usage limits.
`LLM_CATALOG_DB_PATH` selects the local catalog database and defaults to
`data/llm-catalog.sqlite`. Provider credentials and RAG-specific settings are
validated only when their corresponding feature is used.

`APP_ENV=dev` enables logging original caught errors and their causes to the
process console for development diagnostics. If the value is absent or anything
other than the exact value `dev`, no error diagnostics are logged to stderr;
user-facing safe messages remain available in every environment.

Guardrails is the basic input-protection layer for every prompt-processing use
case. The use case receives `GuardrailsService` through dependency injection and
must validate the prompt before continuing. The protection is heuristic and
does not claim to replace complete application security policies.

OpenCode uses `CONTEXT7_API_KEY` through `{env:CONTEXT7_API_KEY}` in `opencode.json`. OpenCode is not assumed to load the application's `.env` automatically; the variable must be present in the process environment before OpenCode starts.

## Technical decision protocol

The following protocol is mandatory for relevant technical decisions:

1. Consult Context7 for current documentation and best practices before deciding.
2. Treat Context7 as evidence, not as an authority that makes the decision automatically.
3. Consult official provider documentation when needed.
4. Compare alternatives, benefits, risks, and the recommended option.
5. Reach explicit agreement with the stakeholders before implementation.
6. Record the decision, rejected alternatives, consulted evidence, and rationale in this document.
7. If Context7 is unavailable, record the limitation, use official documentation, and obtain explicit agreement anyway.

An agent must stop and ask when a relevant decision is unresolved. It must not silently choose an architecture, dependency, provider behavior, or configuration convention.

## Recorded decisions

- Hexagonal Architecture and DDD were selected to isolate business use cases from providers and delivery mechanisms.
- Groq is represented by `groq-sdk`; xAI Grok is not part of the current scope.
- Vitest is the initial test framework.
- Node.js `>=22.12.0` is the package engine range, with Node.js 24 LTS recommended for development.
- Provider credentials are validated at use-case execution time rather than during global startup.
- Context7 research and explicit agreement are required before closing relevant technical decisions.
- Barrels with explicit named exports are required at every `src/` directory boundary.
- LLM providers implement the neutral contract in `src/application/ports/llm/`; provider SDK types remain inside infrastructure adapters.
- Provider client construction, neutral mapping, tool loops, streaming, and
  metrics are documented in the LLM adapter READMEs rather than repeated here.
- Tool calls are executed in parallel with deterministic duplicate detection and
  results returned in original call order. Unknown, invalid, and failed tools
  produce safe model-facing results.
- `LLM_MAX_ITERATIONS` and `LLM_MAX_TOOL_CALLS` are shared environment overrides, with positive defaults of `8` and `32`, exposed through `envs.llm.execution` in `src/shared/config/environment.ts`.
- Provider error codes remain stable application constants; credentials, provider payloads, and internal error details are never exposed in normal CLI output. Original provider failures are available only in process-console diagnostics when `APP_ENV=dev`.
- Development diagnostics are enabled only by the explicit `APP_ENV=dev` setting. Provider-normalization errors retain their original cause for this opt-in console logging; safe CLI summaries remain unchanged and no diagnostics are written to stderr outside development.
- Error definitions, stable codes, normalization, and safe public summaries are
  centralized in `src/shared/errors/`. Normalized application errors are logged
  by identifiers only; unnormalized failures retain their original console
  `cause` for operator diagnosis.
- The provider-specific Context7 evidence and implementation details are kept in
  the corresponding provider README and its recorded implementation changes.
- `LlmUsage` is defined once in `src/application/ports/llm/contracts.ts`; usage services re-export and consume that normalized port contract rather than defining a second metric shape.
- `GuardrailsService` sanitizes input, detects heuristic prompt-injection patterns, and applies its own in-memory input rate limit. It is intentionally separate from the LLM call limiter.
- Guardrail implementation is grouped under `src/application/services/security/guardrails/`; only the security and guardrails module barrels expose its public surface. Reusable `validatePrompt`, `writeGuardrailResult`, and `preview` operations are exported from `guardrails.service.ts`, while prompt-processing use cases receive the composed `GuardrailsService` through dependency injection. The module-specific rules are documented in [`src/application/services/security/README.md`](src/application/services/security/README.md).
- `LlmUsageLimiterService` applies an in-memory rolling window and throws `AppError` with code `LLM_USAGE_LIMIT_EXCEEDED` when the configured request budget is exhausted.
- Decision: Dev Assistant uses a dedicated in-memory `LlmUsageLimiterService` with a fixed budget of 40 provider calls over the existing `LLM_USAGE_WINDOW_MS`; its chat and RAG embedding calls share this budget, while the process-wide tracker remains shared. This was approved after the shared 20-request budget prevented ordinary multi-tool/documentation scenarios from completing. Raising the global `LLM_MAX_REQUESTS` budget was rejected because it would also increase the allowance for every other use case; keeping a single limiter was rejected for the same reason. No new environment variable was added.
- `LlmUsageTrackerService` stores defensive copies for the current process, aggregates requests and tokens by provider/model, and represents unknown model prices as `null` rather than zero.
- Application service and port surfaces use explicit named exports through `src/application/services/index.ts` and `src/application/index.ts`; no SDK types cross the application boundary.
- LLM-specific application services are grouped under `src/application/services/llm/`, with separate `execution`, `selection`, and `usage` modules and an explicit `llm/index.ts` barrel. The CLI selector remains under presentation because it owns readline interaction.
- `ConversationService` is an application-level, provider-neutral in-memory coordinator. It receives a fixed executor and immutable system-prompt/LLM-limit configuration, confirms only successful user/assistant turns, and exposes defensive history and statistics views.
- Conversation requests carry the current question only in `LlmRequest.prompt`; confirmed history is passed separately. Tools and their executor are an all-or-nothing per-turn configuration, concurrent sends and clearing are rejected, and executor failures leave history and statistics unchanged.
- Conversation context estimation uses `Math.ceil(characters / 4)` over the configured system prompt and confirmed history. Persistence, automatic trimming, model switching, Chat, and Agentic Loop remain outside the conversation module.
- The provider-neutral execution policy is documented in
  [`src/application/services/README.md`](src/application/services/README.md),
  while provider-specific execution behavior is documented in the LLM adapter
  READMEs.
- LLM-facing tools are separated into `actions/`, `definitions/` and `executor/`
  in both `src/application/services/tools/` and
  `src/infrastructure/adapters/tools/`. Application actions (`SearchDocsAction`,
  `CreateIssueAction`) consume application ports/services; filesystem actions
  remain in infrastructure because they access disk. Definitions contain neutral
  schemas and bindings. A binding validates provider arguments and receives a
  typed `ToolAction` by injection; it does not instantiate a concrete action.
  The generic application executor freezes definitions, rejects duplicate names
  and delegates multi-call behavior to `executeToolCalls()` without duplicating
  execution policy.
- `src/infrastructure/adapters/filesystem/` contains reusable filesystem
  capabilities such as `isPathContained`; these are internal infrastructure
  operations, not LLM tools, and are not added to a model catalog automatically.
  `FileSystemToolContext` shares filesystem security and traversal behavior
  between actions and is not part of the public LLM-tool surface.
- The infrastructure catalog factories
  `createFileSystemToolRegistry(options)` and
  `createDevAssistantToolRegistry(options)` are sibling modules under
  `src/infrastructure/adapters/tools/executor/`. The first explicitly composes
  the four filesystem tools used by Agentic Loop. The second explicitly composes
  those four plus `search_docs` and `create_issue` for Dev Assistant. Use cases
  receive only the registry they need; the factories are composition roots, not
  use cases.
- Decision (SPEC 28, approved by the stakeholder): use the
  `actions/`–`definitions/`–`executor/` layout observed in the
  [ai-agent-labs Dev Assistant tools reference](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/agent/dev-assistant/tools),
  adapted to this repository's application/infrastructure boundaries. A flat
  category-only layout was rejected because it obscured which files describe
  model-callable tools versus the operations they invoke. Putting filesystem
  access in application was rejected because it would violate the dependency
  direction. Automatic discovery or one implicit global catalog was rejected in
  favor of explicit per-consumer composition and the existing four-/six-tool
  catalogs. The neutral executor remains in application; filesystem
  implementations and filesystem-bound definitions remain in infrastructure.
- The current filesystem catalog contains exactly `list_files`, `find_file`,
  `read_file` and `search_file_content`. They are read-only, bounded by an
  injected project root and positive limits, serialize safe JSON results, and
  are connected only to Agentic Loop, not Chat. Its root is the absolute `src/`
  directory resolved relative to the ESM entry module (the source directory in
  development and the sibling source directory when running from `dist`), so
  changing `process.cwd()` cannot broaden or redirect access. Hidden entries and
  `node_modules`, `dist`, `build` and `coverage` are excluded.
- The obsolete infrastructure-level tool executor was removed after all adapters migrated to the application execution policy; provider-specific barrels expose only their clients and mappers.
- The CLI entrypoint loads the environment, composes one Guardrails service, one process-wide LLM usage limiter, one Dev Assistant-specific LLM usage limiter and one shared LLM usage tracker, then injects the applicable services into each menu route.
- Orchestrate LLMs is exposed as menu option 10 and groups three independent
  application use cases: comparison, automatic evaluation and dynamic selection.
  `main.ts` injects the process-shared `GuardrailsService` and
  `LlmClientFactory`; each configured role creates its own client while sharing
  the session limiter and tracker. The CLI reuses the main readline, model
  selector, safe Guardrails presenter, per-call `writeLlmUsage` and global usage
  display. Use-case behavior and limits are documented in
  [`src/application/use-cases/orchestrate-llms/README.md`](src/application/use-cases/orchestrate-llms/README.md).
- Orchestrate LLMs uses one grouped menu entry rather than three independent
  top-level entries, preserving the approved feature boundary and making its
  related workflows discoverable together. It keeps roles independently
  selectable (including repeated provider/model choices), rather than imposing
  provider diversity; this works with the active catalog and still produces a
  fresh client per role. The comparison permits 2–5 sequential competitors and
  streams the question, each answer and the judge response as each stage completes.
  The judge is selected after competitor responses and runs only when at least
  two remain; invalid judge output is reported
  without repair or retry. Evaluation preserves Bilbo's scenario and permits one
  correction without reevaluation. Dynamic routing accepts only `general`,
  `code` and `reasoning` and calls only the selected responder. These choices
  follow [SPEC 25](specs/25-caso-de-uso-orchestrate-llms.md) and the reference
  [Orchestrate LLMs examples](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/orchestrate-llms).
  The principal risks are partial provider failures, malformed judge/router
  output, and untrusted generated prompts or responses; mitigations are partial
  result reporting, strict response validation without retries, Guardrails on
  initial and derived prompts, and safe error summaries. Splitting the feature
  into three menu options, forcing different providers, and adding retries,
  persistence or evaluation loops were rejected as outside the approved scope.
  Concurrent competitor calls with buffered block presentation were superseded
  by the stakeholder's request for incremental, role-labelled streaming so output
  is visible during each stage rather than appearing only after the entire run.
- OpenAI SDK instances are constructed inside infrastructure adapters or
  infrastructure factories. Entrypoints may read credentials through `envs` and
  pass configuration to a neutral infrastructure factory, but must not import
  provider SDKs directly. `createOpenAiEmbeddingClient` applies this boundary to
  RAG embeddings. This factory returns `EmbeddingClient` and receives the shared
  limiter/tracker dependencies; `LlmClientFactory` remains dedicated to chat
  selections and is not used to manufacture embedding clients. Direct SDK
  construction in an entrypoint was rejected because it leaks a provider-specific
  dependency outside infrastructure. The official
  [OpenAI TypeScript quickstart](https://developers.openai.com/api/docs/quickstart)
  documents SDK initialization but does not prescribe application layering; the
  boundary follows this repository's provider-isolation rule and was approved by
  the stakeholder.
- The provisional CLI uses one shared `readline/promises` interface for the main menu and submenus. `0`, Ctrl+C, EOF and the `close` event terminate the session; usage formatting receives services explicitly to keep the policy testable and avoid hidden singletons.
- The main menu owns the shared presentation for options 1–12: each valid choice starts with a 50-hyphen separator, a purple title frame sized to the active use-case name, and its Spanish description before any option-specific interaction. “Orchestrate Llms” is an example title, not a fixed heading. The selector adds exactly two blank lines between each selection title and its options.
- `display-utils.ts` routes terminal clearing to the configured output stream and only clears the visible area when that stream is a TTY. It uses Node.js `readline.cursorTo()` and `readline.clearScreenDown()`; redirected output receives no clearing controls, scrollback is retained, and menu selection never recreates or resets the shared readline, limiter, or tracker.
- `writeLlmUsage(usage, write)` is the single presentation helper for per-call physical LLM usage. It renders input/output tokens, provider, model and physical request count between 50-hyphen separators; it performs no accounting and is called only for completed calls. Session-wide usage remains a separate summary.
- Result adapters do not repeat the menu heading or description. Streaming adapters write chunks once, keep file/question metadata separate from the shared metrics block, preserve partial output on provider failure, and omit final metrics for incomplete calls.
- Presentation decision: use the injected output's TTY capability and Node.js cursor/screen helpers rather than `console.clear()` or global standard-output control sequences. This avoids injecting clearing escapes into redirected output and confines screen changes to the configured terminal while preserving scrollback. Evidence: the official Node.js documentation retrieved through Context7 describes `readline.cursorTo()` for TTY cursor positioning and `clearScreenDown()` for clearing from the cursor downward.
- LLM selection is split into `LlmSelectorService`, the neutral `LlmClientFactory` port, the infrastructure factory, and the independent CLI selector. The service filters active chat catalog rows by configured provider settings; the factory validates the catalog again, creates a fresh adapter per call, performs no health check, and exposes only `LlmClient` to application code.
- Simple Call is implemented as an application use case. `SimpleCallInteractionPort` keeps model selection and question input outside application logic; `SimpleCallCliInteraction` adapts the shared readline session, while `SimpleCallUseCase` validates through injected Guardrails and creates clients through the neutral factory.
- The infrastructure factory receives shared `LlmExecutionDependencies` during composition and passes limiter and tracker to every provider adapter. This preserves one usage policy and one session tracker across clients created for Simple Call.
- Simple Call is connected to menu option 2. It performs one guarded call without history, system prompt or tools, returns typed `completed`, `rejected` or `cancelled` results, prompts in green on TTY output, presents the response under a red `Agente:` label without echoing the question, and shows normalized usage metrics.
- System Prompt is implemented as an application use case. `SystemPromptInteractionPort` only selects the provider and model; the fixed problematic code is validated through injected Guardrails, and `SystemPromptUseCase` sends `CODE_REVIEWER_PROMPT` through `LlmClient.ask({ prompt, systemPrompt })`.
- System Prompt is connected to menu option 3. It performs one guarded call, prints the problematic code once as a `yo:` turn, presents the complete response beneath `agente:` and normalized usage metrics, colors those labels green/red only on TTY output, and returns immediately to the shared menu after completion, cancellation, rejection or a recoverable error.
- Streaming Response is implemented as an independent application use case. `StreamingResponseInteractionPort` keeps model selection, question input and chunk presentation outside application logic; `StreamingResponseUseCase` validates the question through injected Guardrails and creates the client through the neutral factory.
- Streaming Response is connected to menu option 4. It performs exactly one guarded `LlmClient.stream()` call with the sanitized question and `DOCUMENTATION_ASSISTANT_PROMPT`, emits each chunk once through the shared CLI `Writable`, and returns typed `completed`, `rejected` or `cancelled` results.
- `DOCUMENTATION_ASSISTANT_PROMPT` limits Streaming Response to technical assistance based on information in the conversation. It contains no filesystem/tool instructions, and the request sends neither `tools` nor `toolExecutor`.
- Streaming Response shows the question once at the green input prompt, streams chunks beneath a red `agente:` label, and finishes with normalized usage metrics without repeating the question or `response.text`. If the provider fails after chunks were emitted, the CLI preserves partial output, displays a safe alert and omits final metrics.
- Read File is an independent application use case connected to menu option 5. It receives Guardrails, the neutral LLM factory, `FixedSourceFileReader`, and its own `16000`-character prompt limit through composition in `main.ts`.
- `FixedSourceFileReader` reads the versioned `data/code-review/rest-api.service.cs` asset relative to its module, independent of the current working directory. The filesystem boundary remains in infrastructure; the application receives only the `SourceFileReader` port.
- Read File validates the complete fixed question and unnumbered source before creating a client, rejects an over-limit prompt without truncation, and makes exactly one streaming request with `CODE_REVIEWER_PROMPT` and a per-request `maxTokens` budget of `4096`, without tools or history. This budget applies only to Read File and does not alter provider defaults for other cases. The CLI shows the file prompt in green and the streaming `agente:` label in red on TTY output, numbers lines for display only, streams chunks once, and presents normalized metrics after success.
- The shared Guardrails input-length default remains `8000`. Read File passes its injected `16000`-character ceiling to per-call validation, preserving shared rate accounting without modifying `.env` or other use cases' sanitization limits.
- Chat is an application use case connected to menu option 6. Each entry selects one provider/model, creates one provider-neutral client and a fresh in-memory `ConversationService`, then uses that fixed client for each guarded streaming turn. The conversation service remains reusable and unchanged; Chat owns commands and session interaction.
- Conversation CLI presentation belongs to the presentation layer and is shared through `src/presentation/cli/utils/conversation-utils.ts`. The `writeStats`, `writeTools`, `writeHistory`, `writeUsage` and `writeSummary` functions centralize formatting; Chat and Agentic Loop use only the capabilities applicable to each case. `/tools` presents registered names and descriptions only, omitting JSON parameter schemas to keep interactive output concise. This avoids duplicated output logic without adding tool or history commands to unrelated use cases. Keeping each formatter in its CLI adapter was rejected because Chat and Agentic Loop had duplicated statistics, usage and summary formatting; moving presentation into application use cases was rejected because it would cross the layer boundary.
- Guardrails rejection formatting belongs to `src/presentation/cli/utils/guardrails-utils.ts` and is shared by Simple Call, System Prompt, Streaming Response, Read File, Chat and Agentic Loop. It consistently reports that no LLM call occurred, includes optional stable policy metadata, and previews sanitized text through the existing safe `preview()` helper. Duplicated per-case blocks were rejected because their wording and fields had diverged; application use cases return structured `GuardrailResult` values and interactive use cases pass them through the interaction port rather than formatting terminal output.
- Chat reuses `ConversationStats` and confirmed history from `ConversationService`. `/clear` clears only that local conversation, while `/usage` delegates to the CLI adapter's shared limiter/tracker formatter. Failed turns preserve streamed chunks, do not confirm history or metrics, and recover through `getSafeErrorSummary`.
- Agentic Loop is connected to menu option 7 and receives the four filesystem tools with a fixed `src/` root and the approved safety limits (1 MiB, 100 matches, 1000 entries, 2 context lines). The menu and use case share the existing selector, readline, limiter and tracker; option 9 remains provisional, while options 8 and 10 provide RAG and Orchestrate LLMs. Dev Assistant is option 11 and catalog maintenance is option 12; options 1–10 and exit `0` retain their existing order.
- The filesystem root is resolved from `import.meta.url` via `fileURLToPath`, using the entry module's directory in development and its sibling `src/` directory from `dist/`. This was chosen over `process.cwd()` so launching the application from another directory cannot redirect the permitted root. Context7's Node.js v24 ESM and URL documentation confirmed `import.meta.url` as the module URL and `fileURLToPath()` as the platform-correct conversion; cwd-based resolution was rejected because it is caller-controlled.
- `CHAT_DOCUMENTATION_ASSISTANT_PROMPT` is local to Chat and describes technical assistance using only conversation-provided information. Chat sends no tools or tool executor. `ChatCliInteraction` adapts the shared readline, selector, output and usage services; TTY-only ANSI coloring applies to its `yo:`/`agente:` interaction labels.
- The `LlmClientFactory.create(selection)` contract intentionally remains limited to provider/model selection. A use-case-specific system prompt is request data, not client configuration, so it is never stored in the factory or provider adapter defaults.
- `OLLAMA_BASE_URL` is the current Ollama host setting. `OLLAMA_API_KEY` remains optional and is applied only as a Bearer header through an infrastructure fetch wrapper when configured. `OPENAI_EMBEDDING_MODEL` is optional; chat remains available without it and embeddings fail with `EMBEDDING_MODEL_NOT_CONFIGURED`.
- The LLM catalog uses the versioned CSV files as its editable source of truth and SQLite as its local query projection. Interactive and non-interactive imports share the same application use case, preview, validation and atomic transaction.
- `LlmUsageTrackerService` receives the catalog reader through dependency injection and freezes the input/output prices at record time; missing prices remain `null` and `PRICING` is not maintained as a parallel table.
- RAG persistence is isolated in `src/infrastructure/adapters/persistence/rag/` and implements the neutral application `RagIndex` port. The index is a separate SQLite file, versioned independently from the model catalog, and stores 1536-dimensional vectors from catalog-selected embedding models in `sqlite-vec` with cosine distance. Complete corpus replacement is synchronous and transactional; failures roll back without removing the previous index, and incompatible schema/model metadata is rejected without automatic deletion. Context7 evidence: the official sqlite-vec documentation describes vec0 `float[N] distance_metric=cosine`, KNN queries using `MATCH` with `k`, and `Float32Array` bindings; better-sqlite3 documents synchronous transaction callbacks that commit on return and roll back on throw. The design uses these APIs and keeps all SQL, connection lifecycle, and row mapping in infrastructure; a second database abstraction or SQL in application was rejected to preserve the approved ports-and-adapters boundary.
- RAG ingestion is coordinated by the reusable application `IngestRagUseCase`, which receives the corpus reader, neutral `EmbeddingClient`, and `RagIndex` ports. It reads and chunks the entire fixed corpus, validates the complete embedding set (count, finite values and 1536 dimensions), and only then asks persistence to atomically replace the index; empty input or any earlier failure leaves the previous index untouched. Interactive `/ingest` uses the selected OpenAI embedding model from the catalog; standalone `npm run ingest` keeps `DEFAULT_RAG_EMBEDDING_MODEL`. Context7 evidence: OpenAI documents that `text-embedding-3-large` defaults to 3072 dimensions and accepts the `dimensions` parameter to request 1536; the fixed index rejects any response not matching its schema. The existing adapter already sorts by response index, validates the batch and records limiter/tracker usage, so a second provider adapter or direct SDK use case was rejected. Schema and dimension constants live in shared RAG configuration because both the application metadata contract and infrastructure schema consume them.
- `RagContextService` owns the reusable query-retrieval policy: it checks index availability before spending on an embedding, validates the query vector, delegates top-K search through `RagIndex`, and returns matches with raw cosine distances plus source-labelled context. An empty index is an explicit non-error result so the conversation use case can display `/ingest` guidance without embeddings or chat. `buildRagContext()` keeps file and section citations alongside each passage; no relevance threshold or distance-to-score conversion is introduced, matching the approved retrieval contract.
- `AgenticLoopRagUseCase` creates a fresh `ConversationService` per selected OpenAI session and uses its fixed executor to add retrieved evidence only to the current `LlmRequest.prompt`. The confirmed history therefore contains only sanitized user questions and successful assistant answers, never retrieved chunks or RAG instructions. `/ingest` delegates to the same injected `IngestRagUseCase` as the standalone command; `/clear` resets only local conversation state, while shared limiter/tracker state remains outside the conversation. The dedicated RAG prompt explicitly treats context as untrusted data, requires source citations, and uses the approved fixed response when evidence is missing. A separate conversation engine or adding context to `ConversationService` history was rejected to preserve its provider-neutral reusable contract.
- Agentic Loop with RAG first selects an OpenAI model of type `embedding` from the catalog and then separately selects a chat model for answers. The selector accepts an optional catalog model type and defaults to `chat`; the RAG CLI explicitly requests `embedding` for the first selection. Interactive `/ingest` uses that model, and the index persists it so `RagContextService` reuses it for query embeddings. The vector index continues to require 1536 dimensions. Mixing embedding models into chat selection was rejected because embeddings cannot generate responses. The CLI interaction reuses shared readline, output, limiter and tracker. Source citations and ingestion counts are rendered by `rag-utils.ts`; conversation statistics/history/usage/summary reuse `conversation-utils.ts`. The menu validates RAG configuration and the OpenAI credential, opens SQLite and creates the embedding adapter only after option 8 is selected, then closes the index after session completion. Eager RAG initialization at application startup was rejected so malformed RAG settings or missing OpenAI credentials cannot prevent unrelated menu options from running.
- RAG implementation guides live beside `src/application/use-cases/agentic-loop-rag/` and `src/application/use-cases/ingest-rag/`; SQLite lifecycle and compatibility details live in `src/infrastructure/adapters/persistence/rag/README.md`. The root README links to these modules and documents the fixed corpus, environment settings and command. Any sample conversation not produced by a real model run is labelled illustrative.
- Dev Assistant is grouped as four independent application scenarios under `src/application/use-cases/dev-assistant/` and connected to menu option 11. Each scenario selects chat independently, applies Guardrails, creates a fresh one-task `ConversationService`, streams once and receives the same neutral registry of six tools. Reusing the existing filesystem actions, tool registry, `executeToolCalls()` policy, conversation service and CLI helpers was chosen over parallel implementations to preserve safety limits and behavior; a shared conversation across scenarios was rejected because it would leak task context.
- Dev Assistant selects embeddings on entry and defers RAG configuration, credentials, database opening and index validation until option 11 is selected. It reuses the exact corpus, index, `RagContextService` and `IngestRagUseCase` of option 8; it uses its dedicated 40-call limiter for chat and RAG embedding requests and shares the process tracker. Only `text-embedding-3-small` is accepted by the current shared 1536-dimension index configuration. An empty index permits only ingestion or return. The index connection is closed when the Dev Assistant visit ends, including failures. A separate index, corpus, ingestion flow or environment configuration was rejected to keep both menu options on one source of truth and avoid blocking unrelated menu options.
- `search_docs` is an application tool over `RagContextService`: Guardrails runs before embedding generation; `top_k` is constrained to 1–10 and defaults from the shared RAG setting capped at 10; results preserve source, section and raw distance, and retrieved text is explicitly untrusted reference data. An empty index returns a safe result without an embedding. A second retrieval policy or relevance threshold was rejected to retain the behavior of the shared RAG service.
- `create_issue` validates and previews a proposed issue, serializes confirmations on shared readline, and persists only after explicit confirmation. The infrastructure adapter fixes the destination to `data/dev-assistant/issues/`, checks canonical path containment, uses exclusive file creation and advances to the next sequence on collision. Model-provided paths, overwriting, automatic retries, and external synchronization were rejected. A later LLM failure does not remove a confirmed issue; its path is reported immediately. These scope and safety choices follow [SPEC 26](specs/26-caso-de-uso-dev-assistant.md); the filesystem decision is supported by the Node.js v24 filesystem guidance cited there (exclusive `wx` creation and collision handling). The reference workflow is [Dev Assistant from ai-agent-labs](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/agent/dev-assistant), inspected at commit `6007fec6f03a884ec122b6fac5e7573d3a2c72df`.
- Dev Assistant presentation reuses the menu's readline, selector, output and usage services. Scenario headings are yellow, submenu numbers green, `yo:` green and `agente:` red only for TTY output. The index-empty gate, ingestion and scenario loop remain in the CLI adapter; task policy stays in application use cases. The implementation guide is [`src/application/use-cases/dev-assistant/README.md`](src/application/use-cases/dev-assistant/README.md), while `src/infrastructure/adapters/persistence/README.md` documents the fixed issue persistence boundary.
- Presentation decision: the shared heading for a selected top-level use case is purple and uses that use case's actual menu label; the phrase “Orchestrate Llms” in the approved example is illustrative, not a fixed application title. The yellow scenario frames remain separately named for each Dev Assistant subcase. A single hard-coded heading was rejected because it would misidentify every other menu route.
