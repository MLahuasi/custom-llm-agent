# 🔌 Puertos de aplicación

## 🎯 Objetivo

Consulta esta guía para identificar los contratos neutrales que conectan los
casos de uso con la presentación y la infraestructura.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["Caso de uso"] --> Port["Puerto neutral"]
    Adapter["Adaptador"] -. "implementa o consume" .-> Port
```

Esta carpeta contiene las interfaces que desacoplan los casos de uso de los adaptadores externos.

## 📚 Módulos

- [Contrato LLM](llm/README.md)
- [Catálogo LLM](llm-catalog/README.md)
- [RAG](rag/README.md)
- [Chat](chat/README.md)
- [Agentic Loop](agentic-loop/README.md) y
  [Agentic Loop con RAG](agentic-loop-rag/README.md)
- [Dev Assistant](dev-assistant/README.md) y
  [Orchestrate LLMs](orchestrate-llms/README.md)
- [Read File](read-file/README.md), [Simple Call](simple-call/README.md),
  [Streaming Response](streaming-response/README.md) y
  [System Prompt](system-prompt/README.md)

## Contrato LLM

El contrato público está en `src/application/ports/llm/` y se exporta mediante los
barrels de `llm`, `ports` y `application`.

### Cliente

`LlmClient` define dos operaciones:

- `ask(request)`: obtiene una respuesta completa.
- `stream(request)`: entrega los fragmentos de texto mediante `onChunk` y devuelve
  igualmente la respuesta final completa.

Ambas operaciones reciben un `LlmRequest` y devuelven un `LlmResponse` con:

- `text`: texto final normalizado.
- `usage`: requests al proveedor y tokens de entrada y salida.
- `toolsUsed`: nombres de las tools ejecutadas.
- `toolCallCount`: número total de llamadas a tools.

### Requests e historial

`prompt` es obligatorio y siempre representa el último mensaje `user`. El historial
opcional se conserva en `history`, con mensajes de rol `system`, `user`, `assistant`
o `tool`. `systemPrompt`, cuando existe, se añade después de los mensajes `system`
del historial.

Los límites `maxTokens`, `maxTokensTools`, `maxIterations` y `maxToolCalls` son
opcionales. `maxTokens` limita respuestas directas y `maxTokensTools` limita cada
iteración que expone tools; los adaptadores aplican valores seguros cuando no se
proporcionan. `onChunk` puede ser síncrono o asíncrono; cualquier valor que
devuelva se ignora.

### Tools

`LlmToolDefinition` utiliza un esquema JSON neutral mediante `inputSchema`; no
expone tipos de ningún proveedor. `LlmToolCall` contiene un identificador estable,
el nombre de la tool y sus argumentos ya interpretados.

`LlmToolExecutor` ejecuta una llamada individual y devuelve un resultado que el
adaptador convierte al formato del proveedor. Los adaptadores deben convertir en
resultados seguros los nombres desconocidos, argumentos inválidos y errores de
ejecución, sin filtrar credenciales, payloads sensibles ni detalles internos.
Los códigos de error de esos resultados provienen de
`src/shared/errors/custom-tool-errors.ts`; se conserva la forma JSON del contrato.

## Tipos de puertos

- Puertos de entrada: contratos para ejecutar casos de uso.
- Puertos de salida: contratos para LLMs, persistencia, embeddings y herramientas.

### Interacción de Simple Call

`SimpleCallInteractionPort` es el puerto de entrada específico del caso de uso.
Expone `selectLlm()` para obtener una selección neutral y `askQuestion()` para
recibir la pregunta del usuario. La aplicación depende del puerto y no importa
`readline`, la CLI ni SDKs.

### Interacción de System Prompt

`SystemPromptInteractionPort` expone únicamente `selectLlm()` porque el código y
el prompt de revisión son fijos. `SystemPromptUseCase` valida ese prompt mediante
Guardrails y envía el system prompt en `LlmClient.ask()`, no en la fábrica.

### Interacción de Read File

`ReadFileInteractionPort` permite seleccionar el LLM, presentar el archivo fijo
antes de la respuesta y transmitir chunks. `SourceFileReader` entrega el contenido
completo junto con un nombre y ruta relativa; la lectura concreta permanece en
infraestructura. La numeración de líneas es exclusiva de la presentación.

### Interacción de Chat

`ChatInteractionPort` desacopla el ciclo de una sesión de Chat de la consola:
selección única de proveedor/modelo, lectura de líneas, presentación de chunks,
avisos, estadísticas locales, consumo global y métricas de turnos exitosos. Sus
contratos usan `ConversationStats` y `LlmUsage`, sin importar readline, streams
concretos ni SDKs. Los comandos se interpretan en el caso de uso y no forman parte
de las capacidades del puerto de selección.

## Selección y fábrica de clientes

`LlmSelection` identifica un proveedor y un modelo de chat del catálogo activo.
`LlmClientFactory` recibe esa selección y devuelve únicamente un `LlmClient`; no
expone SDKs, metadatos de infraestructura ni credenciales.

El contrato de la fábrica no recibe `systemPrompt`. Los system prompts específicos
de cada caso de uso permanecen en la solicitud neutral de `LlmClient`.

La fábrica se invoca una vez por cliente que necesite un caso de uso. Las llamadas
individuales crean instancias nuevas y no implican caché o singleton oculto; el
caso de uso decide qué clientes conservar y cuándo descartarlos.

## Reglas

- Las interfaces describen capacidades, no implementaciones.
- No deben importar SDKs de Anthropic, Gemini, OpenAI, Groq u Ollama.
- Los casos de uso consumen puertos de salida mediante inversión de dependencias.
- Los tipos compartidos deben permanecer neutrales para que un adaptador pueda
  sustituirse sin cambiar los casos de uso.
- Las respuestas y métricas expuestas por un adaptador deben estar normalizadas;
  los tipos nativos del proveedor permanecen dentro de infraestructura.
- La composición de clientes y ejecutores se realiza mediante inyección por
  constructor o composición manual, no mediante un contenedor obligatorio.
- Los puertos conservan contratos de resultado neutrales y no definen códigos ni
  mensajes públicos de error; estos pertenecen a `src/shared/errors/`.

## Embeddings

`EmbeddingClient` es un puerto separado de `LlmClient`. Permite generar un vector
individual o un lote de vectores sin exponer SDKs, respuestas del proveedor ni
métricas internas al consumidor.

## Orchestrate LLMs

`src/application/ports/orchestrate-llms/` define selecciones neutrales por rol,
identificadores estables para competidores, resultados de comparación,
evaluaciones estructuradas y las categorías admitidas por el router. El módulo no
depende de proveedores ni contiene lógica de presentación.

## RAG

`RagDocumentReader` entrega los documentos del corpus fijo y `RagIndex` abstrae
disponibilidad, reemplazo completo y búsqueda de fragmentos. Los contratos
`RagChunk`, `RagSearchResult`, `RagIndexMetadata` y `RagIngestResult` son neutrales:
no contienen tipos SQLite ni SDK. `AgenticLoopRagInteractionPort` mantiene fuera
de aplicación la selección CLI, readline y presentación de fuentes, comandos,
historial y consumo. Toda conexión, SQL y extracción de filas permanece en
infraestructura.

## 🧭 Navegación

- [← Aplicación](../README.md)
- [↑ README principal](../../../README.md)
- Siguiente: [Servicios](../services/README.md)
