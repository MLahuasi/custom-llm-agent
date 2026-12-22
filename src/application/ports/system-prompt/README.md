# 🧠 Puerto de System Prompt

## 🎯 Objetivo

Usa este contrato para seleccionar un LLM en un caso cuyo prompt y contenido
analizado son fijos.

## 📝 Descripción

`SystemPromptInteractionPort` solo necesita seleccionar una configuración neutral
de proveedor y modelo.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["SystemPromptUseCase"] --> Port["Selection-only port"]
    CLI["Adaptador CLI"] --> Port
    UseCase --> Client["LlmClient.ask() con systemPrompt"]
```

## ⚙️ Decisiones técnicas

- Mantener `CODE_REVIEWER_PROMPT` en el caso de uso.
- Enviar el system prompt mediante `client.ask()`, no como configuración de
  fábrica.
- No añadir entrada libre al puerto mientras el contenido siga fijo.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
