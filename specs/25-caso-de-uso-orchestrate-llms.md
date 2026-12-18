# SPEC 25 — Caso de uso Orchestrate LLMs

> **Estado:** Aprobado
> **Depende de:** SPEC 07, SPEC 10, SPEC 11, SPEC 12, SPEC 19, SPEC 20 y SPEC 24
> **Fecha:** 2026-12-18
> **Objetivo:** Incorporar comparación, evaluación automática y enrutamiento de LLMs con selección explícita de proveedor y modelo por rol, reutilizando los componentes existentes sin alterar los demás casos de uso.

## Alcance

**Incluye:**

- Activar la opción `10. Orchestrate Llms` con un submenú de comparación, evaluación automática, selección dinámica y retorno.
- Implementar los tres flujos como casos de uso internos bajo `src/application/use-cases/orchestrate-llms/`.
- Seleccionar cada proveedor y modelo al iniciar el flujo y anunciar el rol que se está configurando.
- Permitir repetir proveedor/modelo entre roles, creando clientes independientes para cada rol.
- Reutilizar selector, fábrica, contratos LLM, Guardrails, limiter, tracker, errores centralizados, readline compartido y helpers de presentación existentes.
- Usar `envs` desde `src/shared/config/environment.ts` para toda configuración necesaria, sin acceder directamente a `process.env`.
- Incorporar pruebas sin red y documentación junto a la implementación.

**Fuera de alcance:**

- Cambios funcionales en los demás casos de uso.
- Nuevos proveedores, dependencias, herramientas, RAG o variables de entorno.
- Historial conversacional, persistencia o configuración de roles guardada entre sesiones.
- Reintentos automáticos de proveedor, juez o router, o reparación automática de respuestas JSON.
- Implementar componentes alternativos para selector, fábrica, errores, configuración, límites, consumo o readline.

## Flujos funcionales

### Submenú

La opción 10 presenta:

1. Comparación de modelos.
2. Evaluación automática.
3. Selección dinámica de modelos.
4. Volver.

Se utiliza el readline compartido por el menú principal. Entradas inválidas no cierran la sesión ni modifican los demás casos.

### Comparación de modelos

1. Solicitar una cantidad de competidores entre 2 y 5.
2. Seleccionar proveedor y modelo para el generador de preguntas.
3. Anunciar antes de cada selección el rol correspondiente, por ejemplo: “Seleccionando proveedor y modelo para el juez de la comparación”.
4. Generar la pregunta común mediante el prompt de comparación del ejemplo de referencia y transmitirla inmediatamente como streaming, con la etiqueta `agente:` en rojo en TTY.
5. Seleccionar cada competidor justo antes de su turno; transmitir una respuesta completa a la vez, con la etiqueta `competidor#n:`. El prompt solicita aproximadamente 150 palabras (rango de 120–180) y limita la respuesta a 200 palabras.
6. Identificar por separado participantes exitosos y fallidos después de cada intento, sin intercalar respuestas concurrentes.
7. Seleccionar el juez después de las respuestas de competidores e invocarlo solo cuando queden al menos dos respuestas válidas.
8. Transmitir la respuesta del juez como streaming y validar que el ranking contenga exactamente una vez a cada competidor evaluado y que sus índices estén dentro del rango.
9. Mostrar el ranking validado o un resumen de error seguro y regresar al submenú.

Los identificadores de competidor se mantienen estables aunque alguno falle. No se inventan posiciones para competidores fallidos. Si el generador o juez falla, o si quedan menos de dos respuestas válidas, no se produce ranking.

Un JSON o ranking inválido del juez conserva las respuestas y métricas, pero no produce ranking ni genera una llamada de reparación.

### Evaluación automática

- Seleccionar un modelo respondedor y un modelo evaluador.
- Conservar el personaje de Bilbo Bolsón, la información de referencia fija y las restricciones del ejemplo.
- Aceptar preguntas en un bucle interactivo; cada pregunta se procesa independientemente y no se añade a un historial.
- Validar la pregunta y usar el contenido sanitizado.
- Generar la respuesta candidata sin mostrarla antes de la evaluación.
- Si la evaluación es aceptable, presentar la respuesta candidata.
- Si la evaluación la rechaza, generar una única respuesta corregida con el feedback y presentarla indicando que no fue reevaluada.
- Si la respuesta del evaluador no cumple la estructura esperada, tratarla como rechazo con un feedback local fijo y seguro.
- Un error del proveedor no se interpreta como rechazo; detiene la pregunta actual y permite una nueva entrada.

