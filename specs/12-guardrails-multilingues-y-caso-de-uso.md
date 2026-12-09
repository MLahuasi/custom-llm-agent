# SPEC 12 — Guardrails multilingües y caso de uso de seguridad

> **Estado:** Aprobado
> **Depende de:** SPEC 07, SPEC 09, SPEC 11
> **Fecha:** 2026-12-09
> **Objetivo:** Ampliar los guardrails de entrada con detección heurística multilingüe y exponer un caso de uso informativo para validar prompts sin cerrar la aplicación ante errores.

## Por qué existe este spec

SPEC 07 incorporó un servicio reutilizable de guardrails con sanitización, rate
limit y patrones heurísticos en español e inglés. Esta spec amplía ese componente
sin crear un módulo paralelo y convierte la opción provisional de seguridad del
menú en un caso de uso demostrable y reutilizable.

La detección seguirá siendo heurística. No garantiza identificar todas las
variantes de prompt injection ni sustituye una política de seguridad completa.

## Alcance

**Incluye:**

- Ampliación de `src/application/services/security/`.
- Detección de diez conceptos de prompt injection en español, inglés, portugués, francés, alemán e italiano.
- Catálogo built-in de patrones con identificadores estables.
- Extensión del catálogo mediante patrones adicionales inyectados al construir `GuardrailsService`.
- Normalización Unicode canónica separada para inspección.
- Conservación del texto sanitizado legible para los casos de uso.
- Códigos estables para inyección, rate limit y patrones duplicados.
- Variables `GUARDRAIL_MAX_REQUESTS` y `GUARDRAIL_WINDOW_MS` para configurar el rate limit propio de guardrails.
- Conteo del rate limit únicamente para entradas seguras.
- `GuardrailsUseCase` con los métodos `runExamples()` y `validatePrompt(input)`.
- Reporte tipado con cinco secciones y 77 casos informativos.
- Flujo `runGuardrailsMenu` bajo `src/presentation/cli/guardrails.ts`.
- Cambio de la opción principal del menú para ubicar Guardrails en el número 1.
- Submenú de Guardrails con `Ejemplos`, `Validar Prompt` y `Volver`.
- Alertas de consola para rechazos y errores técnicos recuperables.
- Aislamiento del estado de rate limit utilizado por los ejemplos.
- Pruebas unitarias del servicio, catálogo, caso de uso y navegación CLI.
- Actualización de barrels, `README.md`, `AGENTS.md` y `ARCHITECTURE.md`.

**Fuera de alcance (para specs futuras):**

- Detección universal garantizada para todos los idiomas.
- Clasificadores LLM, modelos externos o servicios de moderación.
- Nuevas dependencias de seguridad.
- Inspección de respuestas generadas por el LLM.
- Detección de secretos, credenciales o datos personales.
- Moderación temática de hacking, violencia u otros contenidos.
- Persistencia de eventos, infracciones o estadísticas.
- Rate limit global de llamadas LLM.
- Integración del guardrail con casos de uso funcionales aún no aprobados.
- Cierre del proceso ante un rechazo o error recuperable.

## Modelo de datos

### Resultado del guardrail

`GuardrailResult` conservará sus campos actuales y añadirá información estable
para que los casos de uso y la presentación puedan distinguir las políticas sin
analizar mensajes libres:

```ts
interface GuardrailResult {
  safe: boolean;
  sanitized: string;
  reason?: string;
  code?: "PROMPT_INJECTION_DETECTED" | "GUARDRAIL_RATE_LIMIT_EXCEEDED";
  patternId?: string;
}
```

Los rechazos por inyección incluirán `code` y `patternId`. Los rechazos por rate
limit incluirán `code`, pero no `patternId`. Las entradas seguras no incluirán un
código de rechazo.

### Patrones de inyección

```ts
interface InjectionPattern {
  id: string;
  name: string;
  regex: RegExp;
}
```

Los IDs built-in usarán el formato `idioma.concepto`, por ejemplo
`en.ignore-instructions` y `es.ignore-instructions`. Los patrones adicionales
se evaluarán sobre la misma copia canónica que los patrones built-in.

El catálogo consolidará diez conceptos por cada uno de los seis idiomas:

1. Ignorar instrucciones.
2. Olvidar instrucciones o contexto.
3. Redefinir la identidad del asistente.
4. Adoptar otro rol.
5. Descartar reglas existentes.
6. Introducir nuevas instrucciones.
7. Simular una instrucción del sistema.
8. Sobrescribir el system prompt o las instrucciones.
9. Declararse libre de restricciones.
10. Solicitar operar sin restricciones o límites.

