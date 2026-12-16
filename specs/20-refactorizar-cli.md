# SPEC 20 — Refactorizar CLI

> **Estado:** Implementado
> **Depende de:** SPEC 09, SPEC 11, SPEC 13, SPEC 14, SPEC 17, SPEC 18, SPEC 19
> **Fecha:** 2026-12-15
> **Objetivo:** Unificar la presentación de las opciones del menú, la selección de LLM y las métricas por llamada sin alterar las funcionalidades ni las estadísticas acumuladas.

## Alcance

**Incluye:**

- Aplicar una presentación común a las opciones 1–11.
- Limpiar la pantalla al entrar en una opción válida.
- Mostrar separador, cabecera cian y descripción antes de cualquier interacción.
- Mantener proveedor y modelo como selecciones consecutivas en las opciones 2–5.
- Unificar los espacios y las métricas por llamada.
- Incorporar pruebas de presentación y regresión sin red.
- Actualizar documentación y barrels afectados.

**Fuera de alcance:**

- Implementar las opciones provisionales.
- Solicitar LLM en Guardrails, mantenimiento del catálogo u opciones provisionales.
- Cambiar prompts, llamadas, guardrails, límites, precios o persistencia.
- Añadir dependencias.
- Limpiar submenús o borrar el historial desplazable de la terminal.

## Modelo de datos y organización

No se introducen estructuras de negocio ni persistencia. Se reutiliza `LlmUsage`, definido en `src/application/ports/llm/contracts.ts`.

| Archivo                                      | Responsabilidad                                                               |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| `src/presentation/cli/display-utils.ts`      | Nuevas funciones reutilizables de limpieza y cabecera.                        |
| `src/presentation/cli/usage-utils.ts`        | Añadir `writeLlmUsage(usage, write)` sin modificar las estadísticas globales. |
| `src/presentation/cli/menu.ts`               | Coordinar la limpieza y presentación inicial de cada opción.                  |
| `src/presentation/cli/llm-selector.ts`       | Aplicar el espaciado de proveedor y modelo.                                   |
| `src/presentation/cli/simple-call.ts`        | Retirar cabecera tardía y reutilizar métricas.                                |
| `src/presentation/cli/system-prompt.ts`      | Retirar cabecera tardía y reutilizar métricas.                                |
| `src/presentation/cli/streaming-response.ts` | Retirar cabecera tardía y reutilizar métricas.                                |
| `src/presentation/cli/read-file.ts`          | Retirar cabecera tardía y reutilizar métricas.                                |
| `src/presentation/cli/index.ts`              | Exportaciones explícitas de las utilidades públicas.                          |

Se actualizarán las pruebas afectadas bajo `tests/presentation/cli/` y se añadirá `display-utils.test.ts`.

La documentación afectada será `src/presentation/cli/README.md`, `ARCHITECTURE.md` y las indicaciones de CLI de `AGENTS.md`.

## Presentación y flujo

1. El usuario selecciona una opción válida del menú principal.
2. Se limpia la pantalla si la salida es una terminal.
3. Se muestra un separador de **50 guiones**.
4. Se muestra una cabecera con bordes `╔═╗`, `║ ║` y `╚═╝`, en cian.
5. El nombre actual de la opción aparece centrado y el ancho se adapta al texto.
6. Se dejan exactamente **dos líneas vacías**.
7. Se muestra la descripción.
8. Comienza la interacción propia de la opción.

Las descripciones serán:

| Opción | Descripción                                                                                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1      | Validar prompts y ejecutar ejemplos de Guardrails.                                                                                                                      |
| 2      | Pregunta libre, sin prompt especializado. La respuesta depende del LLM y modelo seleccionados.                                                                          |
| 3      | Code review sénior: busca bugs, riesgos de seguridad y mejoras relevantes. La respuesta depende del LLM y modelo seleccionados.                                         |
| 4      | Asistente de documentación técnica, programación y análisis de código; rechaza temas fuera de ese alcance. La respuesta depende del LLM y modelo seleccionados.         |
| 5      | Code review sénior del archivo: busca bugs, riesgos de seguridad y mejoras relevantes, con respuesta en streaming. El resultado depende del LLM y modelo seleccionados. |
| 6–10   | Opción provisional; funcionalidad pendiente de implementación.                                                                                                          |
| 11     | Previsualizar e importar el catálogo LLM desde CSV.                                                                                                                     |

En las opciones 2–5, después de la descripción se muestra el selector existente:

- `Selecciona un proveedor:`
- Dos líneas vacías.
- Listado de proveedores y cancelación.
- Tras elegir proveedor: `Selecciona un modelo:`
- Dos líneas vacías.
- Listado de modelos y cancelación.

Se conservan colores, precios, capacidades, validaciones y cancelaciones del selector.

