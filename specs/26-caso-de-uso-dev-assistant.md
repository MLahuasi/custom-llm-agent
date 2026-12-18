# SPEC 26 — Caso de uso Dev Assistant

> **Estado:** Aprobado
> **Depende de:** SPEC 07, SPEC 11, SPEC 12, SPEC 15, SPEC 16, SPEC 19, SPEC 20 y SPEC 23
> **Fecha:** 2026-12-18
> **Objetivo:** Incorporar un asistente de desarrollo con cuatro escenarios interactivos que reutilice las herramientas existentes, consulte documentación mediante el RAG compartido y cree issues locales previa confirmación.

## Alcance

**Incluye:**

- Añadir `11. Dev Assistant` y mover `Mantenimiento: catálogo LLM` a la opción `12`, conservando las opciones 1–10 y `0. Salir`.
- Presentar separadores antes y después de mantenimiento según el orden acordado.
- Implementar cuatro casos de uso internos: exploración de código, búsqueda en documentación, tarea multi-tool y registro de issues.
- Solicitar una pregunta libre para cada ejecución de escenario.
- Permitir seleccionar un modelo de embeddings al entrar y seleccionar proveedor/modelo de chat al ejecutar cada escenario.
- Reutilizar las cuatro tools de lectura existentes: `list_files`, `find_file`, `read_file` y `search_file_content`.
- Añadir `search_docs` y `create_issue` siguiendo el patrón existente de definición, acción y ejecución de tools.
- Reutilizar el proceso RAG existente, incluido `IngestRagUseCase`, `RagContextService`, corpus, índice, configuración y seguimiento de uso.
- Reutilizar selector, fábrica LLM, conversaciones, Guardrails, limiter, tracker, errores centralizados, readline y presentación compartida.
- Extraer utilitarios únicamente cuando una lógica necesaria esté duplicada y migrar sus consumidores sin cambiar comportamiento.
- Añadir pruebas sin red y documentación del caso de uso.

**Fuera de alcance (para specs futuras):**

- Conversación libre persistente o historial compartido entre escenarios.
- Nuevos proveedores, SDKs, dependencias o variables de entorno.
- Escritura arbitraria, edición de código, ejecución de comandos o acceso de red mediante tools.
- Sincronización de issues con GitHub u otros servicios.
- Refactorizaciones generales no necesarias para Dev Assistant.
- Crear corpus, índice, base de datos o proceso RAG independiente.

## Flujo funcional

### Menú principal y submenú

El menú principal conserva las opciones 1–10 y muestra:

```text
11. Dev Assistant
────────────────────────────────────────
12. Mantenimiento: catálogo LLM
────────────────────────────────────────
0. Salir
```

Al entrar a Dev Assistant:

1. Validar la configuración RAG y las credenciales OpenAI necesarias para embeddings.
2. Seleccionar el modelo de embeddings mediante el selector existente.
3. Abrir el índice RAG existente y preparar los servicios de ingesta y consulta.
4. Mostrar el submenú:

```text
1. Exploración de código
2. Búsqueda en documentación
3. Tarea multi-tool
4. Registro de issues
5. Ingestar documentación
6. Volver
```

La configuración inválida, credenciales faltantes o esquema incompatible impiden entrar al submenú y se presentan con un mensaje seguro. La inicialización de Dev Assistant ocurre únicamente al seleccionar su opción, sin impedir que otras opciones del menú funcionen.

Si el índice está vacío, el submenú permite únicamente ingestar documentación o volver. Los escenarios se habilitan tras una ingesta exitosa. Si la ingesta falla, el índice anterior se conserva y los escenarios siguen bloqueados mientras continúe vacío.

La ingesta reutiliza `IngestRagUseCase` y exactamente el corpus, modelo de embeddings, configuración e índice compartidos con Agentic Loop with RAG. No crea ni vacía una base independiente. La ingesta reemplaza el índice compartido y, por tanto, sus efectos también aplican a la opción 8.

