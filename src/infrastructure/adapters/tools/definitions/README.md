# 📐 Definiciones de tools

## 🎯 Objetivo

Usa este módulo para localizar los esquemas neutrales y bindings de las tools
filesystem que se ofrecen al modelo.

## 📝 Descripción

`filesystem/` describe nombres, parámetros y validación de las cuatro tools
read-only. Sus bindings adaptan llamadas externas a acciones tipadas.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    LLM["Llamada del modelo"] --> Definition["Esquema y binding"]
    Definition --> Action["Acción filesystem"]
```

## ⚙️ Decisiones técnicas

- Mantener definiciones independientes de implementaciones concretas de acciones.
- Validar argumentos en la frontera LLM y devolver resultados serializables.
- Mantener la composición del catálogo en `executor/`.

## 🧭 Navegación

- [← Tools](../README.md)
- [↑ README principal](../../../../../README.md)
- Anterior: [Acciones de tools](../actions/README.md)
- Siguiente: [Composición de catálogos](../executor/README.md)
