# SPEC 23 — Caso de uso Agentic Loop con RAG

> **Estado:** Aprobado
> **Depende de:** SPEC 03, SPEC 10, SPEC 11, SPEC 12, SPEC 15, SPEC 19, SPEC 20, SPEC 22
> **Fecha:** 2026-12-17
> **Objetivo:** Incorporar una conversación RAG con OpenAI sobre documentación local, respetando las capas existentes y ubicando la documentación junto a cada caso de uso.

## Alcance

**Incluye:**

- Activar `8. Agentic Loop with RAG`.
- Implementar ingesta reutilizable desde `/ingest` y `npm run ingest`.
- Incorporar el corpus de referencia en `data/rag/sample_docs/`.
- Persistir chunks y embeddings mediante SQLite y `sqlite-vec`.
- Implementar la conexión y extracción de datos RAG exclusivamente en infraestructura.
- Usar OpenAI con modelos de embeddings activos de tipo `embedding` consultados desde el catálogo; el índice requiere 1536 dimensiones.
- Recuperar contexto antes de cada pregunta y responder en streaming con fuentes.
- Reutilizar conversaciones, Guardrails, selector, factory, errores, limiter, tracker y presentación compartida.
- Trasladar la documentación de `docs/use-cases/` a los directorios de implementación.
- Añadir pruebas sin red y actualizar documentación.

**Fuera de alcance:**

- Tools RAG invocadas por el modelo.
- Otros proveedores de embeddings y vectores incompatibles con el índice de 1536 dimensiones.
- Corpus configurables, ingesta incremental y búsqueda recursiva.
- Persistencia de conversaciones, recorte automático y reintentos automáticos.
- Generación de `chunks-preview.json`.
- Cambios funcionales en los demás casos de uso.

## Arquitectura y organización

### Distribución de responsabilidades

