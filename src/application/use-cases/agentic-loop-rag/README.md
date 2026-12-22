# Agentic Loop with RAG

## 🎯 Objetivo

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

| Variable                   | Predeterminado                | Restricción                                                                                                                                        |
| -------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OPENAI_EMBEDDING_MODEL`   | `text-embedding-3-small`      | Valor predeterminado de `npm run ingest`; la sesión interactiva consulta el catálogo y permite elegir un modelo OpenAI activo de tipo `embedding`. |
| `RAG_DB_PATH`              | `data/rag/rag-vectors.sqlite` | Archivo SQLite local no versionado.                                                                                                                |
| `RAG_TOP_K`                | `5`                           | Entero positivo de resultados máximos.                                                                                                             |
| `RAG_SEPARATOR`            | `##`                          | Único separador de sección aceptado.                                                                                                               |
| `RAG_EXTENSION`            | `.md`                         | Única extensión aceptada.                                                                                                                          |
| `RAG_TARGET_CHUNK_SIZE`    | `2000`                        | Caracteres por fragmento objetivo.                                                                                                                 |
| `RAG_CHUNK_SIZE_TOLERANCE` | `0.1`                         | Valor entre `0` y `1`.                                                                                                                             |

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

| Comando                | Efecto                                                                     |
| ---------------------- | -------------------------------------------------------------------------- |
| `/ingest`              | Reconstruye el índice fijo con el mismo caso de uso del CLI independiente. |
| `/ingest <argumentos>` | Muestra `Uso: /ingest`; no ejecuta la ingesta.                             |
| `/clear`               | Limpia solo historial y estadísticas locales de la conversación.           |
| `/stats`               | Presenta estadísticas conversacionales, no totales globales.               |
| `/usage`               | Muestra consumo global; incluye embeddings y llamadas de chat.             |
| `/history`             | Muestra únicamente preguntas sanitizadas y respuestas confirmadas.         |
| `/exit`, `/salida`     | Muestra el resumen y regresa al menú.                                      |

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

## ▶️ Ejemplo de ejecución

La siguiente salida corresponde a una ejecución real; se conserva el texto y las
opciones seleccionadas.

```txt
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

yo: /ingest

Ingesta RAG completada: 3 documentos, 30 fragmentos indexados.
yo: De que se trata el proyecto?

Fuentes consultadas:
  • api-reference.md — Proyectos
  • README.md — Contribución
  • README.md — Estructura del proyecto
  • api-reference.md — Tareas
  • README.md — Features principales

agente: TaskFlow es una API para gestionar tareas y proyectos, colaborar mediante asignaciones, comentarios y notificaciones, e integrarse con sistemas externos mediante webhooks. 【README.md, «Features principales»】

Comandos: /ingest  /clear  /stats  /usage  /history  /exit

yo: Cual es su stack?

Fuentes consultadas:
  • README.md — Tech Stack
  • README.md — Variables de entorno
  • README.md — Requisitos previos
  • README.md — Estructura del proyecto
  • README.md — Features principales

agente: El stack de TaskFlow incluye:

- **Runtime:** Node.js v24.18.0 LTS; **framework:** Express 4.x.
- **Base de datos:** PostgreSQL 15 con pg_vector; **caché:** Redis 7.
- **Autenticación:** JWT (RS256) y refresh tokens.
- **Documentación de API:** OpenAPI 3.1; **pruebas:** Jest y Supertest.
- **CI/CD:** GitHub Actions.

【README.md, «Tech Stack»】

Comandos: /ingest  /clear  /stats  /usage  /history  /exit

yo: /stats

📊 Estadísticas de la conversación
   • Turnos: 2
   • Requests físicos: 2
   • Tokens entrada: 2530
   • Tokens salida: 158
   • Contexto estimado: 343 tokens
   • Tools último turno: 0
   • Nombres de tools: ninguna

yo: /usage

📊 Requests
   • Requests sesión: 5
   • Requests últimos 10m: 5
   • Requests disponibles: 15

🧠 Consumo acumulado
   • Tokens entrada: 9117
   • Tokens salida: 158
   • Tokens totales: 9275

💰 Costo estimado
   • Total sesión: $0.000464 USD

🤖 Consumo por modelo
   • openai / text-embedding-3-small
     Requests sesión: 3
     Tokens: 6587 entrada / 0 salida
     Costo: $0.000132 USD
   • openai / gpt-6-luna
     Requests sesión: 2
     Tokens: 2530 entrada / 158 salida
     Costo: $0.000332 USD

yo: /history

Historial confirmado

yo:
De que se trata el proyecto?

agente:
TaskFlow es una API para gestionar tareas y proyectos, colaborar mediante asignaciones, comentarios y notificaciones, e integrarse con sistemas externos mediante webhooks. 【README.md, «Features principales»】

yo:
Cual es su stack?

agente:
El stack de TaskFlow incluye: - **Runtime:** Node.js v24.18.0 LTS; **framework:** Express 4.x. - **Base de datos:** PostgreSQL 15 con pg_vector; **caché:** Redis 7. - **Autenticación:** JWT (RS256) y refresh tokens. - **Documentación de API:** OpenAPI 3.1; **pruebas:** Jest y Supertest. - **CI/CD:** GitHub Actions. 【README.md, «Tech Stack»】

yo: /clear

La conversación y sus estadísticas fueron limpiadas.
yo: /exit

Resumen de la conversación
   • Turnos: 0
   • Tokens entrada: 0
   • Tokens salida: 0


📊 Requests
   • Requests sesión: 5
   • Requests últimos 10m: 5
   • Requests disponibles: 15

🧠 Consumo acumulado
   • Tokens entrada: 9117
   • Tokens salida: 158
   • Tokens totales: 9275

💰 Costo estimado
   • Total sesión: $0.000464 USD

🤖 Consumo por modelo
   • openai / text-embedding-3-small
     Requests sesión: 3
     Tokens: 6587 entrada / 0 salida
     Costo: $0.000132 USD
   • openai / gpt-6-luna
     Requests sesión: 2
     Tokens: 2530 entrada / 158 salida
     Costo: $0.000332 USD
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

## ⚙️ Decisiones técnicas

- Validar Guardrails y comprobar el índice antes de generar el embedding de
  consulta.
- Añadir fragmentos recuperados solo a la petición actual; no confirmarlos en el
  historial ni exponer tools.
- Conservar el índice previo ante ingesta vacía o fallida y cerrar explícitamente
  la conexión SQLite.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Orchestrate LLMs](../orchestrate-llms/README.md) (opción 9)
