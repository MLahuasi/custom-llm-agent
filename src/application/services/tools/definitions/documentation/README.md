# 🔎 Definición de `search_docs`

## 🎯 Objetivo

Consulta el contrato de la tool `search_docs` y su adaptación a la acción
documental tipada.

## 📝 Descripción

El módulo define nombre, descripción y parámetros neutrales, y proporciona un
binding que valida la llamada y delega en `SearchDocsAction`.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Definition["search-docs.definition.ts"] --> Binding["search-docs.binding.ts"]
    Binding --> Action["SearchDocsAction inyectada"]
```

## ⚙️ Decisiones técnicas

- Mantener la definición independiente de infraestructura y del SDK LLM.
- Inyectar la acción compatible; no la construir dentro del binding.
- Devolver resultados seguros y serializables.

## 🧭 Navegación

- [← Definiciones](../README.md)
- [↑ README principal](../../../../../../README.md)
- Siguiente: [Definición de issues](../issues/README.md)