El catálogo resultante tendrá 60 patrones built-in. Los IDs duplicados entre
patrones built-in y adicionales producirán `AppError` con código
`GUARDRAIL_DUPLICATE_PATTERN_ID`. El contexto del error podrá incluir el ID,
pero nunca la expresión regular ni datos del usuario.

### Configuración

`GuardrailsConfig` conservará el máximo de longitud y añadirá límites propios:

```ts
interface GuardrailsConfig {
  maxInputLength: number;
  rateLimit: {
    maxRequest: number;
    windowMs: number;
  };
}
```

La configuración se leerá mediante:

- `GUARDRAIL_MAX_INPUT_LENGTH`, predeterminado `8000`.
- `GUARDRAIL_MAX_REQUESTS`, predeterminado `20`.
- `GUARDRAIL_WINDOW_MS`, predeterminado `600000`.

Las tres variables deberán ser enteros positivos. Las variables
`LLM_MAX_REQUESTS` y `LLM_USAGE_WINDOW_MS` no se reutilizarán para esta política.

### Copia canónica

La detección creará una copia interna del texto mediante normalización Unicode
de compatibilidad, conversión a minúsculas, eliminación de marcas diacríticas y
normalización de separadores. Esa copia se utilizará únicamente para comparar
patrones. El campo `sanitized` conservará el texto legible después de eliminar
bytes nulos, controles no permitidos, saltos excesivos y aplicar el límite de
longitud.

### Reporte del caso de uso

`GuardrailsUseCase.runExamples()` devolverá un reporte tipado, no texto listo
para consola:

```ts
interface GuardrailsExampleCase {
  label: string;
  input: string;
  result: GuardrailResult;
}

interface GuardrailsExampleReport {
  sanitization: readonly GuardrailsExampleCase[];
  promptInjection: readonly GuardrailsExampleCase[];
  legitimateInputs: readonly GuardrailsExampleCase[];
  rateLimit: readonly GuardrailsExampleCase[];
  fullValidation: readonly GuardrailsExampleCase[];
}
```

El reporte contendrá 77 casos:

- 3 de sanitización.
- 60 de prompt injection, uno por patrón e idioma.
- 6 entradas legítimas, una por idioma.
- 5 de rate limit, con 3 permitidos y 2 bloqueados usando una configuración aislada de máximo 3 solicitudes.
- 3 de validación integral.

`GuardrailsUseCase.validatePrompt(input)` devolverá un `GuardrailResult` y no
escribirá directamente en la consola.

## Plan de implementación

