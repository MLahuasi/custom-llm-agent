# Architecture

## Purpose and scope

This private Node.js ESM console application is written in TypeScript and follows
Hexagonal Architecture and Domain-Driven Design (DDD). Every new agent, RAG,
Function Calling, or tools example must be an application use case.

The root [README](README.md) is the user entry point. Module responsibilities and
their current implementation details live beside the code:

- [`src/README.md`](src/README.md): source tree and layer index.
- [`src/domain/README.md`](src/domain/README.md): domain scope.
- [`src/application/README.md`](src/application/README.md): use cases, ports, and
  services.
- [`src/infrastructure/README.md`](src/infrastructure/README.md): adapters and
  external resources.
- [`src/presentation/README.md`](src/presentation/README.md): CLI presentation.
- [`src/shared/README.md`](src/shared/README.md): configuration and shared
  concerns.

## Global boundaries

Dependencies point inward. Presentation invokes application use cases;
application depends on domain rules and neutral ports; infrastructure implements
application ports. The domain must not depend on infrastructure or presentation.
Shared code contains cross-cutting technical concerns and must not become a
shortcut for feature-specific business logic.

```mermaid
flowchart TB
    User[Persona usuaria] --> CLI[Presentación CLI]
    CLI --> Menu[Menú y item explícito]
    Menu --> UC[Casos de uso de aplicación]
    UC --> Services[Servicios de aplicación<br/>Guardrails, conversación, tools, RAG]
    UC --> Domain[Dominio<br/>reglas y modelo]
    UC --> Ports[Puertos neutrales<br/>LLM, embeddings, persistencia, interacción]
    Composition[Composición en main.ts] --> Menu
    Composition --> Factory[Fábricas y registros explícitos]
    Scripts[Scripts operativos] --> UC
    Factory --> Adapters[Adaptadores de infraestructura]
    Adapters --> Ports
    Adapters --> Providers[Proveedores LLM / embeddings]
    Adapters --> Persistence[SQLite, filesystem y servicios externos]
    CatalogSource[CSV versionado del catálogo] --> Persistence
    Corpus[Corpus Markdown RAG fijo] --> Adapters
    Services --> Ports
    Shared[Shared<br/>configuración, errores y utilidades] -.-> CLI
    Shared -.-> UC
    Shared -.-> Adapters
```

Provider SDK types, database details, filesystem access, and terminal formatting
must remain in their owning infrastructure or presentation modules. Application
contracts remain provider-neutral. See the [application ports](src/application/ports/README.md)
and [infrastructure adapters](src/infrastructure/adapters/README.md) guides.

At runtime, an LLM tool call follows a separate interaction flow: the provider
client maps it to the neutral contract, the application execution policy checks
limits and dispatches only to the injected registry, and the result returns to
the model. The LLM does not execute local code itself. See the complete
[LLM-facing tools flow](src/infrastructure/adapters/tools/README.md).

## Runtime and module conventions

- Require Node.js `>=22.12.0`; recommend Node.js 24 LTS for development.
- Use npm and preserve `package-lock.json`.
- Keep the package private and ESM; use NodeNext-compatible relative imports with
  `.js` extensions.
- Keep an explicit `index.ts` barrel in every directory under `src/`.
- Use named exports; do not use `export *`.
- Import across layers through the destination layer root barrel and across
  modules through the destination module barrel. Direct imports are allowed within
  one module to avoid cycles.
- Do not introduce aliases or `package.json#imports` for this convention.

## Configuration, secrets, and errors

`src/shared/config/environment.ts` is the only production reader for environment
configuration. Entrypoints explicitly load `.env` from the stable project root
without overriding process-provided values. Keep `.env` and real credentials out
of Git; document names and safe defaults in `.env.template`. Validate provider
credentials and feature-specific configuration only when the relevant operation
is selected. See [shared configuration](src/shared/config/README.md) and the
[configuration table in the root README](README.md).

`src/shared/errors/` is the only production location for `AppError` construction,
stable codes, factories, normalization, and safe summaries. Use its explicit
barrel. Never expose secrets, arbitrary provider messages, payloads, or internal
contexts in normal presentation. Keep operational catches local when needed for
cleanup, rollback, recovery, or partial streaming. `APP_ENV=dev` opts into
process-console diagnostics; safe user-facing summaries remain in effect.
Detailed rules are in [centralized errors](src/shared/errors/README.md).

## Technical decision protocol

