# 📐 Definiciones neutrales de tools

## 🎯 Objetivo

Usa este módulo para describir los contratos LLM y adaptar llamadas a acciones
tipadas sin acoplar definiciones a sus implementaciones.

## 📝 Descripción

`definitions/` contiene esquemas, bindings y contratos neutrales para las tools
de documentación e issues.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Model["Llamada del modelo"] --> Definition["Definición neutral"]
    Definition --> Binding["Binding: valida y adapta"]
    Binding --> Action["Acción inyectada"]
```

## ⚙️ Decisiones técnicas

- No importar clases concretas de acciones desde definiciones.
- Validar argumentos y adapta resultados en el binding.
- Mantener schemas neutrales respecto a SDKs.

## 📚 Módulos

- `documentation/`: definición y binding de `search_docs`.
- `issues/`: definición y binding de `create_issue`.

## 🧭 Navegación

- [← Tools de aplicación](../README.md)
- [↑ README principal](../../../../../README.md)
- Anterior: [Acciones](../actions/README.md)
- Siguiente: [Executor neutral](../executor/README.md)
