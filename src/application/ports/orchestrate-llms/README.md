# 🧭 Puertos de Orchestrate LLMs

## 🎯 Objetivo

Usa estos contratos para modelar comparación, evaluación y selección dinámica de
modelos de forma neutral.

## 📝 Descripción

El módulo define entradas, resultados y puertos de interacción para los tres
flujos independientes de Orchestrate LLMs.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Flows["Comparison, Evaluation y Router"] --> Ports["Contratos neutrales"]
    CLI["Adaptadores CLI"] --> Ports
```

## ⚙️ Decisiones técnicas

- Mantener roles y categorías dentro de los contratos del módulo.
- No importar SDK ni incluir formato de consola en los resultados.
- Validar las respuestas externas antes de presentarlas.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Anterior: [Dev Assistant](../dev-assistant/README.md)
