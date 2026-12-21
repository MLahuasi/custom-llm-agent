# SPEC 28 — Desacoplamiento y organización de tools para LLMs

> **Estado:** Aprobado
> **Depende de:** SPEC 16, SPEC 19, SPEC 22 y SPEC 26
> **Fecha:** 2026-12-21
> **Objetivo:** Organizar las tools actuales mediante clases independientes con una interfaz común, composición explícita y ejecución neutral sin cambiar su comportamiento.

## Por qué existe esta spec

La implementación actual concentra las cuatro acciones de filesystem en `FileSystemToolActions` y mezcla definiciones con factories que dependen de esa clase. La reorganización permitirá cambiar y probar cada operación independientemente, aclarar qué recibe cada LLM y preparar una futura extracción del mecanismo neutral a un paquete npm.

## Alcance

**Incluye:**

- Refactorizar las seis tools actuales enviadas a los LLM:
  - `list_files`.
  - `find_file`.
  - `read_file`.
  - `search_file_content`.
  - `search_docs`.
  - `create_issue`.
- Crear una clase por acción que implemente una interfaz común.
- Separar esquemas, acciones, adaptación de llamadas, registro y ejecución.
- Mantener composición explícita de los catálogos actuales.
- Reutilizar funcionalidades internas mediante contratos e inyección, sin convertirlas automáticamente en tools LLM.
- Extraer duplicidades verificadas de comprobación de objetos, contención de rutas y validación de issues.
- Migrar consumidores, pruebas, barrels e imports.
- Actualizar la documentación y las decisiones arquitectónicas afectadas.
- Conservar el comportamiento funcional y observable actual.

**Fuera de alcance (para specs futuras):**

- Crear, empaquetar, publicar o versionar un paquete npm.
- Reorganizar la selección, configuración o construcción de clientes LLM.
- Añadir tools o capacidades nuevas.
- Añadir mailer, cierre o actualización de issues.
- Cambiar proveedores, SDKs, dependencias o variables de entorno.
- Crear plugins, decoradores, descubrimiento automático o carga dinámica.
- Unificar lectores o políticas que no sean equivalentes.
- Refactorizar adaptadores ajenos a las duplicidades identificadas.

## Modelo de datos y contratos

No se añade persistencia ni se cambia el formato de resultados existente.

### Contrato común de acción

Se introduce `ToolAction<TArguments, TResult>` con el método:

```ts
execute(arguments: TArguments): Promise<TResult>;
```

Cada acción recibe dependencias por constructor, consume argumentos tipados y devuelve resultados tipados. No recibe `LlmToolCall`, no contiene esquemas LLM ni serializa JSON.

Clases previstas:

- `ListFilesAction`.
- `FindFileAction`.
- `ReadFileAction`.
- `SearchFileContentAction`.
- `SearchDocsAction`.
- `CreateIssueAction`.

Se reutilizan los contratos existentes cuando sean adecuados. Solo se añaden argumentos o resultados tipados que no estén ya representados correctamente.

### Composición neutral

Cada tool expuesta al LLM se compone explícitamente a partir de:

- Una definición neutral con nombre, descripción y esquema.
- Una acción compatible con `ToolAction`.
- Validación de argumentos.
- Adaptación y serialización del resultado.

La composición produce el `CustomTool` existente. El registro valida nombres duplicados y expone las definiciones y el executor. El executor no importa acciones ni definiciones concretas.

### Tools y funcionalidades reutilizables

Una tool LLM es una capacidad registrada que el modelo puede solicitar. Una funcionalidad reutilizable es un servicio, puerto, operación o adaptador que una acción puede consumir.

Una funcionalidad reutilizable no queda expuesta al modelo salvo que se declare y registre explícitamente una tool para ella. `create_issue` es una tool de la categoría `issues`, aunque su adaptador actual persista Markdown.

## Organización prevista

### Aplicación

```text
src/application/services/tools/
├── index.ts
├── contracts.ts
├── tool-binding.ts
├── custom-tool-registry.ts
├── registry-tool-executor.ts
├── documentation/
│   ├── index.ts
│   ├── contracts.ts
│   ├── search-docs.definition.ts
│   ├── search-docs.action.ts
│   └── search-docs.binding.ts
└── issues/
    ├── index.ts
    ├── contracts.ts
    ├── issue-validation.ts
    ├── create-issue.definition.ts
    ├── create-issue.action.ts
    └── create-issue.binding.ts
```

