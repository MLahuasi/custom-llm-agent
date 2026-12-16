# Custom LLM Agent

Aplicación de consola construida con Node.js y TypeScript para estudiar la creación de agentes personalizados con diferentes proveedores LLM.

## Estado actual

Este proyecto contiene el bootstrap técnico, el contrato LLM neutral y adaptadores
para Anthropic, Gemini, Groq, Ollama y OpenAI. También contiene servicios neutrales
de guardrails y seguimiento de consumo en memoria. Al iniciar, compone una instancia
de cada servicio, inicializa el catálogo LLM local y muestra un menú CLI interactivo
con las opciones funcionales de Chat, Simple Call, System Prompt, Streaming Response
y Read File, las opciones aún provisionales y una opción de mantenimiento.

Los Agentic Loops, RAG y la persistencia vectorial se incorporarán en specs
posteriores. Chat reutiliza el servicio de conversaciones en memoria, pero no
configura ni ejecuta tools.

### Tools: registro reutilizable de custom tools

La aplicación incluye un registro neutral y tipado para custom tools en
`src/application/services/tools/`. El registro expone definiciones
`LlmToolDefinition` y un executor compatible con la política común de
`llm/execution`; no contiene acceso al sistema de archivos ni tipos de SDK.

La composición de infraestructura en
`src/infrastructure/adapters/tools/filesystem/` proporciona exactamente cuatro
tools read-only:

- `list_files(path?, extension?)` — lista archivos visibles con filtro opcional.
- `find_file(file_name, path?)` — busca un nombre exacto.
- `read_file(file_path)` — lee un archivo UTF-8 dentro de la raíz configurada.
- `search_file_content(searchText, path?)` — busca texto con línea y contexto limitado.

La composición recibe `projectRoot`, `maxFileSize`, `maxSearchResults`,
`maxFileResults` y `contextLines`. Todas las rutas se resuelven con `realpath`,
se rechazan los escapes mediante `..` o symlinks externos y se excluyen entradas
ocultas, `node_modules`, `dist`, `build` y `coverage`. Los resultados son strings
JSON seguros; no se implementan tools de escritura, comandos, red o base de datos.
Estas tools todavía no están conectadas al menú, Chat ni Agentic Loop.
`createFileSystemToolRegistry(options)` compone las cuatro factories con una
misma instancia de `FileSystemToolActions` y las registra mediante
`CustomToolRegistryService`.

#### Diagrama de composición y ejecución

El registro pertenece a la capa de aplicación. Las definiciones y factories de
filesystem se componen en infraestructura, mientras que las llamadas múltiples
reutilizan la política neutral existente:

```mermaid
flowchart LR
    subgraph Application["Aplicación: contratos y política neutral"]
        Definition["LlmToolDefinition"]
        Call["LlmToolCall"]
        Registry["CustomToolRegistryService"]
        Executor["RegistryToolExecutor<br/>(LlmToolExecutor)"]
        Policy["executeToolCalls()"]
        Registered["CustomTool<br/>definition + execute()"]
    end

    subgraph Infrastructure["Infraestructura: acciones filesystem"]
        Composer["createFileSystemToolRegistry(options)"]
        Actions["FileSystemToolActions<br/>root + límites"]
        ListFactory["createListFilesTool()"]
        FindFactory["createFindFileTool()"]
        ReadFactory["createReadFileTool()"]
        SearchFactory["createSearchFileContentTool()"]
    end

    LLM["Solicitud LLM futura"] -->|tools| Definition
    LLM -->|tool calls| Call
    Definition --> Registry
    Composer -->|crea una instancia| Actions
    Composer -->|compone| ListFactory
    Composer -->|compone| FindFactory
    Composer -->|compone| ReadFactory
    Composer -->|compone| SearchFactory
    Composer -->|entrega tools| Registry
    Actions --> ListFactory
    Actions --> FindFactory
    Actions --> ReadFactory
    Actions --> SearchFactory
    ListFactory --> Registered
    FindFactory --> Registered
    ReadFactory --> Registered
    SearchFactory --> Registered
    Registered --> Registry
    Registry -->|definitions congeladas| Definition
    Registry --> Executor
    Executor -->|handler por nombre| Registered
    Executor -->|una llamada| Actions
    Call --> Policy
    Registry -->|executor + definitions| Policy
    Policy -->|resultados seguros en orden original| LLM
```

