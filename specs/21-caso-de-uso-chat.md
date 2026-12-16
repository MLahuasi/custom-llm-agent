# SPEC 21 — Caso de uso Chat

> **Estado:** Implementado
> **Depende de:** SPEC 11, SPEC 12, SPEC 15, SPEC 19, SPEC 20
> **Fecha:** 2026-12-16
> **Objetivo:** Implementar un chat técnico por consola con historial en memoria, respuestas en streaming, comandos y selección de proveedor y modelo.

## Alcance

**Incluye:**

- Implementar Chat en la opción `6` del menú.
- Seleccionar proveedor y modelo una vez por sesión.
- Reutilizar `ConversationService` y los contratos existentes en `src/application/services/conversation/`.
- Crear una conversación nueva cada vez que se entra en Chat.
- Validar cada pregunta mediante el `GuardrailsService` compartido.
- Mostrar respuestas incrementalmente, sin repetir el texto final.
- Incorporar `/clear`, `/stats`, `/usage`, `/exit` y `/salida`.
- Reutilizar selector, factory, limiter, tracker, readline y utilidades de presentación.
- Reutilizar errores y resúmenes seguros de `src/shared/errors/`.
- Añadir pruebas sin red ni credenciales y actualizar documentación.

**Fuera de alcance:**

- Tools, acceso a archivos, RAG y Agentic Loop.
- Persistencia o recuperación de conversaciones.
- Cambio de modelo dentro de una sesión.
- Recorte automático del historial y reintentos automáticos.
- Nuevas dependencias o variables de entorno.
- Cambios en otros prompts o en los adaptadores LLM.

## Modelo de datos y organización

Se reutilizan `LlmSelection`, `LlmResponse`, `ConversationOptions`, `ConversationStats`, `ConversationExecutor` y `ConversationTurnOptions`. No se introduce persistencia ni se duplican los contratos del módulo existente.

| Archivo                                                                    | Responsabilidad                                               |
| -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `src/application/use-cases/chat/chat.use-case.ts`                          | Orquestar selección, comandos, validación y turnos.           |
| `src/application/use-cases/chat/prompts/documentation-assistant.prompt.ts` | Definir el prompt específico de Chat.                         |
| `src/application/ports/chat/chat-interaction.port.ts`                      | Desacoplar entrada, streaming y notificaciones de la consola. |
| `src/presentation/cli/chat.ts`                                             | Implementar `ChatCliInteraction` y la presentación.           |
| `src/presentation/cli/menu.ts`                                             | Activar Chat y sustituir su descripción provisional.          |
| `src/main.ts`                                                              | Componer e inyectar `ChatUseCase`.                            |

Se crearán los `index.ts` correspondientes y se actualizarán los barrels de aplicación, puertos, casos de uso y presentación.

### Reutilización del módulo de conversaciones

`ChatUseCase` utilizará `ConversationService` para el historial confirmado, envío de turnos, limpieza y estadísticas:

- `src/application/services/conversation/conversation.service.ts`: reutilizar `send()`, `clear()`, historial y estadísticas. Su executor se compondrá con `client.stream()`.
- `src/application/services/conversation/contracts.ts`: reutilizar `ConversationOptions`, `ConversationStats`, `ConversationExecutor` y `ConversationTurnOptions`.
- `src/application/services/conversation/validation.ts`: conservar las validaciones y errores centralizados existentes.
- `src/application/services/conversation/index.ts`: importar el contrato público por el barrel del módulo.

Solo se modificarán estos componentes si se demuestra una necesidad de Chat que no cubran actualmente. Cualquier modificación conservará compatibilidad, tendrá pruebas de regresión y no duplicará la lógica existente.

La separación de responsabilidades será:

- `ConversationService`: historial, ejecución de turnos y estadísticas.
- `ChatUseCase`: sesión interactiva, comandos y Guardrails.
- `ChatCliInteraction`: readline, colores y presentación.

El resultado del caso de uso distinguirá salida voluntaria, cancelación de selección y cierre de la interfaz. Los rechazos y fallos de turno se comunicarán mediante el puerto y no terminarán la conversación.

## Flujo y presentación

