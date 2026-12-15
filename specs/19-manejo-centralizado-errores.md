# SPEC 19 — Manejo centralizado de errores

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 08, SPEC 15, SPEC 16, SPEC 18
> **Fecha:** 2026-12-15
> **Objetivo:** Centralizar los códigos, mensajes, creación y tratamiento seguro de todos los errores de la aplicación en `src/shared/errors/`, eliminando duplicidades y preservando los flujos existentes.

## Alcance

**Incluye:**

- Mover `src/shared/utils/errors/` a `src/shared/errors/`.
- Centralizar códigos, mensajes, funciones de creación, normalización y registro.
- Aplicar el patrón de `conversation-errors.ts`: códigos explícitos, tipo derivado y funciones específicas.
- Revisar los errores de `src/`, incluidos configuración, proveedores, catálogo, conversaciones, tools, Guardrails y CLI.
- Centralizar también mensajes de validación y fallos devueltos como resultados.
- Unificar mensajes en español y códigos semánticamente equivalentes.
- Mantener la funcionalidad de `safe-error-summary.ts`.
- Añadir pruebas funcionales, de seguridad y de cumplimiento arquitectónico.
- Actualizar la documentación general y todos los README existentes bajo `src/`.

**Fuera de alcance:**

- Nuevas funcionalidades, proveedores o dependencias.
- Cambios en las políticas de validación, límites o recuperación.
- Convertir rechazos tipados en excepciones.
- Trasladar a Shared operaciones de archivos, transacciones, SDKs o interacción CLI.
- Implementar errores para operaciones todavía inexistentes.

## Modelo de datos y organización

`src/shared/errors/` será la única ubicación de las definiciones y políticas centralizadas de errores:

| Archivo                  | Responsabilidad                                                        |
| ------------------------ | ---------------------------------------------------------------------- |
| `app-error.ts`           | Tipo común de error y sus opciones.                                    |
| `error-handler.ts`       | Normalización y registro seguro.                                       |
| `safe-error-summary.ts`  | Resúmenes públicos seguros y fallbacks.                                |
| `file-errors.ts`         | Fallos relacionados con operaciones de archivos existentes.            |
| `llm-errors.ts`          | Clientes, ejecución, respuestas y control de uso LLM.                  |
| `cli-errors.ts`          | Validaciones de consola y selección/configuración mediante selectores. |
| `environment-errors.ts`  | Variables de entorno ausentes o inválidas.                             |
| `conversation-errors.ts` | Configuración y operaciones de conversaciones.                         |
| `custom-tool-errors.ts`  | Registro, argumentos y ejecución de tools.                             |
| `guardrail-errors.ts`    | Configuración, validaciones y rechazos de Guardrails.                  |
| `csv-errors.ts`          | Lectura, parsing y validación de la fuente CSV del catálogo.           |
| `sqlite-errors.ts`       | Validación de snapshots y persistencia del catálogo en SQLite.         |
| `index.ts`               | Exportaciones públicas explícitas.                                     |
| `README.md`              | Reglas de uso, responsabilidades y catálogo de errores.                |

Los errores actualmente definidos en `llm-selection-errors.ts` se integrarán en `cli-errors.ts`. No se conservarán archivos ni exports duplicados para compatibilidad.

Cada error tendrá un código canónico y una función específica de creación. Los mensajes reutilizables pertenecerán al archivo de su responsabilidad. No se introducirán constructores genéricos que permitan a los consumidores eludir la centralización mediante mensajes arbitrarios.

Dos errores se unificarán solo cuando representen la misma condición y requieran el mismo tratamiento. Compartir texto no implicará necesariamente compartir código. Para cada código sustituido se documentará su correspondencia con el código canónico.

Los resultados tipados y los JSON de tools conservarán su estructura. Sus códigos y mensajes podrán actualizarse conforme a la migración aprobada. No se introduce persistencia.

## Captura, presentación y seguridad

Los bloques `try/catch` permanecerán junto a las operaciones cuando sean necesarios para recuperación, limpieza, transacciones o conservación de la salida parcial de streaming. Delegarán la política de errores en `src/shared/errors/`.

Shared no importará capas superiores ni SDKs de proveedores.

