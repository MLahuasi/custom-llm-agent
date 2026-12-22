# 💬 Puerto de Chat

## 🎯 Objetivo

Usa `ChatInteractionPort` para desacoplar el flujo conversacional de la consola.

## 📝 Descripción

El contrato cubre la selección del modelo, lectura de turnos, chunks, comandos y
presentación de resultados y consumo, sin importar readline ni streams concretos.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Chat["ChatUseCase"] --> Port["ChatInteractionPort"]
    CLI["Adaptador CLI"] --> Port
```

## ⚙️ Decisiones técnicas

- Mantener la interpretación de comandos en el caso de uso.
- Conservar tipos de conversación y uso neutrales.
- No añadir persistencia ni lógica de proveedor al puerto.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Agentic Loop](../agentic-loop/README.md)
