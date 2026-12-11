# Custom tools de filesystem

El adaptador compone cuatro tools read-only:

- `list_files(path?, extension?)` lista archivos visibles de un directorio.
- `find_file(file_name, path?)` busca nombres exactos recursivamente.
- `read_file(file_path)` lee un archivo UTF-8.
- `search_file_content(searchText, path?)` busca texto y devuelve línea y contexto.

## Seguridad y límites

`FileSystemToolActions` recibe `FileToolOptions` durante la composición:

- `projectRoot`: raíz permitida.
- `maxFileSize`: tamaño máximo leído.
- `maxSearchResults`: máximo de coincidencias.
- `maxFileResults`: máximo de archivos listados, encontrados o recorridos.
- `contextLines`: líneas antes y después de una coincidencia.

Todos los límites son enteros positivos. Las rutas existentes se canonicalizan
con `realpath` y se comparan con la raíz canónica; se rechazan traversal y
symlinks que escapen. Los recorridos omiten entradas ocultas, `node_modules`,
`dist`, `build` y `coverage`. Los handlers devuelven strings JSON y convierten
los errores internos en códigos seguros sin stack traces ni rutas sensibles.

La definición JSON permanece en infraestructura solo como composición del
contrato neutral; no contiene tipos de SDK. La integración con Chat, Agentic
Loop y el menú queda fuera de alcance.
