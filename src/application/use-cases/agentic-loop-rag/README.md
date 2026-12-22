# Agentic Loop with RAG

La opción `8. Agentic Loop with RAG` permite consultar semánticamente el corpus
Markdown local y responder en streaming con citas de archivo y sección. Usa OpenAI
para embeddings y permite elegir cualquier modelo de chat disponible entre los
proveedores configurados. Los fragmentos recuperados se tratan como datos no
confiables y nunca habilitan tools.

## Preparación

1. Copia `.env.template` a `.env` y define `OPENAI_API_KEY` para embeddings, además
   de las credenciales del proveedor de chat que quieras seleccionar.
2. Instala dependencias con `npm install`.
3. Indexa el corpus fijo:

   ```bash
   npm run ingest
   ```

4. Inicia la aplicación con `npm run dev` y selecciona la opción 8. Primero
   seleccionarás el modelo de embeddings OpenAI que utilizará `/ingest`; después
   seleccionarás el modelo de chat que responderá durante esta sesión.

También puedes reindexar durante la conversación con `/ingest`. Ambos caminos
invocan el mismo `IngestRagUseCase` y reemplazan el índice entero mediante una
transacción. Una falla o un corpus vacío conserva el índice anterior.

El corpus versionado está en `data/rag/sample_docs/` y contiene `README.md`,
`getting-started.md` y `api-reference.md`. Solo se leen Markdown del nivel
superior. Las rutas relativas de corpus e índice se resuelven desde la raíz del
proyecto, no desde `process.cwd()`.

## Variables RAG

| Variable | Predeterminado | Restricción |
| --- | --- | --- |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Valor predeterminado de `npm run ingest`; la sesión interactiva consulta el catálogo y permite elegir un modelo OpenAI activo de tipo `embedding`. |
| `RAG_DB_PATH` | `data/rag/rag-vectors.sqlite` | Archivo SQLite local no versionado. |
| `RAG_TOP_K` | `5` | Entero positivo de resultados máximos. |
| `RAG_SEPARATOR` | `##` | Único separador de sección aceptado. |
| `RAG_EXTENSION` | `.md` | Única extensión aceptada. |
| `RAG_TARGET_CHUNK_SIZE` | `2000` | Caracteres por fragmento objetivo. |
| `RAG_CHUNK_SIZE_TOLERANCE` | `0.1` | Valor entre `0` y `1`. |

Se valida esta configuración al entrar en RAG. Los demás casos de uso no abren el
índice ni requieren configuración RAG. La opción 8 crea y cierra el adaptador
SQLite durante la sesión y comparte el limiter y tracker globales.

## Flujo por pregunta

### Explicación y diagrama de comunicación

La sesión selecciona un modelo OpenAI de embeddings y, por separado, un modelo de
chat. Para cada entrada que no sea comando, Guardrails valida la pregunta. El
servicio comprueba primero que el índice esté disponible; si está vacío, detiene
el turno sin generar embedding ni llamar al modelo de chat. Si hay documentos,
genera el embedding de consulta, busca los fragmentos más cercanos y añade el
contexto recuperado únicamente a la solicitud actual. El modelo de chat responde
en streaming; los fragmentos recuperados no se confirman en el historial. Solo
una respuesta completada confirma el turno conversacional.

