# 📦 Importación del catálogo LLM

## 🎯 Objetivo

Usa este comando para validar y aplicar un snapshot CSV del catálogo local de
modelos.

## 📝 Descripción

`import.ts` es el punto de entrada de `npm run catalog:import`. La operación
reutiliza el caso `ImportLlmCatalogUseCase` y el flujo de previsualización y
confirmación del catálogo.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    CLI["npm run catalog:import -- <ruta-csv>"] --> Entry["import.ts"]
    Entry --> UseCase["ImportLlmCatalogUseCase"]
    UseCase --> Persistence["Puerto y adaptador de catálogo"]
```

## ⚙️ Decisiones técnicas

- Validar el snapshot completo antes de escribir.
- Aplicar cambios en una transacción y conservar el estado previo ante fallos.
- Mantener la fuente CSV versionada separada de la proyección SQLite local.

## 🧭 Navegación

- [← Scripts](../README.md)
- [↑ README principal](../../../README.md)
- Siguiente: [Ingesta RAG](../rag/README.md)
