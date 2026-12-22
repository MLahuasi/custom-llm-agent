# 🔷 Adaptador OpenAI

## 🎯 Objetivo

Consulta esta guía para conocer el adaptador de chat y embeddings OpenAI y sus
contratos neutrales.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Factory["LlmClientFactory"] --> Chat["OpenAiClient"]
    EmbeddingFactory["createOpenAiEmbeddingClient()"] --> Embeddings["EmbeddingClient"]
    Chat --> SDK["SDK OpenAI"]
    Embeddings --> SDK
```

`OpenAiClient` implementa `LlmClient` y `EmbeddingClient` mediante una instancia
configurada de `OpenAI` inyectada por constructor:

```ts
const client = new OpenAiClient(
  openai,
  'gpt-5',
   'text-embedding-3-small',
  1024,
);
```

Los argumentos son, en orden, el SDK, el modelo de chat, el modelo de embeddings
opcional y el límite predeterminado de tokens de salida. `LlmRequest.maxTokens` puede
sobrescribir el límite de chat por operación y `maxTokensTools` controla las
iteraciones con function calls. El quinto argumento permite inyectar limiter y
tracker.

Los puntos de composición que necesitan embeddings sin chat usan
`createOpenAiEmbeddingClient({ apiKey, embeddingModel, dependencies })`. Esta
fábrica de infraestructura construye el SDK y devuelve únicamente el puerto
neutral `EmbeddingClient`, por lo que los puntos de entrada de aplicación no
importan `openai`.

## Chat

- `ask` y `stream` usan Responses API.
- Ambos métodos repiten solicitudes mientras existan function calls pendientes.
- El historial neutral se convierte a `ResponseInput`.
- Los mensajes de sistema se envían como `instructions`.
- Las function tools se ejecutan en un bucle manual y sus resultados se asocian
  mediante `call_id`.
- `stream` entrega los eventos `response.output_text.delta` mediante `onChunk`.
- Los items de output se conservan para continuar el bucle de tools.
- Cada llamada física consume el limiter y cada ejecución finalizada registra una
  métrica agregada en el tracker.

## Embeddings

- `generateEmbedding` genera un vector para un texto.
- `generateEmbeddings` conserva el orden original mediante el índice devuelto por
  OpenAI.
- Chat puede funcionar sin `OPENAI_EMBEDDING_MODEL`; una operación de embeddings
  sin ese valor produce `EMBEDDING_MODEL_NOT_CONFIGURED` antes de llamar a OpenAI.
- Textos vacíos, elementos vacíos y listas vacías producen `AppError`.
- El puerto de embeddings devuelve únicamente `number[]` y `number[][]`; no expone
  métricas ni tipos del SDK.
- Las embeddings también consumen el limiter y registran una request, sus tokens
  de entrada y cero tokens de salida; los métodos públicos devuelven solo vectores.

Los límites compartidos de iteraciones y tools se leen mediante
`envs.llm.execution` en `src/shared/config/environment.ts`, usando
`LLM_MAX_ITERATIONS` y `LLM_MAX_TOOL_CALLS`.
Los errores del SDK, las respuestas inválidas y las métricas inválidas se
normalizan mediante las factories centrales a `AppError` sin filtrar
credenciales ni payloads. Los códigos y mensajes compartidos están documentados
en [`src/shared/errors/README.md`](../../../../shared/errors/README.md).

Cuando un stream falla, `APP_ENV=dev` activa una traza de diagnóstico en consola
con la excepción original y el último evento Responses recibido. Fuera de ese
ambiente no se imprime esta traza.

Las pruebas usan un SDK simulado y no realizan llamadas de red.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Anterior: [Ollama](../ollama/README.md)
