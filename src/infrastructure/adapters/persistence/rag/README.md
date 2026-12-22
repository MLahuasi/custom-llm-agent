# 🗄️ Persistencia SQLite del índice RAG

## 🎯 Objetivo

Usa este adaptador para almacenar y consultar el índice vectorial RAG local
mediante SQLite.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["Casos de uso RAG"] --> Port["Puerto RagIndex"]
    Adapter["SqliteRagIndex"] --> Port
    Adapter --> DB["SQLite + sqlite-vec"]
```

`SqliteRagIndex` implementa el puerto neutral `RagIndex`. Es el único módulo RAG
que abre conexiones SQLite, carga `sqlite-vec`, ejecuta SQL, extrae filas o traduce
errores de persistencia. Aplicación y presentación no importan tipos SQLite.

## Base y esquema

El archivo predeterminado es `data/rag/rag-vectors.sqlite`, independiente de
`data/llm-catalog.sqlite`. La ruta se valida al usar RAG y la composición la
resuelve respecto a la raíz estable del proyecto. La base vectorial y los archivos
auxiliares se excluyen de Git; solo el corpus Markdown está versionado.

El adaptador crea y mantiene:

- `rag_chunks`: contenido, id estable, nombre de fuente, encabezado, posición y
  cantidad de caracteres.
- `rag_vectors`: vectores `float[1536]` con `distance_metric=cosine`; las
  dimensiones son una restricción del esquema, no una lista de modelos permitidos.
- `rag_index_metadata`: versión de esquema, modelo de embeddings y dimensiones.
- `PRAGMA user_version`: versión del esquema SQLite RAG, independiente del catálogo.

La búsqueda usa el operador KNN de `sqlite-vec`, devuelve las filas en orden de
distancia coseno ascendente y conserva esa distancia sin convertirla en score. El
límite top-K se recibe desde la configuración de aplicación.

## Reemplazo y compatibilidad

`replaceIndex()` elimina e inserta chunks, vectores y metadatos dentro de una única
transacción síncrona de `better-sqlite3`. Un error revierte todo el snapshot y deja
intacto el índice anterior. Las llamadas de embeddings ocurren antes de invocar el
puerto y nunca mantienen una transacción abierta.

Una base con `user_version` desconocida, tablas incompletas o metadatos de modelo,
versión o dimensiones incompatibles se rechaza con un error central seguro. El modelo
usado se persiste y se reutiliza para vectorizar las consultas; los vectores que no
tengan 1536 dimensiones se rechazan porque no son compatibles con el esquema. El
adaptador no borra ni migra automáticamente índices incompatibles. `close()` cierra
explícitamente la conexión; el caso interactivo y `npm run ingest` controlan su
ciclo de vida.

`hasDocuments()` consulta disponibilidad antes de generar un embedding de pregunta.
La búsqueda no añade umbrales, ranking adicional ni filtros de relevancia.

## Límites de arquitectura

- El adaptador implementa contratos de `src/application/ports/rag/`.
- Las operaciones de archivos fuente pertenecen al adaptador separado
  `src/infrastructure/adapters/rag/`.
- No contiene llamadas a OpenAI; los vectores llegan por parámetros neutrales.
- Los errores técnicos se traducen mediante `src/shared/errors/rag-errors.ts`.
- Los tests usan una base temporal SQLite real y vectores simulados; no requieren
  API key ni red.

## 🧭 Navegación

- [← Persistencia](../README.md)
- [↑ README principal](../../../../../README.md)
- Anterior: [Catálogo LLM](../llm-catalog/README.md)
