# 🧰 Tools disponibles para LLMs

## 🎯 Objetivo

Consulta esta guía para entender cómo se componen las tools de infraestructura
que cada caso de uso expone explícitamente al modelo.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Catalog["Compositor de catálogo"] --> Definitions["Definiciones y bindings"]
    Catalog --> Actions["Acciones"]
    Definitions --> Executor["Executor neutral de aplicación"]
```

Esta carpeta organiza explícitamente las capacidades que se pueden registrar
ante un modelo:

- `actions/` contiene las acciones de infraestructura; actualmente, las cuatro
  acciones read-only de `actions/filesystem/`.
- `definitions/` contiene los esquemas LLM y bindings de filesystem que validan
  argumentos e inyectan acciones tipadas.
- `executor/` contiene los compositores hermanos de los catálogos: el registro de
  filesystem (cuatro tools) y el registro de Dev Assistant (seis tools).

El executor neutral, `ToolBinding` y el registro genérico pertenecen a aplicación
en `src/application/services/tools/executor/`. Las capacidades internas que no
son tools LLM, como la contención de rutas, viven en
`src/infrastructure/adapters/filesystem/`; no se registran automáticamente.

Consulta [`actions/filesystem/README.md`](actions/filesystem/README.md) para
detalles de seguridad y límites de filesystem. No se incluyen tools de escritura,
comandos, red o bases de datos.

Los resultados de error serializables usan códigos centrales de
`custom-tool-errors.ts`; no incluyen stacks, mensajes de excepción, rutas
absolutas ni detalles internos. Consulta
[`src/shared/errors/README.md`](../../../shared/errors/README.md).

## ⚙️ Decisiones técnicas

- Componer los catálogos explícitamente para cada consumidor.
- Mantener el executor genérico en aplicación y las acciones que acceden al disco
  en infraestructura.
- No exponer capacidades internas como tools sin registrarlas de forma explícita.

## 📚 Guías de módulos

- [Acciones](actions/README.md)
- [Definiciones](definitions/README.md)
- [Composición de catálogos](executor/README.md)

## 🧭 Navegación

- [← Adaptadores](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Acciones filesystem](actions/filesystem/README.md)
