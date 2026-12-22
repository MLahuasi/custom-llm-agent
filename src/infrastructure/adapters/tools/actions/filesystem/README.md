# 📁 Custom tools de filesystem

## 🎯 Objetivo

Consulta este módulo para conocer las acciones read-only que permiten explorar
archivos bajo una raíz configurada.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Binding["Binding de filesystem"] --> Action["Acción tipada"]
    Action --> Context["Contexto y límites seguros"]
    Context --> Root["Raíz de proyecto"]
```

El adaptador compone cuatro tools read-only:

- `list_files(path?, extension?)` lista archivos visibles de un directorio.
- `find_file(file_name, path?)` busca nombres exactos recursivamente.
- `read_file(file_path)` lee un archivo UTF-8.
- `search_file_content(searchText, path?)` busca texto y devuelve línea y contexto.

## Seguridad y límites

`FileSystemToolContext` valida y conserva `FileToolOptions` durante la composición:

- `projectRoot`: raíz permitida.
- `maxFileSize`: tamaño máximo leído.
- `maxSearchResults`: máximo de coincidencias.
- `maxFileResults`: máximo de archivos listados, encontrados o recorridos.
- `contextLines`: líneas antes y después de una coincidencia.

`createFileSystemToolRegistry(options)`, definido junto al registro Dev Assistant
en `../../executor/`, crea una única instancia de `FileSystemToolContext`, compone
las cuatro factories y la entrega a
`CustomToolRegistryService`. Por eso las definiciones filesystem y el executor
neutral sí se conectan en la composición de infraestructura, sin mover acceso
al disco a la capa de aplicación.

### Flujo de composición

```mermaid
flowchart TD
    Options["FileToolOptions<br/>projectRoot + límites"]
    Composer["executor/createFileSystemToolRegistry()"]
    Context["FileSystemToolContext"]
    Factories["Factories filesystem"]
    Tools["4 CustomTool<br/>definitions + handlers"]
    Registry["CustomToolRegistryService<br/>application"]
    Executor["LlmToolExecutor"]

    Options --> Composer
    Composer --> Context
    Composer --> Factories
    Context --> Factories
    Factories --> Tools
    Tools --> Registry
    Registry --> Executor
```

Agentic Loop recibe `registry.definitions` y `registry.executor`; no
accede directamente a `FileSystemToolContext`. La ejecución de varias llamadas
continúa delegándose en `executeToolCalls()`.

Todos los límites son enteros positivos. Las rutas existentes se canonicalizan
con `realpath` y se comparan con la raíz canónica; se rechazan traversal y
symlinks que escapen. Los recorridos omiten entradas ocultas, `node_modules`,
`dist`, `build` y `coverage`. Los handlers devuelven strings JSON y convierten
los errores internos en códigos seguros sin stack traces ni rutas sensibles.
Los códigos públicos se mantienen en
[`src/shared/errors/custom-tool-errors.ts`](../../../../../shared/errors/custom-tool-errors.ts);
la forma JSON de los resultados se conserva.

La definición JSON permanece en infraestructura solo como composición del
contrato neutral; no contiene tipos de SDK. Agentic Loop compone este registro
con la raíz absoluta `src/` relativa al módulo ESM de entrada, no al directorio
actual del proceso, y usa los límites de 1 MiB, 100 coincidencias, 1000 entradas
y 2 líneas de contexto. La opción 7 inyecta ese registro al caso de uso; Chat no
recibe herramientas.

## 🧭 Navegación

- [← Acciones de tools](../README.md)
- [↑ README principal](../../../../../../README.md)
- Siguiente: [Definiciones filesystem](../../definitions/README.md)