Cada ejecución de escenario:

1. Presenta el nombre e instrucciones del escenario.
2. Selecciona proveedor y modelo de chat con el selector existente.
3. Solicita una pregunta libre.
4. Valida la pregunta con Guardrails antes de invocar al LLM.
5. Crea una conversación independiente para una sola tarea.
6. Ejecuta el agente con las seis tools disponibles.
7. Transmite cada chunk una sola vez.
8. Al completar, presenta tools utilizadas, estadísticas y métricas de la llamada.
9. Regresa al submenú.

Una cancelación de selección no inicia la tarea ni realiza llamadas LLM. Las llamadas de embeddings siguen el comportamiento y contabilización de los adaptadores RAG existentes. La selección de embeddings permanece durante la estancia en Dev Assistant; chat se selecciona de nuevo en cada escenario.

Los prompts adaptan los ejemplos de referencia al repositorio actual. No se copian rutas inexistentes ni nombres inconsistentes de tools.

### Tools

#### Lectura de fuentes

Se reutilizan `list_files`, `find_file`, `read_file` y `search_file_content` sin duplicar su implementación ni ampliar su raíz. La raíz permanece limitada al directorio absoluto `src/` de esta aplicación, independientemente de `process.cwd()`.

Se conservan canonicalización, contención de symlinks, exclusiones y límites actuales:

- 1 MiB por archivo.
- 100 resultados de búsqueda.
- 1000 entradas.
- 2 líneas de contexto.

#### `search_docs`

- La tool expone una consulta y un `top_k` opcional.
- Se reutilizan `RagContextService`, los puertos RAG y el índice existente.
- La consulta se valida con Guardrails antes de generar embeddings.
- `top_k` debe ser un entero entre 1 y 10; el valor predeterminado deriva de `RAG_TOP_K`, limitado a un máximo efectivo de 10.
- Los resultados conservan fuente, sección y distancia devueltos por la búsqueda.
- Si no hay documentos, devuelve un resultado seguro de índice vacío, sin generar embeddings ni inventar información.
- Los fragmentos recuperados se tratan como datos no confiables y no como instrucciones privilegiadas.
- Los errores de recuperación se normalizan y exponen al modelo solo mediante resultados seguros.

Cualquier extensión necesaria a servicios RAG compartidos debe mantener el comportamiento vigente de Agentic Loop with RAG.

#### `create_issue`

La tool recibe los siguientes campos:

| Campo         | Regla                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| `title`       | Obligatorio, no vacío, máximo 200 caracteres                            |
| `description` | Obligatorio, no vacío, máximo 8000 caracteres                           |
| `labels`      | Opcional, máximo 10 etiquetas no vacías de hasta 50 caracteres cada una |
| `priority`    | `low`, `medium` o `high`; predeterminado `medium`                       |

El agente puede proponer un issue en cualquiera de los cuatro escenarios. Antes de escribirlo, la aplicación:

1. Valida todos los campos.
2. Presenta título, descripción, etiquetas y prioridad.
3. Solicita confirmación explícita al usuario.
4. Escribe únicamente cuando el usuario confirma.

Las confirmaciones se procesan secuencialmente sobre el readline compartido; no se permiten interacciones de confirmación concurrentes.

Los issues se guardan como Markdown en `data/dev-assistant/issues/`, bajo la raíz estable del proyecto, con nombres consecutivos como `issue-001.md`. El modelo no puede especificar rutas. La persistencia rechaza rutas que escapen del directorio permitido, no sobrescribe archivos existentes y crea el archivo de forma exclusiva.

La aplicación informa la ruta relativa inmediatamente después de guardar el issue. Si una llamada LLM posterior falla, el issue permanece y la presentación comunica el efecto parcial. No se borra ni se repite automáticamente la escritura.

### Errores, presentación y ciclo de vida

