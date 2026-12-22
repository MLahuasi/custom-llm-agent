# Ejemplo: búsqueda en documentación

<a id="caso-busqueda-documentacion"></a>

[← Anterior: exploración de código](code-exploration.md#caso-exploracion-codigo) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: tarea multi-tool →](multi-tool-task.md#caso-tarea-multi-tool)

Transcripción de la opción **2. Búsqueda en documentación**, ejecutada con OpenAI
`gpt-6-luna`. La pregunta consulta de qué trata el proyecto y devuelve fuentes.

## Cómo funciona

Consulta la documentación indexada mediante `search_docs`, que busca fragmentos en
el índice RAG compartido y devuelve sus fuentes. El modelo redacta una respuesta
basada en esos resultados; `top_k` limita cuántos fragmentos se recuperan. No es una
búsqueda arbitraria en el filesystem.

## Flujo de comunicación

```mermaid
flowchart TD
    A[Elegir Búsqueda en documentación] --> B[Seleccionar modelo de chat]
    B --> C[Escribir consulta y top_k]
    C --> D[Validar consulta con Guardrails]
    D -->|Rechazada| E[Mostrar rechazo y volver al submenú]
    D -->|Aceptada| F[search_docs consulta el índice RAG]
    F --> G[Generar embedding y recuperar fragmentos]
    G --> H[Transmitir respuesta con fuente]
    H --> I[Mostrar tools, estadísticas y métricas]
    I --> J[Volver al submenú]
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
Selecciona una opción: 2

╔══════════════════════════════╗
║ 2. Búsqueda en documentación ║
╚══════════════════════════════╝
Consulta documentación local indexada y responde con fuentes.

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
yo: de que se trata el proyecto?
agente: El proyecto es **TaskFlow API**, una API para gestionar tareas y proyectos. Permite crear y organizar tareas con prioridades, fechas límite, etiquetas y estados; agruparlas en proyectos con miembros y permisos; y colaborar asignando tareas, comentando y recibiendo notificaciones en tiempo real. También ofrece webhooks y SDKs para JavaScript/TypeScript y Python.

**Fuentes:** `README.md`, sección «Features principales»; `api-reference.md`, secciones «Proyectos» y «Tareas».
Herramientas utilizadas: search_docs

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 2
   • Tokens entrada: 3310
   • Tokens salida: 148
   • Contexto estimado: 267 tokens
   • Tools último turno: 1
   • Nombres de tools: search_docs

--------------------------------------------------
🧾 Tokens Entrada: 3310
🧾 Tokens Salida: 148
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 2
--------------------------------------------------
```

`top_k=1` reduce fragmentos recuperados, pero no garantiza una solicitud pequeña:
también cuentan instrucciones y contexto enviados al modelo.

[← Anterior: exploración de código](code-exploration.md#caso-exploracion-codigo) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: tarea multi-tool →](multi-tool-task.md#caso-tarea-multi-tool)