`CustomToolRegistryService` valida nombres únicos y congela las definiciones.
`createFileSystemToolRegistry(options)` es el punto de composición: comparte una
instancia de `FileSystemToolActions` entre las cuatro factories y construye el
registro neutral. `RegistryToolExecutor` delega una llamada al handler registrado; la política
`executeToolCalls()` conserva la validación común, deduplicación, paralelismo y
serialización segura.

## Requisitos

- Node.js `>=22.12.0`.
- npm.

Node.js 24 LTS es la versión recomendada para mantener compatibilidad documentada con las dependencias actuales.

## Instalación

```bash
npm install
```

Copia `.env.template` a `.env` y completa únicamente las credenciales que necesites. El archivo `.env` está ignorado por Git.

## Comandos

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta `src/main.ts` con `tsx`. |
| `npm run build` | Compila TypeScript en `dist/`. |
| `npm run start` | Ejecuta `dist/main.js` con Node.js. |
| `npm run catalog:import -- <ruta>` | Valida, previsualiza y aplica un snapshot CSV del catálogo LLM. |
| `npm run typecheck` | Valida los tipos sin generar archivos. |
| `npm test` | Ejecuta las pruebas Vitest una vez. |
| `npm run test:watch` | Ejecuta Vitest en modo observación. |

## Variables de entorno

`.env` y `.env.template` contienen estas variables:

- `ANTHROPIC_API_KEY`
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `GROQ_API_KEY`
- `OLLAMA_BASE_URL`
- `OLLAMA_API_KEY`
- `CONTEXT7_API_KEY`
- `LLM_MAX_ITERATIONS`: máximo de iteraciones de proveedor en un bucle de tools; por defecto `8`.
- `LLM_MAX_TOOL_CALLS`: máximo total de llamadas a tools por operación; por defecto `32`.
- `GUARDRAIL_MAX_INPUT_LENGTH`: longitud máxima de entrada inspeccionada por
  Guardrails, en caracteres; valor predeterminado compartido `8000`.
- `GUARDRAIL_MAX_REQUESTS`: máximo de entradas seguras aceptadas por la ventana de guardrails; por defecto `20`.
- `GUARDRAIL_WINDOW_MS`: duración de la ventana de rate limit de guardrails, en milisegundos; por defecto `600000`.
- `LLM_MAX_REQUESTS`: máximo de requests LLM en la ventana de consumo en memoria; por defecto `20`.
- `LLM_USAGE_WINDOW_MS`: duración de la ventana de consumo LLM, en milisegundos; por defecto `600000`.
- `LLM_CATALOG_DB_PATH`: ruta de SQLite del catálogo; por defecto `data/llm-catalog.sqlite`.

`src/shared/utils/environment.ts` expone `loadEnvironment`, `optionalEnv` y `requiredEnv`. Las variables requeridas se validan al ejecutar el caso de uso que las necesita, no durante el arranque global.

## Manejo centralizado de errores

`src/shared/errors/` centraliza `AppError`, los códigos estables, las funciones
de creación por responsabilidad, la normalización de fallos de proveedor y los
resúmenes seguros para presentación. Consulta
[`src/shared/errors/README.md`](src/shared/errors/README.md) para las reglas y el
catálogo de familias.

Los errores técnicos se presentan mediante mensajes seguros y códigos estables;
no se muestran mensajes arbitrarios, credenciales, prompts ni detalles internos.
`handleError` registra nombre y código para `AppError`, y conserva en `cause` el
valor original de errores no normalizados para diagnóstico en consola. Las
capturas operativas permanecen junto a la operación para permitir recuperación,
limpieza, rollback y conservación de streaming parcial.

## Catálogo de modelos y precios

El catálogo versionado vive en `data/llm-model-catalog.csv` y su plantilla en
`data/llm-model-catalog.template.csv`. La cabecera es:

```text
provider,model,type,input_price_per_million,output_price_per_million,tool_calling
```

`type` solo admite `chat` o `embedding`. Los precios son dólares por millón de
tokens, deben ser decimales no negativos y pueden quedar vacíos; un precio vacío
se conserva como `null`. `tool_calling` admite `yes` o `no` e identifica si el
modelo declara soporte para llamadas a herramientas en laboratorios posteriores.
No se permiten duplicados por proveedor, modelo y tipo.

