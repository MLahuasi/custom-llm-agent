# Casos de uso

Esta capa orquesta las acciones que la aplicación puede ejecutar.

Cada ejemplo de agente LLM, RAG, Function Calling o Tools deberá implementarse como un caso de uso independiente.

## Orden del menú

Las guías funcionales siguen las opciones vigentes de `menu.ts`. Las opciones
auxiliares aparecen al final, después de los casos de uso interactivos:

1. [Security - Guardrails](security/README.md)
2. [Simple Call](simple-call/README.md)
3. [System Prompt](system-prompt/README.md)
4. [Streaming Response](streaming-response/README.md)
5. [Read file and call LLM](read-file/README.md)
6. [Chat](chat/README.md)
7. [Agentic Loop with tools](agentic-loop/README.md)
8. [Agentic Loop with RAG](agentic-loop-rag/README.md)
9. [Agentic Loop — provisional](#agentic-loop-provisional)
10. [Orchestrate LLMs](orchestrate-llms/README.md)
11. [Dev Assistant](dev-assistant/README.md)
12. Mantenimiento: catálogo LLM (documentado en la guía de [presentación CLI](../../presentation/cli/README.md))

La ingesta RAG es una operación auxiliar reutilizada por `/ingest` y `npm run
ingest`; no ocupa una opción propia del menú.

## Recorrido de ejecución

```mermaid
flowchart TD
    Menu[Menú CLI] -->|selecciona una opción| UseCase[Caso de uso]
    UseCase -->|valida y coordina| Policies[Servicios y puertos]
    Policies -->|resultado tipado| UseCase
    UseCase -->|resultado para presentar| CLI[Item CLI]
```

## Responsabilidades

- Coordinar reglas de dominio y puertos de entrada/salida.
- Validar la intención y los datos necesarios para ejecutar una operación.
- Devolver resultados definidos por la aplicación.
- Convertir errores técnicos en errores útiles para el flujo de aplicación.
- Crear errores mediante las factories centrales de
  [`src/shared/errors/`](../../shared/errors/README.md), sin construir
  excepciones ni duplicar mensajes localmente.

## Simple Call

`SimpleCallUseCase` coordina una selección de modelo, una pregunta de usuario,
Guardrails y una llamada neutral mediante `LlmClientFactory`. Devuelve estados
tipados `completed`, `rejected` o `cancelled`; no recibe un `LlmClient` ya creado
ni contiene lógica específica de consola.

## System Prompt

`SystemPromptUseCase` coordina la selección de proveedor y modelo, valida el prompt
fijo que contiene el código problemático mediante Guardrails y ejecuta una única
llamada con `CODE_REVIEWER_PROMPT` en `LlmRequest.systemPrompt`. Devuelve estados
tipados `completed`, `rejected` o `cancelled`; no configura prompts predeterminados
en `LlmClientFactory` ni contiene lógica específica de consola.

## Streaming Response

`StreamingResponseUseCase` coordina la selección, la pregunta del usuario, la
validación mediante Guardrails y una única llamada `LlmClient.stream()`. Valida la
entrega incremental mediante el puerto `StreamingResponseInteractionPort`, que
recibe cada chunk sin transformarlo. El caso envía la pregunta sanitizada y
`DOCUMENTATION_ASSISTANT_PROMPT` en la solicitud neutral, pero no envía `tools` ni
`toolExecutor`. Devuelve estados tipados `completed`, `rejected` o `cancelled` y
conserva el `LlmResponse` final para métricas y consumidores, sin conocer la
consola.

## Read File

`ReadFileUseCase` selecciona un modelo y lee, mediante `SourceFileReader`, el
archivo fijo `data/code-review/rest-api.service.cs`. Construye una solicitud con
el contenido íntegro y la pregunta fija, valida el prompt completo con Guardrails
antes de crear el cliente y realiza exactamente una llamada `LlmClient.stream()`
con `CODE_REVIEWER_PROMPT`, sin tools, executor ni historial. El límite de entrada
se inyecta y no se trunca el código cuando el prompt excede ese límite. Devuelve
estados tipados `completed`, `rejected` o `cancelled`. La solicitud establece
`maxTokens: 4096` solo para este análisis; no cambia el límite predeterminado de
los demás casos de uso.

## Chat

`ChatUseCase` selecciona proveedor y modelo una vez por sesión y crea un
`ConversationService` temporal con `CHAT_DOCUMENTATION_ASSISTANT_PROMPT`. Cada
entrada no vacía pasa por el `GuardrailsService`; los turnos válidos se envían
secuencialmente mediante el executor `client.stream()` y los chunks se entregan
al `ChatInteractionPort`. El historial y las estadísticas confirmadas pertenecen
al servicio de conversaciones, no se duplican en el caso de uso.

El caso reconoce `/clear`, `/stats`, `/usage`, `/exit` y `/salida` antes de
Guardrails. `/clear` reinicia solo la conversación local; el puerto solicita la
presentación del consumo compartido sin exponer los servicios globales al caso de
uso. Los rechazos y fallos de proveedor permiten continuar. `ConversationService`
confirma solo turnos exitosos; los fallos muestran un resumen seguro y mantienen
visible cualquier salida parcial sin emitir métricas finales.

## Agentic Loop con tools

`AgenticLoopUseCase` selecciona proveedor y modelo una vez por sesión y crea una
conversación nueva en memoria. Valida cada pregunta con Guardrails y envía la
entrada sanitizada mediante `ConversationService` y el cliente fijo en streaming.
Recibe un `CustomToolRegistry` por inyección; no conoce rutas ni acceso al disco.
Solo los turnos completados se confirman en el historial.

El caso procesa `/clear`, `/stats`, `/tools`, `/usage`, `/history`, `/exit` y
`/salida` antes de Guardrails. Los comandos no se añaden al historial; un fallo
de turno conserva la salida parcial y el historial ya confirmado, y permite
continuar.

## Agentic Loop with RAG

`AgenticLoopRagUseCase` selecciona un modelo OpenAI una vez por sesión y crea una
conversación nueva mediante `ConversationService`. Después de Guardrails, comprueba
la disponibilidad del índice antes de generar embeddings; recupera fuentes para la
pregunta actual y las agrega únicamente a la petición en streaming. El historial
confirmado conserva preguntas sanitizadas y respuestas exitosas, nunca fragmentos
ni instrucciones RAG.

`/ingest` delega en el mismo `IngestRagUseCase` que utiliza `npm run ingest`.
`/clear` solo reinicia el historial y las estadísticas de conversación; `/usage`
presenta el consumo global compartido. La persistencia se crea al seleccionar la
opción 8 y se cierra al terminar la sesión. El caso no envía tools ni executor.
Consulta [`agentic-loop-rag/README.md`](agentic-loop-rag/README.md) para el flujo,
configuración y ejemplo ilustrativo.

## Agentic Loop provisional

La opción 9 es provisional: solo ofrece regresar al menú y no implementa todavía
un agente.

## Orchestrate LLMs

### Opción 10

La opción 10 agrupa tres casos de uso independientes documentados en
[`orchestrate-llms/README.md`](orchestrate-llms/README.md): comparación de modelos,
evaluación automática y selección dinámica. Cada rol selecciona un modelo y crea
un cliente independiente mediante `LlmClientFactory`; los casos reciben el
`GuardrailsService` compartido y no contienen interacción de consola.

La comparación admite de dos a cinco competidores secuenciales y transmite la
pregunta, cada respuesta y la respuesta del juez en streaming; solo configura e
invoca al juez si hay al menos dos respuestas válidas. La evaluación conserva el escenario de Bilbo y permite como máximo una
corrección no reevaluada. El router solo admite `general`, `code` y `reasoning` e
invoca únicamente al respondedor seleccionado. Las métricas por llamada y los
comandos interactivos delegan en los helpers CLI compartidos; no se añade
historial ni persistencia.

## Dev Assistant

### Opción 11

`DevAssistantUseCase` coordina cuatro escenarios independientes conectados a la
opción 11. Cada escenario selecciona su modelo de chat, valida una pregunta libre
con Guardrails, crea una conversación nueva y ejecuta una sola tarea mediante el
registro neutral de seis tools. No comparte historial entre escenarios.

El CLI valida y abre el runtime RAG solo al entrar, selecciona embeddings y
comparte `RagContextService`, `IngestRagUseCase`, índice y seguimiento de uso con
Agentic Loop with RAG (opción 8). `search_docs` valida antes de generar embeddings;
las cuatro tools de filesystem permanecen limitadas a `src/`. `create_issue`
requiere confirmación explícita y delega persistencia fija a infraestructura. El
limiter propio permite 40 llamadas por ventana para chat y embeddings RAG; los
costos/tokens se agregan al tracker compartido. Consulta
[`dev-assistant/README.md`](dev-assistant/README.md) para la guía y
[`dev-assistant/examples/`](dev-assistant/examples/) para las salidas completas de
consola y el flujo Mermaid de cada escenario.

## Ingesta RAG

### Operación auxiliar

`IngestRagUseCase` lee el corpus fijo mediante `RagDocumentReader`, aplica el
chunker neutral, solicita embeddings mediante `EmbeddingClient`, valida cantidad,
dimensiones y valores finitos, y finalmente solicita al puerto `RagIndex` la
sustitución atómica completa. Ninguna transacción se mantiene abierta durante una
llamada al proveedor. Corpus vacío y errores anteriores a la persistencia conservan
el índice previo. El CLI y `/ingest` reutilizan este caso. Consulta
[`ingest-rag/README.md`](ingest-rag/README.md).

## Reglas

- No importa SDKs concretos de proveedores.
- Depende de abstracciones declaradas en `application/ports`.
- No contiene lógica específica de la consola.

El mantenimiento del catálogo de la opción 12 se describe junto a su adaptador de
presentación.

## 🧭 Navegación

- [← Aplicación](../README.md)
- [↑ README principal](../../../README.md)
