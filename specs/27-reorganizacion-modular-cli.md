# SPEC 27 — Reorganización modular de la CLI

> **Estado:** Aprobado
> **Depende de:** SPEC 20, SPEC 25 y SPEC 26
> **Fecha:** 2026-12-21
> **Objetivo:** Organizar la presentación CLI por caso de uso y centralizar sus utilidades compartidas sin perder funcionalidad.

## Alcance

**Incluye:**

- Reorganizar las opciones 1–12 y sus submenús.
- Extraer de `src/presentation/cli/menu.ts` la ejecución específica de cada opción.
- Crear funciones independientes por opción, llamadas explícitamente desde `menu.ts`.
- Agrupar esas funciones, interacciones y presentación específica en `cli/items/<caso-de-uso>/`.
- Centralizar utilidades reutilizables en `cli/utils/`.
- Conservar textos, numeración, orden, comandos y comportamiento vigente.
- Aplicar colores y controles de terminal únicamente cuando la salida sea TTY.
- Adaptar pruebas existentes y añadir pruebas de caracterización sin red.
- Actualizar barrels, imports y documentación afectados.

**Fuera de alcance:**

- Implementar la opción provisional 9.
- Cambiar casos de uso de aplicación, prompts, herramientas, proveedores o persistencia.
- Añadir dependencias, variables de entorno o temas configurables.
- Corregir defectos funcionales previos ajenos al tratamiento ANSI aprobado.
- Introducir registros de manejadores, plugins o un framework de menús.

## Organización prevista

```text
src/presentation/cli/
├── index.ts
├── README.md
├── menu.ts
├── items/
│   ├── index.ts
│   ├── guardrails/
│   ├── simple-call/
│   ├── system-prompt/
│   ├── streaming-response/
│   ├── read-file/
│   ├── chat/
│   ├── agentic-loop-tools/
│   ├── agentic-loop-rag/
│   ├── agentic-loop/
│   ├── orchestrate-llms/
│   ├── dev-assistant/
│   └── llm-catalog/
└── utils/
    ├── index.ts
    ├── llm-selector.ts
    ├── colors.ts
    ├── display-utils.ts
    ├── input-utils.ts
    ├── usage-utils.ts
    ├── conversation-utils.ts
    ├── guardrails-utils.ts
    └── rag-utils.ts
```

Cada directorio de `items/` tendrá:

- `index.ts` con exportaciones explícitas.
- `item.ts` con la función que ejecuta la opción desde el menú.
- Los adaptadores y la presentación específica del caso, trasladados desde sus ubicaciones actuales.

Los submenús permanecen dentro del caso correspondiente. Sus flujos y escenarios se separan en archivos cuando contienen ejecución específica, evitando recrear un archivo monolítico.

### Responsabilidades

**`menu.ts`:**

- Mantener las opciones y sus metadatos.
- Administrar la sesión principal y el cierre de readline.
- Validar la selección.
- Coordinar limpieza y cabecera común.
- Invocar explícitamente la función correspondiente.
- Respetar la indicación de cierre devuelta por cada función.

**Funciones de opción:**

- Recibir explícitamente las dependencias necesarias.
- Crear las interacciones CLI correspondientes.
- Invocar los casos de uso existentes.
- Presentar resultados y recuperar errores según el comportamiento actual.
- Conservar las condiciones actuales de presentación de consumo global.
- No crear servicios compartidos ni cerrar el readline prestado.

**`utils/`:**

- Reutilizar el selector existente de proveedor y modelo, incluidos filtros y embeddings.
- Centralizar colores con comprobación TTY.
- Reutilizar generadores de cabeceras sin homogeneizar estilos distintos.
- Extraer lectura y observación del cierre repetidas, conservando sus reglas.
- Mantener los formateadores compartidos de consumo, conversaciones, Guardrails y RAG.

## Modelo de datos y contratos

No se añaden datos de negocio ni persistencia.

Se conservan los contratos de aplicación y los símbolos públicos existentes en los barrels de `presentation` y `cli`.

Las funciones extraídas reciben dependencias explícitas y comunican si se regresa al menú o se termina la sesión. No se introduce un registro de manejadores.

## Plan de implementación

1. Incorporar pruebas de caracterización del menú y los flujos actuales, distinguiendo la salida ANSI que se corregirá.
2. Trasladar los helpers existentes a `utils/`, actualizar imports y conservar las exportaciones públicas.
3. Extraer colores y generación compartida de cabeceras; aplicar ANSI exclusivamente en TTY.
4. Extraer las operaciones de entrada repetidas, preservando cancelación, EOF, Ctrl+C y propiedad del readline.
5. Extraer las opciones 1–5 a sus carpetas, con funciones invocadas desde el menú.
6. Extraer Chat, Agentic Loop con tools, RAG y la opción provisional 9.
7. Extraer Orchestrate LLMs, Dev Assistant y mantenimiento, incluyendo sus submenús.
8. Retirar los archivos antiguos una vez migrados todos sus consumidores y actualizar barrels.
9. Actualizar `src/presentation/cli/README.md`, `ARCHITECTURE.md` y las referencias afectadas en `AGENTS.md`.