### Selección dinámica de modelos

- Seleccionar un modelo router y un modelo para cada categoría: `general`, `code` y `reasoning`.
- Anunciar el propósito de cada selección.
- Aceptar preguntas en un bucle interactivo, sin historial.
- Validar la pregunta y utilizar su contenido sanitizado.
- Aceptar exclusivamente las tres categorías definidas.
- Ejecutar solo el respondedor correspondiente a la categoría elegida.
- Presentar la categoría, proveedor/modelo y respuesta.
- Si la categoría es inválida o la respuesta del router no es JSON válido, mostrar un error seguro, no llamar a ningún respondedor y permitir otra pregunta.

### Comandos y errores

- Evaluación y selección dinámica reconocen `/usage`, `/exit` y `/salida` antes de Guardrails.
- Los comandos se comparan exactamente en minúsculas después de `trim`.
- Las entradas vacías se ignoran y los comandos desconocidos muestran ayuda sin invocar modelos.
- Cancelar cualquier selector cancela la configuración del flujo y no produce llamadas LLM.
- Los errores de una pregunta permiten continuar el bucle interactivo.
- Ctrl+C, EOF y cierre de readline conservan el comportamiento vigente del menú.
- Los errores de aplicación se crean y normalizan exclusivamente mediante `src/shared/errors/`. Se reutilizan factories y códigos existentes, y solo se añaden allí los específicos que sean necesarios.
- La presentación de errores utiliza `getSafeErrorSummary`; no se muestran mensajes de excepciones arbitrarias, contextos internos ni secretos.

## Seguridad, configuración y reutilización

- Guardrails valida las entradas iniciales y los prompts derivados antes de enviarlos a un modelo posterior.
- Se utilizan las entradas sanitizadas y se rechazan excesos de longitud sin truncarlos.
- Las respuestas y feedback generados por modelos se tratan como datos no confiables, no como instrucciones privilegiadas.
- La configuración requerida se lee mediante `envs` de `src/shared/config/environment.ts`; no se accede directamente a `process.env`, no se duplican defaults y no se introducen variables de entorno para esta funcionalidad.
- Se inyectan explícitamente los componentes compartidos. No se crean singletons ocultos.
- Se reutiliza `LlmClientFactory`; cada rol obtiene un cliente independiente con el proveedor y modelo seleccionados.
- Se conservan las políticas compartidas de limiter y tracker, sin reiniciarlas al cambiar de flujo.
- Cada llamada completada presenta métricas mediante `writeLlmUsage`, identificando el rol asociado, incluso si falla una etapa posterior.
- `/usage` delega la presentación en los componentes existentes de uso global.
- La comparación transmite pregunta, respuestas de competidores y resultado del juez secuencialmente; no mezcla chunks concurrentes ni presenta candidatos de evaluación antes de que el evaluador resuelva su estado.

## Presentación de los casos

- Al entrar a cada flujo se muestra un separador de 50 guiones bajos, una cabecera con su número y nombre (amarilla solo para TTY, con borde inferior cerrado) y una descripción amigable con emoji.
- Comparación no muestra comandos de sesión porque no implementa comandos interactivos.
- Evaluación automática y selección dinámica muestran `/usage`, `/exit` y `/salida`; sus nombres se colorean en naranja solo cuando la salida es TTY.

Un rechazo de Guardrails o límite agotado detiene únicamente la parte afectada:

- Si se rechaza la pregunta generada, la comparación finaliza sin ejecutar competidores ni juez.
- Si se rechaza un prompt derivado para un competidor, ese competidor queda no disponible. El juez se ejecuta si quedan al menos dos respuestas válidas.
- Si se rechaza el prompt del juez, se conservan las respuestas y se termina sin ranking.
- En evaluación o enrutamiento, se detiene la pregunta actual y se permite continuar la sesión.

## Modelo de datos

No se introducen estructuras persistentes. Se reutilizan `LlmSelection`, `LlmClient`, `LlmResponse` y `LlmUsage`.

Se definirán contratos neutrales para:

- Roles y selecciones de cada flujo.
- Competidor con identificador estable.
- Resultado exitoso o fallido de cada competidor.
- Ranking validado.
- Evaluación con `is_acceptable` y `feedback`.
- Categoría `general | code | reasoning`.
- Interacción y resultado de cada ejecución.

## Organización prevista