SQLite se guarda en `data/llm-catalog.sqlite` o en la ruta configurada mediante
`LLM_CATALOG_DB_PATH`. El archivo no se versiona. Una base nueva crea el esquema y
carga el seed CSV una sola vez; los modelos ausentes en una importación se marcan
inactivos sin borrarse físicamente.

La opción `11. Mantenimiento: catálogo LLM` permite editar la ruta, revisar altas,
cambios y desactivaciones, y confirmar o cancelar. El comando no interactivo usa
el mismo flujo:

```bash
npm run catalog:import -- data/llm-model-catalog.csv
```

La validación ocurre antes de escribir. La aplicación se realiza en una única
transacción SQLite; cualquier error de parsing, columnas, tipo, precio o duplicado
produce rollback completo. El tracker consulta este catálogo y congela los precios
en cada consumo, por lo que una importación posterior no cambia costos históricos.

`LLM_MAX_ITERATIONS` y `LLM_MAX_TOOL_CALLS` se leen mediante
`src/shared/utils/llm-config.ts`, por lo que los mismos límites pueden reutilizarse
en todos los adaptadores LLM. Si no se configuran, se aplican los valores por defecto
documentados arriba. Deben ser enteros positivos.

Los servicios `GuardrailsService`, `LlmUsageLimiterService` y
`LlmUsageTrackerService` se configuran y componen explícitamente por la capa de
aplicación. Guardrails es la capa básica de protección de entrada para todos los
casos de uso que procesen prompts: cada uno debe recibir el servicio por
inyección y validar antes de continuar. Su detección es heurística y no sustituye
una política de seguridad completa. Los estados son únicamente en memoria y se
pierden al finalizar el proceso. El limiter de uso LLM controla llamadas dentro
de una ventana temporal; el rate limit de guardrails controla entradas seguras y
son políticas separadas.

La configuración de OpenCode usa `CONTEXT7_API_KEY` desde el entorno del proceso. OpenCode no debe asumir que carga automáticamente el `.env` de esta aplicación.

## Menú CLI

`src/main.ts` carga el entorno y compone una sola instancia por ejecución de
`GuardrailsService`, `GuardrailsUseCase`, `LlmUsageLimiterService` y
`LlmUsageTrackerService`. También compone `LlmSelectorService`,
`LlmClientFactory`, `ChatUseCase`, `SimpleCallUseCase`, `SystemPromptUseCase`,
`StreamingResponseUseCase` y `ReadFileUseCase`; la fábrica recibe
el limiter y tracker compartidos. Los casos de uso reciben Guardrails y la fábrica
por inyección y se entregan al menú CLI. Read File recibe además el lector fijo
del archivo y su límite de entrada propio de `16000` caracteres. Los ejemplos usan
los servicios de uso LLM compartidos de la sesión; las demostraciones manuales de
Guardrails crean servicios aislados.

El menú muestra estas opciones en este orden:

1. `Security - Guardrails`
2. `Simple Call` — selecciona proveedor/modelo, valida la pregunta con Guardrails,
   ejecuta una llamada neutral y muestra respuesta y métricas.
3. `System Prompt` — revisa código fijo con `CODE_REVIEWER_PROMPT` mediante una
   única llamada con `systemPrompt` y muestra respuesta y métricas.
4. `Streaming Response` — valida la entrega incremental de una única respuesta,
   mostrando cada chunk en tiempo real y las métricas al finalizar.
5. `Read file and call LLM` — revisa el archivo fijo C# completo, numerado en
   pantalla y transmitido al modelo sin numeración.
6. `Chat` — conversación técnica en memoria con selección fija por sesión,
   respuestas en streaming y comandos.
7. `Agentic Loop with tools`
8. `Agentic Loop with RAG`
9. `Agentic Loop`
10. `Orchestrate Llms`
11. `Mantenimiento: catálogo LLM`

El submenú de Guardrails ofrece `Ejemplos`, `Validar Prompt` y `Volver`. Simple
Call solicita la selección y la pregunta mediante una única sesión de readline;
las preguntas vacías se reintentan y los prompts se muestran únicamente mediante
vistas abreviadas.
Muestra alertas seguras ante rechazos o errores recuperables sin cerrar el menú.

### Caso de uso Simple Call

La opción `2. Simple Call` ejecuta una consulta independiente contra un modelo
LLM seleccionado por el usuario. El flujo es:

