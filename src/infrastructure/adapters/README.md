# 🔌 Adaptadores de infraestructura

## 🎯 Objetivo

Consulta esta guía para entender cómo los adaptadores implementan contratos de
aplicación y aíslan tecnologías externas.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Application["Puertos de aplicación"]
    Adapter["Adaptador de infraestructura"]
    External["SDK, archivos o persistencia"]
    Adapter --> Application
    Adapter --> External
```

Esta carpeta contiene implementaciones de puertos para sistemas externos.

## Módulos

- [`llm/README.md`](llm/README.md): adaptadores de Anthropic, Gemini, Groq,
  Ollama y OpenAI.
- [`persistence/README.md`](persistence/README.md): adaptadores de SQLite y
  almacenamiento vectorial RAG.
- [`persistence/rag/README.md`](persistence/rag/README.md): esquema, compatibilidad,
  búsqueda y ciclo de vida del índice RAG.
- [`persistence/issues/README.md`](persistence/issues/README.md):
  persistencia local exclusiva y acotada para issues de Dev Assistant.
- [`tools/README.md`](tools/README.md): estructura de acciones, definiciones,
  bindings y compositores de catálogos LLM.
- [`tools/actions/filesystem/README.md`](tools/actions/filesystem/README.md):
  acciones de filesystem acotadas por una raíz y límites inyectados.
- [`rag/README.md`](rag/README.md): lectura del corpus Markdown fijo con
  contención de symlinks.
- [`filesystem/README.md`](filesystem/README.md): capacidad interna de contención
  de rutas.
- [`use-case/readfile/README.md`](use-case/readfile/README.md): lector UTF-8 del asset de código
  fijo que consume el caso de uso Read File.

Cada módulo mantiene aislados los tipos del SDK o de la tecnología externa y
expone únicamente los contratos definidos por la aplicación.

Los adaptadores normalizan fallos mediante las factories de
[`src/shared/errors/`](../../shared/errors/README.md). Los detalles de SDK y del
sistema de archivos no cruzan la frontera de infraestructura ni se presentan
directamente al usuario.

`FixedSourceFileReader` no acepta rutas arbitrarias. Resuelve
`data/code-review/rest-api.service.cs` respecto al módulo para que el acceso al
archivo funcione desde desarrollo y desde la aplicación compilada, y normaliza
los fallos sin exponer rutas absolutas.

`FixedRagCorpusReader` lee únicamente archivos Markdown del nivel superior del
corpus inyectado, los ordena por nombre y usa `realpath` para rechazar symlinks
que escapen de la raíz. Un error de lectura invalida la lectura completa, sin
devolver una colección parcial.

## 🧭 Navegación

- [← Infraestructura](../README.md)
- [↑ README principal](../../../README.md)
- Siguiente: [Adaptadores LLM](llm/README.md)

## Custom tools de filesystem

`tools/actions/filesystem/` implementa las acciones read-only que consumen los
bindings de `tools/definitions/filesystem/`. Los catálogos se componen en
`tools/executor/`: `createFileSystemToolRegistry()` ofrece las cuatro tools
filesystem y `createDevAssistantToolRegistry()` las compone con `search_docs` y
`create_issue`. La composición valida una raíz de proyecto y estos límites
positivos: tamaño máximo de archivo, máximo de resultados de búsqueda, máximo de
archivos recorridos y líneas de contexto.

El adaptador resuelve la raíz y cada recurso con `realpath`, comprueba que el
resultado permanezca dentro de la raíz y omite entradas ocultas, `node_modules`,
`dist`, `build` y `coverage`. Sus cuatro definiciones son `list_files`,
`find_file`, `read_file` y `search_file_content`. No permite escritura,
borrado, ejecución de comandos, red ni acceso a bases de datos.
