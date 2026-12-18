# Custom LLM Agent

Aplicación de consola construida con Node.js y TypeScript para estudiar la creación de agentes personalizados con diferentes proveedores LLM.

## Estado actual

Este proyecto contiene el bootstrap técnico, el contrato LLM neutral y adaptadores
para Anthropic, Gemini, Groq, Ollama y OpenAI. También contiene servicios neutrales
de Guardrails, consumo LLM, conversaciones en memoria y RAG sobre documentación
local. El menú ofrece las opciones funcionales de Chat, Agentic Loop con tools,
Agentic Loop with RAG, Simple Call, System Prompt, Streaming Response, Read File,
Orchestrate LLMs y Dev Assistant, además de la opción provisional Agentic Loop y
mantenimiento del catálogo LLM (opción 12).

RAG usa un corpus Markdown fijo, modelos de embeddings OpenAI del catálogo y un
índice local SQLite/`sqlite-vec`; el modelo de chat se selecciona por separado entre
los proveedores configurados. `npm run ingest` usa
`DEFAULT_RAG_EMBEDDING_MODEL` (`text-embedding-3-small`). La configuración y la
conexión RAG se inicializan solo al seleccionar las opciones 8 u 11, o ejecutar
`npm run ingest`; las demás opciones no requieren configuración RAG. Chat y RAG
reutilizan `ConversationService` sin configurar tools.

Dev Assistant agrupa cuatro escenarios independientes, reutiliza las cuatro tools
de lectura limitadas a `src/` y añade búsqueda sobre el índice RAG compartido y
creación confirmada de issues locales en `data/dev-assistant/issues/`. Consulta la
[guía de Dev Assistant](src/application/use-cases/dev-assistant/README.md).

### Tools: registro reutilizable de custom tools

La aplicación incluye un registro neutral y tipado para custom tools en
`src/application/services/tools/`. El registro expone definiciones
`LlmToolDefinition` y un executor compatible con la política común de
`llm/execution`; no contiene acceso al sistema de archivos ni tipos de SDK.

La composición de infraestructura en
`src/infrastructure/adapters/tools/filesystem/` proporciona exactamente cuatro
tools read-only, conectadas únicamente a la opción 7 Agentic Loop:

- `list_files(path?, extension?)` — lista archivos visibles con filtro opcional.
- `find_file(file_name, path?)` — busca un nombre exacto.
- `read_file(file_path)` — lee un archivo UTF-8 dentro de la raíz configurada.
- `search_file_content(searchText, path?)` — busca texto con línea y contexto limitado.

La composición recibe `projectRoot`, `maxFileSize`, `maxSearchResults`,
`maxFileResults` y `contextLines`. Todas las rutas se resuelven con `realpath`,
se rechazan los escapes mediante `..` o symlinks externos y se excluyen entradas
ocultas, `node_modules`, `dist`, `build` y `coverage`. Los resultados son strings
JSON seguros; no se implementan tools de escritura, comandos, red o base de datos.
Agentic Loop limita la raíz al directorio `src/` de esta aplicación, resuelto desde
el módulo ESM de entrada y no desde `process.cwd()`. Usa un máximo de 1 MiB por
archivo, 100 coincidencias, 1000 entradas y 2 líneas de contexto. Chat no recibe
tools.
`createFileSystemToolRegistry(options)` compone las cuatro factories con una
misma instancia de `FileSystemToolActions` y las registra mediante
`CustomToolRegistryService`.

#### Diagrama de composición y ejecución

El registro pertenece a la capa de aplicación. Las definiciones y factories de
filesystem se componen en infraestructura, mientras que las llamadas múltiples
reutilizan la política neutral existente:

