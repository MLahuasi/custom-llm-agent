# ⚡ Acciones de aplicación para tools

## 🎯 Objetivo

Consulta este módulo para identificar las operaciones tipadas que pueden invocar
los bindings neutrales de tools.

## 📝 Descripción

Las acciones de aplicación contienen operaciones de documentación e issues y
reciben sus dependencias mediante contratos neutrales.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Binding["Binding"] --> Action["Acción tipada"]
    Action --> Port["Puerto neutral"]
```

## ⚙️ Decisiones técnicas

- No recibir `LlmToolCall` ni serializar JSON desde una acción.
- No depender de infraestructura ni construir adaptadores concretos.
- Inyectar las dependencias requeridas al componer cada acción.

## 📚 Módulos

- `documentation/`: búsqueda RAG para la tool `search_docs`.
- `issues/`: propuesta y creación confirmada para `create_issue`.

## 🧭 Navegación

- [← Tools de aplicación](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Definiciones](../definitions/README.md)
