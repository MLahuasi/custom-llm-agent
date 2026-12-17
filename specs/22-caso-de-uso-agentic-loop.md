# SPEC 22 — Caso de uso Agentic Loop con tools

> **Estado:** Aprobado
> **Depende de:** SPEC 11, SPEC 12, SPEC 15, SPEC 16, SPEC 19, SPEC 20, SPEC 21
> **Fecha:** 2026-12-17
> **Objetivo:** Implementar una conversación técnica con streaming y herramientas de solo lectura para analizar exclusivamente las fuentes de `src/` de la aplicación.

## Alcance

**Incluye:**

- Activar la opción `7`, **Agentic Loop with tools**.
- Seguir la estructura de casos de uso, puertos y adaptadores CLI existentes.
- Seleccionar proveedor y modelo una vez por sesión.
- Reutilizar `ConversationService`, `GuardrailsService`, factory, selector, limiter y tracker.
- Reutilizar el registro y las cuatro tools filesystem existentes.
- Incorporar `/clear`, `/stats`, `/tools`, `/usage`, `/history`, `/exit` y el alias `/salida`.
- Aplicar errores centralizados y recuperación por turno.
- Extraer la presentación reutilizable de estadísticas, tools, historial, consumo global y resumen a utilidades CLI compartidas; usarlas en Chat y Agentic Loop donde sus capacidades apliquen.
- Centralizar la presentación de rechazos de Guardrails en un componente CLI reutilizable para Simple Call, System Prompt, Streaming Response, Read File, Chat y Agentic Loop.
- Añadir pruebas sin red ni credenciales y actualizar documentación.

**Fuera de alcance (para specs futuras):**

- RAG, persistencia, cambio de modelo y recorte automático del historial.
- Nuevas tools, escritura de archivos, ejecución de comandos y acceso de red mediante tools.
- Nuevas dependencias o variables de entorno.
- Trazas visibles de ejecución de herramientas.
- Cambios funcionales en Chat u opciones `8–10`; Chat solo delegará las presentaciones compartidas de estadísticas, consumo y resumen sin alterar su comportamiento.
- Un segundo motor de ejecución de herramientas.

## Modelo de datos y organización

Se reutilizan `CustomToolRegistry`, `ConversationOptions`, `ConversationTurnOptions`, `ConversationStats`, `LlmMessage`, `LlmSelection` y los contratos LLM existentes. No se introduce persistencia ni se duplican los contratos existentes.

El resultado de sesión distinguirá `cancelled`, `closed` y `exited`.

### Archivos principales

| Ruta                                                                               | Responsabilidad                                                   |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `src/application/use-cases/agentic-loop/agentic-loop.use-case.ts`                  | Orquestar selección, conversación, comandos y Guardrails.         |
| `src/application/use-cases/agentic-loop/prompts/documentation-assistant.prompt.ts` | Definir el prompt exclusivo del caso con instrucciones de tools.  |
| `src/application/ports/agentic-loop/agentic-loop-interaction.port.ts`              | Desacoplar entrada, streaming y presentación.                     |
| `src/presentation/cli/agentic-loop.ts`                                             | Implementar `AgenticLoopCliInteraction`.                          |
| `src/presentation/cli/conversation-utils.ts`                                       | Centralizar la presentación reutilizable de estadísticas, tools, historial, consumo global y resumen. |
| `src/presentation/cli/guardrails-utils.ts`                                         | Presentar uniformemente rechazos de prompts sin realizar llamadas LLM. |
| `src/presentation/cli/chat.ts`                                                    | Reutilizar las utilidades compartidas de estadísticas, consumo y resumen sin cambiar el comportamiento de Chat. |
| `src/presentation/cli/menu.ts`                                                     | Conectar la opción `7` y actualizar su descripción.               |
| `src/main.ts`                                                                      | Componer el registro restringido e inyectar `AgenticLoopUseCase`. |

Se crearán los `index.ts` correspondientes y se actualizarán los barrels públicos afectados.