```mermaid
flowchart LR
    subgraph Application["Aplicación: contratos y política neutral"]
        Definition["LlmToolDefinition"]
        Call["LlmToolCall"]
        Registry["CustomToolRegistryService"]
        Executor["RegistryToolExecutor<br/>(LlmToolExecutor)"]
        Policy["executeToolCalls()"]
        Registered["CustomTool<br/>definition + execute()"]
    end

    subgraph Infrastructure["Infraestructura: acciones filesystem"]
        Composer["createFileSystemToolRegistry(options)"]
        Actions["FileSystemToolActions<br/>root + límites"]
        ListFactory["createListFilesTool()"]
        FindFactory["createFindFileTool()"]
        ReadFactory["createReadFileTool()"]
        SearchFactory["createSearchFileContentTool()"]
    end

    Agent["Agentic Loop"] -->|tools| Definition
    LLM -->|tool calls| Call
    Definition --> Registry
    Composer -->|crea una instancia| Actions
    Composer -->|compone| ListFactory
    Composer -->|compone| FindFactory
    Composer -->|compone| ReadFactory
    Composer -->|compone| SearchFactory
    Composer -->|entrega tools| Registry
    Actions --> ListFactory
    Actions --> FindFactory
    Actions --> ReadFactory
    Actions --> SearchFactory
    ListFactory --> Registered
    FindFactory --> Registered
    ReadFactory --> Registered
    SearchFactory --> Registered
    Registered --> Registry
    Registry -->|definitions congeladas| Definition
    Registry --> Executor
    Executor -->|handler por nombre| Registered
    Executor -->|una llamada| Actions
    Call --> Policy
    Registry -->|executor + definitions| Policy
    Policy -->|resultados seguros en orden original| LLM
```

`CustomToolRegistryService` valida nombres únicos y congela las definiciones.
`createFileSystemToolRegistry(options)` es el punto de composición: comparte una
instancia de `FileSystemToolActions` entre las cuatro factories y construye el
registro neutral. `RegistryToolExecutor` delega una llamada al handler registrado; la política
`executeToolCalls()` conserva la validación común, deduplicación, paralelismo y
serialización segura.

## Requisitos

- Node.js `>=22.12.0`.
- npm.

Node.js 24 LTS es la versión recomendada para mantener compatibilidad documentada con las dependencias actuales.

## Instalación

```bash
npm install
```

Copia `.env.template` a `.env` y completa únicamente las credenciales que necesites. El archivo `.env` está ignorado por Git.

## Comandos

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta `src/main.ts` con `tsx`. |
| `npm run build` | Compila TypeScript en `dist/`. |
| `npm run start` | Ejecuta `dist/main.js` con Node.js. |
| `npm run catalog:import -- <ruta>` | Valida, previsualiza y aplica un snapshot CSV del catálogo LLM. |
| `npm run ingest` | Reconstruye el índice RAG desde el corpus Markdown fijo. |
| `npm run typecheck` | Valida los tipos sin generar archivos. |
| `npm test` | Ejecuta las pruebas Vitest una vez. |
| `npm run test:watch` | Ejecuta Vitest en modo observación. |

## Variables de entorno

`.env` y `.env.template` contienen estas variables:

- `ANTHROPIC_API_KEY`
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `OPENAI_EMBEDDING_MODEL`: valor predeterminado de embeddings para `npm run ingest` (`text-embedding-3-small`); la sesión interactiva selecciona entre los modelos OpenAI de tipo `embedding` activos en el catálogo.
- `GROQ_API_KEY`
- `OLLAMA_BASE_URL`
- `OLLAMA_API_KEY`
- `CONTEXT7_API_KEY`
- `LLM_MAX_ITERATIONS`: máximo de iteraciones de proveedor en un bucle de tools; por defecto `8`.
- `LLM_MAX_TOOL_CALLS`: máximo total de llamadas a tools por operación; por defecto `32`.
- `GUARDRAIL_MAX_INPUT_LENGTH`: longitud máxima de entrada inspeccionada por
  Guardrails, en caracteres; valor predeterminado compartido `8000`.
- `GUARDRAIL_MAX_REQUESTS`: máximo de entradas seguras aceptadas por la ventana de guardrails; por defecto `20`.
- `GUARDRAIL_WINDOW_MS`: duración de la ventana de rate limit de guardrails, en milisegundos; por defecto `600000`.
- `LLM_MAX_REQUESTS`: máximo de requests LLM en la ventana de consumo en memoria; por defecto `20`.
- `LLM_USAGE_WINDOW_MS`: duración de la ventana de consumo LLM, en milisegundos; por defecto `600000`.
- `LLM_CATALOG_DB_PATH`: ruta de SQLite del catálogo; por defecto `data/llm-catalog.sqlite`.
- `RAG_DB_PATH`: ruta del índice RAG; por defecto `data/rag/rag-vectors.sqlite`.
- `RAG_TOP_K`: máximo de fragmentos recuperados por pregunta; por defecto `5`.
- `RAG_SEPARATOR`: separador Markdown de secciones; único valor admitido `##`.
- `RAG_EXTENSION`: extensión del corpus; único valor admitido `.md`.
- `RAG_TARGET_CHUNK_SIZE`: tamaño objetivo de fragmento en caracteres; por defecto `2000`.
- `RAG_CHUNK_SIZE_TOLERANCE`: tolerancia fraccionaria de chunking; por defecto `0.1`.

