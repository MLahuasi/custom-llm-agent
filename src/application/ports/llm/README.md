# 🧠 Contrato LLM

## 🎯 Objetivo

Consulta los contratos neutrales de solicitudes, respuestas, historial y clientes
LLM.

## 📝 Descripción

`LlmClient` ofrece `ask()` y `stream()`; los tipos asociados normalizan requests,
responses, uso, herramientas e historial sin tipos de SDK.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["Caso de uso"] --> Contract["LlmClient"]
    Adapter["Adaptador proveedor"] --> Contract
```

## ⚙️ Decisiones técnicas

- Mantener `prompt` como mensaje actual y el historial en `history`.
- Usar `maxTokensTools` para los límites de iteraciones con tools.
- No exponer errores ni modelos de datos propios del proveedor.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Catálogo LLM](../llm-catalog/README.md)
