# 🧾 Persistencia del catálogo LLM

## 🎯 Objetivo

Usa este módulo para conocer la lectura del CSV fuente y la proyección local
SQLite del catálogo de modelos.

## 📝 Descripción

`csv-reader.ts` interpreta snapshots completos y `sqlite-adapter.ts` implementa
los puertos de catálogo. El CSV versionado bajo `data/` es la fuente de verdad;
SQLite es una proyección de consulta e importación local.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    CSV["CSV versionado"] --> Reader["Lector y validación"]
    Reader --> UseCase["Importación de catálogo"]
    UseCase --> Port["Puertos de catálogo"]
    SQLite["Adaptador SQLite"] --> Port
```

## ⚙️ Decisiones técnicas

- Validar el snapshot completo antes de escribir.
- Aplicar importaciones en una transacción; desactivar modelos omitidos, no los
  elimina físicamente.
- Mantener la base local separada del índice SQLite de RAG.

## 🧭 Navegación

- [← Persistencia](../README.md)
- [↑ README principal](../../../../../README.md)
- Anterior: [Issues locales](../issues/README.md)
- Siguiente: [Persistencia RAG](../rag/README.md)