| Ruta                                           | Responsabilidad                                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/application/use-cases/orchestrate-llms/`  | Casos internos, prompts, validación de resultados y documentación.                            |
| `src/application/ports/orchestrate-llms/`      | Contratos neutrales de interacción y selección de roles.                                      |
| `src/presentation/cli/orchestrate-llms/`       | Submenú, adaptadores CLI y presentación por rol.                                              |
| `src/shared/errors/`                           | Reutilización de factories existentes y definición central de errores específicos necesarios. |
| `src/main.ts` y `src/presentation/cli/menu.ts` | Composición e integración de la opción 10.                                                    |
| `tests/`                                       | Pruebas unitarias y de integración sin llamadas de red.                                       |

Cada directorio nuevo bajo `src/` tendrá un `index.ts` con exports explícitos. Se actualizarán los barrels padres y la documentación afectada. Los casos de uso no importarán SDKs ni contendrán lógica de consola.

## Plan de implementación

1. Crear contratos neutrales, prompts y validadores de ranking, evaluación y categoría; añadir barrels y pruebas sin red.
2. Implementar el caso de comparación y verificar selección por rol, concurrencia, resultados parciales y ranking.
3. Implementar el caso de evaluación y verificar aprobación, rechazo, JSON inválido y corrección única.
4. Implementar el caso de selección dinámica y verificar clasificación, validación de categorías y ejecución exclusiva del respondedor elegido.
5. Implementar los adaptadores CLI y el submenú, reutilizando selector, readline, presentación de Guardrails, errores y métricas existentes.
6. Componer las dependencias en `src/main.ts`, activar la opción 10 y verificar que las demás opciones mantienen su comportamiento.
7. Actualizar documentación y `ARCHITECTURE.md` con las decisiones, alternativas descartadas, riesgos y evidencia; ejecutar build, typecheck y pruebas.

## Criterios de aceptación

- [x] La opción 10 muestra los tres flujos y permite volver al menú principal.
- [x] Cada selector indica explícitamente el rol que se está configurando.
- [x] Los proveedores y modelos disponibles provienen del selector y catálogo existentes.
- [ ] Cancelar cualquier selección no produce llamadas LLM.
- [x] Cada rol crea un cliente independiente mediante `LlmClientFactory`.
- [x] Comparación admite de 2 a 5 competidores y ejecuta sus llamadas secuencialmente, mostrando cada respuesta en streaming antes de seleccionar al siguiente rol.
- [x] La pregunta se transmite inmediatamente después de seleccionar su generador, con etiqueta `agente:`; las respuestas usan `competidor#n:` y la respuesta del juez también se transmite en streaming.
- [x] Fallos individuales se reportan por separado y se clasifican los exitosos cuando quedan al menos dos.
- [x] No se invoca al juez con menos de dos respuestas válidas.
- [x] Un ranking inválido no se presenta como válido ni provoca reintento.
- [x] Evaluación conserva el comportamiento de Bilbo y realiza como máximo una corrección sin reevaluarla.
- [x] Una evaluación mal formada se trata como rechazo con feedback local fijo y seguro.
- [x] El router acepta solo `general`, `code` y `reasoning` y ejecuta exclusivamente el respondedor seleccionado.
- [x] Una categoría o respuesta de router inválida no produce llamada al respondedor.
- [x] Guardrails valida entradas y prompts derivados, y los excesos se rechazan sin truncamiento.
- [x] Los rechazos detienen solo la parte afectada según las reglas de esta spec.
- [x] Los errores usan factories centralizadas y se presentan con `getSafeErrorSummary`.
- [x] La configuración se obtiene exclusivamente mediante `envs`; la funcionalidad no añade variables de entorno.
- [x] Limiter, tracker, selector, fábrica, readline y helpers compartidos se reutilizan sin singletons ocultos.
- [ ] Cada llamada completada presenta métricas por rol mediante `writeLlmUsage`.
- [x] `/usage`, `/exit` y `/salida` funcionan sin pasar por Guardrails ni llamar modelos.
- [x] No se añade historial ni persistencia, y `/clear` no se introduce.
- [ ] Los demás casos de uso conservan su comportamiento funcional.
- [x] `npm run build`, `npm run typecheck` y `npm test` finalizan correctamente.

### Resultado de validación

Validación de implementación realizada el 2026-12-18. Se marcaron como cumplidos
los criterios comprobados mediante inspección de código, pruebas y comandos. Los
criterios sin marcar siguen pendientes de corrección o evidencia:

- **Cancelación de selección (criterio 4):** en comparación las selecciones de
  competidor y juez son progresivas, por lo que pueden ocurrir llamadas LLM antes
  de que se cancele un selector posterior. El resultado cancelado tampoco conserva
  ni presenta las métricas de esas llamadas.