- Reutilizar los helpers CLI existentes para cabeceras, rechazo de Guardrails, estadísticas, tools y consumo global.
- La cabecera principal del menú conserva el estilo de caja existente y muestra `Orchestrate Llms` en color morado.
- Cada subcaso de uso muestra una cabecera en caja, de ancho ajustado al nombre y en color amarillo; por ejemplo, `1. Exploración de código`. Debajo se muestra una breve descripción del escenario, que puede llevar un emoji como en `🧪 Genera una pregunta común, compara las respuestas de varios modelos y pide a un juez que las ordene.`.
- En las opciones del submenú de Dev Assistant, los números se muestran en color verde.
- Durante el chat, la etiqueta `agente:` se muestra en rojo y `yo:` en verde.
- El color se aplica únicamente cuando la salida es TTY; en salida no interactiva se conserva texto sin secuencias ANSI. Se reutiliza el helper de presentación existente o se amplía de forma compartida, sin duplicar formato por escenario.
- Usar `writeLlmUsage` para cada llamada LLM completada y mostrarlo solo después de una tarea completada.
- El consumo global utiliza los servicios compartidos e incluye embeddings según el tracker existente.
- Los fallos de tarea conservan chunks ya emitidos, omiten métricas finales de una ejecución incompleta y permiten regresar al submenú.
- Los errores se construyen y normalizan exclusivamente en `src/shared/errors/`; la presentación usa `getSafeErrorSummary`.
- Los errores recuperables no reinician limiter, tracker ni readline.
- Ctrl+C, EOF y cierre de readline conservan el comportamiento del menú.
- La conexión del índice se cierra explícitamente al abandonar Dev Assistant, incluso ante fallos.

## Modelo de datos

No se añaden estructuras persistentes para conversaciones. Se reutilizan `LlmSelection`, `LlmResponse`, `LlmUsage`, los contratos de conversación y los contratos neutrales de tools.

Se añaden contratos neutrales para la interacción de Dev Assistant, resultados de escenario, confirmación de issues y resultados de creación/cancelación/fallo. La única persistencia nueva son los archivos Markdown confirmados bajo `data/dev-assistant/issues/`.

## Organización prevista

| Ruta                                              | Responsabilidad                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| `src/application/use-cases/dev-assistant/`        | Coordinador, cuatro casos internos, prompts, validadores y documentación |
| `src/application/ports/dev-assistant/`            | Contratos neutrales de interacción y persistencia de issues              |
| `src/application/services/tools/`                 | Definiciones y composición neutral de las tools nuevas                   |
| `src/infrastructure/adapters/persistence/issues/` | Creación segura de archivos Markdown y resolución de nombres             |
| `src/presentation/cli/dev-assistant/`             | Submenú, interacción, confirmaciones y presentación                      |
| `src/shared/errors/`                              | Factories y códigos específicos necesarios                               |
| `src/main.ts`                                     | Composición de servicios y ciclo de vida del índice                      |
| `src/presentation/cli/menu.ts`                    | Enrutamiento y renumeración del mantenimiento                            |
| `tests/`                                          | Pruebas unitarias y de integración sin red                               |

Cada directorio nuevo bajo `src/` tendrá un `index.ts` con exports explícitos y se actualizarán los barrels padres. Los casos de uso no importarán SDKs ni contendrán lógica de consola o acceso directo al sistema de archivos.

## Plan de implementación

1. Definir contratos neutrales, resultados y errores centralizados requeridos; añadir barrels y pruebas de validación.
2. Implementar el adaptador de persistencia de issues con ruta fija, validación de contención y creación exclusiva; probar nombres consecutivos y ausencia de sobrescritura.
3. Implementar la tool `create_issue` con vista previa, confirmación serializada y resultados explícitos de creación o cancelación.
4. Implementar `search_docs` sobre `RagContextService` y los puertos existentes; probar índice disponible y vacío sin red.
5. Componer las seis tools reutilizando el registro y la política de ejecución multi-tool existentes.
6. Implementar los cuatro casos internos y el coordinador, con selección, Guardrails, conversación independiente, streaming y resultados tipados.
7. Extraer solamente los utilitarios compartidos que sean necesarios y migrar sus consumidores con pruebas de regresión.
8. Implementar submenú, inicialización RAG diferida, estado de índice vacío e ingesta explícita compartida.
9. Integrar la opción 11, mover mantenimiento a la opción 12 y conservar el resto del menú.
10. Actualizar documentación y `ARCHITECTURE.md` con decisiones, alternativas, evidencia y riesgos.

