# SPEC 19 — Manejo centralizado de errores

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 08, SPEC 15, SPEC 16, SPEC 18
> **Fecha:** 2026-12-15
> **Objetivo:** Centralizar los códigos, mensajes, creación y tratamiento seguro de todos los errores de la aplicación en `src/shared/errors/`, eliminando duplicidades y preservando los flujos existentes.

## Alcance

**Incluye:**

- Mover `src/shared/utils/errors/` a `src/shared/errors/`.
- Centralizar códigos, mensajes, funciones de creación, normalización y registro.
- Aplicar el patrón de `conversation-errors.ts`: códigos explícitos, tipo derivado y funciones específicas.
- Revisar los errores de `src/`, incluidos configuración, proveedores, catálogo, conversaciones, tools, Guardrails y CLI.
- Centralizar también mensajes de validación y fallos devueltos como resultados.
- Unificar mensajes en español y códigos semánticamente equivalentes.
- Mantener la funcionalidad de `safe-error-summary.ts`.
- Añadir pruebas funcionales, de seguridad y de cumplimiento arquitectónico.
- Actualizar la documentación general y todos los README existentes bajo `src/`.

**Fuera de alcance:**

- Nuevas funcionalidades, proveedores o dependencias.
- Cambios en las políticas de validación, límites o recuperación.
- Convertir rechazos tipados en excepciones.
- Trasladar a Shared operaciones de archivos, transacciones, SDKs o interacción CLI.
- Implementar errores para operaciones todavía inexistentes.

## Modelo de datos y organización

`src/shared/errors/` será la única ubicación de las definiciones y políticas centralizadas de errores:

| Archivo                  | Responsabilidad                                                        |
| ------------------------ | ---------------------------------------------------------------------- |
| `app-error.ts`           | Tipo común de error y sus opciones.                                    |
| `error-handler.ts`       | Normalización y registro seguro.                                       |
| `safe-error-summary.ts`  | Resúmenes públicos seguros y fallbacks.                                |
| `file-errors.ts`         | Fallos relacionados con operaciones de archivos existentes.            |
| `llm-errors.ts`          | Clientes, ejecución, respuestas y control de uso LLM.                  |
| `cli-errors.ts`          | Validaciones de consola y selección/configuración mediante selectores. |
| `environment-errors.ts`  | Variables de entorno ausentes o inválidas.                             |
| `conversation-errors.ts` | Configuración y operaciones de conversaciones.                         |
| `custom-tool-errors.ts`  | Registro, argumentos y ejecución de tools.                             |
| `guardrail-errors.ts`    | Configuración, validaciones y rechazos de Guardrails.                  |
| `llm-catalog-errors.ts`  | Validación, importación y persistencia del catálogo.                   |
| `index.ts`               | Exportaciones públicas explícitas.                                     |
| `README.md`              | Reglas de uso, responsabilidades y catálogo de errores.                |

Los errores actualmente definidos en `llm-selection-errors.ts` se integrarán en `cli-errors.ts`. No se conservarán archivos ni exports duplicados para compatibilidad.

Cada error tendrá un código canónico y una función específica de creación. Los mensajes reutilizables pertenecerán al archivo de su responsabilidad. No se introducirán constructores genéricos que permitan a los consumidores eludir la centralización mediante mensajes arbitrarios.

Dos errores se unificarán solo cuando representen la misma condición y requieran el mismo tratamiento. Compartir texto no implicará necesariamente compartir código. Para cada código sustituido se documentará su correspondencia con el código canónico.

Los resultados tipados y los JSON de tools conservarán su estructura. Sus códigos y mensajes podrán actualizarse conforme a la migración aprobada. No se introduce persistencia.

## Captura, presentación y seguridad

Los bloques `try/catch` permanecerán junto a las operaciones cuando sean necesarios para recuperación, limpieza, transacciones o conservación de la salida parcial de streaming. Delegarán la política de errores en `src/shared/errors/`.

Shared no importará capas superiores ni SDKs de proveedores.

Cada error tendrá un mensaje público seguro reutilizable. `safe-error-summary.ts` conservará:

- Resúmenes por código reconocido.
- El código de `AppError` cuando corresponda.
- El fallback solicitado para errores no normalizados.
- Respuestas genéricas para códigos desconocidos y valores inesperados.
- La prohibición de exponer mensajes arbitrarios de excepciones externas.

`handleError` no relanzará errores ni terminará el proceso. Registrará únicamente campos expresamente permitidos; no registrará indiscriminadamente mensajes, contextos, causas, payloads o stacks externos.

No se expondrán credenciales, prompts completos ni rutas absolutas internas.

## Plan de implementación