Los módulos de conversaciones, tools y errores se modificarán únicamente si existe una necesidad demostrada no cubierta por sus contratos actuales. Las modificaciones deberán conservar compatibilidad y contar con pruebas de regresión.

## Flujo y presentación

1. El menú presenta la cabecera común de la opción `7`.
2. La descripción indica: **«Agente para analizar las fuentes de esta app. Solo puede explorar y leer archivos dentro de `src/`. Las rutas son relativas a `src/`.»**
3. Se ejecuta el selector existente.
4. Cancelar devuelve al menú sin llamadas LLM.
5. Se crea un cliente fijo y una conversación nueva en memoria.
6. Se muestran las cuatro tools disponibles y la ayuda detallada.
7. Cada pregunta aceptada se envía mediante `ConversationService.send()`.
8. Su executor utiliza `client.stream()`, incluyendo definiciones, executor de tools y callback de chunks.
9. Solo se confirman los turnos completados.

La presentación seguirá `chat.ts`:

- `yo:` verde y `agente:` rojo, únicamente en terminal.
- Chunks escritos una sola vez, sin reimprimir `response.text`.
- Ayuda inicial detallada.
- Recordatorio compacto tras cada respuesta completada:

```text
Comandos: /clear  /stats  /tools  /usage  /history  /exit
```

No se mostrarán métricas por turno. `/usage` conservará la consulta explícita del consumo global. Esta excepción a la regla general de métricas por llamada se documentará en `AGENTS.md`.

### Comandos

Se reconocen coincidencias exactas en minúsculas después de aplicar `trim`.

| Entrada                       | Efecto                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| Línea vacía                   | Solicitar otra entrada sin Guardrails ni llamada LLM.                                        |
| `/clear`                      | Limpiar historial y estadísticas locales; conservar cliente, prompt, tools y consumo global. |
| `/stats`                      | Mostrar las estadísticas existentes de conversación, incluyendo tools del último turno.      |
| `/tools`                      | Mostrar el nombre y la descripción de las cuatro tools registradas, sin esquemas de parámetros. |
| `/usage`                      | Reutilizar la presentación global del limiter y tracker compartidos.                         |
| `/history`                    | Mostrar cronológicamente preguntas sanitizadas y respuestas completas de turnos confirmados. |
| `/exit`, `/salida`            | Mostrar resumen local y regresar al menú.                                                    |
| Otro comando iniciado por `/` | Mostrar los comandos válidos sin llamar al LLM.                                              |

Los comandos no pasan por Guardrails ni se incorporan al historial.

`/history` no muestra el prompt de sistema, argumentos, resultados internos de tools ni turnos fallidos. Si no hay turnos confirmados, informa que el historial está vacío. La presentación de mensajes completos constituye una excepción solicitada expresamente a la política general de no mostrar prompts completos.

Todos los casos que devuelven un rechazo de Guardrails presentan el mismo bloque reutilizable: separador gris, aviso de rechazo, confirmación de que no hubo llamada LLM, metadatos disponibles y vistas previas seguras de razón y prompt sanitizado. Esto aplica a Simple Call, System Prompt, Streaming Response, Read File, Chat y Agentic Loop.

Ctrl+C, EOF y cierre de readline mantienen el cierre actual de la aplicación.

## Tools y seguridad

Se reutilizará `createFileSystemToolRegistry(options)` con esta configuración:

| Configuración      |                                                                            Valor |
| ------------------ | -------------------------------------------------------------------------------: |
| `projectRoot`      | Directorio `src/` de esta aplicación, independiente del directorio de ejecución. |
| `maxFileSize`      |                                                                 `1048576` bytes. |
| `maxSearchResults` |                                                                           `100`. |
| `maxFileResults`   |                                                                          `1000`. |
| `contextLines`     |                                                                             `2`. |

Las rutas son relativas a `src/`: `.` representa su raíz y `application/index.ts` identifica una fuente dentro de ella.