1. Seleccionar un proveedor habilitado.
2. Seleccionar un modelo activo de tipo `chat`.
3. Revisar el precio de entrada y salida mostrado por millón de tokens.
4. Introducir la pregunta; las entradas vacías se vuelven a solicitar.
5. Validar la pregunta mediante `GuardrailsService`.
6. Crear el cliente mediante `LlmClientFactory` con el limiter y tracker de sesión.
7. Ejecutar una llamada mínima con `{ prompt: preguntaSanitizada }`.
8. Mostrar la respuesta completa y el uso de la llamada.

Los proveedores se muestran alfabéticamente. Los modelos se ordenan por precio de
entrada ascendente; los precios de salida se muestran como referencia y los
precios desconocidos aparecen como `N/D` al final. La selección no realiza una
petición de salud ni garantiza que la cuenta tenga acceso al modelo: la
disponibilidad efectiva se valida cuando se ejecuta la llamada.

Simple Call no utiliza historial, system prompt, streaming, tools ni RAG. Una
ejecución exitosa muestra:

```text
────────────────────────────────────────
=== Simple Call ===
Pregunta: Cual es la diferencia entre C# y javascript?
Respuesta:
<respuesta completa del modelo>
Proveedor: openai
Modelo: gpt-4o-mini
Requests físicos: 1
Tokens de entrada: 18
Tokens de salida: 624
```

Después del resultado se muestra el consumo acumulado de la sesión: requests,
tokens de entrada y salida, tokens totales, costo estimado y desglose por modelo.
El tracker se conserva durante toda la sesión; una consulta rechazada no borra el
consumo anterior y no incrementa requests ni tokens.

Cuando Guardrails rechaza una pregunta, se informa el código y patrón detectado,
se muestra una vista abreviada de la entrada sanitizada y se indica explícitamente:

```text
⚠️ La pregunta fue rechazada por Guardrails.
No se realizó ninguna llamada LLM.
Código: PROMPT_INJECTION_DETECTED
```

Los errores técnicos regresan al menú sin exponer credenciales ni detalles
internos. Se muestra únicamente un código estable, por ejemplo
`LLM_PROVIDER_ERROR`. Cancelar con `0`, Ctrl+C, EOF o el cierre de readline
regresa o termina el flujo limpiamente según el punto de interacción.

La opción `0. Salir`, Ctrl+C, EOF y el cierre de `readline` terminan la sesión
limpiamente. Al volver de una opción se imprime el estado de requests, ventana,
disponibilidad, tokens y costo estimado. Los costos desconocidos se muestran como
no disponibles.

### Caso de uso System Prompt

La opción `3. System Prompt` ejecuta una revisión del código problemático incluido
en `src/application/use-cases/system-prompt/problematic-code.ts`. El usuario solo
selecciona proveedor y modelo:

1. Seleccionar un proveedor habilitado y un modelo activo.
2. Construir el prompt fijo con el código problemático.
3. Validar el prompt completo mediante `GuardrailsService`.
4. Crear el cliente mediante `LlmClientFactory.create(selection)`.
5. Ejecutar una única llamada neutral:

   ```ts
   client.ask({ prompt: promptSanitizado, systemPrompt: CODE_REVIEWER_PROMPT });
   ```

6. Mostrar el código una sola vez, la respuesta completa y las métricas de uso.

`CODE_REVIEWER_PROMPT` pertenece al caso de uso y no se configura en la fábrica ni
en los clientes. La opción reutiliza el selector y la interfaz `readline/promises`
compartida, y vuelve inmediatamente al menú al completar, cancelar, rechazar o
recuperar un error.

Al iniciar la revisión se muestra una explicación breve del propósito del flujo:

```text
╔══════════════════════════╗
║      System Prompt       ║
╚══════════════════════════╝
🧠 System prompt configurado para analizar código fuente.

✅ Ejecutando revisión ...
```

Después se imprime una sola vez el código problemático dentro de un bloque
`javascript`. La respuesta del modelo se muestra completa y puede incluir las
secciones definidas por el system prompt: resumen, fortalezas, sugerencias, bugs,
seguridad, código sugerido, puntuación y comentario final. El system prompt no se
imprime en la consola.

Una ejecución exitosa muestra las métricas normalizadas de la llamada:

````text
Código con problemas:
```javascript
<código fijo del caso de uso>
```
Respuesta: <revisión completa del modelo>
--------------------------------------------------
🧾 Tokens Entrada: 461
🧾 Tokens Salida: 579
🏢 Proveedor: openai
🤖 Modelo: gpt-5.6-luna
📡 Requests físicos: 1
--------------------------------------------------
````

