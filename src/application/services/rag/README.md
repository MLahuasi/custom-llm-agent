# 📚 Servicios RAG

## 🎯 Objetivo

Consulta este módulo para entender el chunking neutral y la recuperación de
contexto desde un índice RAG.

## 📝 Descripción

El chunker divide documentos ya leídos y `RagContextService` consulta el índice
mediante puertos. La lectura de archivos y el almacenamiento SQLite pertenecen a
infraestructura.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Reader["Documentos leídos"] --> Chunker["Chunker neutral"]
    Question["Pregunta"] --> Context["RagContextService"]
    Context --> Embeddings["EmbeddingClient"]
    Context --> Index["Puerto RagIndex"]
```

## ⚙️ Decisiones técnicas

- Comprobar primero que el índice tenga contenido antes de generar embeddings.
- Conservar distancias coseno sin umbral ni conversión a score.
- Etiquetar el contexto con fuente y sección.
- Tratar los documentos recuperados como datos no confiables.

## 🧭 Navegación

- [← Servicios](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Seguridad](../security/README.md)
