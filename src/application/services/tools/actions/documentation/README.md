# 🔎 Acción de búsqueda documental

## 🎯 Objetivo

Usa `SearchDocsAction` para buscar contexto documental mediante servicios RAG
inyectados.

## 📝 Descripción

La acción recibe argumentos tipados, valida la entrada de búsqueda mediante las
políticas correspondientes y devuelve resultados serializables con fuentes.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Binding["search_docs binding"] --> Action["SearchDocsAction"]
    Action --> Rag["Servicio de contexto RAG"]
```

## ⚙️ Decisiones técnicas

- Mantener la acción independiente del esquema del proveedor.
- No registrar servicios RAG como tools por sí solos.
- Conservar la fuente y la sección de los resultados recuperados.

## 🧭 Navegación

- [← Acciones](../README.md)
- [↑ README principal](../../../../../../README.md)
- Siguiente: [Issues](../issues/README.md)
