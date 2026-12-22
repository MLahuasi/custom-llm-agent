# Agentic Loop with tools

## 🎯 Objetivo

La opción `7. Agentic Loop with tools` abre una conversación técnica en memoria
con respuestas en streaming y cuatro herramientas de solo lectura. El proveedor y
el modelo se eligen una vez por sesión. Las herramientas solo pueden explorar y
leer archivos dentro de `src/`; las rutas que reciben son relativas a esa raíz.

## Alcance y seguridad

El agente dispone de:

- `list_files`: listar archivos visibles.
- `find_file`: buscar por nombre exacto.
- `read_file`: leer un archivo UTF-8.
- `search_file_content`: buscar texto con contexto limitado.

La raíz se resuelve desde el módulo ESM de entrada, independientemente del
directorio actual desde el que se ejecute la aplicación. Los límites de la
composición son 1 MiB por archivo, 100 coincidencias, 1000 entradas y 2 líneas
de contexto. Se rechazan traversal y symlinks que escapen de la raíz; se omiten
entradas ocultas, `node_modules`, `dist`, `build` y `coverage`.

## Flujo del agente y las herramientas

El usuario selecciona un modelo una vez por sesión. Cada entrada que no sea
comando se valida con Guardrails y se envía a `ConversationService`, que coordina
el cliente LLM en streaming y el registro de tools. Si el modelo solicita una
herramienta, la aplicación ejecuta la llamada mediante el registro y el adaptador
de filesystem confinado a `src/`; el resultado vuelve al modelo como dato de la
conversación. El modelo puede continuar con otra llamada de lectura o emitir su
respuesta final. Solo se confirma el turno cuando termina correctamente.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona proveedor y modelo| S[AgenticLoopUseCase]
    S -->|crea conversación de sesión| C[ConversationService]
    U -->|pregunta| S
    S -->|validar entrada| G[GuardrailsService]
    G -->|rechazo| R[Presentar rechazo; seguir sesión]
    G -->|pregunta sanitizada| C
    C -->|prompt + historial confirmado + tools| L[Cliente LLM en streaming]
    L -->|solicitud de tool| C
    C -->|ejecutar llamada| T[CustomToolRegistry]
    T -->|operación de lectura| F[Filesystem adapter confinado a src/]
    F -->|resultado serializable| T
    T -->|resultado de tool| C
    C -->|resultado como dato no confiable| L
    L -->|chunks de respuesta final| C
    C -->|chunks| S
    S -->|respuesta incremental| U
    C -->|solo turno completado| H[Confirmar historial]
    U -->|comando local| S
    S -->|/clear /stats /tools /usage /history /exit| P[Presentador CLI]
```

La sesión usa `ConversationService` en memoria. Solo se confirman los turnos que
terminan correctamente; un error conserva la salida parcial y permite continuar.
No se muestran métricas por turno. `/usage` consulta el limiter y tracker globales
de la aplicación; `/clear` solo limpia la conversación actual.

## Comandos

| Comando            | Efecto                                                                       |
| ------------------ | ---------------------------------------------------------------------------- |
| `/clear`           | Limpia historial y estadísticas de esta conversación.                        |
| `/stats`           | Muestra estadísticas locales, incluidos los datos de tools del último turno. |
| `/tools`           | Muestra únicamente los nombres y las descripciones de las tools.             |
| `/usage`           | Muestra el consumo global de la sesión.                                      |
| `/history`         | Muestra preguntas sanitizadas y respuestas completas de turnos confirmados.  |
| `/exit`, `/salida` | Muestra el resumen local y regresa al menú.                                  |

Los comandos deben escribirse en minúsculas exactas después de quitar espacios.
No pasan por Guardrails ni se envían al modelo. Las líneas vacías se ignoran y
los comandos desconocidos muestran ayuda.

## ▶️ Ejemplo de ejecución

La salida depende del proveedor y modelo seleccionados. La siguiente captura de
una versión anterior se conserva tal como se capturó; el menú puede diferir del
vigente y las respuestas del agente pueden variar. Si necesitas una captura
actual, proporciona una ejecución real para reemplazarla.

```txt
--------------------------------------------------
╔═════════════════════════╗
║ Agentic Loop with tools ║
╚═════════════════════════╝


🤖 Agente para analizar las fuentes de esta app. Solo puede explorar y leer archivos dentro de `src/`. Las rutas son relativas a `src/`.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 5

Selecciona un modelo:

1. gpt-6-luna — entrada: $0.100000/M tokens, salida: $0.500000/M tokens, tool_calling=yes
2. gpt-5.6-luna — entrada: $0.200000/M tokens, salida: $1.200000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1

Herramientas disponibles

• list_files
  Descripción: List visible files in a project directory, optionally filtered by extension.

• find_file
  Descripción: Find visible files by exact filename inside a project directory.

• read_file
  Descripción: Read a visible UTF-8 file inside the project root.

• search_file_content
  Descripción: Search visible project files and return bounded line context.


Comandos:

/clear: limpia la conversación
/stats: muestra sus estadísticas
/tools: muestra las herramientas disponibles
/usage: muestra el consumo global
/history: muestra el historial confirmado
/exit: regresa al menú ('/salida' también).