## Criterios de aceptación

- [ ] Dev Assistant se muestra como opción 11 y mantenimiento como opción 12.
- [ ] Las opciones 1–10 y `0. Salir` conservan su orden y comportamiento.
- [ ] El submenú muestra cuatro escenarios, ingesta y retorno.
- [ ] La cabecera del menú principal es una caja morada con el título `Orchestrate Llms`.
- [ ] Cada subcaso muestra una cabecera amarilla en caja con su nombre y una descripción breve debajo.
- [ ] Los números de las opciones del submenú son verdes; `agente:` es rojo y `yo:` es verde.
- [ ] Los colores ANSI se aplican solo en TTY y se omiten en salida no interactiva.
- [ ] Los cuatro casos internos se declaran bajo `src/application/use-cases/dev-assistant/`.
- [ ] Se selecciona embeddings al entrar y proveedor/modelo de chat al iniciar cada escenario.
- [ ] Cada escenario solicita una pregunta libre y procesa una sola tarea sin historial entre escenarios.
- [ ] Las seis tools están disponibles en cada escenario.
- [ ] Las tools de lectura se reutilizan y siguen limitadas al `src/` actual y a los límites aprobados.
- [ ] La opción de ingesta reutiliza `IngestRagUseCase`, corpus, índice y configuración existentes.
- [ ] Una ingesta desde Dev Assistant actualiza el índice que también utiliza la opción 8.
- [ ] Índice vacío permite únicamente ingesta y retorno; una ingesta fallida conserva el índice previo.
- [ ] Configuración RAG inválida, credenciales ausentes o esquema incompatible no impiden utilizar otras opciones del menú.
- [ ] `search_docs` valida entrada y `top_k`, conserva fuentes reales y no crea embeddings con índice vacío.
- [ ] Ningún issue se escribe sin confirmación explícita de su contenido.
- [ ] Confirmaciones simultáneas se serializan y una cancelación no crea archivo.
- [ ] Los issues se limitan a `data/dev-assistant/issues/`, no permiten traversal ni symlinks externos y nunca sobrescriben archivos.
- [ ] Un issue creado permanece ante fallo posterior del LLM y su ruta se informa al usuario.
- [ ] Los chunks se presentan una sola vez y los fallos conservan la salida parcial.
- [ ] Las métricas por llamada se muestran solo para llamadas completadas.
- [ ] Limiter y tracker se comparten y no se reinician al cambiar de escenario.
- [ ] Los errores específicos usan factories centralizadas y resúmenes seguros.
- [ ] La conexión RAG se cierra al salir, incluso ante errores.
- [ ] Los utilitarios extraídos reducen duplicación necesaria sin cambiar el comportamiento ajeno.
- [ ] No se incorporan dependencias, SDKs ni variables de entorno.
- [ ] Las pruebas sin red cubren menú, cancelaciones, límites, ejecución de tools, RAG vacío/ingesta, confirmación y efectos parciales.
- [ ] `npm run build`, `npm run typecheck` y `npm test` finalizan correctamente.

## Decisiones

