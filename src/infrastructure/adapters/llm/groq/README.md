# ⚡ Adaptador Groq

## 🎯 Objetivo

Consulta esta guía para conocer la implementación Groq del contrato LLM neutral.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Factory["LlmClientFactory"] --> Client["GroqClient"]
    Client --> SDK["SDK Groq"]
    Client --> Policy["Ejecución, limiter y tracker compartidos"]
```

`GroqClient` implementa `LlmClient` mediante una instancia configurada de
`Groq` inyectada por constructor:

```ts
const client = new GroqClient(groq, 'llama-3.3-70b-versatile', 1024);
```

El tercer argumento es el límite predeterminado de tokens de salida. Cada
operación puede sobrescribirlo con `LlmRequest.maxTokens`; `maxTokensTools`
controla las iteraciones con tools. El cuarto argumento permite inyectar limiter
y tracker.

## Comportamiento

- `ask` y `stream` usan Chat Completions de `groq-sdk`.
- Ambos métodos repiten completions hasta obtener una respuesta sin tool calls.
- El historial neutral se convierte a mensajes `system`, `user`, `assistant` y
  `tool`.
- Las tools se declaran como funciones con JSON Schema compatible con Groq.
- Las llamadas fragmentadas durante streaming se acumulan por índice y sus
  argumentos se parsean únicamente al completar la llamada.
- Los mensajes `assistant` y `tool` se conservan entre iteraciones para
  continuar la conversación.
- Las tools se ejecutan mediante el ejecutor compartido, respetando límites y
  detección de duplicados.
- `onChunk` recibe cada delta textual del stream.
- Cada llamada física consume el limiter y el tracker recibe el uso agregado de
  la operación, incluyendo el uso de `x_groq.usage` durante streaming cuando está
  disponible.

Usage, respuestas vacías, límites y errores del SDK se normalizan mediante el
contrato común y `AppError`, sin exponer payloads, credenciales ni detalles
internos. Los códigos y factories neutrales se mantienen en
[`src/shared/errors/`](../../../../shared/errors/README.md).

Las pruebas usan un SDK simulado y no realizan llamadas de red.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Ollama](../ollama/README.md)
