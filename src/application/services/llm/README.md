# 🧠 Servicios LLM

## 🎯 Objetivo

Consulta este módulo para localizar selección, ejecución y seguimiento neutral de
operaciones LLM.

## 📝 Descripción

`llm/` agrupa la política de ejecución compartida, selección de modelos y
controles de consumo en memoria. La creación de clientes concretos permanece en
infraestructura.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Selection["selection/"] --> Factory["Fábrica de infraestructura"]
    Client["Adaptador LLM"] --> Execution["execution/"]
    Client --> Usage["usage/"]
```

## ⚙️ Decisiones técnicas

- Mantener la selección separada de la construcción de clientes.
- Reutilizar `execution/` para política neutral de tools y límites compartidos.
- Inyectar limiter y tracker; no crear singletons ocultos.
- Conservar costos desconocidos como `null`.

## 📚 Módulos

- `execution/`: límites, dispatch y acumulación neutral de uso.
- `selection/`: selección desde el catálogo activo.
- `usage/`: limiter y tracker de consumo LLM.

## 🧭 Navegación

- [← Servicios](../README.md)
- [↑ README principal](../../../../README.md)
- Anterior: [Conversaciones](../conversation/README.md)
- Siguiente: [RAG](../rag/README.md)