1. El menú muestra la cabecera común y la descripción de Chat.
2. El selector existente solicita proveedor y modelo.
3. Cancelar la selección devuelve al menú sin llamadas LLM.
4. Se muestra una sola vez la ayuda detallada de comandos al entrar en Chat.
5. Cada pregunta válida se sanitiza antes de enviarse.
6. Se reutiliza el cliente seleccionado y una única conversación durante la sesión.
7. Cada turno usa `ConversationService.send()` con un executor basado en `client.stream()` y el callback de chunks.
8. Solo los turnos completados se incorporan al historial.

La entrada se solicita con **`yo:` en verde** y la respuesta comienza con **`agente:` en rojo**. Solo se colorean las etiquetas y se restablece el color antes del contenido. Las nuevas etiquetas no emiten escapes en salida no terminal.

No se muestra el bloque de métricas por turno en Chat. `/usage` conserva la consulta explícita del consumo global. No se reimprime `response.text`.

Al terminar cada respuesta, se muestra una línea compacta `Comandos: /clear  /stats  /usage  /exit` antes del siguiente prompt `yo:`. Esta línea no sustituye la ayuda detallada que se muestra una vez al entrar.

La ayuda inicial se presenta así:

```text
Comandos:
/clear: limpia la conversación
/stats: muestra sus estadísticas
/usage: muestra el consumo global
/exit: regresa al menú.
```

### Comandos

Se reconocen coincidencias exactas en minúsculas después de aplicar `trim`.

| Entrada                       | Efecto                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| Línea vacía                   | Solicitar otra entrada sin Guardrails ni llamada LLM.                                                   |
| `/clear`                      | Limpiar historial y estadísticas locales, conservando modelo, prompt y consumo global.                  |
| `/stats`                      | Mostrar turnos, requests físicos, tokens de entrada/salida, contexto estimado y tools del último turno. |
| `/usage`                      | Mostrar el consumo global mediante `printLlmUsage`.                                                     |
| `/exit`, `/salida`            | Mostrar resumen local de turnos y tokens y regresar al menú.                                            |
| Otro comando iniciado por `/` | Mostrar comandos válidos sin llamar al LLM.                                                             |

Los comandos no pasan por Guardrails ni se incorporan al historial.

Ctrl+C, EOF y cierre de readline conservan el comportamiento actual de cierre de toda la aplicación.

## Prompt y tools

`DOCUMENTATION_ASSISTANT_PROMPT` se basará en la referencia proporcionada:

- Mantener la especialización técnica, el idioma del usuario y las respuestas concisas en Markdown.
- Mantener la respuesta prevista para solicitudes fuera de alcance.
- Trabajar únicamente con información aportada en la conversación.
- Indicar cuando falte información.
- No afirmar acceso al sistema de archivos.
- Retirar selección de tools, nombres de herramientas, ejemplos e instrucciones de lectura de archivos.

El soporte opcional de tools de `ConversationService` no se elimina ni se modifica por este caso. Chat no proporciona tools ni executor de herramientas.

## Errores y límites

- Reutilizar códigos, factories y mensajes centrales existentes.
- Presentar fallos mediante `getSafeErrorSummary`.
- No mostrar mensajes arbitrarios de excepciones, contextos internos o credenciales.
- Mantener capturas locales cuando permitan continuar el chat.
- Ante rechazo de Guardrails, informar y solicitar otra pregunta.
- Ante fallo LLM, conservar historial confirmado y cualquier salida parcial.
- No mostrar métricas finales de turnos fallidos.
- No repetir automáticamente solicitudes fallidas.
- Mantener los límites actuales, sin truncar preguntas ni historial automáticamente.

Si se alcanza el límite de contexto del proveedor, el usuario podrá ejecutar `/clear` o salir.

## Plan de implementación

1. Crear `ChatInteractionPort`, sus exportaciones y el prompt local.
2. Implementar selección y ciclo de sesión de `ChatUseCase` reutilizando `ConversationService`, con pruebas.
3. Incorporar comandos y sus pruebas de estado y consumo.
4. Incorporar recuperación de rechazos y fallos, con pruebas de historial y streaming parcial.
5. Implementar `ChatCliInteraction`, etiquetas, estadísticas y presentación de comandos sin métricas por turno, con pruebas de presentación.
6. Componer Chat en `main.ts` y conectar la opción `6`, con pruebas de navegación.
7. Actualizar `README.md`, `AGENTS.md`, `ARCHITECTURE.md` y los README afectados de aplicación, servicios, puertos y CLI.

Cada paso mantendrá el proyecto compilable y las pruebas aplicables operativas.

## Criterios de aceptación

