# 📝 Acciones de issues

## 🎯 Objetivo

Consulta este módulo para conocer la acción tipada que propone y persiste issues
locales con confirmación.

## 📝 Descripción

`CreateIssueAction` valida datos del issue y coordina puertos de interacción y
persistencia. La acción no decide por sí sola cómo mostrar la confirmación.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Binding["create_issue binding"] --> Action["CreateIssueAction"]
    Action --> Interaction["Puerto de confirmación"]
    Action --> Persistence["Puerto de persistencia"]
```

## ⚙️ Decisiones técnicas

- Validar en la frontera con el modelo y conservar validación antes de persistir.
- Exigir confirmación explícita.
- Conservar serialización de operaciones para evitar nombres o escrituras
  concurrentes conflictivas.

## 🧭 Navegación

- [← Acciones](../README.md)
- [↑ README principal](../../../../../../README.md)
