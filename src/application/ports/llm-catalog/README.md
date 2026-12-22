# 🗂️ Puerto del catálogo LLM

## 🎯 Objetivo

Usa estos contratos para leer modelos activos e importar snapshots completos sin
acoplar aplicación a SQLite o CSV.

## 📝 Descripción

El módulo define los contratos neutrales de modelos y operaciones de importación
que consumen los casos de uso del catálogo.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["Caso de uso de catálogo"] --> Port["Contrato de catálogo"]
    Adapter["Persistencia CSV/SQLite"] --> Port
```

## ⚙️ Decisiones técnicas

- Conservar precios desconocidos como `null`.
- Validar snapshots completos antes de aplicar cambios.
- Mantener los detalles de almacenamiento en infraestructura.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [RAG](../rag/README.md)
