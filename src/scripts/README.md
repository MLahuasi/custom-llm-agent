# 🛠️ Scripts operativos

## 🎯 Objetivo

Usa esta guía para identificar los comandos de consola que realizan tareas
operativas fuera del menú interactivo.

## 📝 Descripción

`src/scripts/` agrupa los puntos de entrada CLI invocados desde los scripts de
`package.json`. Actualmente incluye la importación del catálogo de modelos y la
ingesta del corpus RAG.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Npm["npm run ..."]
    Script["src/scripts/<br/>punto de entrada"]
    UseCase["Caso de uso"]
    Adapter["Puertos y adaptadores"]

    Npm --> Script
    Script --> UseCase
    UseCase --> Adapter
```

## ⚙️ Decisiones técnicas

- Reutiliza los casos de uso existentes; no dupliques sus flujos en los scripts.
- Carga la configuración mediante el módulo compartido de entorno.
- Conserva el ciclo de vida y cierre explícito de los recursos abiertos por la
  operación.

## 📚 Comandos

| Comando | Punto de entrada | Propósito |
| --- | --- | --- |
| `npm run catalog:import -- <ruta-csv>` | `llm-catalog/import.ts` | Validar y aplicar un snapshot CSV del catálogo LLM. |
| `npm run ingest` | `rag/ingest.cli.ts` | Ejecutar la ingesta RAG mediante el caso de uso compartido. |

## 🧭 Navegación

- [← Código fuente](../README.md)
- [↑ README principal](../../README.md)
- Anterior: [Presentación](../presentation/README.md)
- [Aplicación](../application/README.md)
