# 🟣 Adaptador Anthropic

## 🎯 Objetivo

Consulta esta guía para entender la implementación Anthropic del contrato LLM
neutral.

## 🏗️ Arquitectura

```mermaid
sequenceDiagram
    participant UC as Caso de uso
    participant Client as AnthropicClient
    participant Limiter as Limiter y tracker
    participant SDK as SDK Anthropic
    participant Policy as executeToolCalls
    participant Tool as Executor inyectado
    UC->>Client: ask(request) o stream(request)
    Client->>Client: Mapear historial, system y tools
    Client->>Limiter: Consumir presupuesto antes de llamada física
    Client->>SDK: messages.create o messages.stream
    SDK-->>Client: Bloques de texto / tool_use
    loop Mientras existan tool_use y los límites lo permitan
        Client->>Policy: Calls y definitions neutrales
        Policy->>Tool: Despachar llamadas válidas
        Tool-->>Policy: Resultados en orden original
        Policy-->>Client: Resultados seguros
        Client->>Limiter: Consumir presupuesto de la siguiente llamada
        Client->>SDK: Continuar con assistant blocks y tool_result
        SDK-->>Client: Siguiente respuesta
    end
    Client->>Limiter: Registrar uso agregado al finalizar
    Client-->>UC: LlmResponse, stream emite chunks por onChunk
```

`AnthropicClient` implementa `LlmClient` mediante inyección por constructor:

```ts
const client = new AnthropicClient(anthropic, 'claude-sonnet-4-5', 1024);
```

El tercer argumento es el `defaultMaxTokens`; `LlmRequest.maxTokens` puede
sobrescribirlo por operación y `maxTokensTools` controla las iteraciones con
tools. El cuarto argumento permite inyectar limiter y tracker.

## Comportamiento

- `ask` usa `messages.create` y conserva el historial neutral.
- `stream` usa `messages.stream` y entrega los deltas mediante `onChunk`.
- Ambos métodos repiten llamadas hasta recibir una respuesta sin `tool_use`.
- Los mensajes `system` se combinan en orden y se envían al parámetro superior
  `system` de Anthropic.
- Las tools se convierten desde JSON Schema neutral a `input_schema`.
- El bucle manual conserva los bloques `assistant` y responde con bloques
  `tool_result`, sin usar `beta.messages.toolRunner`.
- Las llamadas válidas se ejecutan en paralelo y sus resultados conservan el
  orden original.
- Los límites compartidos se configuran mediante `LLM_MAX_ITERATIONS` y
  `LLM_MAX_TOOL_CALLS`.
- Cada llamada física consume el limiter antes de ejecutarse y cada operación
  terminada registra una métrica agregada en el tracker, si fue inyectado.

### Uso de una tool

El caso de uso entrega al cliente la definición neutral y el ejecutor; Anthropic
las transforma en `input_schema`, recibe un bloque `tool_use` y devuelve el
resultado como `tool_result` antes de continuar:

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

Los errores del proveedor, las respuestas vacías y los límites se convierten en
`AppError` con códigos estables. Los payloads, credenciales y detalles internos
no se exponen al modelo ni al consumidor. La normalización reutiliza
[`src/shared/errors/`](../../../../shared/errors/README.md).

Las pruebas del adaptador usan un SDK simulado y no realizan llamadas de red.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Gemini](../gemini/README.md)