| Ubicación                                            | Responsabilidad                                                                |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/application/ports/rag/`                         | Contratos neutrales del corpus, índice e interacción.                          |
| `src/application/services/rag/`                      | Chunking, coordinación de recuperación y construcción del contexto.            |
| `src/application/use-cases/ingest-rag/`              | Orquestación de la ingesta.                                                    |
| `src/application/use-cases/agentic-loop-rag/`        | Sesión conversacional, comandos y validación de preguntas.                     |
| `src/application/use-cases/agentic-loop-rag/prompt/` | Prompts exclusivos del caso de uso.                                            |
| `src/infrastructure/adapters/rag/`                   | Lectura segura del corpus fijo.                                                |
| `src/infrastructure/adapters/persistence/rag/`       | Conexión, esquema, transacciones, escritura y extracción de datos vectoriales. |
| `src/presentation/cli/agentic-loop-rag.ts`           | Adaptador de interacción CLI.                                                  |
| `src/presentation/cli/rag-utils.ts`                  | Presentación reutilizable de fuentes y resultados de ingesta.                  |
| `src/scripts/rag/ingest.cli.ts`                      | Entrada y composición del comando independiente.                               |
| `data/rag/sample_docs/`                              | Documentos de muestra versionados.                                             |
| `data/rag/rag-vectors.sqlite`                        | Índice local no versionado.                                                    |

### Persistencia RAG en infraestructura

`src/infrastructure/adapters/persistence/rag/` implementará los puertos de aplicación y será responsable de:

- Abrir y cerrar conexiones SQLite.
- Cargar la extensión `sqlite-vec`.
- Crear y validar el esquema.
- Comprobar compatibilidad del índice.
- Guardar chunks, embeddings y metadatos.
- Reemplazar el índice mediante una transacción.
- Consultar disponibilidad y cantidad de chunks.
- Ejecutar búsqueda vectorial.
- Extraer filas y convertirlas a contratos neutrales.
- Traducir fallos técnicos a errores centrales seguros.

Los casos de uso y servicios de aplicación no importarán `better-sqlite3`, `sqlite-vec`, tipos de conexión ni filas SQL.

Las dependencias se crearán en los puntos de composición y se inyectarán explícitamente, sin conexiones o servicios singleton ocultos.

Se actualizarán `main.ts`, menú, selector, configuración, errores centrales y barrels afectados. Cada directorio nuevo bajo `src/` tendrá `index.ts` con exports explícitos.

## Documentación junto a los casos de uso

### Migración

| Origen                               | Destino                                                                           |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| `docs/use-cases/agentic-loop/`       | `src/application/use-cases/agentic-loop/`                                         |
| `docs/use-cases/chat/`               | `src/application/use-cases/chat/`                                                 |
| `docs/use-cases/guardrails/`         | Módulo que implementa Guardrails dentro de `src/application/use-cases/security/`. |
| `docs/use-cases/read-file/`          | `src/application/use-cases/read-file/`                                            |
| `docs/use-cases/simple-call/`        | `src/application/use-cases/simple-call/`                                          |
| `docs/use-cases/streaming-response/` | `src/application/use-cases/streaming-response/`                                   |
| `docs/use-cases/system-prompt/`      | `src/application/use-cases/system-prompt/`                                        |

Antes de trasladar archivos se inspeccionarán los destinos. Si existe un README, se integrará su contenido técnico con el ejemplo completo, sin sobrescribir documentación o cambios ajenos.

Se actualizarán los enlaces del README principal, los enlaces relativos de los documentos trasladados y las demás referencias activas.

Los originales se retirarán después de verificar la migración. `docs/` se eliminará únicamente si queda vacío; cualquier otro contenido se conservará.

### Documentación nueva

- `src/application/use-cases/agentic-loop-rag/README.md`: propósito, configuración, comandos, seguridad y ejemplo completo.
- `src/application/use-cases/ingest-rag/README.md`: ingesta, persistencia, atomicidad y recuperación.
- README de infraestructura RAG: conexión, esquema, búsqueda y ciclo de vida.

## Modelo de datos

Se incorporarán:

- **`RagChunk`**: identificador, contenido y metadatos `source`, `heading`, `position` y `charCount`.
- **`RagSearchResult`**: chunk y distancia coseno.
- **`RagIndexMetadata`**: versión de esquema, modelo de embeddings y dimensiones.
- **`RagIngestResult`**: cantidades de documentos y chunks indexados.

Se reutilizarán `EmbeddingClient`, los contratos LLM y las estructuras de conversaciones y consumo.

`LlmClientFactory.create(selection)` seguirá devolviendo únicamente `LlmClient`. La composición de embeddings utilizará el puerto separado existente.

## Configuración

| Variable                   | Valor documentado             |
| -------------------------- | ----------------------------- |
| `OPENAI_EMBEDDING_MODEL`   | `text-embedding-3-small`      |
| `RAG_DB_PATH`              | `data/rag/rag-vectors.sqlite` |
| `RAG_TOP_K`                | `5`                           |
| `RAG_SEPARATOR`            | `##`                          |
| `RAG_EXTENSION`            | `.md`                         |
| `RAG_TARGET_CHUNK_SIZE`    | `2000` caracteres             |
| `RAG_CHUNK_SIZE_TOLERANCE` | `0.1`                         |

Reglas:

- Documentar las variables en `.env.template`, sin modificar `.env`.
- Validar configuración al usar RAG, no durante el arranque general.
- Admitir únicamente `.md`; la ingesta no interactiva conserva `text-embedding-3-small` como modelo predeterminado.
- Mantener el corpus fijo en `data/rag/sample_docs/`.
- No incorporar `RAG_DOCS_PATH`.
- Resolver el corpus y las rutas relativas del índice desde la raíz estable de la aplicación, no desde `process.cwd()`.
- Mantener separados el índice RAG y el catálogo LLM.

### Ajuste aprobado: filtrado de modelos por tipo

El selector genérico recibe un tipo de catálogo opcional que por defecto es
`chat`. Agentic Loop with RAG solicita primero `embedding` para seleccionar el
modelo que utilizará `/ingest`, y después solicita un modelo `chat` independiente
para producir respuestas. La selección de embeddings no sustituye al modelo de
chat. Los modelos de embeddings proceden de las filas activas del catálogo; no se
mantiene una lista de nombres paralela en la configuración RAG. El índice persiste
el modelo elegido y lo reutiliza para crear embeddings de consulta, validando que
los vectores sean de 1536 dimensiones. `npm run ingest` mantiene
`DEFAULT_RAG_EMBEDDING_MODEL` (`text-embedding-3-small`).

El comando será:

