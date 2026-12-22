# 🧩 Items de CLI

## 🎯 Objetivo

Documentar cómo `menu.ts` delega cada opción en un runner de `items/`, y facilitar
la navegación hacia la guía funcional correspondiente.

## 🗂️ Orden y responsabilidades

El orden refleja el menú vigente. Cada `item.ts` recibe dependencias compartidas
por el menú, ejecuta el flujo de presentación correspondiente y no cierra la
interfaz `readline` prestada.

| Opción | Item | Guía funcional |
| --- | --- | --- |
| 1 | [`guardrails/`](guardrails/) | [Security - Guardrails](../../../application/use-cases/security/README.md) |
| 2 | [`simple-call/`](simple-call/) | [Simple Call](../../../application/use-cases/simple-call/README.md) |
| 3 | [`system-prompt/`](system-prompt/) | [System Prompt](../../../application/use-cases/system-prompt/README.md) |
| 4 | [`streaming-response/`](streaming-response/) | [Streaming Response](../../../application/use-cases/streaming-response/README.md) |
| 5 | [`read-file/`](read-file/) | [Read File](../../../application/use-cases/read-file/README.md) |
| 6 | [`chat/`](chat/) | [Chat](../../../application/use-cases/chat/README.md) |
| 7 | [`agentic-loop-tools/`](agentic-loop-tools/) | [Agentic Loop with tools](../../../application/use-cases/agentic-loop/README.md) |
| 8 | [`agentic-loop-rag/`](agentic-loop-rag/) | [Agentic Loop with RAG](../../../application/use-cases/agentic-loop-rag/README.md) |
| 9 | [`agentic-loop/`](agentic-loop/) | Opción provisional, sin caso funcional implementado |
| 10 | [`orchestrate-llms/`](orchestrate-llms/) | [Orchestrate LLMs](../../../application/use-cases/orchestrate-llms/README.md) |
| 11 | [`dev-assistant/`](dev-assistant/) | [Dev Assistant](../../../application/use-cases/dev-assistant/README.md) |
| 12 | [`llm-catalog/`](llm-catalog/) | Mantenimiento del catálogo LLM |

## 🔄 Despacho

```mermaid
flowchart TD
    Menu[menu.ts] -->|valida y selecciona| Item[item.ts del caso]
    Item --> Adapter[Adaptador CLI]
    Adapter --> Port[Puerto de aplicación]
    Port --> UseCase[Caso de uso]
    UseCase --> Adapter
    Adapter --> Menu
```

## ⚙️ Decisiones técnicas

- Mantener la navegación y el despacho explícito de opciones en `menu.ts`.
- Reutilizar la sesión compartida de `readline` y no cerrarla desde un item.
- Delegar la lógica funcional en casos de uso de aplicación.
- Mantener la opción 9 como provisional y el mantenimiento del catálogo en la
  opción 12.

## 🧭 Navegación

- [← CLI](../README.md)
- [↑ Presentación](../../README.md)
- [↑ README principal](../../../../README.md)