`src/shared/config/environment.ts` es el punto central de lectura de la
configuración. Expone los grupos tipados `envs.app`, `envs.providers`,
`envs.llm.execution`, `envs.llm.usage`, `envs.guardrails`,
`envs.database.catalog`, `envs.database.rag` y `envs.rag`. La carga de `.env`
se realiza explícitamente desde la raíz del proyecto; las credenciales de
proveedor y la configuración RAG se validan solo cuando se usan. No compartas
ni confirmes `.env`: parte de `.env.template` y completa allí tus valores
locales.

## Manejo centralizado de errores

`src/shared/errors/` centraliza `AppError`, los códigos estables, las funciones
de creación por responsabilidad, la normalización de fallos de proveedor y los
resúmenes seguros para presentación. Consulta
[`src/shared/errors/README.md`](src/shared/errors/README.md) para las reglas y el
catálogo de familias.

Los errores técnicos se presentan mediante mensajes seguros y códigos estables;
no se muestran mensajes arbitrarios, credenciales, prompts ni detalles internos.
`handleError` registra nombre y código para `AppError`, y conserva en `cause` el
valor original de errores no normalizados para diagnóstico en consola. Las
capturas operativas permanecen junto a la operación para permitir recuperación,
limpieza, rollback y conservación de streaming parcial.

## Ingesta y conversaciones RAG

El corpus versionado está en `data/rag/sample_docs/`; solo se procesan los archivos
Markdown del nivel superior. Ejecuta `npm run ingest` antes de usar la opción 8 o
invoca `/ingest` durante la sesión. Ambos comandos llaman al mismo caso de uso,
generan embeddings a través del adaptador OpenAI existente y reemplazan el índice
completo mediante una transacción SQLite. La ruta del corpus y las rutas relativas
de configuración se resuelven desde la raíz del proyecto, no desde `process.cwd()`.

Una ingesta vacía o fallida conserva el índice previo. Los índices incompatibles se
rechazan sin borrado automático; la base vectorial no se versiona. Los modelos de
embeddings se seleccionan del catálogo y el elegido se guarda en el índice; sus
vectores deben tener 1536 dimensiones y usan distancia coseno. No se aplica un
umbral adicional ni se convierte distancia a score. Las llamadas OpenAI pueden
generar costos; el CLI y la sesión interactiva consumen el limiter compartido, y la
opción 8 también registra embeddings en el tracker global.

La conversación RAG valida cada pregunta con Guardrails, comprueba que haya índice
antes de pedir embeddings, presenta citas de fuente/sección y transmite la respuesta
en streaming. El historial contiene preguntas sanitizadas y respuestas completadas,
no fragmentos recuperados. `/usage` incluye embeddings; `/clear` solo reinicia
historial y estadísticas locales.

Documentación detallada:

- [Caso Agentic Loop with RAG](src/application/use-cases/agentic-loop-rag/README.md)
- [Caso de ingesta RAG](src/application/use-cases/ingest-rag/README.md)
- [Persistencia SQLite RAG](src/infrastructure/adapters/persistence/rag/README.md)
- [Lectura segura del corpus](src/infrastructure/adapters/README.md)

## Catálogo de modelos y precios

El catálogo versionado vive en `data/llm-model-catalog.csv` y su plantilla en
`data/llm-model-catalog.template.csv`. La cabecera es:

```text
provider,model,type,input_price_per_million,output_price_per_million,tool_calling
```

`type` solo admite `chat` o `embedding`. Los precios son dólares por millón de
tokens, deben ser decimales no negativos y pueden quedar vacíos; un precio vacío
se conserva como `null`. `tool_calling` admite `yes` o `no` e identifica si el
modelo declara soporte para llamadas a herramientas en laboratorios posteriores.
No se permiten duplicados por proveedor, modelo y tipo.