1. Inventariar construcciones, códigos, mensajes, capturas y resultados de fallo en `src/`; identificar duplicados y documentar la correspondencia de códigos.
2. Mover el módulo a `src/shared/errors/`, actualizar imports y barrels y retirar la ubicación anterior.
3. Consolidar las familias existentes, integrar los errores de selectores en CLI y añadir las familias restantes.
4. Migrar errores de configuración de entorno y límites junto con sus pruebas.
5. Migrar errores LLM y de selectores sin cambiar llamadas, límites ni políticas de ejecución.
6. Migrar conversaciones, Guardrails y tools conservando contratos y estados.
7. Migrar archivos, catálogo, CLI y scripts, manteniendo transacciones, recuperación y salida parcial.
8. Unificar mensajes seguros y endurecer normalización, resúmenes y registro.
9. Añadir comprobaciones arquitectónicas y completar pruebas de regresión.
10. Actualizar `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, todos los README existentes bajo `src/` y el nuevo README de errores.

Cada paso mantendrá el proyecto compilable y sus pruebas aplicables operativas.

## Criterios de aceptación

- [ ] `src/shared/errors/` es la única ubicación de definiciones y políticas de errores.
- [ ] No quedan imports ni archivos en `src/shared/utils/errors/`.
- [ ] No se construyen `AppError` ni excepciones explícitas de producción fuera del módulo central.
- [ ] Los códigos y mensajes de fallo de producción están centralizados.
- [ ] Cada familia expone códigos, tipos y funciones documentadas.
- [ ] Los errores de selectores están agrupados en `cli-errors.ts`.
- [ ] Los códigos equivalentes se unifican y sus sustituciones están documentadas.
- [ ] No se fusionan errores con causas o tratamientos distintos.
- [ ] Los mensajes públicos están en español y se reutilizan.
- [ ] Se mantienen los resultados tipados y las estructuras JSON existentes.
- [ ] `safe-error-summary.ts` conserva sus fallbacks y protección.
- [ ] El registro no expone datos externos arbitrarios ni información sensible.
- [ ] Las capturas locales necesarias delegan el tratamiento centralizado.
- [ ] Se preservan la recuperación del menú, el rollback y el streaming parcial.
- [ ] Las pruebas arquitectónicas detectan nuevas declaraciones fuera del módulo.
- [ ] Las pruebas no requieren red ni credenciales reales.
- [ ] Toda la documentación indicada está revisada y actualizada.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** una única spec transversal para completar la migración.
- **Sí:** agrupación por responsabilidad, siguiendo el ejemplo de conversaciones.
- **Sí:** errores de selectores en la familia CLI por su función de configuración interactiva.
- **Sí:** unificar códigos cuando exista equivalencia semántica.
- **Sí:** mensajes seguros compartidos y tratamiento explícito de errores desconocidos.
- **Sí:** conservar capturas operativas locales.
- **No:** trasladar toda ejecución a wrappers centrales.
- **No:** mantener rutas de compatibilidad ni definiciones duplicadas.
- **No:** crear errores hipotéticos de funcionalidades futuras.

## Riesgos

| Riesgo                                  | Mitigación                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------- |
| Romper consumidores al cambiar códigos  | Mantener una correspondencia explícita y actualizar consumidores y pruebas. |
| Fusionar errores diferentes             | Comparar condición, significado y tratamiento, no solo el texto.            |
| Exponer información durante el registro | Registrar solo campos permitidos y probar con datos sensibles ficticios.    |
| Alterar recuperación o streaming        | Conservar capturas operativas y añadir pruebas de regresión.                |
| Introducir ciclos mediante barrels      | Mantener dependencias internas y exportaciones explícitas.                  |

## Lo que **no** está incluido en este spec

- Nuevos casos de uso o integraciones.
- Cambios de comportamiento ajenos a códigos, mensajes y seguridad del tratamiento.
- Persistencia o telemetría de errores.
- Nuevas dependencias.

---

Plan de implementación

1.  Inventariar errores, capturas y resultados de fallo; documentar duplicados y correspondencias de códigos.
2.  Mover el módulo y actualizar imports y barrels.
3.  Consolidar familias, integrar selectores en CLI y añadir las familias restantes.
4.  Migrar errores de entorno y límites.
5.  Migrar errores LLM y de selectores.
6.  Migrar conversaciones, Guardrails y tools.
7.  Migrar archivos, catálogo, CLI y scripts preservando sus flujos.
8.  Unificar mensajes seguros y endurecer resúmenes y registro.
9.  Añadir pruebas arquitectónicas y de regresión.
10. Actualizar README.md, AGENTS.md, ARCHITECTURE.md y todos los README bajo src/.