No se repiten cabeceras ni descripciones al presentar respuestas o resultados.

### Limpieza y estado

- No limpiar con `0`, entradas inválidas, al regresar al menú ni dentro de submenús.
- No emitir controles de borrado cuando la salida no sea una terminal.
- No reiniciar ni recrear tracker, limiter o readline.
- Mantener el resumen global al regresar al menú.
- Conservar resultados y streaming parcial hasta la siguiente selección válida.

### Métricas por llamada

`writeLlmUsage(usage, write)` recibe el contrato existente y una salida inyectada. Presenta exactamente:

```text
--------------------------------------------------
🧾 Tokens Entrada: <inputTokens>
🧾 Tokens Salida: <outputTokens>
🏢 Proveedor: <provider>
🤖 Modelo: <model>
📡 Requests físicos: <providerRequests>
--------------------------------------------------
```

Se utiliza en los cuatro casos LLM únicamente tras completarse correctamente. No realiza cálculos ni registra consumo. Los metadatos específicos de pregunta o archivo permanecen fuera del bloque.

## Plan de implementación

1. Crear las utilidades de limpieza y cabecera, sus exportaciones y pruebas.
2. Incorporar las descripciones al menú y presentar cada opción antes de ejecutar su flujo.
3. Retirar las cabeceras y descripciones tardías o duplicadas de los cuatro casos LLM.
4. Ajustar el espaciado del selector y sus pruebas.
5. Añadir `writeLlmUsage` y sustituir los cuatro bloques duplicados, con pruebas del formato.
6. Completar las pruebas de navegación, conservación de acumulados y streaming parcial.
7. Actualizar la documentación y registrar las decisiones y evidencias en `ARCHITECTURE.md`.

Cada paso mantendrá el proyecto compilable y las pruebas aplicables operativas.

## Criterios de aceptación

- [x] Las opciones 1–11 presentan separador, cabecera y descripción antes de su primera interacción.
- [x] El separador inicial contiene exactamente 50 guiones.
- [x] Todas las cabeceras usan cian, bordes completos y nombre centrado.
- [x] Hay exactamente dos líneas vacías entre cabecera y descripción.
- [x] Las opciones 2–5 solicitan proveedor y después modelo.
- [x] Hay exactamente dos líneas vacías entre cada título de selección y su listado.
- [x] Las demás opciones no solicitan LLM.
- [x] No se duplican cabeceras ni descripciones.
- [x] La limpieza ocurre una sola vez por selección válida en terminal.
- [x] No hay limpieza en salida no terminal, entradas inválidas, salida o retorno al menú.
- [x] Dos ejecuciones consecutivas conservan el consumo acumulado y el estado del limiter.
- [x] Los cuatro casos reutilizan el mismo componente de métricas.
- [x] El bloque reproduce exactamente los campos, orden y separadores acordados.
- [x] Cancelaciones, rechazos y fallos no muestran métricas finales inventadas.
- [x] Se conservan los metadatos específicos y los chunks se muestran una sola vez.
- [x] Un fallo streaming conserva la salida parcial.
- [x] Se mantienen cancelación, Ctrl+C, EOF y cierre de readline.
- [x] Las pruebas no requieren red ni credenciales.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** presentación coordinada por el menú, sin modificar contratos de aplicación.
- **Sí:** utilidades visuales en `display-utils.ts`.
- **Sí:** métricas por llamada en `usage-utils.ts`, separadas del resumen global.
- **Sí:** limpieza dirigida a la salida inyectada y condicionada a terminal.
- **No:** limpieza global independiente del stream configurado.
- **No:** reiniciar servicios para limpiar la pantalla.
- **Sí:** dos líneas completamente vacías, no solo dos saltos.
- **Sí:** conservar las opciones provisionales sin implementar sus funcionalidades.

**Evidencia:** documentación oficial de Node.js consultada mediante Context7 sobre posicionamiento del cursor, limpieza de terminal y comportamiento de `console.clear()`.

## Riesgos

| Riesgo                             | Mitigación                                                             |
| ---------------------------------- | ---------------------------------------------------------------------- |
| Borrar resultados antes de leerlos | Limpiar únicamente al elegir la siguiente opción válida.               |
| Perder consumo acumulado           | Mantener las instancias compartidas y probar ejecuciones consecutivas. |
| Duplicar cabeceras                 | Retirar las presentaciones tardías existentes.                         |
| Alterar streaming                  | Mantener callbacks y errores; probar conservación del parcial.         |

## Lo que **no** está incluido en este spec

- Nuevas funcionalidades LLM, agentes, Chat o RAG.
- Cambios en ejecución, seguridad, catálogo o contabilidad.
- Limpieza interna de submenús o del historial desplazable.
- Nuevas dependencias.

---
