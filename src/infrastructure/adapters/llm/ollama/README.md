# 🦙 Adaptador Ollama

## 🎯 Objetivo

Usa esta guía para entender la conexión configurable con un host Ollama y su
adaptación al contrato LLM neutral.

## 🏗️ Arquitectura

```mermaid
sequenceDiagram
    participant UC as Caso de uso
    participant Client as OllamaClient
    participant Limiter as Limiter y tracker
    participant Host as Host Ollama configurado
    participant Policy as executeToolCalls
    participant Tool as Executor inyectado
    UC->>Client: ask(request) o stream(request)
    Client->>Client: Mapear historial y opciones de generación
    Client->>Limiter: Consumir presupuesto antes de chat
    Client->>Host: ollama.chat con Authorization opcional
    Host-->>Client: Texto / tool calls
    loop Mientras existan tool calls y los límites lo permitan
        Client->>Client: Acumular argumentos por posición en streaming
        Client->>Policy: Calls y definitions neutrales
        Policy->>Tool: Despachar llamadas válidas
        Tool-->>Policy: Resultados en orden original
        Policy-->>Client: Resultados como mensajes tool
        Client->>Limiter: Consumir presupuesto del siguiente chat
        Client->>Host: Continuar con historial assistant/tool
        Host-->>Client: Siguiente respuesta
    end
    Client->>Limiter: Registrar uso agregado de tokens si termina
    Client-->>UC: LlmResponse, stream emite chunks por onChunk
```

`OllamaClient` implementa `LlmClient` usando el cliente oficial `ollama` y un
host configurable:

```ts
const client = new OllamaClient(
  envs.providers.ollama.baseUrl,
  'llama3.1',
  { temperature: 0.2 },
);
```

El tercer argumento contiene opciones de generación de Ollama. `maxTokens` y
`maxTokensTools` se traducen a `options.num_predict` según la iteración. El cuarto
argumento permite inyectar `fetch` en pruebas; el quinto permite inyectar limiter
y tracker.

La fábrica usa `OLLAMA_BASE_URL` (equivalente al host de Ollama) y el modelo de la
selección del catálogo. `OLLAMA_API_KEY` es opcional: cuando existe, la fábrica
inyecta un `fetch` que añade `Authorization: Bearer ...`; cuando no existe, las
peticiones se realizan sin esa cabecera. El valor de la clave nunca se registra ni
se incluye en errores.

Los errores de Ollama se normalizan mediante la familia neutral LLM y sus
resúmenes seguros; consulta
[`src/shared/errors/`](../../../../shared/errors/README.md).

## Comportamiento

- `ask` y `stream` usan `ollama.chat`.
- Ambos métodos repiten chats hasta obtener una respuesta sin tool calls.
- El historial neutral se convierte a mensajes `system`, `user`, `assistant` y
  `tool`.
- Las tools se declaran con el formato de funciones de Ollama.
- Los tool calls se acumulan por posición durante streaming y sus argumentos se
  combinan antes de ejecutar la tool.
- Los mensajes `assistant` y `tool` se conservan entre iteraciones.
- Los resultados de tools usan `role: 'tool'` y `tool_name`.
- Los límites compartidos de iteraciones y llamadas se leen mediante
  `envs.llm.execution` desde `src/shared/config/environment.ts`.
- `prompt_eval_count` y `eval_count` se normalizan a tokens de entrada y salida;
  si faltan, el valor es `0`.
- Cada llamada física consume el limiter y cada ejecución finalizada registra el
  uso agregado en el tracker, si fue configurado.

### Uso de una tool

El caso de uso pasa la definición neutral y el ejecutor al cliente. Ollama los
adapta al formato de funciones del proveedor y, después del tool call, conserva
la respuesta del asistente y el resultado `role: 'tool'` para la siguiente vuelta:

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

El servidor Ollama debe estar iniciado y el modelo debe existir en el host
configurado. Las pruebas inyectan un `fetch` simulado y no requieren un servidor
Ollama real.

## 🧭 Navegación

- [← Adaptadores LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [OpenAI](../openai/README.md)
