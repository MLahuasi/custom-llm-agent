# 🧰 Tools de aplicación

## 🎯 Objetivo

Consulta este módulo para entender cómo se declaran, validan y ejecutan tools
LLM sin acoplar la política común a acciones concretas.

## 📝 Descripción

La estructura separa `actions/`, `definitions/` y `executor/`. Las acciones
realizan operaciones tipadas; las definiciones contienen esquemas y bindings; el
executor implementa registro y dispatch neutral.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Action["actions/"] --> Binding["definitions/"]
    Binding --> Executor["executor/"]
    Executor --> Policy["executeToolCalls()"]
```

## ⚙️ Decisiones técnicas

- Inyectar acciones en bindings; las definiciones no importan implementaciones
  concretas.
- Mantener el executor libre de nombres y categorías de negocio.
- Distinguir tools registradas de capacidades internas reutilizables.
- Delegar la política multi-call en `executeToolCalls()`.

## 📚 Módulos

- [Acciones](actions/README.md)
- [Definiciones](definitions/README.md)
- [Executor neutral](executor/README.md)

## 🧭 Navegación

- [← Servicios](../README.md)
- [↑ README principal](../../../../README.md)
