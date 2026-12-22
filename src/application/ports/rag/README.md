# 📚 Puertos RAG

## 🎯 Objetivo

Consulta estos contratos para separar ingesta y recuperación RAG de lectura de
archivos, embeddings y almacenamiento concretos.

## 📝 Descripción

`RagDocumentReader`, `RagIndex` y los contratos de chunks, metadatos y resultados
son neutrales respecto a SQLite y a los SDK.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["Caso de uso RAG"] --> Ports["Puertos RAG"]
    Reader["Lector corpus"] --> Ports
    Persistence["Índice persistente"] --> Ports
```

## ⚙️ Decisiones técnicas

- Mantener SQL y extracción de filas en infraestructura.
- Reemplaza el índice completo atómicamente tras validar la ingesta.
- Conservar distancia coseno sin convertirla ni aplicar umbral.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Conversación CLI](../chat/README.md)
