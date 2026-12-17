# Agentic Loop with RAG

La opción `8. Agentic Loop with RAG` permite consultar semánticamente el corpus
Markdown local y responder en streaming con citas de archivo y sección. El caso
usa exclusivamente OpenAI para embeddings y chat; los fragmentos recuperados se
tratan como datos no confiables y nunca habilitan tools.

## Preparación

1. Copia `.env.template` a `.env` y define `OPENAI_API_KEY`.
2. Instala dependencias con `npm install`.
3. Indexa el corpus fijo:

   ```bash
   npm run ingest
   ```

4. Inicia la aplicación con `npm run dev` y selecciona la opción 8.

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
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | No se admiten otros modelos. |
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

1. Selecciona un modelo de chat OpenAI una vez al iniciar la sesión.
2. Procesa los comandos antes de Guardrails; entradas vacías se ignoran.
3. Valida la pregunta con Guardrails y usa la versión sanitizada.
4. Comprueba si el índice contiene documentos. Si está vacío, muestra cómo ejecutar
   `/ingest` y no llama a embeddings ni al modelo de chat.
5. Genera el embedding de la pregunta y recupera hasta `RAG_TOP_K` fragmentos por
   distancia coseno. No aplica umbral ni convierte distancias en scores.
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

## Ejemplo ilustrativo (no procede de una ejecución real)

Este diálogo muestra el formato esperado usando la documentación de muestra; la
respuesta real depende del modelo y de los fragmentos que recupere:

```text
yo: ¿Cómo autentico una petición a TaskFlow?

Fuentes consultadas:
  • api-reference.md — Autenticación

agente: TaskFlow usa tokens Bearer (JWT). Obtén un token mediante
`POST /v1/auth/login` y envíalo en el encabezado `Authorization`.
Fuente: `api-reference.md`, sección «Autenticación».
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