Los valores de tokens dependen del proveedor y modelo seleccionados. En el ejemplo
anterior, cambiar a Ollama selecciona un modelo local y puede mostrar precios de
`$0.000000/M tokens`; seleccionar OpenAI muestra el precio configurado en el
catálogo. Cada ejecución realiza una sola request física y el consumo acumulado se
actualiza en la sesión:

```text
📊 Requests
   • Requests sesión: 2
   • Requests disponibles: 18

🧠 Consumo acumulado
   • Tokens entrada: 971
   • Tokens salida: 934
   • Tokens totales: 1905

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:7b
     Requests sesión: 1
   • openai / gpt-5.6-luna
     Requests sesión: 1
```

La revisión no solicita texto adicional al usuario: únicamente proveedor y modelo.
Si se cancela cualquiera de las dos selecciones no se crea el cliente ni se realiza
una request. Si Guardrails rechaza el prompt fijo, se informa el rechazo sin llamar
al proveedor. Los errores técnicos se presentan como alertas seguras y el menú
queda disponible para otra ejecución.

### Caso de uso Streaming Response

La opción `4. Streaming Response` selecciona un proveedor y modelo, solicita una
pregunta y transmite una única respuesta mediante `LlmClient.stream()`. Su objetivo
es validar la experiencia de usuario de la entrega incremental, no comparar una
llamada normal con una streaming.

El flujo es:

1. Seleccionar un proveedor habilitado y un modelo activo.
2. Solicitar una pregunta; las entradas vacías se reintentan sin consumir Guardrails
   ni crear un cliente.
3. Validar la pregunta mediante el `GuardrailsService` inyectado.
4. Crear el cliente mediante `LlmClientFactory.create(selection)`.
5. Ejecutar una única solicitud:

   ```ts
   client.stream({
     prompt: preguntaSanitizada,
     systemPrompt: DOCUMENTATION_ASSISTANT_PROMPT,
     onChunk: (chunk) => interaction.writeChunk(chunk),
   });
   ```

6. Escribir cada chunk directamente en la salida compartida.
7. Mostrar la pregunta abreviada y las métricas normalizadas, sin volver a imprimir
   `response.text`.

`DOCUMENTATION_ASSISTANT_PROMPT` vive en
`src/application/use-cases/streaming-response/prompts/` y contiene instrucciones
para responder sobre temas técnicos usando únicamente la información de la
conversación. No incluye instrucciones sobre tools ni presupone acceso al sistema
de archivos. Esta ejecución no envía `tools` ni `toolExecutor`.

Si el proveedor falla después de emitir chunks, la salida parcial se conserva, se
muestra una alerta segura y no se inventan métricas finales. La cancelación, el
rechazo por Guardrails y los errores recuperables regresan inmediatamente al menú.

#### Ejemplos de ejecución verificados

La misma pregunta puede producir respuestas y métricas distintas según el modelo.
Estos ejemplos corresponden a ejecuciones reales del flujo y muestran que la
respuesta se entrega incrementalmente antes del bloque final de métricas:

**Anthropic — `claude-haiku-5-5`**

```text
Pregunta: Para que sirve do while en un lenguaje de programación?
Respuesta en tiempo real: Un bucle `do while` ejecuta un bloque de código al menos una vez...
Proveedor: anthropic
Modelo: claude-haiku-5-5
Requests físicos: 1
Tokens Entrada: 1133
Tokens Salida: 648
```

**Groq — `openai/gpt-oss-20b`**

```text
Pregunta: para que sirve for en un lenguaje de programación?
Respuesta en tiempo real: El `for` es una construcción de control de flujo...
Proveedor: groq
Modelo: openai/gpt-oss-20b
Requests físicos: 1
Tokens Entrada: 709
Tokens Salida: 711
```

**Ollama — `qwen2.5-coder:3b`**

```text
Pregunta: para que sirve foreach en un lenguaje de programación?
Respuesta en tiempo real: En la programación, un bucle `foreach` es una estructura...
Proveedor: ollama
Modelo: qwen2.5-coder:3b
Requests físicos: 1
Tokens Entrada: 722
Tokens Salida: 740
```

**OpenAI — `gpt-6-luna`**