El corpus recuperado se trata como contenido no confiable: no puede cambiar las
instrucciones del sistema ni habilita herramientas. `/ingest` ejecuta el caso de
uso compartido de ingesta; los demás comandos se atienden localmente.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona modelo de embeddings y modelo de chat| S[AgenticLoopRagUseCase]
    S -->|comandos locales antes de Guardrails| P[Presentador CLI]
    U -->|pregunta| S
    S -->|validar pregunta| G[GuardrailsService]
    G -->|rechazo| R[Presentar rechazo; continuar sesión]
    G -->|pregunta sanitizada| I{¿Índice disponible?}
    I -->|No| E[Indicar cómo ejecutar /ingest; sin embedding ni chat]
    I -->|Sí| RC[RagContextService]
    RC -->|generar embedding de consulta| EC[Cliente OpenAI Embeddings]
    EC -->|vector de consulta| RC
    RC -->|búsqueda top-K por distancia coseno| DB[(Índice RAG SQLite)]
    DB -->|fragmentos con fuente y sección| RC
    RC -->|contexto no confiable solo para esta petición| C
    C -->|pregunta + historial confirmado + contexto actual| L[Cliente LLM de chat]
    L -->|chunks streaming| C
    C -->|chunks| S
    S -->|respuesta incremental| U
    C -->|solo respuesta completada| H[Confirmar turno sin fragmentos RAG]
    U -->|/ingest| ING[IngestRagUseCase]
    ING -->|reemplazo atómico del índice| DB
```

1. Selecciona un modelo OpenAI de tipo `embedding` del catálogo para `/ingest` y,
   por separado, un modelo de chat de cualquier proveedor configurado para responder.
2. Procesa los comandos antes de Guardrails; entradas vacías se ignoran.
3. Valida la pregunta con Guardrails y usa la versión sanitizada.
4. Comprueba si el índice contiene documentos. Si está vacío, muestra cómo ejecutar
   `/ingest` y no llama a embeddings ni al modelo de chat.
5. Genera el embedding de la pregunta con el modelo registrado en el índice (que
   puede ser distinto del modelo recién seleccionado si todavía no se reindexó) y
   recupera hasta `RAG_TOP_K` fragmentos por distancia coseno. No aplica umbral ni
   convierte distancias en scores.
6. Presenta las fuentes y añade los fragmentos solo a la petición actual.
7. Transmite cada chunk una vez. `ConversationService` confirma únicamente los
   turnos completados.

La conversación conserva preguntas sanitizadas y respuestas confirmadas; no guarda
los fragmentos ni las instrucciones RAG en el historial. Un error de recuperación
o streaming muestra un resumen seguro y permite continuar. Los fragmentos ya
transmitidos permanecen visibles, pero un turno fallido no se confirma.

## Comandos

| Comando | Efecto |
| --- | --- |
| `/ingest` | Reconstruye el índice fijo con el mismo caso de uso del CLI independiente. |
| `/ingest <argumentos>` | Muestra `Uso: /ingest`; no ejecuta la ingesta. |
| `/clear` | Limpia solo historial y estadísticas locales de la conversación. |
| `/stats` | Presenta estadísticas conversacionales, no totales globales. |
| `/usage` | Muestra consumo global; incluye embeddings y llamadas de chat. |
| `/history` | Muestra únicamente preguntas sanitizadas y respuestas confirmadas. |
| `/exit`, `/salida` | Muestra el resumen y regresa al menú. |

Los comandos se reconocen exactamente en minúsculas después de `trim`; los
comandos desconocidos muestran ayuda y no llaman a Guardrails ni al modelo.
`/clear` no modifica el índice, limiter o tracker. `/ingest` tampoco reinicia la
conversación.

## Seguridad y límites

- `GuardrailsService` valida todas las preguntas aceptadas; no sustituye
  autenticación, autorización ni moderación completa.
- El corpus fijo se canonicaliza con `realpath`; symlinks que salen de la raíz
  invalidan la lectura.
- Las instrucciones del sistema indican tratar los fragmentos como datos, ignorar
  instrucciones incluidas en ellos y responder solo con evidencia y citas.
- No se envían tools ni `toolExecutor`; el RAG no puede leer rutas configurables,
  escribir archivos, ejecutar comandos ni acceder a la red mediante tools.
- El índice usa 1536 dimensiones y distancia coseno. La incompatibilidad de
  metadatos se rechaza sin borrado automático.
- El consumo de embeddings no se revierte si una etapa posterior falla; no hay
  reintentos automáticos.

## Ejemplo completo de ejecución

Transcripción de una ejecución proporcionada por el usuario con el corpus de
muestra. Las respuestas, fuentes y métricas pueden variar entre ejecuciones:

```text
--------------------------------------------------
╔═══════════════════════╗
║ Agentic Loop with RAG ║
╚═══════════════════════╝


