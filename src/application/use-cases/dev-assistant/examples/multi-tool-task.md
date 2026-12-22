# Ejemplo: tarea multi-tool

<a id="caso-tarea-multi-tool"></a>

[← Anterior: búsqueda en documentación](documentation-search.md#caso-busqueda-documentacion) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: registro de issues →](issue-recording.md#caso-registro-issues)

Transcripción de la opción **3. Tarea multi-tool**, ejecutada con Anthropic
`claude-haiku-5-5`. La salida de la búsqueda quedó truncada en la captura
proporcionada; se conserva el corte.

## Cómo funciona

Coordina varias de las seis tools disponibles cuando la solicitud necesita
investigar en más de una fuente: archivos de `src/`, documentación indexada y,
si la petición lo justifica, una propuesta de issue que igualmente requiere
confirmación explícita. El agente debe reunir evidencia antes de resumir; más
tools y contenido de archivos pueden elevar notablemente el consumo.

## Flujo de comunicación

```mermaid
flowchart TD
    A[Elegir Tarea multi-tool] --> B[Seleccionar modelo de chat]
    B --> C[Escribir tarea y alcance]
    C --> D[Validar entrada con Guardrails]
    D -->|Rechazada| E[Mostrar rechazo y volver al submenú]
    D -->|Aceptada| F[Coordinar tools pertinentes]
    F --> G[Consultar código y documentación]
    G --> H{¿Evidencia suficiente?}
    H -->|No| I[Comunicar limitación]
    H -->|Sí| J[Resumir hallazgos y fuentes]
    I --> K[Mostrar tools y métricas]
    J --> K
    K --> L[Volver al submenú]
```

## ▶️ Ejemplo de ejecución

```txt
--------------------------------------------------
╔═══════════════╗
║ Dev Assistant ║
╚═══════════════╝


🧰 Asistente de desarrollo con exploración de código, documentación e issues locales.

Selecciona un proveedor (embedding):

1. openai
0. Cancelar

Opción: 1

Selecciona un modelo (embedding):

1. text-embedding-3-small — entrada: $0.020000/M tokens, salida: $0.000000/M tokens, tool_calling=no
2. text-embedding-3-large — entrada: $0.130000/M tokens, salida: $0.000000/M tokens, tool_calling=no
0. Cancelar

Opción: 1

Dev Assistant
────────────────────────────────────────
1. Exploración de código
2. Búsqueda en documentación
3. Tarea multi-tool
4. Registro de issues
5. Ingestar documentación
6. Volver
Selecciona una opción: 3

╔═════════════════════╗
║ 3. Tarea multi-tool ║
╚═════════════════════╝
Combina las herramientas disponibles para investigar una tarea.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 1

Selecciona un modelo:

1. claude-haiku-5-5 — entrada: $0.100000/M tokens, salida: $0.500000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1
yo: Busca y lista los archivos que contienen la palabra isTTY?
agente: La búsqueda devolvió resultados truncados, así que voy a acotar por carpetas para completar la lista.Encontré **21 archivos** que contienen `isTTY`. Todos están bajo `presentation/cli/`:

**`presentation/cli/`**
- `menu.ts`

**`presentation/cli/utils/`**
- `colors.ts`
- `conversation-utils.ts`
- `display-utils.ts`
- `guardrails-utils.ts`
- `llm-selector.ts`
- `usage-utils.ts`

**`presentation/cli/items/`**
- `agentic-loop-rag/agentic-loop-rag.ts`
- `agentic-loop-tools/agentic-loop.ts`
- `chat/chat.ts`
- `dev-assistant/dev-assistant.ts`
- `guardrails/guardrails.ts`
- `guardrails/item.ts`
- `orchestrate-llms/orchestrate-llms.ts`
- `read-file/item.ts`
- `read-file/read-file.ts`
- `simple-call/item.ts`
- `simple-call/simple-call.ts`
- `streaming-response/item.ts`
- `streaming-
Herramientas utilizadas: search_file_content, list_files

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 6
   • Tokens entrada: 137449
   • Tokens salida: 3496
   • Contexto estimado: 400 tokens
   • Tools último turno: 13
   • Nombres de tools: search_file_content, list_files

--------------------------------------------------
🧾 Tokens Entrada: 137449
🧾 Tokens Salida: 3496
🏢 Proveedor: anthropic
🤖 Modelo: claude-haiku-5-5
📡 Requests físicos: 6
--------------------------------------------------
```

La salida de búsqueda queda truncada en la captura proporcionada; se conserva ese
corte. El consumo alto de esta ejecución refleja la consulta amplia sobre todo el
árbol `presentation/cli/`.

[← Anterior: búsqueda en documentación](documentation-search.md#caso-busqueda-documentacion) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: registro de issues →](issue-recording.md#caso-registro-issues)