```text
Pregunta: Cual es el uso de break en lenguajes de programación?
Respuesta en tiempo real: `break` se usa para interrumpir y salir inmediatamente...
Proveedor: openai
Modelo: gpt-6-luna
Requests físicos: 1
Tokens Entrada: 650
Tokens Salida: 157
```

El ejemplo de Gemini se excluye porque la ejecución no entregó texto ni métricas.
Para diagnosticarlo, `GeminiClient` registra temporalmente solo metadatos seguros:
cantidad de chunks, cantidad de chunks con texto, tipo del último texto y presencia
de usage/candidates. `OllamaClient` registra los mismos datos equivalentes, además
de `done`, tipo de contenido, llamadas a tools y contadores de tokens. Las trazas
no incluyen prompts, respuestas, credenciales ni payloads. Si ambos contadores de
chunks quedan en cero, la falla ocurre al abrir el stream o antes de recibir el
primer evento; si son mayores que cero, la forma del evento o sus métricas señalan
la etapa concreta que debe corregirse.

### Caso de uso Read File

La opción `5. Read file and call LLM` selecciona proveedor y modelo y analiza el
archivo versionado `data/code-review/rest-api.service.cs`. No solicita ruta ni
pregunta: utiliza la pregunta fija `Analiza este código fuente`, presenta el
archivo completo con números de línea y transmite una única respuesta streaming.
La numeración se añade solo en consola; el modelo recibe el contenido original
completo con el prompt de revisión `CODE_REVIEWER_PROMPT`, sin tools ni historial.

El encabezado y objetivo visibles son:

```text
╔══════════════════════════╗
║        Read File         ║
╚══════════════════════════╝
Analizar codigo fuente y responder en streaming
```

La pregunta enviada al modelo es `Analiza este código fuente`. El archivo de
referencia tiene **354 líneas** y **9.699 caracteres**. Como resumen, contiene
`RestApiService`, un cliente HTTP REST con operaciones para obtener, crear,
actualizar y eliminar recursos, además de los modelos `ApiItem`,
`CreateApiItemRequest` y `UpdateApiItemRequest`. No se reproduce aquí el código
completo; durante la ejecución sí se muestra íntegro y numerado.

Antes de crear el cliente, Guardrails valida el prompt completo (pregunta más
archivo). El contenido no se trunca: si supera el límite inyectado, se rechaza el
análisis sin llamar al proveedor. El límite propio de Read File es `16000` y se
pasa al caso de uso; no cambia `GUARDRAIL_MAX_INPUT_LENGTH`, cuyo valor
predeterminado compartido permanece en `8000`. Así, el ejemplo admite el archivo
completo sin modificar `.env` ni alterar los límites de los demás casos.

El lector de archivo fijo es un adaptador de infraestructura, resuelve el asset
independientemente del directorio de trabajo y reporta fallos de forma segura.
Al completar se muestran las métricas; si el streaming falla, se conserva el
fragmento parcial y no se presentan métricas finales.

#### Ejecución observada

La siguiente ejecución real utilizó Ollama y `qwen2.5-coder:3b`. Se conserva el
formato de la respuesta y sus emojis. Las recomendaciones, puntuación y análisis
son salida del modelo, no una evaluación validada. Por ejemplo, sugirió agregar
soporte DELETE aunque `DeleteItemAsync` ya existe en el código.

```text
Pregunta: Analiza este código fuente
Archivo: data/code-review/rest-api.service.cs
Líneas: 354
Caracteres: 9699

Respuesta en streaming:
Resumen:
El código contiene problemas que afectan la calidad y legibilidad.

✅ Bien hecho:
- La lógica general del servicio está correctamente implementada.
- El uso de HttpClient está adecuado.

⚠️ Sugerencias:
- Implementar más métodos para manejar solicitudes DELETE y PATCH.
- Mejorar la validación de URLs y solicitudes.
- Mejorar la seguridad, validación de tokens y manejo de errores.

🐛 Bugs:
- Código duplicado y variables sin uso.
- Falta validar identificadores y otros parámetros.
- Posible exposición de información sensible en excepciones.

🔒 Seguridad:
- Revisar la validación e integridad de tokens.
- Evitar exponer información sensible en excepciones.

💡 Código sugerido:
- Eliminar duplicados y validar solicitudes y parámetros.
- Agregar comentarios para mejorar la comprensión.

⭐ Puntuación:
6/10

🚀 Comentario:
El código necesita mejoras para aumentar su calidad y legibilidad.

Proveedor: ollama
Modelo: qwen2.5-coder:3b
Tokens entrada: 2244
Tokens salida: 314
Requests físicos: 1
Costo estimado: $0.000000 USD

📊 Requests
   • Requests sesión: 1
   • Requests últimos 10m: 1
   • Requests disponibles: 19

🧠 Consumo acumulado
   • Tokens entrada: 2244
   • Tokens salida: 314
   • Tokens totales: 2558

💰 Costo estimado
   • Total sesión: $0.000000 USD

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:3b
     Requests sesión: 1
     Tokens: 2244 entrada / 314 salida
     Costo: $0.000000 USD
```