SQLite se guarda en `data/llm-catalog.sqlite` o en la ruta configurada mediante
`LLM_CATALOG_DB_PATH`. El archivo no se versiona. Una base nueva crea el esquema y
carga el seed CSV una sola vez; los modelos ausentes en una importación se marcan
inactivos sin borrarse físicamente.

La opción `11. Mantenimiento: catálogo LLM` permite editar la ruta, revisar altas,
cambios y desactivaciones, y confirmar o cancelar. El comando no interactivo usa
el mismo flujo:

```bash
npm run catalog:import -- data/llm-model-catalog.csv
```

La validación ocurre antes de escribir. La aplicación se realiza en una única
transacción SQLite; cualquier error de parsing, columnas, tipo, precio o duplicado
produce rollback completo. El tracker consulta este catálogo y congela los precios
en cada consumo, por lo que una importación posterior no cambia costos históricos.

`LLM_MAX_ITERATIONS` y `LLM_MAX_TOOL_CALLS` se leen mediante
`envs.llm.execution` en `src/shared/config/environment.ts`, por lo que los mismos
límites se reutilizan en todos los adaptadores LLM. Si no se configuran, se aplican
los valores por defecto documentados arriba. Deben ser enteros positivos.

Los servicios `GuardrailsService`, `LlmUsageLimiterService` y
`LlmUsageTrackerService` se configuran y componen explícitamente por la capa de
aplicación. Guardrails es la capa básica de protección de entrada para todos los
casos de uso que procesen prompts: cada uno debe recibir el servicio por
inyección y validar antes de continuar. Su detección es heurística y no sustituye
una política de seguridad completa. Los estados son únicamente en memoria y se
pierden al finalizar el proceso. El limiter de uso LLM controla llamadas dentro
de una ventana temporal; el rate limit de guardrails controla entradas seguras y
son políticas separadas.

La configuración de OpenCode usa `CONTEXT7_API_KEY` desde el entorno del proceso. OpenCode no debe asumir que carga automáticamente el `.env` de esta aplicación.

## Menú CLI

`src/main.ts` carga el entorno y compone una instancia por ejecución de
`GuardrailsService`, `GuardrailsUseCase`, el limiter LLM compartido, el limiter
específico de Dev Assistant y `LlmUsageTrackerService`. También compone `LlmSelectorService`,
`LlmClientFactory`, `ChatUseCase`, `SimpleCallUseCase`, `SystemPromptUseCase`,
`StreamingResponseUseCase`, `ReadFileUseCase` y `AgenticLoopUseCase`; la fábrica
recibe el limiter y tracker compartidos. La composición de Agentic Loop with RAG
y Dev Assistant es diferida hasta seleccionar las opciones 8 u 11, momento en que
valida su configuración, crea el índice y el cliente de embeddings y los cierra al
terminar. Dev Assistant tiene un presupuesto de 40 llamadas LLM en la ventana
compartida y no consume el límite de los demás casos; el tracker de métricas sigue
siendo común. Los casos de uso reciben Guardrails y la fábrica por inyección y se entregan al menú CLI. Read
File recibe además el lector fijo del archivo y su límite de entrada propio de
`16000` caracteres. Los ejemplos usan los servicios de uso LLM compartidos de la
sesión; las demostraciones manuales de Guardrails crean servicios aislados.
Agentic Loop with tools recibe el registro filesystem con la raíz absoluta `src/`
y los límites documentados abajo. Dev Assistant comparte el runtime RAG con la
opción 8.

El menú muestra estas opciones en este orden:

1. `Security - Guardrails`
2. `Simple Call` — selecciona proveedor/modelo, valida la pregunta con Guardrails,
   ejecuta una llamada neutral y muestra respuesta y métricas.
3. `System Prompt` — revisa código fijo con `CODE_REVIEWER_PROMPT` mediante una
   única llamada con `systemPrompt` y muestra respuesta y métricas.
4. `Streaming Response` — valida la entrega incremental de una única respuesta,
   mostrando cada chunk en tiempo real y las métricas al finalizar.
5. `Read file and call LLM` — revisa el archivo fijo C# completo, numerado en
   pantalla y transmitido al modelo sin numeración.
6. `Chat` — conversación técnica en memoria con selección fija por sesión,
    respuestas en streaming y comandos.
7. `Agentic Loop with tools` — conversación técnica con tools de solo lectura
   restringidas a `src/`; sus rutas son relativas a esa raíz.
