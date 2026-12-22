# 🖥️ Presentación CLI

## 🎯 Objetivo

Usa esta guía para comprender cómo la CLI organiza la navegación, adapta los
puertos y presenta los resultados de los casos de uso.

## 🏗️ Arquitectura

```mermaid
flowchart TD
    Menu["menu.ts"] --> Item["items/<caso>/"]
    Item --> Adapter["Adaptador CLI"]
    Adapter --> Port["Puerto de aplicación"]
    Utils["utils/"] -. "reutiliza" .-> Item
```

Esta capa contiene la interfaz de consola de la aplicación.

Los mensajes públicos y códigos estables se reutilizan desde
[`src/shared/errors/`](../../shared/errors/README.md). Para presentar fallos,
la CLI usa resúmenes seguros y nunca imprime directamente mensajes, contextos o
payloads arbitrarios de excepciones.

## Organización modular

El recorrido vigente de opciones es: 1 Guardrails, 2 Simple Call, 3 System
Prompt, 4 Streaming Response, 5 Read File, 6 Chat, 7 Agentic Loop with tools,
8 Agentic Loop with RAG, 9 Agentic Loop provisional, 10 Orchestrate LLMs,
11 Dev Assistant y 12 mantenimiento del catálogo LLM. El índice de guías de
casos de uso está en [`application/use-cases/README.md`](../../application/use-cases/README.md).

```text
src/presentation/cli/
├── index.ts
├── menu.ts
├── items/
│   ├── index.ts
│   ├── guardrails/
│   ├── simple-call/
│   ├── system-prompt/
│   ├── streaming-response/
│   ├── read-file/
│   ├── chat/
│   ├── agentic-loop-tools/
│   ├── agentic-loop-rag/
│   ├── agentic-loop/
│   ├── orchestrate-llms/
│   ├── dev-assistant/
│   └── llm-catalog/
└── utils/
```

Cada carpeta de `items/` tiene un `index.ts` con exportaciones explícitas y un
`item.ts` que ejecuta su opción. Los adaptadores y la presentación propia de cada
caso viven en esa misma carpeta. `items/index.ts` agrega solo las funciones de
opción y sus contratos; `cli/index.ts` y `presentation/index.ts` conservan la
superficie pública de presentación.

`menu.ts` mantiene el catálogo y el bucle principal, administra la única sesión
compartida de readline, valida la selección, limpia y presenta la cabecera común,
y llama explícitamente a cada `run*Item`. No hay registro dinámico de handlers.
Las utilidades reutilizables, incluida la selección LLM, entrada/cierre,
cabeceras, colores, consumo, conversaciones, Guardrails y RAG, están en `utils/`.

## Responsabilidades

- Interpretar argumentos y entradas del usuario.
- Invocar casos de uso mediante sus puertos de entrada.
- Formatear resultados y mensajes para la consola.
- Presentar errores sin exponer secretos ni detalles internos innecesarios.
- Mantener el menú provisional en `menu.ts` con una sola interfaz de
  `readline/promises` compartida por el menú principal y sus submenús.
- Mostrar el consumo de la sesión mediante `utils/usage-utils.ts`, que recibe el
  limiter y tracker explícitamente.
- Presentar las opciones 1–12 desde `menu.ts` con una cabecera morada que muestra
  el nombre de la opción activa, descripción y separador común antes de invocar
  el flujo correspondiente desde `items/`.
- Resumir en las descripciones el enfoque de los prompts especializados y advertir
  que las respuestas pueden variar según el proveedor y modelo seleccionados.
- Usar `utils/display-utils.ts` para limpiar únicamente el área visible cuando el
  `Writable` configurado es una terminal; no borra el historial desplazable ni
  reinicia el tracker, limiter o readline compartidos.
- Usar `writeLlmUsage(usage, write)` para presentar los cinco campos de consumo
  físico por llamada completada, sin registrar ni calcular consumo.
- Ofrecer `runLlmSelector` como flujo independiente para escoger proveedor y
  modelo sin crear clientes; los adaptadores reutilizan ese flujo con la sesión
  de readline compartida del menú.
- Adaptar `SimpleCallInteractionPort` mediante
  `items/simple-call/SimpleCallCliInteraction`,
  reutilizando la interfaz `readline/promises` compartida.
- Mostrar la respuesta completa y las métricas de una ejecución Simple Call sin
  volver a imprimir la pregunta ni exponer detalles internos de errores; usar
  etiquetas verdes/rojas solo cuando la salida sea una terminal.
- Adaptar `SystemPromptInteractionPort` mediante
  `items/system-prompt/SystemPromptCliInteraction`,
  reutilizando el selector y la interfaz `readline/promises` compartida.
- Mostrar una sola vez el código problemático como turno `yo:`, seguido de la
  respuesta bajo `agente:` y sus métricas, sin imprimir `CODE_REVIEWER_PROMPT`;
  colorear esas etiquetas solo en terminal.
- Adaptar `StreamingResponseInteractionPort` mediante
  `items/streaming-response/StreamingResponseCliInteraction`, reutilizando el
  selector, la interfaz `readline/promises` y el `Writable` compartidos.
- Presentar cada chunk de Streaming Response en tiempo real bajo la etiqueta
  `agente:` y mostrar únicamente métricas al finalizar, sin repetir la pregunta
  ni `response.text`.