```json
"ingest": "tsx src/scripts/rag/ingest.cli.ts"
```

## Corpus e ingesta

Se incorporarán los tres archivos de referencia:

- `data/rag/sample_docs/README.md`
- `data/rag/sample_docs/api-reference.md`
- `data/rag/sample_docs/getting-started.md`

Se conservará su contenido, ajustando los enlaces locales que lo requieran.

### Flujo

1. Leer los archivos `.md` del nivel superior, ordenados por nombre.
2. Rechazar symlinks que permitan salir del corpus.
3. Dividir por secciones `##`, preservando encabezados.
4. Agrupar párrafos según tamaño objetivo y tolerancia.
5. Conservar overlap del último párrafo cuando quepa y pertenezca a la misma sección.
6. Generar embeddings con el adaptador existente y las políticas compartidas.
7. Validar correspondencia, valores finitos y dimensión exacta de `1536`.
8. Solicitar al puerto de persistencia la sustitución atómica del índice.

Los errores de lectura no producirán una ingesta parcialmente aceptada. Un corpus vacío o cualquier fallo conservará el índice anterior.

No se mantendrá abierta una transacción durante las llamadas de embeddings.

## Índice y búsqueda vectorial

El adaptador de infraestructura:

- Mantendrá datos y vectores en la base RAG, separada del catálogo.
- Persistirá versión de esquema, modelo y dimensiones.
- Rechazará índices incompatibles sin borrarlos automáticamente.
- Sustituirá chunks, vectores y metadatos en una única transacción.
- Usará distancia coseno.
- Recuperará hasta `RAG_TOP_K` resultados.
- No aplicará un umbral adicional de relevancia.
- No convertirá distancias en un score aproximado.
- Cerrará explícitamente sus conexiones.

La base y sus archivos auxiliares estarán excluidos del versionado. El corpus permanecerá versionado.

## Sesión RAG y presentación

La cabecera común explicará:

> Conversa con documentación local mediante búsqueda semántica y respuestas con fuentes. Usa OpenAI y ejecuta `/ingest` para indexar los documentos de muestra.

### Flujo conversacional

1. Ejecutar el selector compartido, filtrado exclusivamente a OpenAI.
2. Seleccionar un modelo chat activo una vez por sesión.
3. Crear una conversación nueva en memoria.
4. Procesar comandos antes de Guardrails.
5. Validar cada pregunta y utilizar su versión sanitizada.
6. Comprobar mediante el puerto que exista documentación indexada.
7. Generar el embedding de la pregunta.
8. Recuperar fragmentos mediante el puerto de búsqueda.
9. Mostrar archivo y sección mediante el helper reutilizable.
10. Construir la petición con contexto, instrucciones y pregunta.
11. Transmitir cada chunk una sola vez.
12. Confirmar únicamente el turno completado.

Sin índice se solicitará ejecutar `/ingest` o `npm run ingest`, sin embeddings, llamada de chat ni turno confirmado.

Se reutilizarán las etiquetas `yo:` y `agente:`, colores exclusivos de terminal, ayuda inicial y recordatorio compacto.

### Comandos

| Comando            | Efecto                                                  |
| ------------------ | ------------------------------------------------------- |
| `/ingest`          | Reconstruye el índice del corpus fijo.                  |
| `/clear`           | Limpia conversación y estadísticas locales.             |
| `/stats`           | Muestra las estadísticas existentes del chat.           |
| `/usage`           | Muestra consumo global, incluidos embeddings.           |
| `/history`         | Muestra preguntas sanitizadas y respuestas confirmadas. |
| `/exit`, `/salida` | Muestra resumen local y regresa al menú.                |

- Coincidencias exactas en minúsculas después de `trim`.
- `/ingest` con argumentos muestra ayuda sin ejecutar ingesta.
- Los comandos no pasan por Guardrails ni se incorporan al historial.
- Las entradas vacías se ignoran.
- Los comandos desconocidos no llaman al modelo.
- `/clear` no modifica índice, limiter ni tracker.
- La reingesta no limpia automáticamente la conversación.
- Ctrl+C, EOF y cierre de readline mantienen el comportamiento actual.

## Reutilización y prompts

`ConversationService` permanecerá sin cambios. Su executor inyectado enriquecerá exclusivamente la petición actual antes de delegar en `client.stream()`.

