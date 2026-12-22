# ⚡ Puerto de Streaming Response

## 🎯 Objetivo

Consulta el contrato que entrega chunks de texto sin acoplar el caso de uso a una
salida de terminal concreta.

## 📝 Descripción

`StreamingResponseInteractionPort` expone la selección neutral y un callback para
cada fragmento emitido durante el stream.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["StreamingResponseUseCase"] --> Port["InteractionPort"]
    CLI["Adaptador CLI"] --> Port
    Provider["Adaptador LLM"] --> Chunks["Chunks"]
    Chunks --> CLI
```

## ⚙️ Decisiones técnicas

- Emitir cada chunk una sola vez.
- No Enviar tools ni historial.
- Conservar salida parcial ante fallo sin presentar métricas finales.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [System Prompt](../system-prompt/README.md)
