# 🧰 Acciones de tools

## 🎯 Objetivo

Consulta esta guía para ubicar las acciones de infraestructura invocadas por
bindings de tools.

## 📝 Descripción

Las acciones ejecutan operaciones tipadas que requieren capacidades externas.
Actualmente, `filesystem/` contiene las acciones de lectura de archivos usadas
por los catálogos de Agentic Loop y Dev Assistant.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Binding["Binding neutral"] --> Action["Acción tipada"]
    Action --> Capability["Capacidad de infraestructura"]
```

## ⚙️ Decisiones técnicas

- Mantener las acciones sin esquemas LLM ni conocimiento de `LlmToolCall`.
- Inyectar dependencias por constructor.
- No exponer una acción al modelo sin incluirla explícitamente en un catálogo.

## 📚 Módulos

- [Acciones filesystem](filesystem/README.md)

## 🧭 Navegación

- [← Tools](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Definiciones de tools](../definitions/README.md)
