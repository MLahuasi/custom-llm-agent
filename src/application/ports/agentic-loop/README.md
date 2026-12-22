# 🤖 Puerto de Agentic Loop

## 🎯 Objetivo

Consulta el contrato de interacción que permite ejecutar Agentic Loop sin acoplar
el caso de uso a la CLI.

## 📝 Descripción

El puerto define operaciones de selección, lectura de comandos, entrega de
chunks y presentación de resultados de la sesión.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["AgenticLoopUseCase"] --> Port["InteractionPort"]
    CLI["Adaptador CLI"] --> Port
    UseCase --> Registry["Registro de tools inyectado"]
```

## ⚙️ Decisiones técnicas

- Inyectar el catálogo explícito de tools; mantener el acceso al filesystem fuera
  del puerto.
- Mantener comandos y presentación fuera del contrato de tools.
- Conservar únicamente turnos exitosos en la conversación.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Agentic Loop con RAG](../agentic-loop-rag/README.md)