- Conservar la salida parcial y mostrar una alerta segura cuando el proveedor falla
  después de comenzar el streaming, sin inventar métricas ni exponer detalles.
- Adaptar `ReadFileInteractionPort` mediante
  `items/read-file/ReadFileCliInteraction`,
  reutilizando selector, readline y salida compartidos.
- Mostrar el turno `Analiza el siguiente archivo:` en verde y el archivo fijo
  completo con números de línea antes del streaming; los números son solo de
  presentación y el texto enviado al modelo permanece íntegro y sin numerar.
- Mostrar los chunks de Read File bajo `agente:` en rojo, coloreando las etiquetas
  únicamente cuando la salida sea una terminal.
- Presentar chunks y métricas de Read File sin duplicar la respuesta final, y
  conservar la salida parcial ante fallos.
- Adaptar `ChatInteractionPort` mediante `items/chat/ChatCliInteraction`,
  reutilizando selector, readline, output, limiter y tracker compartidos.
- Adaptar `AgenticLoopRagInteractionPort` mediante
  `items/agentic-loop-rag/AgenticLoopRagCliInteraction`, con el selector
  compartido restringido a OpenAI, y reutilizar readline, salida, limiter y tracker. Las fuentes se
  presentan mediante `rag-utils.ts`; las estadísticas, historial, resumen y
  consumo global delegan en `conversation-utils.ts`.
- Conectar la opción 8 a Agentic Loop with RAG. La composición abre el índice y
  valida configuración y credenciales únicamente cuando se selecciona esa
  opción, y cierra la conexión al finalizar la sesión.
- Conectar la opción 7 a `items/agentic-loop-tools/` con tools de solo lectura,
  describiendo visiblemente que las rutas son relativas a `src/`; reutilizar la misma sesión
  readline, selector, limiter y tracker del menú.
- Conectar la opción 10 al submenú `items/orchestrate-llms/` mediante
  `OrchestrateLlmCliInteraction`, que adapta los tres puertos internos y reutiliza
  el selector, readline, limiter, tracker, el presentador común de Guardrails y
  `writeLlmUsage`. Cada selección anuncia explícitamente el rol; las respuestas
  de comparación se transmiten secuencialmente y las sesiones aceptan `/usage`,
  `/exit` y `/salida`.
- Conectar la opción 11 a `items/dev-assistant/runDevAssistantMenu`, sobre la
  sesión compartida de readline, selector, salida, limiter y tracker. La
  configuración RAG, selección de embeddings y apertura del índice se difieren
  hasta entrar a esta opción; se reutilizan el índice y la ingesta de la opción 8.
- La subinterfaz Dev Assistant permite cuatro escenarios, ingesta y retorno.
  Mantiene el índice abierto durante la visita y lo cierra al salir; si el índice
  está vacío, mantiene deshabilitados los escenarios hasta completar una ingesta.
  La presentación usa encabezados amarillos, números verdes, `yo:` verde y
  `agente:` rojo únicamente en TTY.
- Mantener el mantenimiento del catálogo de `items/llm-catalog/` en la opción 12,
  con separadores antes y después de esa entrada; conservar las opciones 1–10 y
  la salida `0`.
- Renderizar los números de las opciones del submenú Orchestrate en verde solo
  cuando la salida sea TTY. En la evaluación automática, presentar las respuestas
  candidatas con la identidad `Bilbo:` (incluida la corrección única), no como
  una respuesta genérica de `agente:`.
- Al entrar en cada caso de Orchestrate, mostrar una cabecera con su número y
  nombre, en amarillo solo para TTY, una descripción amigable con emoji y un
  separador de 50 guiones bajos; cerrar la caja con borde inferior `╚═╝`.
  Mostrar `/usage`, `/exit` y `/salida` en naranja solo para los casos que
  implementan esos comandos; la comparación no presenta comandos de sesión.
- Centralizar la presentación de estadísticas, catálogo de tools, historial,
  consumo global y resumen en `utils/conversation-utils.ts`; los adaptadores de Chat y
  Agentic Loop delegan en estas funciones para las capacidades que implementan.
- Usar `writeGuardrailRejection()` de `utils/guardrails-utils.ts` en todos los casos
  LLM que rechazan prompts; el bloque es común y limita las vistas de texto con
  `preview()`.
- Presentar las etiquetas `yo:` y `agente:` en verde/rojo únicamente cuando la
  salida es una terminal y transmitir chunks una sola vez. Los casos muestran
  métricas por llamada solo cuando corresponde; Agentic Loop usa `/usage` para
  el consumo global y no presenta métricas por turno.
- Presentar estadísticas de conversación independientes de los acumulados
  globales; `/clear` no reinicia limiter ni tracker.

## Reglas

- No contiene reglas de negocio.
- No accede directamente a SDKs LLM ni a bases de datos.
- El menú conecta Chat, Agentic Loop con tools y RAG, Orchestrate LLMs, Dev
  Assistant, Simple Call, System Prompt, Streaming Response y Read File; la opción
  9 sigue siendo provisional y el mantenimiento del catálogo tiene una opción
  separada. `0`, Ctrl+C, EOF o el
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

## 🧭 Navegación

- [← Presentación](../README.md)
- [↑ README principal](../../../README.md)
- [Items CLI y orden de las opciones](items/README.md)
- Siguiente: [Utilidades CLI](utils/README.md)
