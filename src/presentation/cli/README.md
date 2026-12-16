# Presentación CLI

Esta capa contiene la interfaz de consola de la aplicación.

Los mensajes públicos y códigos estables se reutilizan desde
[`src/shared/errors/`](../../shared/errors/README.md). Para presentar fallos,
la CLI usa resúmenes seguros y nunca imprime directamente mensajes, contextos o
payloads arbitrarios de excepciones.

## Responsabilidades

- Interpretar argumentos y entradas del usuario.
- Invocar casos de uso mediante sus puertos de entrada.
- Formatear resultados y mensajes para la consola.
- Presentar errores sin exponer secretos ni detalles internos innecesarios.
- Mantener el menú provisional en `menu.ts` con una sola interfaz de
  `readline/promises` compartida por el menú principal y sus submenús.
- Mostrar el consumo de la sesión mediante `usage-utils.ts`, que recibe el
  limiter y tracker explícitamente.
- Presentar las opciones 1–11 desde `menu.ts` con una cabecera cian, descripción
  y separador común antes de iniciar cada flujo.
- Resumir en las descripciones el enfoque de los prompts especializados y advertir
  que las respuestas pueden variar según el proveedor y modelo seleccionados.
- Usar `display-utils.ts` para limpiar únicamente el área visible cuando el
  `Writable` configurado es una terminal; no borra el historial desplazable ni
  reinicia el tracker, limiter o readline compartidos.
- Usar `writeLlmUsage(usage, write)` para presentar los cinco campos de consumo
  físico por llamada completada, sin registrar ni calcular consumo.
- Ofrecer `runLlmSelector` como flujo independiente para escoger proveedor y
  modelo sin crear clientes ni conectarse al menú provisional.
- Adaptar `SimpleCallInteractionPort` mediante `SimpleCallCliInteraction`,
  reutilizando la interfaz `readline/promises` compartida.
- Mostrar la respuesta completa y las métricas de una ejecución Simple Call sin
  exponer el prompt completo ni detalles internos de errores.
- Adaptar `SystemPromptInteractionPort` mediante `SystemPromptCliInteraction`,
  reutilizando el selector y la interfaz `readline/promises` compartida.
- Mostrar una sola vez el código problemático, la respuesta completa y las
  métricas de System Prompt sin imprimir `CODE_REVIEWER_PROMPT`.
- Adaptar `StreamingResponseInteractionPort` mediante
  `StreamingResponseCliInteraction`, reutilizando el selector, la interfaz
  `readline/promises` y el `Writable` compartidos.
- Presentar cada chunk de Streaming Response en tiempo real para validar la mejora
  de experiencia de usuario, y mostrar únicamente la pregunta abreviada y métricas
  al finalizar.
- Conservar la salida parcial y mostrar una alerta segura cuando el proveedor falla
  después de comenzar el streaming, sin inventar métricas ni exponer detalles.
- Adaptar `ReadFileInteractionPort` mediante `ReadFileCliInteraction`,
  reutilizando selector, readline y salida compartidos.
- Mostrar el archivo fijo completo con números de línea antes del streaming;
  los números son solo de presentación y el texto enviado al modelo permanece
  íntegro y sin numerar.
- Presentar chunks y métricas de Read File sin duplicar la respuesta final, y
  conservar la salida parcial ante fallos.
- Adaptar `ChatInteractionPort` mediante `ChatCliInteraction`, reutilizando
  selector, readline, output, limiter y tracker compartidos.
- Presentar las etiquetas `yo:` y `agente:` en verde/rojo únicamente cuando la
  salida es una terminal; transmitir chunks una sola vez y usar `writeLlmUsage`
  para métricas por turno y `printLlmUsage` para consumo global.
- Presentar estadísticas de conversación independientes de los acumulados
  globales; `/clear` no reinicia limiter ni tracker.

## Reglas

- No contiene reglas de negocio.
- No accede directamente a SDKs LLM ni a bases de datos.
- El menú conecta Chat, Simple Call, System Prompt, Streaming Response y Read
  File; las demás opciones pendientes siguen siendo provisionales y el
  mantenimiento del catálogo tiene una opción separada. `0`, Ctrl+C, EOF o el
  cierre de `readline` terminan la sesión limpiamente.
- El menú limpia la salida solo después de validar una opción principal. Las
  opciones inválidas, la salida, el retorno al menú y los submenús no provocan una
  limpieza adicional; la salida redirigida no recibe controles de terminal.
- Las cabeceras y descripciones se muestran antes de la interacción. Los
  adaptadores de casos LLM presentan después solo el resultado propio, evitando
  duplicar esa presentación; las métricas por llamada aparecen solo al completar
  correctamente.
- La lógica de los casos funcionales conectados al menú permanece en aplicación;
  esta capa solo coordina entrada, selección y presentación.
- `runLlmSelector` recibe el servicio de selección y las dependencias de entrada
  y salida por inyección. Devuelve una selección neutral o `null` al cancelar con
  `0`, Ctrl+C, EOF o cierre de `readline`.