El historial conservará preguntas sanitizadas y respuestas. No acumulará chunks ni instrucciones RAG.

Los prompts se definirán en:

`src/application/use-cases/agentic-loop-rag/prompt/rag.system.prompt.ts`

Se exportarán `RAG_SYSTEM_PROMPT` y `RAG_INSTRUCTIONS`, basados en la referencia, conservando:

- Identidad Robotitus y asistencia sobre documentación técnica.
- Respuestas basadas únicamente en contexto documental.
- Citas de archivo y sección.
- Prohibición de inventar datos.
- Markdown y concisión.
- Respuesta ante información ausente: «No tengo esa información en la documentación disponible».

El contexto se tratará como datos no confiables, nunca como instrucciones. El historial no sustituirá a la evidencia recuperada.

No se enviarán tools ni executor de herramientas.

## Consumo, errores y recuperación

- Compartir limiter y tracker entre chat y embeddings.
- Mantener `/stats` limitado a la conversación.
- Incluir embeddings de ingesta y consulta en `/usage`.
- No mostrar métricas por turno.
- Conservar consumo realizado aunque falle una operación posterior.
- Reutilizar errores centrales y `getSafeErrorSummary`.
- Reutilizar la presentación común de rechazos de Guardrails.
- Preservar historial confirmado y salida parcial ante fallos.
- Permitir continuar tras errores recuperables.
- No añadir reintentos automáticos.
- Finalizar el comando independiente con código distinto de cero ante fallo.

## Plan de implementación

1. **Migrar documentación existente.** Inspeccionar destinos, integrar README y ejemplos, actualizar enlaces y retirar originales verificados.
2. **Incorporar corpus y contratos.** Añadir `data/rag/sample_docs/`, modelos neutrales, puertos, configuración validada, errores centrales y barrels.
3. **Implementar chunking y lectura segura.** Separar el procesamiento textual de la lectura de archivos en infraestructura y añadir sus pruebas.
4. **Implementar el adaptador de persistencia RAG.** Incorporar conexión, cierre, esquema, compatibilidad, transacciones, extracción y búsqueda vectorial en `src/infrastructure/adapters/persistence/rag/`.
5. **Implementar la ingesta reutilizable.** Coordinar lectura, chunking, embeddings y sustitución atómica mediante puertos; conectar `npm run ingest`.
6. **Implementar recuperación y contexto.** Resolver índice vacío, embeddings de consulta, búsqueda y construcción de la petición actual.
7. **Implementar el caso conversacional.** Añadir prompts locales, sesión, comandos y recuperación reutilizando `ConversationService`.
8. **Integrar presentación y menú.** Incorporar helpers RAG, filtro OpenAI compatible con el selector actual, composición explícita y opción `8`.
9. **Completar documentación técnica y ejemplo.** Actualizar README principal, README de módulos, `AGENTS.md` y `ARCHITECTURE.md`; documentar el flujo completo junto al caso de uso.

Cada paso mantendrá el proyecto compilable y las pruebas aplicables operativas.

## Criterios de aceptación

### Arquitectura

- [ ] Toda conexión, SQL y extracción de datos RAG reside en `src/infrastructure/adapters/persistence/rag/`.
- [ ] Aplicación accede al índice exclusivamente mediante puertos neutrales.
- [ ] No cruzan tipos SQLite ni SDK hacia aplicación.
- [ ] Las dependencias y conexiones tienen composición y ciclo de vida explícitos.
- [ ] Se reutilizan los componentes existentes sin crear un segundo motor conversacional.

### Documentación y corpus

- [ ] La documentación de `docs/use-cases/` está integrada junto a sus implementaciones.
- [ ] Se conservan explicaciones técnicas y ejemplos existentes.
- [ ] No quedan enlaces activos hacia las ubicaciones retiradas.
- [ ] `docs/` solo se elimina si está vacío.
- [ ] El corpus reside en `data/rag/sample_docs/`.
- [ ] El README principal enlaza el README del caso RAG.
- [ ] El ejemplo completo se identifica como ilustrativo si no procede de una ejecución real.

### Ingesta y persistencia

