# Tools disponibles para LLMs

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