La estructura se mantiene plana. No se crean subdirectorios `actions/`, `definitions/`, `bindings/`, `registry/` o `executor/`.

- Los archivos directamente bajo `tools/` contienen el mecanismo genérico.
- `documentation/` contiene la tool `search_docs` sobre los servicios RAG existentes.
- `issues/` contiene la tool `create_issue` sobre los puertos existentes.
- Los contratos existentes se reutilizan antes de introducir tipos equivalentes.

### Infraestructura

```text
src/infrastructure/adapters/tools/
├── index.ts
├── README.md
├── dev-assistant-tool-registry.ts
└── filesystem/
    ├── index.ts
    ├── README.md
    ├── contracts.ts
    ├── definitions.ts
    ├── filesystem-tool-registry.ts
    ├── filesystem-tool-context.ts
    ├── list-files.action.ts
    ├── find-file.action.ts
    ├── read-file.action.ts
    └── search-file-content.action.ts
```

- `definitions.ts` contiene únicamente los cuatro esquemas de filesystem.
- Cada archivo `.action.ts` contiene una acción independiente.
- `filesystem-tool-context.ts` comparte configuración, seguridad y recorrido necesarios, sin concentrar las acciones.
- `filesystem-tool-registry.ts` compone las cuatro tools de filesystem.
- `dev-assistant-tool-registry.ts` compone las cuatro tools de filesystem y las dos tools de aplicación.
- No se introducen subdirectorios `actions/`, `definitions/`, `bindings/` o `support/` en infraestructura.

### Duplicidades reutilizables

- `src/shared/utils/is-record.ts` centraliza la comprobación de objeto no nulo y no array.
- `src/infrastructure/adapters/filesystem/path-containment.ts` centraliza únicamente la comprobación de pertenencia a una raíz.
- `src/application/services/tools/issues/issue-validation.ts` centraliza las reglas de campos normalizados de issues.

Cada consumidor conserva sus validaciones de frontera, errores, canonicalización y políticas particulares.

## Plan de implementación

1. Añadir pruebas de caracterización sin red para esquemas, argumentos, resultados, errores, límites, confirmaciones y catálogos.
2. Incorporar `ToolAction` y la composición genérica, probándolos con una acción ficticia.
3. Separar registro y executor sin cambiar la política compartida `executeToolCalls()`.
4. Extraer la comprobación de objetos y migrar solo los consumidores relacionados.
5. Extraer la comprobación de contención y migrar filesystem, lector RAG y persistencia de issues conservando sus políticas.
6. Extraer las reglas compartidas de issues y mantener la validación en ambas fronteras.
7. Separar el contexto seguro de filesystem de las cuatro acciones y caracterizar diferencias de orden, truncamiento y errores.
8. Migrar `list_files` a definición, acción y adaptación independientes.
9. Migrar `find_file` al mismo patrón.
10. Migrar `read_file` al mismo patrón.
11. Migrar `search_file_content` al mismo patrón.
12. Migrar `search_docs` dentro de `documentation/`, conservando Guardrails y recuperación RAG.
13. Migrar `create_issue` dentro de `issues/`, conservando confirmación explícita y serializada.
14. Completar las factories de filesystem y Dev Assistant, manteniendo cuatro y seis tools respectivamente.
15. Retirar `FileSystemToolActions` y componentes sustituidos después de migrar sus consumidores, sin fachadas ni archivos puente.
16. Actualizar barrels, imports, pruebas, READMEs y referencias en `ARCHITECTURE.md` y `AGENTS.md`.

Cada paso debe dejar el sistema funcional y compilable, con sus pruebas correspondientes.

## Criterios de aceptación