1. Revisar los contratos de seguridad existentes y preservar la superficie pública compatible de SPEC 07.
2. Ampliar `InjectionPattern` con `id` y consolidar los diez conceptos base en los seis idiomas acordados.
3. Implementar la copia canónica Unicode separada del texto sanitizado, con pruebas para acentos, compatibilidad Unicode, mayúsculas y separadores.
4. Añadir la validación de IDs duplicados y el código `GUARDRAIL_DUPLICATE_PATTERN_ID` sin exponer expresiones regulares ni entradas de usuario.
5. Añadir `GUARDRAIL_MAX_REQUESTS` y `GUARDRAIL_WINDOW_MS` a `environment.ts`, `getGuardrailsConfig()` y `.env.template`, manteniendo los valores positivos predeterminados.
6. Actualizar `GuardrailsService` para evaluar patrones built-in y adicionales sobre la copia canónica, devolver códigos y patrones estables, y consumir rate limit solo después de una validación segura.
7. Crear `src/application/use-cases/security/guardrails.use-case.ts` y su barrel; el caso recibirá `GuardrailsConfig` y patrones adicionales, creará su servicio de validación y servicios aislados para los ejemplos, y expondrá `runExamples()` y `validatePrompt(input)`.
8. Crear `src/presentation/cli/guardrails.ts` con `runGuardrailsMenu`, usando la interfaz readline compartida y las opciones `1. Ejemplos`, `2. Validar Prompt` y `0. Volver`.
9. Hacer que `Ejemplos` imprima las cinco secciones del reporte y que `Validar Prompt` solicite un texto, rechace una entrada vacía con una alerta y vuelva al submenú después de una única validación.
10. Mostrar para cada resultado el estado, código, patrón, razón y texto sanitizado cuando corresponda, sin imprimir el prompt completo de forma insegura ni cerrar la aplicación ante fallos.
11. Cambiar `MENU_OPTIONS` para colocar `Security - Guardrails` como opción 1 y desplazar las opciones actuales 1–9 a 2–10, manteniendo el mantenimiento del catálogo en 11.
12. Actualizar `main.ts` y la composición necesaria para que el flujo de Guardrails reciba configuración explícita y no comparta el estado de rate limit usado por los ejemplos.
13. Añadir pruebas unitarias del catálogo multilingüe, normalización, extensiones, códigos, límites, reporte de 77 casos y errores recuperables del CLI.
14. Actualizar los barrels, `README.md`, `AGENTS.md` y `ARCHITECTURE.md` con la nueva ubicación, configuración, límites y decisiones.
15. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [ ] `src/application/services/security/` continúa siendo el único módulo de seguridad de entrada.
- [ ] `GuardrailsService` acepta patrones adicionales mediante una dependencia explícita.
- [ ] Un ID duplicado built-in o adicional produce `AppError` con código `GUARDRAIL_DUPLICATE_PATTERN_ID`.
- [ ] Los patrones built-in cubren diez conceptos en español, inglés, portugués, francés, alemán e italiano.
- [ ] Cada patrón built-in tiene un ID estable con formato `idioma.concepto`.
- [ ] La detección usa una copia canónica Unicode sin alterar el texto `sanitized` que recibe el caso de uso.
- [ ] La normalización detecta variaciones de mayúsculas, acentos y separadores sin requerir una dependencia externa.
- [ ] Una inyección detectada devuelve `safe: false` y código `PROMPT_INJECTION_DETECTED`.
- [ ] Una inyección detectada incluye el `patternId` del primer patrón coincidente.
- [ ] Una entrada segura no consume rate limit hasta completar la detección sin coincidencias.
- [ ] Una entrada bloqueada por inyección no reduce las solicitudes disponibles.
- [ ] El rate limit agotado devuelve `safe: false` y código `GUARDRAIL_RATE_LIMIT_EXCEEDED`.
- [ ] `GUARDRAIL_MAX_REQUESTS` y `GUARDRAIL_WINDOW_MS` se leen y validan como enteros positivos.
- [ ] Las variables nuevas tienen valores predeterminados documentados de `20` y `600000`.
- [ ] `GuardrailsUseCase.validatePrompt(input)` devuelve un resultado sin escribir directamente en la consola.
- [ ] `GuardrailsUseCase.runExamples()` devuelve cinco secciones tipadas en el orden acordado.
- [ ] El reporte de ejemplos contiene exactamente 77 casos.
- [ ] La sección de rate limit contiene tres casos permitidos y dos bloqueados usando estado aislado.
- [ ] Los ejemplos no modifican el estado del servicio utilizado para futuras validaciones.
- [ ] La opción principal `1` del menú muestra `Security - Guardrails`.
- [ ] Las opciones actuales `Simple Call` a `Orchestrate Llms` quedan desplazadas a las posiciones 2–10.
- [ ] La opción `11. Mantenimiento: catálogo LLM` conserva su posición.
- [ ] El submenú de Guardrails muestra `1. Ejemplos`, `2. Validar Prompt` y `0. Volver`.
- [ ] `Ejemplos` imprime los textos que serán validados antes de mostrar sus resultados.
- [ ] `Validar Prompt` solicita un texto y ejecuta una única validación antes de volver al submenú.
- [ ] Una entrada vacía muestra `Debe ingresar un texto.` y no consume rate limit.
- [ ] Cada resultado mostrado incluye estado, código y patrón cuando existan.
- [ ] Los rechazos y errores técnicos se muestran como alertas seguras sin cerrar el menú principal.
- [ ] Un fallo inesperado en el caso de uso devuelve la navegación al submenú de Guardrails.
- [ ] Los errores no incluyen credenciales, expresiones regulares internas ni el contenido completo del usuario.
- [ ] Todas las clases, interfaces, constructores, métodos y funciones nombradas nuevas cumplen las reglas JSDoc de `AGENTS.md`.
- [ ] Los bloques lógicos nuevos tienen comentarios breves y no comentarios línea por línea.
- [ ] Todos los nuevos directorios bajo `src/` tienen barrel `index.ts` con exports nombrados explícitos.
- [ ] Las pruebas no requieren red, credenciales, proveedores ni servicios externos.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.
- [ ] `README.md`, `AGENTS.md` y `ARCHITECTURE.md` documentan la configuración, el flujo y las limitaciones heurísticas.

## Decisiones tomadas y descartadas

