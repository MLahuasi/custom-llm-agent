# 🧰 Puertos de Dev Assistant

## 🎯 Objetivo

Consulta los contratos neutrales que permiten confirmar y persistir issues
propuestos por Dev Assistant.

## 📝 Descripción

`contracts.ts` define los datos de interacción y persistencia requeridos por la
acción de issues, sin depender de archivos Markdown ni de una CLI concreta.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Action["CreateIssueAction"] --> Ports["Contratos de issues"]
    CLI["Confirmación CLI"] --> Ports
    Persistence["Adaptador local"] --> Ports
```

## ⚙️ Decisiones técnicas

- Exigir confirmación antes de persistir.
- Mantener la raíz y el formato de archivo dentro de infraestructura.
- Usar contratos neutrales para permitir pruebas sin filesystem real.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Orchestrate LLMs](../orchestrate-llms/README.md)