La restricción será efectiva en infraestructura, no solo una instrucción del prompt:

- Reutilizar comprobación canónica y rechazo de escapes mediante traversal o symlinks.
- Conservar exclusiones y resultados seguros existentes.
- No permitir acceso al resto del repositorio.
- Mantener las cuatro tools: `list_files`, `find_file`, `read_file` y `search_file_content`.
- Reutilizar `executeToolCalls()` y los límites LLM actuales.

La raíz `src/` se resolverá de forma estable desde la composición de la aplicación y no dependerá de `process.cwd()`. La definición concreta del punto de resolución respetará las convenciones ESM y la ubicación de la composición.

## Prompt

El prompt local conservará de la referencia:

- Identidad Robotitus y especialización técnica.
- Respuesta prevista para temas fuera de alcance.
- Idioma del usuario, concisión y Markdown.
- Prohibición de inventar archivos, contenido o resultados.
- Lectura mediante `read_file` antes de afirmar conocer el contenido.
- Selección de herramientas y reglas de reutilización de rutas.
- Continuación con `read_file` cuando una búsqueda encuentre un único archivo cuyo contenido se solicitó.

Se adaptarán raíz, rutas y ejemplos al ámbito exclusivo de `src/`. No se modificarán los prompts de Chat ni Streaming Response.

## Errores y recuperación

- Validar cada pregunta mediante el Guardrails compartido antes del envío.
- Reutilizar factories, códigos, `handleError` y `getSafeErrorSummary`.
- Conservar los resultados seguros existentes para fallos de herramientas.
- Ante fallo del turno, preservar salida parcial e historial confirmado.
- No confirmar historial ni estadísticas locales del turno fallido.
- No reiniciar el consumo global ni el limiter.
- Permitir otra pregunta después de un rechazo, fallo LLM o límite alcanzado.
- No añadir reintentos ni truncamiento automáticos.

## Plan de implementación

1. [x] Crear el puerto de interacción, resultado de sesión, prompt local y barrels.
2. [x] Implementar `AgenticLoopUseCase` con conversación, streaming y registro inyectado.
3. [x] Incorporar los comandos y pruebas de sus efectos sobre estado y consumo.
4. [x] Incorporar recuperación y pruebas de fallos, historial confirmado y salida parcial.
5. [x] Implementar el adaptador CLI siguiendo la presentación de Chat; extraer utilidades reutilizables para estadísticas, tools, historial, consumo global, resumen y rechazos de Guardrails; adoptarlas en los casos conversacionales y de prompt aplicables.
6. [x] Componer las tools restringidas a `src/` y conectar la opción `7`, con pruebas de navegación y seguridad.
7. [x] Actualizar `README.md`, `AGENTS.md`, `ARCHITECTURE.md` y los README de módulos afectados.

Cada paso mantendrá el proyecto compilable y las pruebas aplicables operativas.

## Criterios de aceptación

