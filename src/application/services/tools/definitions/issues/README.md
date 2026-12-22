# 📝 Definición de `create_issue`

## 🎯 Objetivo

Consulta el contrato de la tool `create_issue` y la adaptación de sus argumentos
a la acción tipada de issues.

## 📝 Descripción

El módulo define el esquema neutral para la propuesta y su binding de validación
y delegación hacia `CreateIssueAction`.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Definition["create-issue.definition.ts"] --> Binding["create-issue.binding.ts"]
    Binding --> Action["CreateIssueAction inyectada"]
```

## ⚙️ Decisiones técnicas

- No importar ni construir infraestructura desde el binding.
- Validar datos antes de ejecutar la acción.
- Mantener la confirmación explícita dentro del flujo de aplicación.

## 🧭 Navegación

- [← Definiciones](../README.md)
- [↑ README principal](../../../../../../README.md)