8. `Agentic Loop with RAG`
9. `Agentic Loop`
10. `Orchestrate Llms` — compara modelos, evalúa automáticamente las respuestas
    de Bilbo y enruta preguntas a modelos especializados según su categoría.
11. `Dev Assistant` — reúne cuatro escenarios independientes con tools de lectura,
    búsqueda documental y creación confirmada de issues locales.
12. `Mantenimiento: catálogo LLM`

El submenú de Guardrails ofrece `Ejemplos`, `Validar Prompt` y `Volver`. Simple
Call solicita la selección y la pregunta mediante una única sesión de readline;
las preguntas vacías se reintentan y los prompts se muestran únicamente mediante
vistas abreviadas.
Muestra alertas seguras ante rechazos o errores recuperables sin cerrar el menú.

### Casos de uso de consola

Cada opción muestra su cabecera, propósito y, cuando corresponde, selector o
submenú antes de solicitar datos. Las respuestas de los modelos son ejemplos
observados y pueden variar según proveedor y modelo.

| Opción | Qué muestra / hace |
| --- | --- |
| `1. Security - Guardrails` | Submenú de ejemplos y validación de prompts; sanitiza entradas, detecta patrones heurísticos de inyección y aplica rate limit. [Ver ejemplo completo](src/application/use-cases/security/README.md). |
| `2. Simple Call` | Selecciona proveedor/modelo, solicita una pregunta libre, presenta una respuesta única y métricas. [Ver ejemplo completo](src/application/use-cases/simple-call/README.md). |
| `3. System Prompt` | Selecciona proveedor/modelo y revisa código fijo mediante un system prompt especializado. [Ver ejemplo completo](src/application/use-cases/system-prompt/README.md). |
| `4. Streaming Response` | Selecciona proveedor/modelo, solicita una pregunta técnica y transmite la respuesta por chunks. [Ver ejemplo completo](src/application/use-cases/streaming-response/README.md). |
| `5. Read file and call LLM` | Muestra en verde la instrucción de análisis, imprime el archivo completo numerado y transmite `agente:` en rojo; usa hasta 4096 tokens de salida para este caso. [Ver ejemplo completo](src/application/use-cases/read-file/README.md). |
| `6. Chat` | Conversación técnica en memoria con selección fija por sesión y comandos `/clear`, `/stats`, `/usage` y `/exit`. [Ver ejemplo completo](src/application/use-cases/chat/README.md). |
| `7. Agentic Loop with tools` | Agente en streaming con `/clear`, `/stats`, `/tools`, `/usage`, `/history`, `/exit` y `/salida`; las cuatro tools read-only solo acceden a `src/`. [Ver ejemplo completo](src/application/use-cases/agentic-loop/README.md). |
| `8. Agentic Loop with RAG` | Selecciona un modelo OpenAI de embeddings para `/ingest`, luego un modelo de chat de cualquier proveedor configurado, y consulta documentación local con citas. [Ver ejemplo completo](src/application/use-cases/agentic-loop-rag/README.md). |
| `10. Orchestrate Llms` | Submenú con tres flujos: compara de 2 a 5 competidores y los ordena con un juez; conversa con Bilbo, evalúa sus respuestas y permite una corrección; o enruta cada pregunta a un modelo `general`, `code` o `reasoning`. Evaluación y selección dinámica admiten `/usage`, `/exit` y `/salida`. [Ver descripción y ejemplos completos](src/application/use-cases/orchestrate-llms/README.md). |
| `11. Dev Assistant` | Selecciona embeddings al entrar y permite explorar código, buscar documentación, combinar tools y proponer issues locales con confirmación. Reutiliza el índice e ingesta RAG de la opción 8 y tiene un presupuesto aislado de 40 llamadas LLM por ventana. [Ver guía completa y ejemplos por escenario](src/application/use-cases/dev-assistant/README.md). |

### Ejemplos de Dev Assistant

Cada escenario selecciona su propio modelo de chat. Las rutas de las tools de
archivos son relativas a `src/`: por ejemplo, usa
`shared/config/environment.ts`, no `src/shared/config/environment.ts`.

1. **Exploración de código:** “Busca `GUARDRAIL_MAX_INPUT_LENGTH` en
   `shared/config/environment.ts`. Indica cómo se valida, en 3 puntos.”