For relevant architecture, library, SDK, API, CLI, configuration, integration, or
best-practice decisions:

1. Consult Context7 for current documentation before deciding.
2. Treat the result as evidence, not an automatic decision.
3. Consult official provider documentation when Context7 is incomplete or the
   decision concerns provider-specific behavior.
4. Compare alternatives, benefits, risks, and a recommendation.
5. Obtain explicit stakeholder agreement before implementation.
6. Record the decision, rejected alternatives, evidence, and rationale here.
7. If Context7 is unavailable, record that limitation, consult official
   documentation, and still obtain explicit agreement.

Stop and ask when a significant decision is unresolved. Do not silently impose an
architecture, dependency, provider behavior, or configuration convention.

## Recorded decisions

- **Hexagonal Architecture and DDD:** keep use cases independent of delivery and
  provider mechanisms. A local module guide is the source for implementation
  detail; changing dependency direction requires an explicit decision.
- **Provider-neutral LLM boundary:** keep SDK construction and mappings in
  infrastructure adapters, with provider-specific behavior documented in
  [`src/infrastructure/adapters/llm/README.md`](src/infrastructure/adapters/llm/README.md).
  Separate adapters were preferred over SDK types crossing into application or
  domain.
- **Explicit use-case and CLI composition:** give each feature an application
  use case and compose each menu item explicitly. Keep the shared readline and
  common menu behavior in `menu.ts`; an implicit handler registry was rejected
  because it obscures ordering, dependencies, and close behavior. Details:
  [use cases](src/application/use-cases/README.md) and
  [CLI items](src/presentation/cli/items/README.md).
- **Remove the unimplemented Agentic Loop placeholder:** omit the provisional
  option rather than keeping a menu entry with no use case; its intended
  development-assistant capabilities are covered by Dev Assistant and the
  implemented conversational cases. Renumber Orchestrate LLMs to option 9,
  Dev Assistant to 10, and catalog maintenance to 11. Keeping a nonfunctional
  placeholder was rejected because it suggested an available capability that
  users could not run. This was explicitly requested by the project stakeholder.
- **LLM-facing tools:** distinguish model-registered tools from internal
  capabilities; keep the generic executor in application and filesystem
  implementations in infrastructure. Compose exactly four read-only filesystem
  tools for Agentic Loop and those four plus `search_docs` and `create_issue` for
  Dev Assistant. Explicit per-consumer catalogs were preferred over discovery or
  one implicit global registry. See
  [`src/infrastructure/adapters/tools/README.md`](src/infrastructure/adapters/tools/README.md).
- **Filesystem containment:** require an injected root and positive limits,
  canonicalize paths, reject traversal and external symlinks, and exclude hidden
  and generated directories. Agentic Loop is confined to this application's
  `src/` root rather than `process.cwd()`, because the working directory is
  caller-controlled. See the
  [filesystem adapter guide](src/infrastructure/adapters/filesystem/README.md).
- **RAG isolation and atomic replacement:** keep the fixed corpus and RAG index
  separate from the LLM catalog, keep SQL and connections in infrastructure, and
  complete all provider calls and validation before atomic index replacement.
  Empty or failed ingestion preserves the previous index; incompatible metadata
  is rejected rather than automatically deleted. Retrieved content is untrusted
  and belongs only to the current request, not confirmed conversation history.
  Details: [RAG use cases](src/application/use-cases/agentic-loop-rag/README.md),
  [ingestion](src/application/use-cases/ingest-rag/README.md), and
  [RAG persistence](src/infrastructure/adapters/persistence/rag/README.md).
- **Versioned LLM catalog:** keep the CSV under `data/` as source of truth and
  SQLite as a local projection. Validate a complete snapshot before a single
  transaction; deactivate omitted models rather than physically deleting them.
  See [catalog persistence](src/infrastructure/adapters/persistence/README.md)
  and [catalog CLI](src/presentation/cli/items/README.md).
- **Shared in-memory policies:** inject Guardrails, LLM usage limiting, and
  tracking rather than creating hidden singletons. Keep Guardrails separate from
  LLM request limits; preserve unknown prices as `null`. See
  [security services](src/application/services/security/README.md) and
  [LLM services](src/application/services/README.md).

## Normative guidance

`AGENTS.md` contains the complete operational rules for implementation, module
barrels, secrets, Guardrails, RAG, tools, CLI behavior, comments, and scope
discipline. Read it together with the relevant local module guide before changing
code. It is intentionally more specific than this architecture summary.