yo: lista los archivos de la capa application
agente: En la capa `application` está este archivo:

- `application/index.ts`

Comandos: /clear  /stats  /tools  /usage  /history  /exit

yo: lista los archivos de la carpeta application/ports/agentic-loop
agente: Archivos en `application/ports/agentic-loop/`:

- `agentic-loop-interaction.port.ts`
- `index.ts`

Comandos: /clear  /stats  /tools  /usage  /history  /exit

yo: busca el archivo read-file-interaction.ts
agente: Encontré el archivo: `application/ports/read-file/read-file-interaction.ts`.

Comandos: /clear  /stats  /tools  /usage  /history  /exit

yo: busca los archivos que contengan la palabra ANSI_RESET
agente: La palabra `ANSI_RESET` aparece en estos archivos:

- `presentation/cli/items/agentic-loop-tools/agentic-loop.ts`
- `presentation/cli/items/chat/chat.ts`
- `presentation/cli/utils/conversation-utils.ts`
- `presentation/cli/utils/display-utils.ts`
- `presentation/cli/utils/llm-selector.ts`
- `presentation/cli/items/read-file/read-file.ts`
- `presentation/cli/items/simple-call/simple-call.ts`
- `presentation/cli/items/streaming-response/streaming-response.ts`
- `presentation/cli/items/system-prompt/system-prompt.ts`
- `presentation/cli/utils/usage-utils.ts`

Comandos: /clear  /stats  /tools  /usage  /history  /exit

yo: /stats

📊 Estadísticas de la conversación
   • Turnos: 4
   • Requests físicos: 8
   • Tokens entrada: 7989
   • Tokens salida: 300
   • Contexto estimado: 742 tokens
   • Tools último turno: 1
   • Nombres de tools: search_file_content

yo: /tools

Herramientas disponibles

• list_files
  Descripción: List visible files in a project directory, optionally filtered by extension.

• find_file
  Descripción: Find visible files by exact filename inside a project directory.

• read_file
  Descripción: Read a visible UTF-8 file inside the project root.

• search_file_content
  Descripción: Search visible project files and return bounded line context.

yo: /usage

📊 Requests
   • Requests sesión: 8
   • Requests últimos 10m: 8
   • Requests disponibles: 12

🧠 Consumo acumulado
   • Tokens entrada: 7989
   • Tokens salida: 300
   • Tokens totales: 8289

💰 Costo estimado
   • Total sesión: $0.000949 USD

🤖 Consumo por modelo
   • openai / gpt-6-luna
     Requests sesión: 8
     Tokens: 7989 entrada / 300 salida
     Costo: $0.000949 USD

yo: /history

Historial confirmado

yo:
lista los archivos de la capa application

agente:
En la capa `application` está este archivo: - `application/index.ts`

yo:
lista los archivos de la carpeta application/ports/agentic-loop

agente:
Archivos en `application/ports/agentic-loop/`: - `agentic-loop-interaction.port.ts` - `index.ts`

yo:
busca el archivo read-file-interaction.ts

agente:
Encontré el archivo: `application/ports/read-file/read-file-interaction.ts`.

yo:
busca los archivos que contengan la palabra ANSI_RESET

agente:
La palabra `ANSI_RESET` aparece en estos archivos: - `presentation/cli/items/agentic-loop-tools/agentic-loop.ts` - `presentation/cli/items/chat/chat.ts` - `presentation/cli/utils/conversation-utils.ts` - `presentation/cli/utils/display-utils.ts` - `presentation/cli/utils/llm-selector.ts` - `presentation/cli/items/read-file/read-file.ts` - `presentation/cli/items/simple-call/simple-call.ts` - `presentation/cli/items/streaming-response/streaming-response.ts` - `presentation/cli/items/system-prompt/system-prompt.ts` - `presentation/cli/utils/usage-utils.ts`

yo: /exit

Resumen de la conversación
   • Turnos: 4
   • Tokens entrada: 7989
   • Tokens salida: 300


📊 Requests
   • Requests sesión: 8
   • Requests últimos 10m: 8
   • Requests disponibles: 12

🧠 Consumo acumulado
   • Tokens entrada: 7989
   • Tokens salida: 300
   • Tokens totales: 8289

💰 Costo estimado
   • Total sesión: $0.000949 USD

🤖 Consumo por modelo
   • openai / gpt-6-luna
     Requests sesión: 8
     Tokens: 7989 entrada / 300 salida
     Costo: $0.000949 USD
```

> El historial no muestra el prompt de sistema ni resultados internos de las
> herramientas. Las respuestas y métricas del transcript pertenecen a una
> ejecución concreta y no son resultados garantizados.

## ⚙️ Decisiones técnicas

- Exponer únicamente las cuatro tools filesystem de lectura registradas para
  este caso.
- Confinar rutas a `src/`, aplicar límites de seguridad y tratar los resultados
  como datos no confiables.
- Confirmar solo turnos completados; `/clear` no reinicia el consumo global.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Agentic Loop with RAG](../agentic-loop-rag/README.md)
