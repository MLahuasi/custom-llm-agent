# 📚 Puerto de Agentic Loop con RAG

## 🎯 Objetivo

Usa este puerto para presentar una sesión RAG sin acoplar el caso de uso a la
interfaz CLI.

## 📝 Descripción

El contrato soporta selección OpenAI para embeddings, lectura de comandos,
streaming, fuentes recuperadas e información de sesión.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["AgenticLoopRagUseCase"] --> Port["InteractionPort"]
    CLI["Adaptador CLI"] --> Port
    UseCase --> Rag["Servicios y puertos RAG"]
```

## ⚙️ Decisiones técnicas

- Añadir el contexto recuperado solo a la solicitud actual.
- No exponer tools ni guardar fragmentos RAG en el historial confirmado.
- Mantener la gestión de conexiones fuera del puerto.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Dev Assistant](../dev-assistant/README.md)