Cada paso debe dejar el sistema compilable y funcional, con las pruebas correspondientes.

## Criterios de aceptación

- [ ] `menu.ts` no contiene la ejecución específica de las opciones.
- [ ] Cada opción tiene una función independiente en `items/<caso>/item.ts`.
- [ ] Las funciones se invocan explícitamente desde `menu.ts`, sin registro de manejadores.
- [ ] Las interacciones y submenús están agrupados por caso de uso.
- [ ] Los componentes compartidos indicados residen en `utils/` y sus consumidores los reutilizan.
- [ ] No quedan definiciones duplicadas de colores ni generadores equivalentes de cabeceras.
- [ ] Las opciones 1–12 y `0` conservan numeración, orden y textos.
- [ ] La opción 9 continúa provisional.
- [ ] Los selectores conservan proveedores, modelos, filtros, precios y cancelaciones.
- [ ] La salida TTY conserva los estilos existentes.
- [ ] La salida no TTY no contiene secuencias ANSI ni controles de limpieza.
- [ ] No se añaden limpiezas al volver, cancelar, introducir opciones inválidas o navegar por submenús.
- [ ] Se mantiene un único readline compartido durante la sesión del menú.
- [ ] `0`, Ctrl+C, EOF y cierre de interfaz terminan limpiamente.
- [ ] El streaming emite cada chunk una vez y conserva la salida parcial ante errores.
- [ ] Se mantienen comandos, historial confirmado, rechazos y presentación de métricas.
- [ ] Limiter y tracker conservan sus instancias y estado entre opciones, incluida la política específica de Dev Assistant.
- [ ] La inicialización diferida y el cierre de recursos RAG mantienen su comportamiento.
- [ ] Se conservan los símbolos públicos, sin archivos puente en las ubicaciones antiguas.
- [ ] Todos los directorios de producción tienen barrels explícitos y los imports respetan las fronteras de capa.
- [ ] Las pruebas sin red cubren navegación, cancelaciones, errores, cierre y presentación TTY/no TTY.
- [ ] `npm run build`, `npm run typecheck` y `npm test` finalizan correctamente.

## Decisiones

- **Sí:** funciones por opción invocadas desde `menu.ts`; responde a la organización solicitada sin añadir mecanismos de despacho.
- **No:** registro de manejadores o metadatos distribuidos por item.
- **Sí:** agrupar función, interacción y presentación específica por caso de uso.
- **Sí:** reutilizar y trasladar helpers existentes antes de crear otros.
- **Sí:** corregir ANSI fuera de TTY; es la única variación observable aprobada.
- **Sí:** conservar exportaciones públicas y migrar consumidores internos.
- **No:** mantener archivos puente que perpetúen la estructura anterior.
- **Sí:** pruebas de caracterización para comprobar equivalencia funcional.
- **Evidencia:** estructura actual, `ARCHITECTURE.md`, documentación CLI y SPEC 20, 25 y 26.

## Riesgos

| Riesgo                                                            | Mitigación                                                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Alterar cierre o cancelación al compartir entrada.                | Probar EOF, Ctrl+C, listeners y propiedad del readline.                       |
| Cambiar recuperación, métricas o streaming durante la extracción. | Caracterizar cada flujo antes de moverlo.                                     |
| Introducir ciclos mediante barrels.                               | Usar exportaciones explícitas e imports internos directos cuando corresponda. |
| Confundir defectos previos con regresiones.                       | Registrar la baseline y separar cambios funcionales no aprobados.             |

## Qué **no** incluye esta spec

- Nuevas funcionalidades, temas, dependencias o variables de entorno.
- Cambios en aplicación, infraestructura o persistencia.
- Implementar la opción provisional 9.
- Refactorizaciones ajenas a la reorganización aprobada.

---

Plan:

1. Añadir pruebas de caracterización.
2. Trasladar helpers a utils/.
3. Centralizar colores y cabeceras; aplicar ANSI solo en TTY.
4. Extraer operaciones repetidas de entrada.
5. Extraer opciones 1–5.
6. Extraer Chat, Agentic Loop, RAG y la opción 9 provisional.
7. Extraer Orchestrate LLMs, Dev Assistant y mantenimiento.
8. Retirar rutas antiguas y actualizar barrels.
9. Actualizar documentación y referencias afectadas.