Cada error tendrá un mensaje público seguro reutilizable. `safe-error-summary.ts` conservará:

- Resúmenes por código reconocido.
- El código de `AppError` cuando corresponda.
- El fallback solicitado para errores no normalizados.
- Respuestas genéricas para códigos desconocidos y valores inesperados.
- La prohibición de exponer mensajes arbitrarios de excepciones externas.

`handleError` no relanzará errores ni terminará el proceso. Para `AppError`, registrará únicamente el nombre y el código; para errores no normalizados, registrará además el valor original en `cause` para inspección en consola, conforme a la decisión posterior del usuario. No registrará el mensaje ni el contexto de `AppError`.

No se expondrán credenciales, prompts completos ni rutas absolutas internas.

## Plan de implementación

1. Inventariar construcciones, códigos, mensajes, capturas y resultados de fallo en `src/`; identificar duplicados y documentar la correspondencia de códigos.
2. Mover el módulo a `src/shared/errors/`, actualizar imports y barrels y retirar la ubicación anterior.
3. Consolidar las familias existentes, integrar los errores de selectores en CLI y añadir las familias restantes.
4. Migrar errores de configuración de entorno y límites junto con sus pruebas.
5. Migrar errores LLM y de selectores sin cambiar llamadas, límites ni políticas de ejecución.
6. Migrar conversaciones, Guardrails y tools conservando contratos y estados.
7. Migrar archivos, catálogo, CLI y scripts, manteniendo transacciones, recuperación y salida parcial.
8. Unificar mensajes seguros y endurecer normalización, resúmenes y registro.
9. Añadir comprobaciones arquitectónicas y completar pruebas de regresión.
10. Actualizar `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, todos los README existentes bajo `src/` y el nuevo README de errores.

Cada paso mantendrá el proyecto compilable y sus pruebas aplicables operativas.

## Criterios de aceptación

- [x] `src/shared/errors/` es la única ubicación de definiciones y políticas de errores.
- [x] No quedan imports ni archivos en `src/shared/utils/errors/`.
- [x] No se construyen `AppError` ni excepciones explícitas de producción fuera del módulo central.
- [x] Los códigos y mensajes de fallo de producción están centralizados.
- [x] Cada familia expone códigos, tipos y funciones documentadas.
- [x] Los errores de selectores están agrupados en `cli-errors.ts`.
- [x] Los códigos equivalentes se unifican y sus sustituciones están documentadas.
- [x] No se fusionan errores con causas o tratamientos distintos.
- [x] Los mensajes públicos están en español y se reutilizan.
- [x] Se mantienen los resultados tipados y las estructuras JSON existentes.
- [x] `safe-error-summary.ts` conserva sus fallbacks y protección.
- [x] El registro omite mensajes y contextos de `AppError`; los errores no normalizados conservan su causa original en consola para diagnóstico.
- [x] Las capturas locales necesarias delegan el tratamiento centralizado.
- [x] Se preservan la recuperación del menú, el rollback y el streaming parcial.
- [x] Las pruebas arquitectónicas detectan nuevas declaraciones fuera del módulo.
- [x] Las pruebas no requieren red ni credenciales reales.
- [x] Toda la documentación indicada está revisada y actualizada.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** una única spec transversal para completar la migración.
- **Sí:** agrupación por responsabilidad, siguiendo el ejemplo de conversaciones.
- **Sí:** errores de selectores en la familia CLI por su función de configuración interactiva.
- **Sí:** unificar códigos cuando exista equivalencia semántica.
- **Sí:** mensajes seguros compartidos y tratamiento explícito de errores desconocidos.
- **Sí:** conservar capturas operativas locales.
- **No:** trasladar toda ejecución a wrappers centrales.
- **No:** mantener rutas de compatibilidad ni definiciones duplicadas.
- **No:** crear errores hipotéticos de funcionalidades futuras.

## Riesgos

| Riesgo                                  | Mitigación                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------- |
| Romper consumidores al cambiar códigos  | Mantener una correspondencia explícita y actualizar consumidores y pruebas. |
| Fusionar errores diferentes             | Comparar condición, significado y tratamiento, no solo el texto.            |
| Exponer información durante el registro | Registrar solo campos permitidos y probar con datos sensibles ficticios.    |
| Alterar recuperación o streaming        | Conservar capturas operativas y añadir pruebas de regresión.                |
| Introducir ciclos mediante barrels      | Mantener dependencias internas y exportaciones explícitas.                  |

## Lo que **no** está incluido en este spec

- Nuevos casos de uso o integraciones.
- Cambios de comportamiento ajenos a códigos, mensajes y seguridad del tratamiento.
- Persistencia o telemetría de errores.
- Nuevas dependencias.

## Inventario inicial y correspondencia de códigos

El inventario del paso 1 identificó estas fuentes de errores y fallos:

| Responsabilidad                     | Ubicación actual                                                                                                                                            | Hallazgos                                                                                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Errores comunes y resúmenes seguros | `src/shared/utils/errors/`                                                                                                                                  | `AppError`, manejo de errores, resumen público y familias de conversación, archivo, LLM, selección y tools.                                                       |
| Entorno y límites                   | `src/shared/utils/environment.ts`, `src/shared/utils/llm-config.ts`, `src/application/services/llm/usage/`, `src/application/services/security/guardrails/` | Variable requerida ausente y configuración numérica inválida en límites LLM, uso LLM y Guardrails.                                                                |
| Clientes y mapeadores LLM           | `src/infrastructure/adapters/llm/`                                                                                                                          | Errores repetidos entre proveedores para respuesta vacía, respuesta inválida, límites de ejecución y fallos de proveedor; hay familias específicas de embeddings. |
| Catálogo                            | `src/infrastructure/adapters/persistence/llm-catalog/`, `src/scripts/llm-catalog/`                                                                          | Validación CSV, validación del snapshot SQLite, lectura del seed y errores del esquema. La importación transaccional conserva su captura operativa.               |
| CLI y selectores                    | `src/presentation/cli/`                                                                                                                                     | Errores de lectura/validación de opciones y mensajes de recuperación; los selectores consumen errores de configuración y disponibilidad LLM.                      |
| Conversaciones, Guardrails y tools  | `src/application/services/`, `src/application/use-cases/`, `src/infrastructure/adapters/tools/`                                                             | Excepciones, rechazos tipados de Guardrails y resultados JSON seguros de tools.                                                                                   |
| Archivos                            | `src/infrastructure/adapters/use-case/readfile/`, `src/application/use-cases/read-file/`                                                                    | Lectura del recurso fijo, fuente vacía y configuración del límite de entrada.                                                                                     |
| Fallbacks                           | `src/shared/utils/errors/error-handler.ts`                                                                                                                  | Códigos `UNEXPECTED_ERROR` y `UNKNOWN_ERROR` para errores no normalizados.                                                                                        |

Las capturas encontradas se mantienen junto a sus operaciones: los adaptadores LLM normalizan fallos de SDK y streaming; el lector de archivos oculta detalles del sistema de archivos; el lector CSV y la inicialización SQLite traducen fallos de lectura y conservan la semántica transaccional; el registro de tools serializa fallos seguros; y la CLI recupera errores de interacción sin cerrar la sesión. El streaming conserva salida parcial si falla después de emitir chunks. También existen capturas de control para cancelación, limpieza de readline, inspección de herramientas y análisis de resultados; no todas representan errores que deban relanzarse.

### Correspondencias confirmadas

| Código actual                     | Código canónico          | Motivo                                                                                                                                                                                                                |
| --------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LLM_USAGE_INVALID_CONFIGURATION` | `LLM_INVALID_LIMIT`      | Ambos indican que un límite LLM configurado no es un entero positivo. El contexto conservará el nombre de la variable y el punto de configuración.                                                                    |
| `LLM_CATALOG_CSV_DUPLICATE_MODEL` | `SQLITE_DUPLICATE_MODEL` | Ambos rechazan una identidad de modelo duplicada durante la importación. El código canónico queda alineado con el módulo de errores de persistencia; el contexto podrá conservar la línea CSV cuando esté disponible. |

