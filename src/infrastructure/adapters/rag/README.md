# 📚 Lectura del corpus RAG

## 🎯 Objetivo

Consulta este módulo para entender cómo se leen los documentos locales que
alimentan la ingesta RAG.

## 📝 Descripción

`FixedRagCorpusReader` implementa `RagDocumentReader` para el corpus fijo
`data/rag/sample_docs/`. Lee solo archivos Markdown del nivel superior, los
ordena por nombre y rechaza enlaces simbólicos que escapen de la raíz.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["IngestRagUseCase"] --> Port["RagDocumentReader"]
    Reader["FixedRagCorpusReader"] --> Port
    Reader --> Corpus["Corpus Markdown fijo"]
```

## ⚙️ Decisiones técnicas

- Mantener la ruta del corpus fija; no la derivar de `process.cwd()`.
- Si falla un archivo, falla la lectura completa; no devuelvas un corpus parcial.
- Mantener la lectura separada del chunking y de la persistencia SQLite.

## 🧭 Navegación

- [← Adaptadores](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Persistencia](../persistence/README.md)
