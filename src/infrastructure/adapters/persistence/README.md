# 🗃️ Adaptadores de persistencia

## 🎯 Objetivo

Usa esta guía para localizar los adaptadores que guardan o recuperan datos de la
aplicación.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Port["Puerto de persistencia"]
    Adapter["Adaptador SQLite o Markdown"]
    Storage["Catálogo, índice RAG o issues"]
    Adapter --> Port
    Adapter --> Storage
```

Esta carpeta contiene las implementaciones de persistencia para datos de la aplicación.

Los errores de parsing CSV y persistencia SQLite usan las familias centrales
`csv-errors.ts` y `sqlite-errors.ts` de
[`src/shared/errors/`](../../../shared/errors/README.md). Los adaptadores
conservan las capturas necesarias para traducir fallos sin alterar rollback ni
la atomicidad de las transacciones.

## Tecnologías previstas

- SQLite mediante `better-sqlite3`.
- Vectores mediante `sqlite-vec` para el índice local RAG.

## Catálogo LLM

`llm-catalog/` implementa el catálogo de modelos y precios definido por los
puertos de aplicación. `data/llm-model-catalog.csv` es la fuente versionada y
`data/llm-model-catalog.template.csv` documenta la cabecera mínima:

```text
provider,model,type,input_price_per_million,output_price_per_million,tool_calling
```

La base `data/llm-catalog.sqlite` (o la ruta de `LLM_CATALOG_DB_PATH`) contiene
`llm_models` y `llm_catalog_state`. Las importaciones validan todo el snapshot,
permiten previsualización y aplican altas, cambios y desactivaciones en una única
transacción. Si falla una fila o el parsing, SQLite revierte la operación completa.
Los modelos omitidos se conservan como inactivos para mantener trazabilidad.
`tool_calling` se persiste como una capacidad booleana del modelo.

## Índice RAG

`rag/` implementa el puerto `RagIndex` con una base de datos independiente en
`data/rag/rag-vectors.sqlite`. El esquema versionado conserva chunks, vectores y
metadatos del modelo; los vectores usan 1536 dimensiones y distancia coseno.
La reingesta reemplaza el contenido completo mediante una única transacción y
devuelve distancias coseno sin transformarlas en scores. Si el esquema o el
modelo persistido no coincide, el adaptador rechaza el índice sin eliminarlo.
`SqliteRagIndex.close()` cierra explícitamente la conexión.
Consulta [`rag/README.md`](rag/README.md) para las tablas, el versionado, la
atomicidad y la política de incompatibilidad.

## Issues de Dev Assistant

`issues/` implementa `DevAssistantIssuePersistencePort` mediante
`MarkdownIssuePersistenceAdapter`. Recibe la raíz estable del proyecto, crea
`data/dev-assistant/issues/` por componentes y verifica con `realpath` que cada
directorio permanezca dentro de esa raíz. Los nombres `issue-NNN.md` se asignan
secuencialmente y se crean con apertura exclusiva (`wx`); las colisiones avanzan
al siguiente número y nunca sobrescriben un archivo existente.

## 📚 Guías de módulos

- [Catálogo LLM](llm-catalog/README.md)
- [Issues locales](issues/README.md)
- [Índice RAG](rag/README.md)

## 🧭 Navegación

- [← Adaptadores](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Índice RAG](rag/README.md)

## Reglas

- La infraestructura implementa puertos definidos fuera de esta carpeta.
- Las decisiones de almacenamiento no deben aparecer en el dominio.
- Las conexiones y recursos deben tener un ciclo de vida explícito.
- Los casos de uso acceden a RAG únicamente mediante el puerto neutral; SQL,
  conexiones y extracción de filas permanecen en `persistence/rag/`.