La misma cadena `LLM_INVALID_LIMIT` ya se usa en `src/shared/utils/llm-config.ts` y en validaciones de límites de adaptadores, por lo que no requiere sustitución adicional. `GUARDRAIL_INVALID_CONFIGURATION` aparece tanto en la lectura de configuración como en la validación del límite por llamada; ya es un código común y se conserva. Los errores genéricos de proveedor (`LLM_PROVIDER_ERROR`) y de streaming (`LLM_STREAM_PROVIDER_ERROR`) permanecen diferenciados porque describen operaciones y tratamiento de presentación distintos. Los errores de embeddings permanecen separados de los de chat.

Las familias y códigos existentes que se migrarán incluyen:

- Entorno: `ENVIRONMENT_VARIABLE_MISSING`.
- LLM y selección: `LLM_EMPTY_RESPONSE`, `LLM_INVALID_LIMIT`, `LLM_INVALID_RESPONSE`, `LLM_MAX_ITERATIONS_EXCEEDED`, `LLM_MAX_TOOL_CALLS_EXCEEDED`, `LLM_PROVIDER_ERROR`, `LLM_STREAM_PROVIDER_ERROR`, `LLM_PROVIDER_INVALID_REQUEST`, `LLM_PROVIDER_AUTHENTICATION_ERROR`, `LLM_PROVIDER_MODEL_NOT_FOUND`, `LLM_PROVIDER_RATE_LIMITED`, `LLM_PROVIDER_UNAVAILABLE`, `LLM_INVALID_CONFIGURATION`, `LLM_USAGE_LIMIT_EXCEEDED`, `LLM_PROVIDER_NOT_ENABLED`, `LLM_MODEL_NOT_AVAILABLE`, `LLM_INVALID_MODEL_TYPE`, `LLM_INCOMPLETE_CONFIGURATION` y `LLM_SELECTION_UNAVAILABLE`.
- Embeddings: `EMBEDDING_INVALID_RESPONSE`, `EMBEDDING_PROVIDER_ERROR`, `EMBEDDING_MODEL_NOT_CONFIGURED` y `EMBEDDING_INVALID_INPUT`.
- Catálogo CSV: `CSV_READ_FAILED`, `CSV_PARSE_FAILED`, `CSV_INVALID_HEADERS` y `CSV_INVALID_ROW`.
- Catálogo SQLite: `SQLITE_DUPLICATE_MODEL`, `SQLITE_INVALID_SNAPSHOT`, `SQLITE_INVALID_PRICE`, `SQLITE_SCHEMA_UNSUPPORTED` y `SQLITE_SEED_READ_FAILED`.
- Archivos: `READ_FILE_CONFIGURATION_INVALID`, `SOURCE_FILE_EMPTY` y `SOURCE_FILE_UNAVAILABLE`.
- Conversaciones: `CONVERSATION_EMPTY_PROMPT`, `CONVERSATION_INVALID_CONFIGURATION`, `CONVERSATION_INVALID_TOOL_CONFIGURATION` y `CONVERSATION_SEND_IN_PROGRESS`.
- Tools: `CUSTOM_TOOL_INVALID_CONFIGURATION`, `CUSTOM_TOOL_DUPLICATE_NAME`, `CUSTOM_TOOL_INVALID_ARGUMENTS`, `CUSTOM_TOOL_INVALID_CALL`, `CUSTOM_TOOL_EXECUTION_FAILED`, `CUSTOM_TOOL_FILE_TOO_LARGE`, `CUSTOM_TOOL_PATH_REJECTED` y `CUSTOM_TOOL_UNKNOWN_TOOL`.
- Guardrails: `PROMPT_INJECTION_DETECTED`, `GUARDRAIL_RATE_LIMIT_EXCEEDED`, `GUARDRAIL_INPUT_TOO_LONG`, `GUARDRAIL_INVALID_CONFIGURATION` y `GUARDRAIL_DUPLICATE_PATTERN_ID`.
- Fallbacks de normalización: `UNEXPECTED_ERROR` y `UNKNOWN_ERROR`.

Los mensajes de validación de CLI y los fallos tipados de Guardrails/tools también forman parte del inventario aunque no lancen excepciones. Se migrarán sin alterar la forma de los resultados ni el JSON serializado.

---
