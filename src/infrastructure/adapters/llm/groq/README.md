# ⚡ Adaptador Groq

## 🎯 Objetivo

Consulta esta guía para conocer la implementación Groq del contrato LLM neutral.

## 🏗️ Arquitectura

```mermaid
sequenceDiagram
    participant UC as Caso de uso
    participant Client as GroqClient
    participant Limiter as Limiter y tracker
    participant SDK as Groq Chat Completions
    participant Policy as executeToolCalls
    participant Tool as Executor inyectado
    UC->>Client: ask(request) o stream(request)
    Client->>Client: Mapear historial a mensajes del proveedor
    Client->>Limiter: Consumir presupuesto antes de completion
    Client->>SDK: Crear completion o stream
    SDK-->>Client: Texto / tool calls, fragmentados durante stream
    loop Mientras existan tool calls y los límites lo permitan
        Client->>Client: Acumular por índice y parsear argumentos completos
        Client->>Policy: Calls y definitions neutrales
        Policy->>Tool: Despachar llamadas válidas
        Tool-->>Policy: Resultados en orden original
        Policy-->>Client: Mensajes tool
        Client->>Limiter: Consumir presupuesto de la siguiente completion
        Client->>SDK: Continuar con mensajes assistant/tool
        SDK-->>Client: Siguiente respuesta
    end
    Client->>Limiter: Registrar uso agregado, incluido x_groq.usage si existe
    Client-->>UC: LlmResponse, stream emite deltas por onChunk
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

### Uso de una tool

El cliente recibe la definición neutral y el ejecutor desde el caso de uso.
Groq representa la definición como una función con JSON Schema; si el stream
fragmenta la llamada, el adaptador reúne sus argumentos antes de ejecutarla:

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

Usage, respuestas vacías, límites y errores del SDK se normalizan mediante el
contrato común y `AppError`, sin exponer payloads, credenciales ni detalles
internos. Los códigos y factories neutrales se mantienen en
[`src/shared/errors/`](../../../../shared/errors/README.md).

Las pruebas usan un SDK simulado y no realizan llamadas de red.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Ollama](../ollama/README.md)