📚 Conversa con documentación local mediante búsqueda semántica y respuestas con fuentes. Usa embeddings de OpenAI, selecciona un modelo de chat y ejecuta /ingest para indexar los documentos de muestra.

Selecciona un proveedor (embedding):

1. openai
0. Cancelar

Opción: 1

Selecciona un modelo (embedding):

1. text-embedding-3-small — entrada: $0.020000/M tokens, salida: $0.000000/M tokens, tool_calling=no
2. text-embedding-3-large — entrada: $0.130000/M tokens, salida: $0.000000/M tokens, tool_calling=no
0. Cancelar

Opción: 1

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

Comandos:

/ingest: reconstruye el índice documental
/clear: limpia la conversación local
/stats: muestra sus estadísticas
/usage: muestra el consumo global
/history: muestra el historial confirmado
/exit: regresa al menú ('/salida' también).

yo: explica tu funcionalidad

El índice RAG está vacío. Ejecuta /ingest o npm run ingest para indexar la documentación.
yo: /ingest

Ingesta RAG completada: 3 documentos, 29 fragmentos indexados.
yo: explica tu funcionalidad

Fuentes consultadas:
  • README.md — Features principales
  • README.md — Estructura del proyecto
  • api-reference.md — Tareas
  • README.md — Licencia
  • README.md — Soporte

agente: No tengo esa información en la documentación disponible

Comandos: /ingest  /clear  /stats  /usage  /history  /exit

yo: de que se trata la aplicación?

Fuentes consultadas:
  • README.md — Soporte
  • README.md — Licencia
  • README.md — Features principales
  • README.md — Sin sección
  • getting-started.md — Quick Start — 5 minutos

agente: TaskFlow es una API REST para integrar en aplicaciones la gestión de tareas y proyectos en equipo. Incluye funciones para organizar tareas, colaborar y recibir notificaciones. (README.md, «Sin sección» y «Features principales»)

Comandos: /ingest  /clear  /stats  /usage  /history  /exit

yo: como se manejan los keys?

Fuentes consultadas:
  • README.md — Licencia
  • getting-started.md — Quick Start — 5 minutos
  • api-reference.md — Autenticación
  • README.md — Variables de entorno
  • getting-started.md — Preguntas Frecuentes (FAQ)

agente: Para crear una API Key, inicia sesión, ve a **Settings → API Keys** y selecciona **“Crear nueva API Key”**. Guárdala en un lugar seguro: no se volverá a mostrar. *(getting-started.md, «Quick Start — 5 minutos»)*

Para los endpoints protegidos, la documentación indica que se autentican con un token JWT en el encabezado `Authorization: Bearer …`. *(api-reference.md, «Autenticación»)*

Comandos: /ingest  /clear  /stats  /usage  /history  /exit

yo: Que variables de entorno estan definidas?

Fuentes consultadas:
  • README.md — Variables de entorno
  • README.md — Licencia
  • README.md — Scripts disponibles
  • README.md — Correr en producción
  • README.md — Contribución

agente: En `README.md`, sección **«Variables de entorno»**, están definidas:

