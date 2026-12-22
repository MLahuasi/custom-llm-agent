# ✨ Adaptador Gemini

## 🎯 Objetivo

Usa esta guía para entender la implementación Gemini del contrato LLM neutral.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Factory["LlmClientFactory"] --> Client["GeminiClient"]
    Client --> SDK["SDK Google GenAI"]
    Client --> Policy["Ejecución, limiter y tracker compartidos"]
```

`GeminiClient` implementa `LlmClient` mediante una instancia configurada de
`GoogleGenAI` inyectada por constructor:

```ts
const client = new GeminiClient(gemini, 'gemini-2.5-flash', 1024);
```

El tercer argumento es el límite predeterminado de tokens de salida. Cada
operación puede sobrescribirlo con `LlmRequest.maxTokens`; `maxTokensTools`
controla las iteraciones que ejecutan function calls. El cuarto argumento
permite inyectar limiter y tracker.

## Comportamiento

- `ask` usa `models.generateContent`.
- `stream` usa `models.generateContentStream` y entrega cada delta mediante
  `onChunk`.
- `ask` y `stream` repiten solicitudes hasta que no quedan function calls.
- El historial neutral se convierte a `Content[]`; los mensajes `system` se
  envían como `systemInstruction`.
- Las tools se declaran como `functionDeclarations` y sus resultados como
  `functionResponse`.
- Las llamadas se ejecutan manualmente, en paralelo y dentro de los límites
  compartidos de iteraciones y tools.
- Los contenidos `model` y `user` se reconstruyen entre iteraciones para
  continuar la conversación.
- Cada llamada física consume el limiter y cada ejecución terminada registra
  requests y tokens agregados en el tracker, si fue inyectado.

Los tokens ausentes se normalizan a cero. Las respuestas vacías, métricas
inválidas y errores del SDK se convierten en `AppError` sin exponer payloads,
credenciales ni detalles internos. La clasificación y los mensajes seguros
reutilizan [`src/shared/errors/`](../../../../shared/errors/README.md).

Las pruebas usan un SDK simulado y no realizan llamadas de red.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Groq](../groq/README.md)
