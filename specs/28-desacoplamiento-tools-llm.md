# SPEC 28 — Desacoplamiento y organización de tools para LLMs

> **Estado:** Aprobado
> **Depende de:** SPEC 16, SPEC 19, SPEC 22 y SPEC 26
> **Fecha:** 2026-12-21
> **Objetivo:** Organizar las tools actuales mediante clases independientes con una interfaz común, composición explícita y ejecución neutral sin cambiar su comportamiento.

## Por qué existe esta spec

La implementación inicial concentró las cuatro acciones de filesystem en `FileSystemToolActions` y mezcló definiciones con factories que dependían de esa clase. Esta spec separa las operaciones para poder cambiarlas y probarlas independientemente, aclara qué recibe cada LLM y prepara una futura extracción del mecanismo neutral a un paquete npm.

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
├── actions/
│   ├── contracts.ts
│   ├── issue-validation.ts
│   ├── search-docs.action.ts
│   └── create-issue.action.ts
├── definitions/
│   ├── contracts.ts
│   ├── search-docs.definition.ts
│   ├── search-docs.binding.ts
│   ├── create-issue.definition.ts
│   └── create-issue.binding.ts
└── executor/
    ├── contracts.ts
    ├── tool-binding.ts
    ├── custom-tool-registry.ts
    └── registry-tool-executor.ts
```

La estructura sigue la separación `actions/`, `definitions/` y `executor/` de la referencia [ai-agent-labs Dev Assistant tools](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/agent/dev-assistant/tools), adaptada a las fronteras de capas de este repositorio. No se crean carpetas paralelas `bindings/` o `registry/`: los bindings pertenecen a `definitions/` y los compositores/registros a `executor/`.

- `actions/` contiene operaciones tipadas invocables por una tool LLM; no contiene esquemas ni conoce `LlmToolCall`.
- `definitions/` contiene esquemas neutrales y bindings que validan argumentos y adaptan resultados. Las definiciones no importan acciones concretas.
- `executor/` contiene contratos genéricos, binding genérico, registro, dispatch y composición. El executor no conoce nombres ni categorías concretas.
- `search_docs` consume los servicios RAG existentes; `create_issue` consume los puertos existentes.
- Los contratos existentes se reutilizan antes de introducir tipos equivalentes.

### Infraestructura

```text
src/infrastructure/adapters/tools/
├── index.ts
├── README.md
├── actions/
│   └── filesystem/
│       ├── contracts.ts
│       ├── filesystem-tool-context.ts
│       ├── list-files.action.ts
│       ├── find-file.action.ts
│       ├── read-file.action.ts
│       └── search-file-content.action.ts
├── definitions/
│   └── filesystem/
│       ├── definitions.ts
│       └── bindings.ts
└── executor/
    ├── filesystem-tool-registry.ts
    └── dev-assistant-tool-registry.ts