2. **Búsqueda en documentación:** “Busca `RAG_TOP_K` en la documentación. Devuelve
   su valor predeterminado y la fuente. Usa `top_k=1`.”
3. **Tarea multi-tool:** “Revisa el flujo de ingesta RAG en el código y la
   documentación. Señala un posible problema solo si encuentras evidencia.
   Resume en 3 puntos.”
4. **Registro de issues:** “Revisa cómo se valida `GUARDRAIL_MAX_INPUT_LENGTH`.
   Si detectas un problema concreto, propón un issue breve con título y descripción.
   No lo guardes sin mi confirmación.”

Las respuestas breves no garantizan un consumo bajo: también cuentan los tokens
de los archivos y documentos enviados como contexto y cada llamada física al
proveedor. En una ejecución observada, la tarea multi-tool consumió 115.026 tokens
de entrada; para reducir el uso, limita la consulta a archivos o fuentes concretos
y evita pedir revisiones amplias. Un issue solo se persiste si se confirma en el
prompt de confirmación de la CLI.

Consulta ejemplos completos y diagramas de flujo por escenario:

- [Exploración de código](src/application/use-cases/dev-assistant/examples/code-exploration.md)
- [Búsqueda en documentación](src/application/use-cases/dev-assistant/examples/documentation-search.md)
- [Tarea multi-tool](src/application/use-cases/dev-assistant/examples/multi-tool-task.md)
- [Registro de issues](src/application/use-cases/dev-assistant/examples/issue-recording.md)

Los casos LLM comparten selector, Guardrails y métricas de sesión. Chat, Read File
y Agentic Loop con tools o RAG transmiten respuestas en streaming; Simple Call y
System Prompt presentan una respuesta completa. Chat y Agentic Loop with tools
seleccionan el modelo una vez por sesión; RAG selecciona por separado un modelo de
embeddings y uno de chat. Los tres conservan solo
turnos completados y no imprimen métricas por turno; `/usage` muestra el consumo
global. Las cuatro tools de Agentic Loop (`list_files`, `find_file`,
`read_file` y `search_file_content`) son de solo lectura, usan rutas relativas a
`src/` y excluyen entradas ocultas, `node_modules`, `dist`, `build` y `coverage`.
Para detalles de arquitectura, consulta
[Casos de uso](src/application/use-cases/README.md).

## Contrato LLM y adaptadores

El contrato neutral está en `src/application/ports/llm/` e incluye clientes,
requests, respuestas, historial, uso y tools. No importa SDKs ni tipos de
infraestructura.

`LlmUsage` es el contrato único de uso normalizado e incluye `provider`, `model`,
`providerRequests`, `inputTokens` y `outputTokens`. `LlmRequest` también admite
`maxTokensTools` para separar el límite de respuestas directas del límite de cada
iteración que utilice tools.

La política compartida de `src/application/services/llm/execution/` valida límites,
ejecuta tools en paralelo conservando el orden, deduplica llamadas, serializa
resultados de forma segura y acumula requests y tokens sin depender de SDKs.

`LlmUsageTrackerService` consulta el catálogo SQLite y congela el precio al
registrar cada consumo. Cuando falta un precio, el costo correspondiente y el total
se devuelven como `null`; no se interpreta como costo cero.

### Servicio reutilizable de conversaciones

`ConversationService`, disponible desde `src/application/services/conversation/`,
coordina conversaciones en memoria sin acoplarse a proveedores ni a la CLI. Recibe
un executor neutral, fija el system prompt y los límites al construirse y conserva
solo los turnos que terminan correctamente.

La pregunta actual se envía mediante `LlmRequest.prompt`; el historial confirmado se
envía en `history` sin duplicarla. El servicio soporta tools y `onChunk` por turno,
rechaza configuraciones incompletas, evita envíos concurrentes y expone estadísticas
de turnos, requests físicos, tokens, tools y contexto estimado. Los mensajes de tools
internos no forman parte del historial público.

El estado es exclusivamente en memoria. `clear()` reinicia historial y estadísticas;
no existe persistencia, recorte automático de contexto ni cambio de modelo. Chat
consume este servicio desde un caso de uso independiente; la lógica de comandos no
se incorpora al módulo reusable.

`src/infrastructure/adapters/llm/anthropic/` implementa `AnthropicClient` con
`ask`, streaming, historial, ejecución iterativa de tools —incluido el ciclo
completo durante streaming— y métricas normalizadas.