- [x] La opción `6` ejecuta Chat con la presentación común.
- [x] Proveedor y modelo se seleccionan una sola vez por sesión.
- [x] Cada entrada a Chat comienza sin historial anterior.
- [x] Chat reutiliza el módulo de conversaciones existente y no duplica su lógica ni sus contratos.
- [x] Se reutiliza `ConversationService` para el historial confirmado, los turnos, la limpieza y las estadísticas.
- [x] Las modificaciones al módulo existente, si fueran necesarias, conservan compatibilidad y tienen pruebas de regresión.
- [x] La pregunta actual no se duplica en el historial enviado.
- [x] Cada pregunta pasa por Guardrails antes de enviarse.
- [x] Los chunks se muestran una sola vez.
- [x] `yo:` aparece verde y `agente:` rojo en terminal.
- [x] Las nuevas etiquetas no añaden escapes fuera de terminal.
- [x] Los cinco comandos producen los efectos definidos.
- [x] `/clear` no reinicia limiter ni tracker globales.
- [x] Entradas vacías y comandos desconocidos no llaman al LLM.
- [x] Un rechazo o fallo permite introducir otra pregunta.
- [x] Un fallo conserva historial confirmado y salida parcial.
- [x] La ayuda detallada se muestra una sola vez al entrar en Chat.
- [x] Tras cada respuesta se muestra la línea compacta de comandos antes del siguiente prompt `yo:`.
- [x] Chat no muestra métricas por turno; `/usage` conserva el consumo global explícito.
- [x] Los errores reutilizan el módulo central y su presentación segura.
- [x] El prompt no contiene instrucciones ni ejemplos de tools.
- [x] Ctrl+C y EOF cierran sin dejar readline activo.
- [x] Las pruebas no requieren red ni credenciales.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** adaptar el comportamiento de la referencia a las capas existentes.
- **Sí:** reutilizar `ConversationService` y sus contratos como única fuente de verdad para historial y estadísticas.
- **No:** copiar la clase `Conversation`; el servicio local ya resuelve esa responsabilidad.
- **Sí:** conversación temporal y selección fija por sesión.
- **Sí:** prompt propio sin tools para reflejar las capacidades reales.
- **No:** conservar instrucciones condicionales de herramientas inexistentes.
- **Sí:** continuar después de fallos sin confirmar turnos incompletos.
- **Revisión propuesta:** retirar las métricas por turno de la presentación de Chat y conservar `/usage` para el consumo global explícito.
- **Condicional:** modificar el módulo de conversaciones solo si una necesidad concreta de Chat no puede resolverse mediante sus contratos actuales, con compatibilidad y pruebas de regresión.

**Evidencia:** código de referencia y documentación oficial de function calling consultada mediante Context7. Las herramientas requieren configuración explícita y ejecución por la aplicación; mencionarlas en el prompt no las habilita.

## Riesgos

| Riesgo                                              | Mitigación                                                      |
| --------------------------------------------------- | --------------------------------------------------------------- |
| Crecimiento del historial hasta exceder el contexto | Informar del fallo y permitir `/clear`, sin recorte automático. |
| Confundir salida parcial con respuesta confirmada   | Avisar del fallo y excluir ese turno del historial.             |
| Confundir estadísticas locales con consumo global   | Identificar su alcance y preservar los acumulados globales.     |

## Lo que **no** está incluido en este spec

- Tools, acceso a archivos, persistencia, RAG y Agentic Loop.
- Cambio de modelo durante la sesión.
- Recorte automático del historial o reintentos automáticos.
- Nuevas dependencias o variables de entorno.

---

Plan de implementación

1. Crear ChatInteractionPort, sus exportaciones y el prompt local.
2. Implementar selección y ciclo de sesión de ChatUseCase reutilizando ConversationService, con pruebas.
3. Incorporar comandos y pruebas de estado y consumo.
4. Incorporar recuperación de rechazos y fallos, con pruebas de historial y streaming parcial.
5. Implementar ChatCliInteraction, presentación, estadísticas y métricas, con pruebas.
6. Componer Chat en main.ts y conectar la opción 6, con pruebas de navegación.
7. Actualizar documentación general y README afectados.

Extras:

1. Modificar ChatCliInteraction para cambiar cuándo y cómo presenta comandos y quitar el bloque por turno.
2. Actualizar pruebas de presentación y de navegación para reflejar el nuevo formato.
3. Ejecutar npm run typecheck, npm test, npm run build y git diff --check.
