# Ingesta RAG

## 🎯 Objetivo

`IngestRagUseCase` prepara y reemplaza el índice completo del corpus fijo
`data/rag/sample_docs/`. El mismo caso de uso se invoca desde `npm run ingest` y
desde el comando interactivo `/ingest`; no hay un segundo flujo de persistencia.

## Flujo de ingesta

```mermaid
flowchart TD
    Reader[Leer corpus Markdown fijo] --> Chunk[Dividir y agrupar secciones]
    Chunk --> Embed[Generar embeddings]
    Embed --> Validate[Validar cantidad, dimensiones y valores]
    Validate -->|lote válido| Replace[Solicitar reemplazo atómico]
    Validate -->|vacío o error| Preserve[Conservar índice previo]
    Replace --> Done[Ingesta completada]
```

## Ejecución

Configura `OPENAI_API_KEY` en `.env` y ejecuta:

```bash
npm run ingest
```

## ▶️ Ejemplo de ejecución

```txt
npm run ingest

> custom-llm-agent@1.0.0 ingest
> tsx src/scripts/rag/ingest.cli.ts

Ingesta RAG completada: 3 documentos, 30 fragmentos (1536 dimensiones, esquema 1).
```

El script `src/scripts/rag/ingest.cli.ts` compone `FixedRagCorpusReader`,
`OpenAiClient`, `SqliteRagIndex` y `IngestRagUseCase`. Resuelve `.env`, el corpus y
la ruta relativa del índice desde la raíz del proyecto, con independencia del
directorio desde el que se invoque npm. Usa el limiter compartido del adaptador
OpenAI. La conexión del índice se cierra al terminar; cualquier error termina el
proceso con un código distinto de cero y un mensaje seguro.

La operación realiza estos pasos:

1. Lee todos los archivos Markdown del nivel superior, ordenados por nombre.
   `FixedRagCorpusReader` canonicaliza las rutas y rechaza symlinks externos; un
   error invalida la lectura completa.
2. Divide el contenido por encabezados `##` y agrupa párrafos con tamaño objetivo
   de 2000 caracteres y tolerancia `0.1`. El overlap se mantiene dentro de una
   misma sección.
3. `npm run ingest` usa `DEFAULT_RAG_EMBEDDING_MODEL` (`text-embedding-3-small`);
   `/ingest` usa el modelo OpenAI de tipo embedding seleccionado del catálogo al
   iniciar Agentic Loop with RAG mediante el puerto neutral `EmbeddingClient`.
4. Valida correspondencia uno a uno, valores finitos y dimensión exacta de 1536.
5. Solo cuando el lote completo es válido, solicita al puerto `RagIndex` la
   sustitución transaccional de chunks, vectores y metadatos.

La transacción SQLite no permanece abierta durante las llamadas al proveedor. Un
corpus vacío, error de lectura, fallo de embeddings o vector inválido no reemplaza
el índice existente. La transacción de persistencia revierte toda la sustitución
ante fallos de escritura.

## Configuración

| Variable | Valor predeterminado | Uso |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | Credencial necesaria para ejecutar la ingesta. |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Modelo predeterminado de la ingesta no interactiva. |
| `RAG_DB_PATH` | `data/rag/rag-vectors.sqlite` | SQLite local independiente del catálogo LLM. |
| `RAG_SEPARATOR` | `##` | Encabezado Markdown que inicia una sección. |
| `RAG_EXTENSION` | `.md` | Única extensión aceptada. |
| `RAG_TARGET_CHUNK_SIZE` | `2000` | Tamaño objetivo medido en caracteres. |
| `RAG_CHUNK_SIZE_TOLERANCE` | `0.1` | Tolerancia fraccionaria entre `0` y `1`. |

La configuración RAG se valida al ejecutar una operación RAG, no al iniciar las
demás opciones de la aplicación. El corpus es fijo; no existe `RAG_DOCS_PATH` ni
ingesta incremental. El índice y sus archivos auxiliares no se versionan; los
documentos fuente sí.

La llamada de embeddings consume el limiter y el tracker compartidos en la sesión
interactiva. La operación puede generar costos en OpenAI; ejecutar el comando es
explícito y no forma parte del arranque normal.

## Recuperación ante incompatibilidades

El índice guarda versión de esquema, modelo y dimensiones. Los modelos interactivos
proceden del catálogo; sus vectores deben tener 1536 dimensiones para ser admitidos
por el esquema actual. Un esquema o modelo vacío incompatible se rechaza sin borrado
ni migración automática. Para reconstruirlo,
corrige la configuración o respalda y elimina manualmente el índice local antes
de volver a ejecutar la ingesta. Una ingesta normal reemplaza el corpus completo
sin duplicar fragmentos.

Consulta [`src/infrastructure/adapters/persistence/rag/README.md`](../../../infrastructure/adapters/persistence/rag/README.md)
para el esquema, la atomicidad y el ciclo de vida SQLite.

## ⚙️ Decisiones técnicas

- Leer y validar el corpus completo y todos los embeddings antes de pedir el
  reemplazo del índice.
- No mantener una transacción abierta durante llamadas al proveedor.
- Preservar el índice previo ante entrada vacía o fallos anteriores a persistir.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- [↑ Agentic Loop with RAG](../agentic-loop-rag/README.md)