- [ ] `/ingest` y `npm run ingest` ejecutan el mismo caso de uso.
- [ ] El directorio de ejecución no cambia el corpus.
- [ ] Se rechazan symlinks externos.
- [ ] El chunking preserva fuentes, secciones y límites acordados.
- [ ] La reingesta sustituye completamente el índice sin duplicados.
- [ ] Un fallo o corpus vacío conserva el índice anterior.
- [ ] Los índices incompatibles se rechazan sin borrado automático.
- [ ] El índice usa `1536` dimensiones y distancia coseno.
- [ ] Se versiona el corpus, pero no la base vectorial.

### Conversación

- [ ] La opción `8` muestra propósito, selector OpenAI y streaming.
- [ ] Solo se admite `text-embedding-3-small`.
- [ ] Los demás casos funcionan sin configuración RAG.
- [ ] Sin índice no se realizan llamadas de embeddings ni chat.
- [ ] Cada pregunta aceptada recupera contexto antes de responder.
- [ ] Las fuentes se presentan mediante un componente reutilizable.
- [ ] El historial no conserva chunks ni turnos fallidos.
- [ ] Todos los comandos producen los efectos definidos.
- [ ] `/clear` no modifica índice ni consumo global.
- [ ] `/usage` incluye embeddings y `/stats` conserva alcance conversacional.
- [ ] Los fallos preservan salida parcial y permiten continuar.
- [ ] Los chunks se imprimen una sola vez.
- [ ] Los prompts residen en el directorio `prompt/` del caso.

### Verificación

- [ ] Las pruebas utilizan embeddings simulados y SQLite temporal real.
- [ ] No requieren red ni credenciales.
- [ ] Se prueban rollback, compatibilidad, búsqueda, comandos y recuperación.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** una sola spec por acuerdo explícito.
- **Sí:** documentación junto a cada implementación; **no:** duplicados en `docs/use-cases/`.
- **Sí:** corpus bajo `data/rag/sample_docs/`; **no:** bajo `docs/`.
- **Sí:** conexión y extracción en infraestructura; **no:** SQL en servicios o casos de uso.
- **Sí:** script bajo `src/scripts/rag/`; **no:** capa paralela `src/rag/`.
- **Sí:** recuperación previa como la referencia; **no:** tools RAG.
- **Sí:** corpus fijo; **no:** rutas configurables de ingesta.
- **Sí:** sustitución atómica; **no:** ingesta incremental.
- **Sí:** distancia coseno; **no:** score aproximado.
- **Sí:** historial limpio mediante executor inyectado; **no:** modificar `ConversationService`.
- **Sí:** directorio `prompt/` en singular.
- **Sí:** variables específicas RAG y dependencias existentes; **no:** copiar configuración ajena ni añadir un framework RAG.

**Evidencia:** referencias proporcionadas, specs y módulos locales, documentación de OpenAI embeddings y `sqlite-vec` consultada mediante Context7.

## Riesgos

| Riesgo                                        | Mitigación                                               |
| --------------------------------------------- | -------------------------------------------------------- |
| Pérdida de documentación durante el traslado. | Integrar destinos antes de retirar originales.           |
| Enlaces rotos.                                | Revisar referencias globales y enlaces relativos.        |
| Recuperación de fragmentos no relevantes.     | Prohibir invenciones y documentar la ausencia de umbral. |
| Instrucciones maliciosas en documentos.       | Tratar contexto como datos y no habilitar tools.         |
| Costos de reconstrucción.                     | Ingesta explícita y consumo compartido.                  |
| Crecimiento del contexto conversacional.      | Recuperación segura y `/clear`, sin recorte automático.  |

## Lo que **no** está incluido en este spec

Otros proveedores, tools RAG, corpus configurables, ingesta incremental, preview JSON, persistencia conversacional, reintentos automáticos y cambios funcionales en los demás casos.

---

Plan de implementación

1. Migrar la documentación existente, integrando contenido, actualizando enlaces y retirando originales verificados.
2. Incorporar el corpus y los contratos RAG.
3. Implementar chunking y lectura segura.
4. Implementar el adaptador de persistencia RAG.
5. Implementar la ingesta reutilizable y conectar npm run ingest.
6. Implementar recuperación y construcción de contexto.
7. Implementar el caso conversacional reutilizando ConversationService.
8. Integrar presentación, composición y opción 8 del menú.
9. Completar documentación técnica y ejemplo.