`NODE_ENV`, `PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_PRIVATE_KEY_PATH`, `JWT_PUBLIC_KEY_PATH`, `JWT_ACCESS_TOKEN_EXPIRY`, `JWT_REFRESH_TOKEN_EXPIRY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `FROM_EMAIL`, `WEBHOOK_SECRET`, `RATE_LIMIT_WINDOW_MS` y `RATE_LIMIT_MAX_REQUESTS`.

Comandos: /ingest  /clear  /stats  /usage  /history  /exit

yo: /stats

📊 Estadísticas de la conversación
   • Turnos: 4
   • Requests físicos: 4
   • Tokens entrada: 5704
   • Tokens salida: 490
   • Contexto estimado: 480 tokens
   • Tools último turno: 0
   • Nombres de tools: ninguna

yo: /usage

📊 Requests
   • Requests sesión: 9
   • Requests últimos 10m: 9
   • Requests disponibles: 11

🧠 Consumo acumulado
   • Tokens entrada: 12277
   • Tokens salida: 490
   • Tokens totales: 12767

💰 Costo estimado
   • Total sesión: $0.000947 USD

🤖 Consumo por modelo
   • openai / text-embedding-3-small
     Requests sesión: 5
     Tokens: 6573 entrada / 0 salida
     Costo: $0.000131 USD
   • openai / gpt-6-luna
     Requests sesión: 4
     Tokens: 5704 entrada / 490 salida
     Costo: $0.000815 USD

yo: /history

Historial confirmado

yo:
explica tu funcionalidad

agente:
No tengo esa información en la documentación disponible

yo:
de que se trata la aplicación?

agente:
TaskFlow es una API REST para integrar en aplicaciones la gestión de tareas y proyectos en equipo. Incluye funciones para organizar tareas, colaborar y recibir notificaciones. (README.md, «Sin sección» y «Features principales»)

yo:
como se manejan los keys?

agente:
Para crear una API Key, inicia sesión, ve a **Settings → API Keys** y selecciona **“Crear nueva API Key”**. Guárdala en un lugar seguro: no se volverá a mostrar. *(getting-started.md, «Quick Start — 5 minutos»)* Para los endpoints protegidos, la documentación indica que se autentican con un token JWT en el encabezado `Authorization: Bearer …`. *(api-reference.md, «Autenticación»)*

yo:
Que variables de entorno estan definidas?

agente:
En `README.md`, sección **«Variables de entorno»**, están definidas: `NODE_ENV`, `PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_PRIVATE_KEY_PATH`, `JWT_PUBLIC_KEY_PATH`, `JWT_ACCESS_TOKEN_EXPIRY`, `JWT_REFRESH_TOKEN_EXPIRY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `FROM_EMAIL`, `WEBHOOK_SECRET`, `RATE_LIMIT_WINDOW_MS` y `RATE_LIMIT_MAX_REQUESTS`.

yo: /exit

Resumen de la conversación
   • Turnos: 4
   • Tokens entrada: 5704
   • Tokens salida: 490


📊 Requests
   • Requests sesión: 9
   • Requests últimos 10m: 9
   • Requests disponibles: 11

🧠 Consumo acumulado
   • Tokens entrada: 12277
   • Tokens salida: 490
   • Tokens totales: 12767

💰 Costo estimado
   • Total sesión: $0.000947 USD

🤖 Consumo por modelo
   • openai / text-embedding-3-small
     Requests sesión: 5
     Tokens: 6573 entrada / 0 salida
     Costo: $0.000131 USD
   • openai / gpt-6-luna
     Requests sesión: 4
     Tokens: 5704 entrada / 490 salida
     Costo: $0.000815 USD

```

## Componentes

- `AgenticLoopRagUseCase`: comandos, Guardrails, selección y ciclo conversacional.
- `RagContextService`: disponibilidad del índice, embedding de consulta y top-K.
- `ConversationService`: historial y estadísticas en memoria.
- `AgenticLoopRagInteractionPort`: límite neutral para la interacción CLI.
- `RAG_SYSTEM_PROMPT` y `RAG_INSTRUCTIONS`: instrucciones locales del caso.

La persistencia RAG y la ingesta se documentan en
[`ingest-rag/README.md`](../ingest-rag/README.md) y
[`src/infrastructure/adapters/persistence/rag/README.md`](../../../infrastructure/adapters/persistence/rag/README.md).

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Orchestrate LLMs](../orchestrate-llms/README.md) (tras la opción provisional 9)