### Caso de uso Chat

La opción `6. Chat` selecciona proveedor y modelo una sola vez, crea una
conversación nueva en memoria y mantiene ese estado hasta salir. Reutiliza
`ConversationService` para historial confirmado, turnos y estadísticas; cada
pregunta no vacía pasa por Guardrails y los turnos se ejecutan con
`client.stream()` usando `CHAT_DOCUMENTATION_ASSISTANT_PROMPT`. Los chunks se
muestran incrementalmente sin volver a imprimir `response.text`. Chat no configura
tools, persistencia, recorte automático ni cambio de modelo durante la sesión.

El CLI muestra `yo:` en verde y `agente:` en rojo únicamente en terminal. Tras
cada turno exitoso presenta el bloque común `writeLlmUsage`. Si el proveedor falla,
conserva la salida parcial, muestra un resumen seguro y permite continuar, sin
confirmar el turno ni presentar sus métricas.

Los comandos se reconocen exactamente en minúsculas después de `trim`:

| Comando | Efecto |
| --- | --- |
| `/clear` | Limpia historial y estadísticas de Chat; no reinicia limiter ni tracker globales. |
| `/stats` | Muestra turnos, requests, tokens, contexto estimado y tools del último turno. |
| `/usage` | Muestra el consumo compartido mediante `printLlmUsage`. |
| `/exit`, `/salida` | Presenta el resumen local de turnos y tokens y vuelve al menú. |

Las líneas vacías se ignoran. Los comandos desconocidos que comienzan con `/`
muestran ayuda y no pasan por Guardrails ni llegan al LLM. Los rechazos de
Guardrails permiten continuar. Ctrl+C, EOF y el cierre de readline conservan el
cierre normal de la aplicación.

## Contrato LLM y adaptadores

El contrato neutral está en `src/application/ports/llm/` e incluye clientes,
requests, respuestas, historial, uso y tools. No importa SDKs ni tipos de
infraestructura.

`LlmUsage` es el contrato único de uso normalizado e incluye `provider`, `model`,
`providerRequests`, `inputTokens` y `outputTokens`. `LlmRequest` también admite
`maxTokensTools` para separar el límite de respuestas directas del límite de cada
iteración que utilice tools.

La política compartida de `src/application/services/llm/execution/` valida límites,
ejecuta tools en paralelo conservando el orden, deduplica llamadas, serializa
resultados de forma segura y acumula requests y tokens sin depender de SDKs.

`LlmUsageTrackerService` consulta el catálogo SQLite y congela el precio al
registrar cada consumo. Cuando falta un precio, el costo correspondiente y el total
se devuelven como `null`; no se interpreta como costo cero.

### Servicio reutilizable de conversaciones

`ConversationService`, disponible desde `src/application/services/conversation/`,
coordina conversaciones en memoria sin acoplarse a proveedores ni a la CLI. Recibe
un executor neutral, fija el system prompt y los límites al construirse y conserva
solo los turnos que terminan correctamente.

La pregunta actual se envía mediante `LlmRequest.prompt`; el historial confirmado se
envía en `history` sin duplicarla. El servicio soporta tools y `onChunk` por turno,
rechaza configuraciones incompletas, evita envíos concurrentes y expone estadísticas
de turnos, requests físicos, tokens, tools y contexto estimado. Los mensajes de tools
internos no forman parte del historial público.

El estado es exclusivamente en memoria. `clear()` reinicia historial y estadísticas;
no existe persistencia, recorte automático de contexto ni cambio de modelo. Chat
consume este servicio desde un caso de uso independiente; la lógica de comandos no
se incorpora al módulo reusable.

