# 🧩 Servicios de aplicación

## 🎯 Objetivo

Usa esta guía para localizar políticas neutrales reutilizables por casos de uso,
sin acoplarlas a proveedores concretos.

## 🏗️ Arquitectura

```mermaid
flowchart TD
    UseCases["Casos de uso"] --> Services["Servicios de aplicación"]
    Services --> Ports["Puertos neutrales"]
    Services --> Security["Guardrails y políticas"]
    Services --> Tools["Acciones, definiciones y ejecución de tools"]
```

Esta carpeta contiene políticas neutrales que pueden ser reutilizadas por los
casos de uso y por los adaptadores sin depender de SDKs de proveedores.

Los códigos y errores de aplicación se crean mediante las factories de
[`src/shared/errors/`](../../shared/errors/README.md); estos servicios no duplican
códigos ni mensajes públicos. Los fallos de herramientas expuestos como
resultados serializables mantienen el contrato JSON seguro descrito allí.

La protección básica de prompts está agrupada en
[`security/README.md`](security/README.md). Los casos de uso que procesen
entradas de usuario deben recibir Guardrails por inyección de dependencias antes
de ejecutar el flujo LLM.

## Ejecución LLM

`llm/execution/` centraliza las reglas comunes de los clientes LLM:

- valida límites positivos de iteraciones y llamadas a tools;
- ejecuta llamadas independientes en paralelo y conserva el orden original;
- rechaza tools desconocidas, argumentos inválidos y llamadas duplicadas;
- convierte errores de ejecución en resultados seguros para el modelo;
- serializa resultados sin filtrar excepciones internas;
- acumula requests físicos y tokens de una ejecución lógica.

Los clientes de Anthropic, Gemini, Groq, Ollama y OpenAI reutilizan esta política.
Los SDKs permanecen aislados en `src/infrastructure/adapters/llm/`.

## Selección de modelos

`LlmSelectorService` consulta el `LlmCatalogReader`, conserva únicamente modelos
activos de tipo `chat` y filtra los proveedores cuya configuración no está
disponible. Devuelve selecciones ordenadas por proveedor y modelo sin importar
ningún SDK. Las credenciales se consultan desde la configuración centralizada y
nunca se incluyen en resultados o errores.

El servicio no crea clientes. Un futuro caso de uso compone ambas piezas mediante
inyección: obtiene una selección con `LlmSelectorService` y solicita cada cliente
por separado a `LlmClientFactory`.

## Conversaciones reutilizables

`conversation/` contiene `ConversationService`, una capacidad de aplicación en
memoria para coordinar turnos secuenciales mediante el executor neutral
`(request: LlmRequest) => Promise<LlmResponse>`. El servicio fija al construirlo el
system prompt y los límites LLM, conserva únicamente mensajes `user` y `assistant`
de turnos exitosos y expone estadísticas acumuladas de requests físicos, tokens,
tools y contexto estimado.

Cada turno recibe la pregunta actual únicamente en `LlmRequest.prompt`; el historial
confirmado se envía separado y no se duplica. `tools` y `toolExecutor` deben
proporcionarse juntos, y un segundo `send()` o `clear()` durante una ejecución se
rechaza con un `AppError` de código estable. Los fallos del executor no modifican el
historial ni las estadísticas.

La estimación de contexto usa `Math.ceil(caracteres / 4)` sobre el system prompt y
el historial confirmado. `clear()` elimina el historial y reinicia las estadísticas.
El módulo no persiste conversaciones, no recorta el contexto ni cambia de modelo.
`ChatUseCase` lo consume para gestionar su sesión CLI, pero la lógica de comandos,
Guardrails y presentación no pertenece a este servicio.

## Tools registrables ante un LLM

`tools/` separa responsabilidades en `actions/`, `definitions/` y `executor/`.
Las acciones de aplicación `SearchDocsAction` y `CreateIssueAction` reciben
dependencias neutrales por constructor y ejecutan operaciones tipadas. Sus
bindings validan argumentos del modelo, reciben una acción mediante inyección y
adaptan el resultado; no construyen implementaciones concretas. Las definiciones
son esquemas neutrales, independientes de las acciones.

`executor/` contiene `CustomToolRegistryService`, `RegistryToolExecutor` y
`createToolBinding()`. El registro valida nombres únicos, congela definiciones y
expone un `LlmToolExecutor`. `executeRegisteredToolCalls()` delega en
`executeToolCalls()`; no duplica la política de paralelismo, deduplicación ni
resultados seguros.

Las capacidades internas no se registran automáticamente ante el modelo.
Filesystem y su acceso al disco permanecen en infraestructura; las acciones
filesystem y bindings concretos se componen allí. `createFileSystemToolRegistry()`
y `createDevAssistantToolRegistry()` son compositores hermanos en
`src/infrastructure/adapters/tools/executor/`: el primero devuelve las cuatro
tools read-only que usa Agentic Loop; el segundo compone esas cuatro más
`search_docs` y `create_issue` para un catálogo de seis tools. Cada caso de uso
recibe únicamente el registro correspondiente, sin depender de rutas ni APIs
concretas del sistema de archivos.

## Chunking RAG

`rag/chunker.ts` transforma documentos Markdown ya leídos en fragmentos
deterministas, conserva el encabezado `##` de cada sección y limita el agrupado
por párrafos al tamaño objetivo con su tolerancia. El último párrafo se solapa
con el siguiente fragmento únicamente dentro de la misma sección. La lectura de
archivos no pertenece a este servicio.

`RagContextService` comprueba primero la disponibilidad del índice; si está vacío,
devuelve un resultado no disponible sin solicitar embeddings ni búsqueda. Si hay
documentos, convierte la pregunta en un vector y solicita hasta `topK` resultados
al puerto `RagIndex`. `buildRagContext()` conserva el orden de recuperación y
presenta cada fragmento con su archivo y sección; las distancias coseno originales
permanecen en los resultados y no se convierten en scores ni umbrales.

## 📚 Guías de módulos

- [Conversaciones](conversation/README.md)
- [Servicios LLM](llm/README.md)
- [Servicios RAG](rag/README.md)
- [Guardrails](security/README.md)
- [Tools de aplicación](tools/README.md)

## 🧭 Navegación

- [← Aplicación](../README.md)
- [↑ README principal](../../../README.md)
- Anterior: [Puertos](../ports/README.md)
- Siguiente: [Casos de uso](../use-cases/README.md)
