# 🧰 Utilidades CLI

## 🎯 Objetivo

Usa estas utilidades para reutilizar entrada, navegación visual y presentación
compartida entre los items de la CLI.

## 📝 Descripción

`utils/` agrupa selector LLM, lectura/cancelación, colores con detección TTY,
cabeceras y formatos de uso, conversaciones, Guardrails y RAG.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Menu["menu.ts"] --> Items["items/<caso>/"]
    Items --> Utils["utils/"]
    Utils --> Output["Writable compartido"]
```

## ⚙️ Decisiones técnicas

- Recibir dependencias compartidas por parámetro; no crear singletons.
- Usar ANSI solo cuando la salida es TTY.
- Mantener los formateadores comunes en esta carpeta y evitar duplicarlos en items.
- No cerrar el readline que pertenece al menú.

## 📚 Utilidades

- `llm-selector.ts`: selección neutral de proveedor y modelo.
- `input-utils.ts`: lectura compartida, cancelación y cierre.
- `display-utils.ts` y `colors.ts`: cabeceras, limpieza y formato TTY.
- `usage-utils.ts`: consumo por llamada y de sesión.
- `conversation-utils.ts`: estadísticas, tools, historial y resumen.
- `guardrails-utils.ts`: rechazo seguro de prompts.
- `rag-utils.ts`: presentación de fuentes e ingesta.

## 🧭 Navegación

- [← CLI](../README.md)
- [↑ README principal](../../../../README.md)