`src/infrastructure/adapters/llm/anthropic/` implementa `AnthropicClient` con
`ask`, streaming, historial, ejecución iterativa de tools —incluido el ciclo
completo durante streaming— y métricas normalizadas.

`src/infrastructure/adapters/llm/gemini/` implementa `GeminiClient` con el mismo
contrato usando `@google/genai`, streaming, historial, ejecución iterativa de
function calls, preservación del `Content` del modelo, deduplicación y métricas
acumuladas.

`src/infrastructure/adapters/llm/groq/` implementa `GroqClient` con el mismo
contrato usando `groq-sdk`, Chat Completions, streaming, reconstrucción de tool
calls fragmentadas, `max_completion_tokens`, uso streaming desde `x_groq.usage`,
ejecución iterativa y métricas normalizadas.

`src/infrastructure/adapters/llm/ollama/` implementa `OllamaClient` con el mismo
contrato usando `ollama`, host configurable, chat, streaming, reconstrucción de
tool calls, ejecución iterativa y métricas basadas en `prompt_eval_count` y
`eval_count`. Conserva `think`, `keep_alive`, opciones de generación, system
prompt y mensajes de resultados de tools.

`src/infrastructure/adapters/llm/openai/` implementa `OpenAiClient` con el mismo
contrato de chat mediante Responses API. También implementa el puerto separado
`EmbeddingClient` para generar vectores individuales o por lote. Su constructor
recibe el SDK configurado, el modelo de chat, el modelo de embeddings y el límite
predeterminado de tokens:

```ts
const client = new OpenAiClient(
  openai,
  'gpt-5',
  'text-embedding-3-small',
  1024,
);
```

Ambos adaptadores reciben sus clientes SDK por constructor para permitir composición
manual y pruebas sin red. Todos los adaptadores aceptan dependencias opcionales de
limiter y tracker: el limiter se consume antes de cada llamada física y el tracker
registra una métrica agregada por ejecución. OpenAI aplica las mismas políticas a
embeddings; sus métodos públicos devuelven únicamente vectores.

## Arquitectura

El proyecto usa arquitectura hexagonal y Domain-Driven Design:

- `src/domain`: reglas y modelos del dominio.
- `src/application/use-cases`: casos de uso de la aplicación.
- `src/application/ports`: contratos de entrada y salida.
- `src/infrastructure/adapters/llm`: adaptadores de proveedores LLM.
- `src/infrastructure/adapters/persistence`: adaptadores de SQLite y vectores.
- `src/presentation/cli`: interfaz de consola.
- `src/scripts/llm-catalog`: proceso no interactivo de importación del catálogo.
- `src/shared`: utilidades transversales.

Consulta [ARCHITECTURE.md](ARCHITECTURE.md) para las reglas técnicas completas.
Las reglas específicas para agentes que trabajen con seguridad de entrada están
en [AGENTS.md](AGENTS.md) y en
[`src/application/services/security/README.md`](src/application/services/security/README.md).

### Diagrama informativo

```mermaid
flowchart TD
    presentation["Presentation / CLI"]
    application["Application Use Cases"]
    domain["Domain"]
    infrastructure["Infrastructure<br/>LLM / Persistence"]
    shared["Shared<br/>environment, errors and cross-cutting code"]

    presentation -->|input ports| application
    application -->|output ports| infrastructure
    application --> domain
    infrastructure --> domain
    shared -.-> presentation
    shared -.-> application
    shared -.-> infrastructure
```

Cada carpeta de `src/` tiene un barrel `index.ts`. Los consumidores externos de una capa importan desde el barrel raíz de esa capa, por ejemplo `./shared/index.js`. Los barrels usan exports nombrados explícitos.

Los archivos internos de un mismo módulo pueden importarse directamente para evitar ciclos; los imports entre módulos o capas deben pasar por el barrel correspondiente.

## Decisiones técnicas

Antes de cerrar una decisión técnica relevante se debe consultar Context7 para investigar documentación actual y mejores prácticas. La respuesta de Context7 es evidencia, no una decisión automática. Las alternativas, riesgos, recomendación y acuerdo explícito deben registrarse en `ARCHITECTURE.md`.

Si Context7 no está disponible, se debe consultar documentación oficial, registrar la limitación y obtener igualmente un acuerdo explícito.

## Verificación inicial

```bash
npm run typecheck
npm test
npm run build
npm run dev
```

La aplicación debe iniciar sin credenciales reales y mostrar el menú interactivo.
