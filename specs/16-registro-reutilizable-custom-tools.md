# SPEC 16 — Registro reutilizable de custom tools

> **Estado:** Aprobado
> **Depende de:** SPEC 08, SPEC 12, SPEC 15
> **Fecha:** 2026-12-10
> **Objetivo:** Implementar un registro tipado de custom tools que separe definiciones JSON neutrales de handlers seguros y exponga las cuatro tools read-only de archivos para futuros casos de uso.

## Por qué existe este spec

Las referencias de `ai-agent-labs` separan definiciones, acciones y executor de tools. El proyecto ya posee `LlmToolDefinition`, `LlmToolCall`, `LlmToolExecutor` y una política neutral de ejecución. Esta spec agrega el catálogo concreto de tools sin duplicar esa política ni mezclarlo todavía con Chat o Agentic Loop.

## Alcance

**Incluye:**

- Registro tipado y extensible de custom tools.
- Contrato de una tool con nombre, descripción, `inputSchema` y handler.
- Composición de definiciones y un `LlmToolExecutor` neutral.
- Cuatro tools read-only basadas en la referencia:
  - `list_files`.
  - `find_file`.
  - `read_file`.
  - `search_file_content`.
- Acceso restringido a la raíz de proyecto configurada por composición.
- Rechazo de rutas fuera del proyecto, entradas inválidas y directorios donde se espere archivo.
- Límites seguros para tamaño de archivo, coincidencias y resultados.
- Resultados serializados y seguros para el modelo.
- Pruebas unitarias de definiciones, validación, rutas, límites y errores.
- Barrels y documentación completa de cada spec afectada.

**Fuera de alcance (para specs futuras):**

- Integración con Chat o Agentic Loop.
- Ejecución automática de tools desde un caso de uso.
- Tools de escritura, borrado, ejecución de comandos o modificación de archivos.
- Tools de red, bases de datos o servicios externos.
- Persistencia de resultados.
- Cambio del contrato neutral LLM.
- Duplicación de `executeToolCalls()`.
- Incorporación de nuevas dependencias.

## Modelo de datos

### Tool registrada

```ts
interface CustomTool {
  definition: LlmToolDefinition;
  execute(call: LlmToolCall): Promise<unknown>;
}
```

### Registro

```ts
interface CustomToolRegistry {
  readonly definitions: readonly LlmToolDefinition[];
  readonly executor: LlmToolExecutor;
}
```

El registro rechazará nombres duplicados durante su construcción. El executor localizará la tool por nombre y delegará argumentos al handler correspondiente.

### Herramientas de archivos

Las definiciones usarán estos nombres y parámetros neutrales:

- `list_files(path?, extension?)`.
- `find_file(file_name, path?)`.
- `read_file(file_path)`.
- `search_file_content(searchText, path?)`.

Las respuestas serán strings JSON con `success`, `operation`, datos normalizados y errores seguros. No incluirán stack traces, credenciales ni rutas fuera de la raíz.

### Configuración de seguridad

```ts
interface FileToolOptions {
  projectRoot: string;
  maxFileSize: number;
  maxSearchResults: number;
  maxFileResults: number;
  contextLines: number;
}
```

Los límites serán enteros positivos y se validarán durante la composición. La resolución canónica mediante `realpath` deberá confirmar que el recurso permanece dentro de `projectRoot`, incluyendo comprobación de enlaces simbólicos.

## Flujo de ejecución

1. La composición crea las acciones de archivos con una raíz de proyecto y límites seguros.
2. La composición crea cuatro `CustomTool` con definiciones JSON y handlers separados.
3. El `CustomToolRegistry` valida nombres únicos y congela la lista de definiciones.
4. El consumidor entrega `registry.definitions` y `registry.executor` a una solicitud LLM futura.
5. El executor valida que la llamada tenga nombre y argumentos objeto.
6. Busca la tool registrada y devuelve un error seguro si no existe.
7. El handler valida rutas, tipos, tamaños y límites antes de leer el sistema de archivos.
8. El handler produce un resultado serializable y el executor lo devuelve al adaptador LLM.
9. Los errores de sistema de archivos se convierten en resultados seguros sin revelar detalles internos.

## Plan de implementación

