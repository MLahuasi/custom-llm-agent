# 🗃️ Persistencia de issues

## 🎯 Objetivo

Consulta esta guía para conocer el almacenamiento local y acotado de issues
propuestos por Dev Assistant.

## 📝 Descripción

`MarkdownIssuePersistenceAdapter` implementa el puerto de persistencia mediante
archivos Markdown en `data/dev-assistant/issues/`. Los nombres se asignan
secuencialmente y los archivos existentes nunca se sobrescriben.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Action["CreateIssueAction"] --> Port["Puerto de persistencia"]
    Adapter["MarkdownIssuePersistenceAdapter"] --> Port
    Adapter --> Files["Archivos issue-NNN.md"]
```

## ⚙️ Decisiones técnicas

- Requiere confirmación explícita antes de guardar desde la CLI.
- Verificar que las rutas permanezcan dentro de la raíz estable del proyecto.
- Usar creación exclusiva para evitar sobrescribir issues ante colisiones.

## 🧭 Navegación

- [← Persistencia](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Catálogo LLM](../llm-catalog/README.md)
