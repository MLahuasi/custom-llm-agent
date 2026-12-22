# ✨ Adaptador Gemini

## 🎯 Objetivo

Usa esta guía para entender la implementación Gemini del contrato LLM neutral.

## 🏗️ Arquitectura

```mermaid
sequenceDiagram
    participant UC as Caso de uso
    participant Client as GeminiClient
    participant Limiter as Limiter y tracker
    participant SDK as Google GenAI
    participant Policy as executeToolCalls
    participant Tool as Executor inyectado
    UC->>Client: ask(request) o stream(request)
    Client->>Client: Mapear historial a Content[] y systemInstruction
    Client->>Limiter: Consumir presupuesto antes de llamada física
    Client->>SDK: generateContent o generateContentStream
    SDK-->>Client: Texto / function calls
    loop Mientras existan function calls y los límites lo permitan
        Client->>Policy: Calls y definitions neutrales
        Policy->>Tool: Despachar llamadas válidas
        Tool-->>Policy: Resultados en orden original
        Policy-->>Client: functionResponse
        Client->>Limiter: Consumir presupuesto de la siguiente solicitud
        Client->>SDK: Continuar con historial model/user
        SDK-->>Client: Siguiente respuesta
    end
    Client->>Limiter: Registrar requests y tokens agregados
    Client-->>UC: LlmResponse, stream emite deltas por onChunk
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

### Uso de una tool

El caso de uso entrega una definición y ejecutor neutrales. El adaptador los
convierte en `functionDeclarations`; tras recibir una function call ejecuta la
tool y envía su resultado como `functionResponse`:

```ts
const response = await client.ask({
  prompt: 'Busca los archivos TypeScript del proyecto.',
  tools: [{
    name: 'list_files',
    description: 'Lista archivos dentro del directorio permitido.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  }],
  toolExecutor: {
    execute: async (call) => fileSystemRegistry.execute(call),
  },
});
```

Los tokens ausentes se normalizan a cero. Las respuestas vacías, métricas
inválidas y errores del SDK se convierten en `AppError` sin exponer payloads,
credenciales ni detalles internos. La clasificación y los mensajes seguros
reutilizan [`src/shared/errors/`](../../../../shared/errors/README.md).

Las pruebas usan un SDK simulado y no realizan llamadas de red.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Groq](../groq/README.md)
