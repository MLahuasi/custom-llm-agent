# 💬 Servicio de conversación

## 🎯 Objetivo

Usa `ConversationService` para coordinar turnos en memoria mediante un executor
neutral y fijo.

## 📝 Descripción

El servicio confirma únicamente turnos exitosos, conserva mensajes `user` y
`assistant`, y ofrece estadísticas defensivas. No depende de un proveedor ni de la
CLI.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Caller["Caso de uso"] --> Conversation["ConversationService"]
    Conversation --> Executor["Executor LLM inyectado"]
    Conversation --> History["Historial confirmado en memoria"]
```

## ⚙️ Decisiones técnicas

- Enviar el prompt actual en `LlmRequest.prompt`, separado del historial.
- Rechazar operaciones concurrentes `send()` y `clear()` con códigos estables.
- No persistir, recorta el contexto ni cambia de modelo.
- Para tools, exigir tanto `tools` como `toolExecutor`.

## 🧭 Navegación

- [← Servicios](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Servicios LLM](../llm/README.md)