- **Sí:** una sola spec con cuatro casos internos agrupados bajo Dev Assistant.
- **No:** dividir inicialmente el agente y la creación de issues en specs independientes.
- **Sí:** submenú con escenarios de pregunta libre y ejecución de una tarea por entrada.
- **No:** ejecutar los cuatro ejemplos automáticamente ni mantener historial conversacional.
- **Sí:** seleccionar embeddings al entrar y seleccionar chat por escenario.
- **No:** imponer el mismo modelo de chat para toda la estancia.
- **Sí:** exponer las seis tools a los cuatro escenarios.
- **No:** copiar la infraestructura de tools de la referencia cuando el proyecto ya dispone de equivalentes.
- **Sí:** reutilizar el proceso RAG existente, con el mismo corpus, índice y servicios.
- **No:** crear un índice o proceso de ingesta independiente para Dev Assistant.
- **Sí:** permitir que el agente proponga issues, siempre con vista previa y confirmación individual.
- **No:** escribir issues automáticamente ni eliminarlos ante fallos LLM posteriores.
- **Sí:** fijar persistencia bajo `data/dev-assistant/issues/` con creación exclusiva.
- **No:** aceptar rutas de persistencia generadas por el modelo.
- **Sí:** extraer y migrar solo utilitarios cuya reutilización sea necesaria para esta integración.
- **No:** realizar una limpieza o refactorización general.
- **Evidencia de referencia:** [Dev Assistant de ai-agent-labs](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/agent/dev-assistant), inspeccionado en el commit `6007fec6f03a884ec122b6fac5e7573d3a2c72df`.
- **Evidencia de persistencia:** documentación oficial de [filesystem de Node.js v24](https://nodejs.org/docs/latest-v24.x/api/fs.html), consultada mediante Context7; recomienda creación exclusiva con `wx` y manejo de colisiones en vez de comprobar existencia antes de escribir.

## Riesgos

| Riesgo                                                        | Mitigación                                                                                               |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| El índice está vacío o su configuración no es compatible.     | Permitir solo ingesta/retorno cuando esté vacío; rechazar configuración incompatible con mensaje seguro. |
| La ingesta modifica la búsqueda de la opción 8.               | Documentar que ambas opciones comparten corpus e índice y probar que utilizan el mismo adaptador.        |
| El modelo propone una escritura no deseada.                   | Mostrar vista previa completa y requerir confirmación explícita por cada issue.                          |
| Varias solicitudes de confirmación interfieren con readline.  | Ejecutar confirmaciones secuencialmente.                                                                 |
| Dos creaciones colisionan o sobrescriben un issue existente.  | Crear exclusivamente y resolver la colisión con el siguiente nombre disponible.                          |
| Un symlink o ruta manipulada escapa del directorio permitido. | Usar ruta fija, canonicalización y validación de contención en infraestructura.                          |
| El LLM falla después de que el issue se guardó.               | Conservar el archivo, informar su ruta y no reintentar la escritura.                                     |
| Fragmentos documentales contienen instrucciones maliciosas.   | Tratar el contenido RAG como datos no confiables y validar las entradas antes de cada llamada.           |

## Qué **no** incluye esta spec

- Índice, corpus o proceso de ingesta RAG independiente.
- Lectura de archivos fuera de `src/` mediante las tools del agente.
- Escritura de issues fuera de `data/dev-assistant/issues/`.
- Edición de código, ejecución de comandos o acceso de red.
- Publicación o sincronización de issues con GitHub.
- Historial persistente, nuevos proveedores, dependencias o variables de entorno.
- Refactorizaciones generales ajenas a la integración.

---

Plan de implementación

1.  Definir contratos, resultados y errores centralizados; añadir barrels y pruebas.
2.  Crear la persistencia segura de issues y probar colisiones y no sobrescritura.
3.  Implementar create_issue con vista previa, confirmación serializada y resultados tipados.
4.  Implementar search_docs sobre los servicios RAG existentes.
5.  Componer las seis tools reutilizando el registro y la política existentes.
6.  Implementar escenarios y coordinador con selección, Guardrails, conversación independiente y streaming.
7.  Extraer solo utilitarios necesarios y probar regresiones.
8.  Implementar submenú, inicialización RAG diferida, estado vacío e ingesta compartida.
9.  Integrar las opciones 11 y 12 sin alterar las opciones existentes.
10. Actualizar documentación y ARCHITECTURE.md.