- [ ] Las seis acciones implementan `ToolAction` y usan argumentos y resultados tipados.
- [ ] Las acciones no reciben `LlmToolCall`, no contienen esquemas ni serializan JSON.
- [ ] Las definiciones no dependen de implementaciones concretas de acciones.
- [ ] El executor no conoce tools ni categorías concretas.
- [ ] Añadir o sustituir una acción compatible no requiere modificar el executor.
- [ ] El mecanismo genérico se puede probar sin inicializar la aplicación.
- [ ] La estructura de aplicación e infraestructura coincide con la organización aprobada.
- [ ] Las funcionalidades internas se pueden reutilizar sin registrarse como tools LLM.
- [ ] Aplicación no importa infraestructura.
- [ ] Agentic Loop conserva las cuatro tools de filesystem y Dev Assistant conserva sus seis tools.
- [ ] Nombres, descripciones, esquemas, valores predeterminados, resultados y errores observables se conservan.
- [ ] Se preservan límites, exclusiones, canonicalización y controles de symlinks.
- [ ] `search_docs` mantiene Guardrails, fuentes, distancias y comportamiento ante índice vacío.
- [ ] `create_issue` mantiene confirmación explícita y serializada.
- [ ] Un issue creado permanece ante un fallo LLM posterior.
- [ ] La ejecución multi-call sigue usando `executeToolCalls()` sin duplicar su política.
- [ ] No quedan `FileSystemToolActions`, factories sustituidas ni archivos puente.
- [ ] Los barrels son explícitos y los imports respetan las fronteras del proyecto.
- [ ] Las pruebas de equivalencia y desacoplamiento no requieren red.
- [ ] `npm run build`, `npm run typecheck` y `npm test` finalizan correctamente.

## Decisiones

- **Sí:** una clase por acción con una interfaz común.
- **Sí:** composición y registro explícitos de las tools enviadas a los LLM.
- **Sí:** estructura plana por categoría en aplicación e infraestructura.
- **Sí:** distinguir tools LLM de funcionalidades internas reutilizables.
- **Sí:** mantener `create_issue` dentro de la categoría de tools `issues`.
- **Sí:** extraer únicamente duplicidades verificadas.
- **No:** un executor con `switch` sobre nombres de tools.
- **No:** una clase central que concentre todas las acciones.
- **No:** carpetas por cada responsabilidad cuando bastan archivos.
- **No:** contratos duplicados si ya existen equivalentes.
- **No:** diseñar o publicar el futuro paquete npm dentro de esta spec.
- **No:** añadir mailer, cierre o actualización de issues.
- **Evidencia:** estructura actual, reglas de arquitectura del repositorio, specs relacionadas y referencia `ai-agent-labs` inspeccionada en el commit `6007fec6f03a884ec122b6fac5e7573d3a2c72df`.
- **Evidencia de TypeScript:** la documentación oficial consultada mediante Context7 describe las interfaces como contratos estáticos estructurales; por tanto, se mantienen validaciones en runtime para datos externos.

## Riesgos

| Riesgo                                                       | Mitigación                                                                                    |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Cambiar JSON o errores al separar la adaptación.             | Añadir pruebas de caracterización antes de migrar las tools.                                  |
| Alterar la seguridad al compartir contención de rutas.       | Compartir solo la comprobación de pertenencia y conservar canonicalización y errores locales. |
| Cambiar orden o truncamiento del recorrido.                  | Caracterizar cada operación por separado antes de extraer código.                             |
| Perder la serialización de confirmaciones de issues.         | Conservar una instancia de acción por registro y probar llamadas concurrentes.                |
| Introducir abstracciones anticipadas para el paquete futuro. | Limitar el mecanismo a las seis tools actuales y sus necesidades comprobadas.                 |
| Introducir ciclos o romper superficies públicas.             | Mantener barrels explícitos y verificar imports de todos los consumidores.                    |

## Qué **no** incluye esta spec

- Crear, empaquetar o publicar el futuro paquete npm.
- Cambiar clientes, proveedores o configuración LLM.
- Añadir nuevas tools, mailer o acciones de gestión de issues.
- Ampliar permisos de filesystem o añadir red, comandos o escritura arbitraria.
- Añadir plugins, descubrimiento automático o carga dinámica.
- Refactorizar adaptadores no relacionados con las duplicidades identificadas.

---

Plan de implementación

1.  Añadir pruebas de caracterización sin red.
2.  Introducir ToolAction y composición genérica.
3.  Separar registro y executor.
4.  Extraer comprobación de objetos.
5.  Extraer comprobación de contención de rutas.
6.  Extraer validación compartida de issues.
7.  Separar contexto de filesystem de las acciones.
8.  Migrar list_files.
9.  Migrar find_file.
10. Migrar read_file.
11. Migrar search_file_content.
12. Migrar search_docs.
13. Migrar create_issue.
14. Completar factories y catálogos.
15. Retirar componentes sustituidos.
16. Actualizar barrels, pruebas y documentación.