- **Métricas al cancelar (criterio 20):** las métricas de llamadas completadas se
  omiten cuando una selección posterior cancela la comparación.
- **Comportamiento de los demás casos (criterio 23):** la suite completa pasa,
  pero no se realizó una comparación contra una baseline que demuestre equivalencia
  funcional.

Verificaciones ejecutadas: `npm run build`, `npm run typecheck` y `npm test`;
las tres finalizaron correctamente. Vitest reportó 66 archivos y 386 pruebas
aprobadas. La validación no incluyó un comprobador específico de Markdown/Mermaid.

## Decisiones

- **Sí:** una única spec con tres casos internos agrupados bajo el caso de uso Orchestrate LLMs; comparten selección por rol, configuración y composición.
- **No:** separar inicialmente los patrones en tres opciones independientes del menú; fragmentaría una funcionalidad que el proyecto presenta como una opción de orquestación.
- **Sí:** permitir entre dos y cinco competidores y clasificar los resultados exitosos si quedan al menos dos.
- **No:** exigir que los cinco proveedores participen; el catálogo puede no tener modelos activos o credenciales para todos.
- **Sí:** permitir selecciones repetidas entre roles, con clientes independientes.
- **No:** guardar selecciones entre sesiones; la selección es parte explícita de cada ejecución.
- **Sí:** conservar Bilbo, la evaluación automática con una corrección y el router de tres categorías del ejemplo de referencia.
- **No:** reevaluar la respuesta corregida; el ejemplo original no lo hace y la ampliación alteraría el patrón solicitado.
- **Sí (actualizado):** transmitir la pregunta, cada competidor y el juez en cuanto se ejecutan; la selección progresiva y el streaming hacen visible el avance y evitan que respuestas completas aparezcan juntas al final.
- **No:** ejecutar los competidores concurrentemente y presentar sus respuestas completas tras esperar al conjunto; aunque evita intercalado, retrasa toda la información visible hasta que todas las llamadas finalicen.
- **No:** copiar la creación de clientes, configuración, errores y uso de consola locales del ejemplo; el proyecto ya cuenta con componentes compartidos para esas responsabilidades.
- **Sí:** usar `envs` centralizado y el módulo central de errores, preservando las políticas vigentes.
- **Evidencia de referencia:** [ejemplo Orchestrate LLMs](https://github.com/MLahuasi/ai-agent-labs/tree/main/ai-developer/src/labs/orchestrate-llms), sus tres flujos y los componentes ya implementados en este repositorio.

## Riesgos

| Riesgo                                                                                    | Mitigación                                                                                                |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| El juez puede devolver rankings inválidos o sesgados.                                     | Validar estructura e índices; no mostrar ranking inválido ni reintentar automáticamente.                  |
| Fallos parciales pueden dejar menos participantes clasificables.                          | Esperar llamadas iniciadas, reportar fallos y no invocar al juez con menos de dos respuestas válidas.     |
| Prompts derivados y respuestas de modelos pueden incluir contenido no confiable.          | Aplicar Guardrails antes de cada llamada y tratar las salidas como datos, no instrucciones privilegiadas. |
| Varias etapas pueden consumir límites compartidos durante una ejecución.                  | Respetar el limiter existente, detener solo la parte afectada y mostrar las métricas completadas.         |
| Errores locales podrían exponer detalles internos o divergir de la política del proyecto. | Usar exclusivamente errores centralizados y presentadores seguros existentes.                             |

## Qué **no** incluye esta spec

- Cambios funcionales en casos de uso existentes.
- Nuevos proveedores, SDKs, dependencias o variables de entorno.
- Persistencia, memoria conversacional o selección guardada entre sesiones.
- Reintentos automáticos, reparación de JSON o reevaluación de la respuesta corregida.
- Acceso de red o herramientas para los modelos más allá de las llamadas LLM ya soportadas.

---

Plan de implementación

1. Crear contratos, prompts y validadores; añadir barrels y pruebas.
2. Implementar comparación y probar concurrencia, fallos parciales y ranking.
3. Implementar evaluación y probar aprobación, rechazo y corrección única.
4. Implementar selección dinámica y probar clasificación y ejecución del respondedor elegido.
5. Añadir adaptadores CLI y submenú usando componentes existentes.
6. Componer dependencias y activar la opción 10.
7. Actualizar documentación y ARCHITECTURE.md; ejecutar build, typecheck y pruebas.