1. Crear el contrato de tool, códigos de validación, registro y barrels bajo `src/application/services/tools/`.
2. Crear el adaptador de acciones de archivos bajo `src/infrastructure/adapters/tools/filesystem/`, con root y límites inyectados.
3. Implementar la resolución segura de rutas, incluyendo `realpath`, límites de lectura y exclusión de entradas ocultas o dependencias.
4. Implementar las definiciones y handlers de `list_files` y `find_file`.
5. Implementar las definiciones y handlers de `read_file` y `search_file_content`.
6. Implementar el registro y el executor neutral sin duplicar `executeToolCalls()`.
7. Añadir pruebas unitarias de registro, nombres duplicados, esquemas, validación de argumentos, traversal, symlinks, límites y errores.
8. Exportar únicamente símbolos públicos mediante barrels explícitos.
9. Actualizar README locales, `README.md`, `AGENTS.md` y `ARCHITECTURE.md` con límites, decisiones y separación entre aplicación e infraestructura.
10. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [ ] Existe un registro tipado que expone definiciones y `LlmToolExecutor`.
- [ ] El registro rechaza nombres duplicados.
- [ ] Las definiciones no exponen tipos de SDK.
- [ ] Existen exactamente las cuatro tools read-only acordadas.
- [ ] `list_files` lista archivos visibles y permite filtrar por extensión.
- [ ] `find_file` busca por nombre exacto dentro de un directorio seguro.
- [ ] `read_file` rechaza directorios, rutas externas y archivos sobre el límite.
- [ ] `search_file_content` devuelve coincidencias con número de línea y contexto limitado.
- [ ] Las cuatro tools rechazan argumentos inválidos sin acceder al sistema de archivos.
- [ ] Ninguna tool permite escapar de la raíz mediante `..` o enlaces simbólicos.
- [ ] Se excluyen `node_modules`, `dist`, `build`, coverage y entradas ocultas de los recorridos.
- [ ] Los límites de archivo, resultados y contexto se validan al componer las tools.
- [ ] Los handlers devuelven resultados serializables y no lanzan detalles internos al modelo.
- [ ] Una tool desconocida produce un error seguro.
- [ ] La ejecución de tools se delega a la política neutral existente y no se duplica.
- [ ] No existen tools de escritura, comandos, red ni base de datos.
- [ ] No se integra todavía ninguna opción del menú.
- [ ] Las pruebas no requieren modificar archivos reales fuera de fixtures temporales controlados.
- [ ] Se actualizan README locales, `README.md`, `AGENTS.md` y `ARCHITECTURE.md`.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** usar un registro tipado de definiciones y handlers.
- **No:** mantener un `switch` central como única extensión.
- **Sí:** separar definiciones neutrales de acciones de infraestructura.
- **No:** ubicar acceso al sistema de archivos dentro de la capa de aplicación.
- **Sí:** incluir las cuatro tools read-only de la referencia.
- **No:** permitir escritura o ejecución de comandos.
- **Sí:** reutilizar `LlmToolDefinition`, `LlmToolCall` y `LlmToolExecutor` existentes.
- **No:** copiar los tipos de `src/types/agent`.
- **Sí:** validar la raíz canónica con `realpath`.
- **No:** confiar únicamente en una comparación textual de rutas.
- **Sí:** serializar resultados seguros para el modelo.
- **No:** propagar excepciones, stack traces o rutas sensibles.
- **Sí:** mantener la política de deduplicación y paralelismo en `llm-execution`.
- **No:** implementar un segundo executor general.

## Riesgos

| Riesgo                                     | Mitigación                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------- |
| Path traversal o symlink escape.           | Resolver `realpath` y comprobar pertenencia a la raíz canónica.        |
| Lectura de archivos demasiado grandes.     | Validar tamaño antes de leer y truncar solo según contrato explícito.  |
| Exposición de estructura sensible.         | Ignorar entradas ocultas y dependencias y limitar resultados.          |
| Handler incompatible con el contrato LLM.  | Adaptar todos los resultados a strings serializados y tipos neutrales. |
| Registro mutable durante una conversación. | Congelar definiciones y construir registros inmutables.                |

## Lo que **no** está incluido en este spec

- Chat o Agentic Loop.
- Integración con el menú.
- Tools que modifiquen archivos.
- Ejecución de comandos o acceso de red.
- Nuevos contratos LLM, SDKs o dependencias.
- Persistencia de resultados.

---

Plan

1.  Contratos, códigos, registro y barrels de aplicación.
2.  Adaptador filesystem con root y límites inyectados.
3.  Resolución segura de rutas y exclusiones.
4.  list_files y find_file.
5.  read_file y search_file_content.
6.  Registro y executor neutral.
7.  Pruebas unitarias.
8.  Barrels públicos explícitos.
9.  Actualización de documentación.
10. Ejecutar typecheck, tests y build.