- [x] La opción `7` ejecuta el nuevo caso con cabecera común y restricción visible a `src/`.
- [x] La selección ocurre una vez y cada entrada comienza con conversación nueva.
- [x] Se reutilizan conversaciones, registro, tools y política de ejecución existentes.
- [x] Las tools reciben exclusivamente la raíz `src/`, incluso al ejecutar desde otro directorio.
- [x] Las cuatro tools rechazan recursos externos y symlinks que escapen.
- [x] Se aplican los límites de archivos, coincidencias, entradas y contexto acordados.
- [x] Cada pregunta pasa por Guardrails y se envía sanitizada.
- [x] Los chunks se presentan una sola vez.
- [x] Los comandos `/clear`, `/stats`, `/tools`, `/usage`, `/history`, `/exit` y `/salida` producen los efectos definidos.
- [x] `/history` muestra únicamente mensajes completos de turnos confirmados.
- [x] `/tools` refleja las definiciones del registro, sin catálogo duplicado.
- [x] `/clear` no reinicia limiter ni tracker globales.
- [x] Las presentaciones de estadísticas, tools, historial, consumo global y resumen se centralizan en utilidades CLI reutilizables; Chat y Agentic Loop las usan donde corresponde, sin cambiar el comportamiento de Chat.
- [x] Todos los casos de uso que rechazan un prompt presentan el bloque común de Guardrails, incluyendo su vista previa sanitizada, sin llamar al LLM.
- [x] Entradas vacías y comandos desconocidos no llaman al LLM.
- [x] Los fallos conservan historial confirmado y salida parcial, permitiendo continuar.
- [x] No se muestran métricas por turno ni detalles internos de errores.
- [x] Los prompts de otros casos y las opciones `8–10` permanecen funcionalmente iguales.
- [x] Las pruebas no requieren red ni credenciales.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** adaptar la referencia a la arquitectura local, sin copiar sus clases ni executor.
- **Sí:** streaming como Chat; **no:** respuesta completa mediante `ask()`.
- **Sí:** raíz efectiva `src/`; **no:** acceso general al repositorio o directorios configurables.
- **Sí:** prompt local fiel, adaptado a rutas relativas a `src/`.
- **Sí:** historial completo solicitado mediante `/history`, con excepción documentada.
- **Sí:** consumo global mediante `/usage`; **no:** métricas por turno.
- **Sí:** límites explícitos por composición; **no:** nuevas variables de entorno.
- **Sí:** recuperación y límites existentes; **no:** trazas visibles ni reintentos automáticos.
- **Sí:** helpers de presentación compartidos en los casos conversacionales; Chat adopta estadísticas, consumo global y resumen sin cambios visibles, y Agentic Loop usa además tools e historial. **No:** propagar comandos o capacidades específicas a casos no conversacionales.
- **Sí:** un único componente CLI para el rechazo de Guardrails en los seis casos de uso que procesan prompts; **no:** mantener variantes de formato por caso.
- **Sí:** `/tools` presenta solo nombres y descripciones para una salida compacta; **no:** imprimir los esquemas JSON de parámetros en el menú interactivo.

**Evidencia:** código de referencia y prompt proporcionados, módulos locales de Chat, conversaciones y filesystem, y documentación de Node.js consultada mediante Context7 sobre resolución relativa a módulos y canonicalización de rutas.

## Riesgos

| Riesgo                                             | Mitigación                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Resultados grandes exceden el contexto del modelo. | Límites explícitos, errores seguros y `/clear`, sin recorte automático.                    |
| Código leído contiene instrucciones maliciosas.    | Tratarlo como información no confiable; mantener tools de solo lectura y raíz restringida. |
| Confundir streaming parcial con turno confirmado.  | Avisar del fallo y excluirlo del historial.                                                |
| Exponer información mediante `/history`.           | Mostrarlo solo por comando explícito y excluir datos internos.                             |
| Ejecutar sin las fuentes `src/` disponibles.       | Informar del fallo mediante la política segura existente, sin ampliar la raíz.             |

## Lo que **no** está incluido en este spec

- RAG y persistencia.
- Acceso de tools fuera de `src/`.
- Modificación de archivos, ejecución de comandos y acceso de red mediante tools.
- Nuevas herramientas, dependencias o variables de entorno.
- Cambios funcionales en Chat u opciones `8–10`.
- Un motor alternativo de Agentic Loop.

---

Plan:

1. [x] Crear puerto de interacción, resultado de sesión, prompt y barrels.
2. [x] Implementar el caso de uso con conversación, streaming y registro inyectado.
3. [x] Incorporar comandos y pruebas de estado y consumo.
4. [x] Añadir recuperación y pruebas de fallos, historial y salida parcial.
5. [x] Implementar el adaptador CLI y las presentaciones compartidas aprobadas.
6. [x] Componer tools limitadas a src/, conectar la opción 7 y probar navegación y seguridad.
7. [x] Actualizar documentación.
