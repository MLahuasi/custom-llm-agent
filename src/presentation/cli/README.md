# Presentación CLI

Esta capa contiene la interfaz de consola de la aplicación.

## Responsabilidades

- Interpretar argumentos y entradas del usuario.
- Invocar casos de uso mediante sus puertos de entrada.
- Formatear resultados y mensajes para la consola.
- Presentar errores sin exponer secretos ni detalles internos innecesarios.
- Mantener el menú provisional en `menu.ts` con una sola interfaz de
  `readline/promises` compartida por el menú principal y sus submenús.
- Mostrar el consumo de la sesión mediante `usage-utils.ts`, que recibe el
  limiter y tracker explícitamente.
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

## Reglas

- No contiene reglas de negocio.
- No accede directamente a SDKs LLM ni a bases de datos.
- El menú muestra diez casos provisionales y una opción separada de mantenimiento
  del catálogo; Enter vuelve al menú y `0`, Ctrl+C, EOF o el cierre de `readline`
  terminan la sesión limpiamente.
- Simple Call, System Prompt y Streaming Response son los casos de uso reales conectados al menú; su
  lógica permanece en aplicación y esta capa solo coordina entrada, selección y
  presentación.
- `runLlmSelector` recibe el servicio de selección y las dependencias de entrada
  y salida por inyección. Devuelve una selección neutral o `null` al cancelar con
  `0`, Ctrl+C, EOF o cierre de `readline`.
