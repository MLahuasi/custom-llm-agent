# Adaptadores de persistencia

Esta carpeta contiene las implementaciones de persistencia para datos de la aplicación.

Los errores de parsing CSV y persistencia SQLite usan las familias centrales
`csv-errors.ts` y `sqlite-errors.ts` de
[`src/shared/errors/`](../../../shared/errors/README.md). Los adaptadores
conservan las capturas necesarias para traducir fallos sin alterar rollback ni
la atomicidad de las transacciones.

## Tecnologías previstas

- SQLite mediante `better-sqlite3`.
- Vectores mediante `sqlite-vec` para casos de uso RAG futuros.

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

## Reglas

- La infraestructura implementa puertos definidos fuera de esta carpeta.
- Las decisiones de almacenamiento no deben aparecer en el dominio.
- Las conexiones y recursos deben tener un ciclo de vida explícito.
- RAG y persistencia funcional se implementarán en specs posteriores.