`src/infrastructure/adapters/llm/gemini/` implementa `GeminiClient` con el mismo
contrato usando `@google/genai`, streaming, historial, ejecución iterativa de
function calls, preservación del `Content` del modelo, deduplicación y métricas
acumuladas.

`src/infrastructure/adapters/llm/groq/` implementa `GroqClient` con el mismo
contrato usando `groq-sdk`, Chat Completions, streaming, reconstrucción de tool
calls fragmentadas, `max_completion_tokens`, uso streaming desde `x_groq.usage`,
ejecución iterativa y métricas normalizadas.

`src/infrastructure/adapters/llm/ollama/` implementa `OllamaClient` con el mismo
contrato usando `ollama`, host configurable, chat, streaming, reconstrucción de
tool calls, ejecución iterativa y métricas basadas en `prompt_eval_count` y
`eval_count`. Conserva `think`, `keep_alive`, opciones de generación, system
prompt y mensajes de resultados de tools.

`src/infrastructure/adapters/llm/openai/` implementa `OpenAiClient` con el mismo
contrato de chat mediante Responses API. También implementa el puerto separado
`EmbeddingClient` para generar vectores individuales o por lote. Su constructor
recibe el SDK configurado, el modelo de chat, el modelo de embeddings y el límite
predeterminado de tokens:

```ts
const client = new OpenAiClient(
  openai,
  'gpt-5',
  'text-embedding-3-small',
  1024,
);
```

Ambos adaptadores reciben sus clientes SDK por constructor para permitir composición
manual y pruebas sin red. Todos los adaptadores aceptan dependencias opcionales de
limiter y tracker: el limiter se consume antes de cada llamada física y el tracker
registra una métrica agregada por ejecución. OpenAI aplica las mismas políticas a
embeddings; sus métodos públicos devuelven únicamente vectores.

## Arquitectura

El proyecto usa arquitectura hexagonal y Domain-Driven Design:

- `src/domain`: reglas y modelos del dominio.
- `src/application/use-cases`: casos de uso de la aplicación.
- `src/application/ports`: contratos de entrada y salida.
- `src/infrastructure/adapters/llm`: adaptadores de proveedores LLM.
- `src/infrastructure/adapters/persistence`: adaptadores de SQLite y vectores.
- `src/presentation/cli`: interfaz de consola.
- `src/scripts/llm-catalog` y `src/scripts/rag`: comandos no interactivos de
  importación del catálogo e ingesta RAG.
- `src/shared`: utilidades transversales.

Consulta [ARCHITECTURE.md](ARCHITECTURE.md) para las reglas técnicas completas.
Las reglas específicas para agentes que trabajen con seguridad de entrada están
en [AGENTS.md](AGENTS.md) y en
[`src/application/services/security/README.md`](src/application/services/security/README.md).

### Diagrama informativo

```mermaid
flowchart TD
    presentation["Presentation / CLI"]
    application["Application Use Cases"]
    domain["Domain"]
    infrastructure["Infrastructure<br/>LLM / Persistence"]
    shared["Shared<br/>environment, errors and cross-cutting code"]

    presentation -->|input ports| application
    application -->|output ports| infrastructure
    application --> domain
    infrastructure --> domain
    shared -.-> presentation
    shared -.-> application
    shared -.-> infrastructure
```

Cada carpeta de `src/` tiene un barrel `index.ts`. Los consumidores externos de una capa importan desde el barrel raíz de esa capa, por ejemplo `./shared/index.js`. Los barrels usan exports nombrados explícitos.

Los archivos internos de un mismo módulo pueden importarse directamente para evitar ciclos; los imports entre módulos o capas deben pasar por el barrel correspondiente.

## Decisiones técnicas

Antes de cerrar una decisión técnica relevante se debe consultar Context7 para investigar documentación actual y mejores prácticas. La respuesta de Context7 es evidencia, no una decisión automática. Las alternativas, riesgos, recomendación y acuerdo explícito deben registrarse en `ARCHITECTURE.md`.

Si Context7 no está disponible, se debe consultar documentación oficial, registrar la limitación y obtener igualmente un acuerdo explícito.

## Verificación inicial

```bash
npm run typecheck
npm test
npm run build
npm run dev
```

La aplicación debe iniciar sin credenciales reales y mostrar el menú interactivo.
