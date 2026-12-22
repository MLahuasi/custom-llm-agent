# 💬 Puerto de Simple Call

## 🎯 Objetivo

Usa este contrato para recibir una selección LLM y una pregunta sin acoplar el
caso de uso a readline.

## 📝 Descripción

`SimpleCallInteractionPort` proporciona selección neutral de proveedor/modelo y
entrada de pregunta.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["SimpleCallUseCase"] --> Port["SimpleCallInteractionPort"]
    CLI["Adaptador CLI"] --> Port
```

## ⚙️ Decisiones técnicas

- Mantener la selección y la pregunta dentro de la frontera de interacción.
- No importar readline, SDKs ni detalles de presentación.
- Devolver selecciones neutrales o cancelación explícita.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Streaming Response](../streaming-response/README.md)