```

La infraestructura sigue la misma organización por responsabilidad que la referencia, sin trasladar a infraestructura el executor neutral de aplicación:

- `actions/filesystem/` contiene acciones de filesystem porque acceden a disco y dependen de capacidades de infraestructura.
- `definitions/filesystem/` contiene los cuatro esquemas LLM y sus bindings de frontera. No contiene servicios internos del filesystem.
- `executor/` contiene las dos factories de catálogo como módulos hermanos: `createFileSystemToolRegistry()` y `createDevAssistantToolRegistry()`.
- `src/infrastructure/adapters/filesystem/` conserva funcionalidades internas reutilizables —por ejemplo, `isPathContained`— que no son tools LLM y no forman parte de ningún catálogo por sí mismas.
- `filesystem-tool-context.ts` comparte configuración, seguridad y recorrido de las acciones; no registra herramientas ni conoce llamadas del modelo.

### Distinción de conceptos y fronteras

| Concepto             | Responsabilidad                                                                                                               | Ejemplos de esta spec                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Caso de uso          | Orquesta una interacción de aplicación y decide cuándo habilitar un catálogo.                                                 | Agentic Loop; Dev Assistant.                                |
| Tool expuesta al LLM | Capacidad con nombre, descripción, esquema y handler registrada explícitamente para un modelo.                                | `list_files`, `search_docs`, `create_issue`.                |
| Definición y binding | Describe y valida el contrato externo; convierte argumentos/resultados entre la frontera LLM y la acción tipada.              | Definición y binding de `search_docs`.                      |
| Acción               | Operación tipada que puede invocar el binding; no conoce JSON ni `LlmToolCall`.                                               | `SearchDocsAction`, `ReadFileAction`.                       |
| Capacidad interna    | Servicio, puerto o adaptador que una acción reutiliza; no se registra automáticamente ante el modelo.                         | `RagContextService`, `isPathContained`, persistencia local. |
| Executor             | Mecanismo neutral que despacha llamadas a bindings ya registrados; no resuelve nombres mediante lógica específica de negocio. | `RegistryToolExecutor`.                                     |

Los catálogos se componen por consumidor explícitamente. Los compositores de filesystem y Dev Assistant quedan al mismo nivel dentro de `infrastructure/adapters/tools/executor/`; no son casos de uso ni sustituyen la orquestación de `application/use-cases/`. Las pruebas reflejan las capas y ubicaciones de producción bajo `tests/application/...` y `tests/infrastructure/...`; su carpeta `tools/` agrupa pruebas y nunca constituye una implementación de herramientas.

### Duplicidades reutilizables

- `src/shared/utils/is-record.ts` centraliza la comprobación de objeto no nulo y no array.
- `src/infrastructure/adapters/filesystem/path-containment.ts` centraliza únicamente la comprobación de pertenencia a una raíz.
- `actions/issue-validation.ts` conserva las reglas compartidas de issues y se aplica en ambas fronteras.

Cada consumidor conserva sus validaciones de frontera, errores, canonicalización y políticas particulares.

## Plan de implementación

Los pasos 1–15 se consideran completados bajo la estructura anterior, pero la finalización global queda pendiente porque la disposición resultante contradice el requisito de estructura de referencia. Los pasos siguientes corrigen esa divergencia; no autorizan cambios de comportamiento:

16. Reorganizar los archivos de producción en `actions/`, `definitions/` y `executor/`, tanto en aplicación como en infraestructura, respetando la tabla de conceptos y los árboles anteriores. Mantener `src/infrastructure/adapters/filesystem/` para capacidades internas y no registrar esas capacidades automáticamente como tools LLM.
17. Mover las dos factories de catálogo a módulos hermanos en `infrastructure/adapters/tools/executor/`; verificar que filesystem conserva exactamente cuatro tools y Dev Assistant exactamente seis, y que cada caso de uso recibe solo el contrato de catálogo que necesita.
18. Migrar imports, barrels explícitos y pruebas a las nuevas rutas. Añadir o ajustar pruebas que demuestren la separación entre definición, binding, acción, executor y capacidad interna, además de preservar comportamiento, seguridad, confirmación serializada y catálogos.
19. Actualizar los README de tools, `ARCHITECTURE.md` y `AGENTS.md`: retirar la prohibición anterior de `actions/`, `definitions/` y `executor/`, documentar la estructura adoptada y explicar con ejemplos la diferencia entre tool LLM y capacidad interna. Registrar en `ARCHITECTURE.md` la referencia, alternativas consideradas, decisión y rationale.
20. Ejecutar la verificación completa (`npm run build`, `npm run typecheck`, `npm test` y `git diff --check`), revisar referencias antiguas y confirmar que no quedan archivos puente ni documentación contradictoria.

Cada paso debe dejar el sistema funcional y compilable, con sus pruebas correspondientes. Después de cada paso se revisa el diff antes de continuar.

## Criterios de aceptación

- [ ] Las seis acciones implementan `ToolAction` y usan argumentos y resultados tipados.
- [ ] Las acciones no reciben `LlmToolCall`, no contienen esquemas ni serializan JSON.
- [ ] Las definiciones no dependen de implementaciones concretas de acciones.
- [ ] El executor no conoce tools ni categorías concretas.
- [ ] Añadir o sustituir una acción compatible no requiere modificar el executor.
- [ ] El mecanismo genérico se puede probar sin inicializar la aplicación.
- [ ] La estructura de aplicación e infraestructura coincide con la organización aprobada.
- [ ] La estructura de producción sigue `actions/`, `definitions/` y `executor/` de la referencia adaptada.
- [ ] Las factories de los catálogos quedan en módulos hermanos y los casos de uso permanecen en su capa.
- [ ] Las capacidades internas (filesystem, RAG y persistencia) se distinguen de las tools registradas ante un LLM.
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
- **Sí:** estructura `actions/`, `definitions/` y `executor/`, alineada con la referencia Dev Assistant y adaptada a las fronteras de capas locales.
- **Sí:** distinguir tools LLM de funcionalidades internas reutilizables.
- **Sí:** mantener `create_issue` dentro de la categoría de tools `issues`.
- **Sí:** extraer únicamente duplicidades verificadas.
- **No:** un executor con `switch` sobre nombres de tools.
- **No:** una clase central que concentre todas las acciones.
- **No:** mezclar capacidades internas con catálogos LLM ni ubicar compositores de catálogos en niveles distintos.
- **No:** contratos duplicados si ya existen equivalentes.
- **No:** diseñar o publicar el futuro paquete npm dentro de esta spec.
- **No:** añadir mailer, cierre o actualización de issues.
- **Evidencia:** estructura actual, reglas de arquitectura del repositorio, specs relacionadas y referencia [ai-agent-labs Dev Assistant tools](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/agent/dev-assistant/tools), cuya estructura observada contiene `actions/`, `definitions/` y `executor/`.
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
16. Reorganizar la estructura de producción sin cambiar comportamiento.
17. Colocar las factories de catálogo al mismo nivel y verificar los catálogos de cuatro y seis tools.
18. Migrar imports, barrels y pruebas, comprobando las fronteras entre definición, binding, acción, executor y capacidad interna.
19. Actualizar READMEs, ARCHITECTURE.md y AGENTS.md para documentar la decisión y eliminar reglas contradictorias.
20. Ejecutar la verificación completa y buscar referencias o documentación obsoletas.