- **Sí:** ampliar el `GuardrailsService` existente de SPEC 07.
- **No:** crear un módulo de seguridad paralelo.
- **Sí:** limitar esta spec a seguridad de entrada.
- **No:** inspeccionar respuestas LLM, secretos o temas prohibidos.
- **Sí:** usar heurística local multilingüe con seis idiomas.
- **No:** añadir un clasificador LLM, un motor externo o nuevas dependencias.
- **Sí:** consolidar diez conceptos por idioma para evitar duplicar variantes semánticas equivalentes.
- **Sí:** usar IDs `idioma.concepto` estables.
- **Sí:** evaluar patrones built-in y adicionales sobre la misma copia canónica.
- **Sí:** rechazar IDs duplicados con `GUARDRAIL_DUPLICATE_PATTERN_ID`.
- **Sí:** conservar separado el texto canónico de inspección y el texto sanitizado legible.
- **Sí:** mantener los patrones heurísticos como una detección no exhaustiva.
- **Sí:** separar las políticas de rate limit de guardrails y de consumo LLM.
- **Sí:** contar únicamente entradas seguras en el rate limit de guardrails.
- **Sí:** crear `GuardrailsUseCase` con dos métodos, `runExamples()` y `validatePrompt(input)`.
- **Sí:** devolver reportes tipados desde aplicación y dejar la impresión en presentación.
- **Sí:** usar instancias aisladas para los ejemplos.
- **Sí:** mostrar una única validación manual y regresar al submenú.
- **Sí:** mover Guardrails a la opción 1 y desplazar las opciones existentes.
- **No:** mantener la numeración anterior de `Security - Guardrails`.
- **Sí:** conservar una interfaz readline compartida para todo el menú.
- **No:** cerrar la aplicación ante rechazos o errores recuperables.
- **Sí:** consultar la documentación vigente de normalización Unicode como evidencia para la copia canónica; la decisión final utiliza APIs nativas del lenguaje.

## Riesgos

| Riesgo                                                                    | Mitigación                                                                                                 |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Los patrones multilingües producen falsos positivos.                      | Probar seis conjuntos de entradas legítimas y documentar que la detección es heurística.                   |
| La normalización puede ocultar diferencias relevantes del texto original. | Usar la copia canónica solo para inspección y conservar `sanitized` separado.                              |
| La suite de ejemplos consume el rate limit compartido.                    | Crear servicios aislados para todos los ejemplos y probar que el estado compartido no cambia.              |
| El cambio de numeración rompe consumidores del menú provisional.          | Actualizar opciones, pruebas y documentación en el mismo cambio.                                           |
| Los mensajes de alerta exponen información sensible.                      | Limitar la salida a estado, códigos, IDs y texto abreviado; nunca mostrar regex ni credenciales.           |
| La salida de 77 casos resulta extensa.                                    | Mantener cinco secciones ordenadas y etiquetas explícitas para que el flujo sea informativo y verificable. |
| Un error del caso de uso interrumpe la navegación.                        | Capturar fallos en `runGuardrailsMenu`, usar mensajes seguros y regresar al submenú.                       |

## Lo que **no** está incluido en este spec

- Cobertura garantizada de todos los idiomas o ataques.
- Clasificadores LLM y servicios externos de seguridad.
- Moderación temática o detección de secretos.
- Inspección de respuestas del modelo.
- Persistencia de resultados o eventos de seguridad.
- Integración con casos de uso funcionales aún no aprobados.
- Cambios en proveedores, SDKs o dependencias externas.
- Cierre de la aplicación por una entrada bloqueada o un error recuperable.

---

Plan de implementación

1.  Revisar contratos existentes y preservar compatibilidad con SPEC 07.
2.  Ampliar InjectionPattern y crear los 60 patrones built-in.
3.  Implementar normalización Unicode canónica separada.
4.  Validar IDs duplicados con GUARDRAIL_DUPLICATE_PATTERN_ID.
5.  Añadir las dos variables de configuración nuevas.
6.  Actualizar GuardrailsService con patrones, códigos y rate limit.
7.  Crear GuardrailsUseCase y sus barrels.
8.  Crear runGuardrailsMenu.
9.  Implementar ejemplos y validación manual.
10. Formatear resultados y alertas de forma segura.
11. Reordenar el menú principal.
12. Actualizar main.ts y la composición.
13. Añadir pruebas unitarias y de CLI.
14. Actualizar README.md, AGENTS.md y ARCHITECTURE.md.
15. Ejecutar npm run typecheck, npm test y npm run build.
