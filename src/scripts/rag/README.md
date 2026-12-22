# 📚 Ingesta RAG

## 🎯 Objetivo

Ejecuta la ingesta no interactiva del corpus RAG mediante el caso de uso
compartido.

## 📝 Descripción

`ingest.cli.ts` es el punto de entrada de `npm run ingest`. Compone la lectura del
corpus, cliente de embeddings e índice y llama al mismo `IngestRagUseCase` que
usa el comando `/ingest` del menú.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    CLI["npm run ingest"] --> Entry["ingest.cli.ts"]
    Entry --> UseCase["IngestRagUseCase"]
    UseCase --> Embeddings["EmbeddingClient"]
    UseCase --> Index["Puerto RagIndex"]
```

## ⚙️ Decisiones técnicas

- Usar el corpus fijo `data/rag/sample_docs/`.
- Generar y validar todos los embeddings antes de solicitar reemplazo atómico.
- No mantener una transacción SQLite abierta durante llamadas al proveedor.
- Conservar el índice previo ante una ingesta vacía o un fallo anterior a la
  persistencia.

## 🧭 Navegación

- [← Scripts](../README.md)
- [↑ README principal](../../../README.md)
- Anterior: [Importación del catálogo LLM](../llm-catalog/README.md)
