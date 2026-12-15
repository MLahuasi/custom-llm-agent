# SPEC 18 — Caso de uso Read File

> **Estado:** Aprobado
> **Depende de:** SPEC 11, SPEC 12, SPEC 14, SPEC 17
> **Fecha:** 2026-12-15
> **Objetivo:** Analizar un archivo de código fuente local mediante un LLM seleccionado por el usuario, mostrando el código completo y transmitiendo la revisión en streaming sin tools.

## Alcance

**Incluye:**

- Implementar la opción `5. Read file and call LLM`.
- Seleccionar proveedor y modelo mediante el selector existente.
- Leer una copia local fija y completa de `rest-api.service.cs`.
- Utilizar la pregunta fija `Analiza este código fuente`.
- Mostrar el archivo completo con números de línea antes de la respuesta.
- Ejecutar una única llamada `LlmClient.stream()`.
- Crear un `CODE_REVIEWER_PROMPT` propio dentro del directorio `prompts/` del caso de uso.
- Eliminar las instrucciones dependientes de tools del prompt de Streaming Response.
- Validar el prompt completo mediante Guardrails antes de crear el cliente.
- Reutilizar readline, salida, limiter y tracker compartidos.
- Incorporar pruebas sin proveedores activos y actualizar documentación.

**Fuera de alcance:**

- Selección interactiva de archivos o preguntas.
- Descargas durante la ejecución.
- Tools, agentes, RAG, conversaciones e historial.
- Modificación o ejecución del código analizado.
- Persistencia de revisiones.
- Nuevas dependencias, proveedores o cambios en `LlmClient`.
- Truncamiento del archivo.

## Modelo de datos y organización

### Archivos principales

| Elemento                | Ubicación                                                             |
| ----------------------- | --------------------------------------------------------------------- |
| Caso de uso y resultado | `src/application/use-cases/read-file/read-file.use-case.ts`           |
| Prompt propio           | `src/application/use-cases/read-file/prompts/code-reviewer.prompt.ts` |
| Puerto de interacción   | `src/application/ports/read-file/read-file-interaction.ts`            |
| Puerto de lectura       | `src/application/ports/read-file/source-file-reader.ts`               |
| Adaptador de lectura    | `src/infrastructure/adapters/filesystem/source-file-reader.ts`        |
| Presentación            | `src/presentation/cli/read-file.ts`                                   |
| Archivo versionado      | `data/code-review/rest-api.service.cs`                                |

Cada directorio nuevo bajo `src/` tendrá su barrel explícito.

### Contratos

- `ReadFileUseCase` recibe Guardrails, la fábrica neutral y el lector del archivo mediante inyección.
- `ReadFileInteractionPort` permite seleccionar el LLM, presentar el archivo, iniciar la respuesta y escribir chunks.
- El puerto de lectura entrega contenido, nombre y ruta relativa del archivo fijo.
- `ReadFileResult` utiliza los estados `completed`, `rejected` y `cancelled`.
- El resultado completado conserva `LlmResponse` y los metadatos del archivo.
- Los errores técnicos se propagan de forma normalizada para su presentación segura.

Los números de línea pertenecen exclusivamente a la consola; no alteran el contenido enviado al modelo.

No se introduce persistencia adicional.

## Prompts y configuración

### Revisión de código

El nuevo `prompts/code-reviewer.prompt.ts` contendrá el `CODE_REVIEWER_PROMPT` de la referencia proporcionada.

Mantendrá sus reglas de revisión, formato, máximo de cinco hallazgos e instrucción de responder por debajo de 400 palabras. Estas son instrucciones al modelo, no garantías verificadas sobre su respuesta.

No importará el prompt desde el caso System Prompt ni modificará ese caso de uso.

La solicitud contendrá:

- La pregunta fija y el código completo delimitado como C# en `prompt`.
- `CODE_REVIEWER_PROMPT` en `systemPrompt`.
- El callback incremental en `onChunk`.
- Ningún campo `tools` ni `toolExecutor`.

### Streaming Response existente

Se actualizará:

`src/application/use-cases/streaming-response/prompts/documentation-assistant.prompt.ts`

Se eliminarán:

- Selección y ejemplos de tools.
- Referencias a `list_files`, `find_file`, `read_file` y `search_file_content`.
- Reglas que presupongan acceso al sistema de archivos.

El prompt indicará que trabaja con la información proporcionada, no inventa contenido y reconoce cuándo falta información.

Esta decisión sustituye expresamente la conservación literal de instrucciones de tools acordada en SPEC 17.

### Guardrails

- El límite predeterminado permanece en **8.000 caracteres**.
- El caso de uso recibirá mediante inyección un límite específico de **16.000 caracteres**.
- Guardrails permitirá validar con ese límite por llamada sin cambiar su configuración compartida.
- `.env.template` y `.env` conservarán `GUARDRAIL_MAX_INPUT_LENGTH=8000`.
- El prompt completo se validará antes de crear el cliente.
- Si excede el límite configurado, se rechazará sin truncamiento ni llamada al proveedor.

## Flujo de ejecución

1. El usuario selecciona la opción 5.
2. Se solicita proveedor y modelo.
3. Si cancela, se devuelve `cancelled` sin leer el archivo ni crear el cliente.
4. El adaptador lee el archivo local fijo en UTF-8.
5. El caso construye la pregunta con el código completo.
6. Guardrails valida el prompt completo.
7. Un rechazo devuelve `rejected` sin crear el cliente.
8. Se crea el cliente con `factory.create(selection)`.
9. La consola muestra el encabezado del caso.
10. Inmediatamente después aparece: `Analizar codigo fuente y responder en streaming`.
11. Se muestran la ruta relativa y el contenido completo con números de línea.
12. Se ejecuta una única llamada streaming con el prompt validado.
13. Cada chunk se escribe inmediatamente, sin duplicarlo.
14. Al finalizar se muestran líneas, caracteres, proveedor, modelo, tokens y requests físicos.
15. El flujo vuelve al menú sin pausa adicional.

La cantidad de caracteres corresponde al contenido leído. Las líneas se cuentan por separadores de línea, sin añadir una línea ficticia por un terminador final.

Un archivo ausente, vacío o ilegible impide la llamada al LLM y produce un aviso seguro. Un fallo durante el streaming conserva la salida parcial y no presenta métricas finales inventadas.

## Plan de implementación

1. Versionar `data/code-review/rest-api.service.cs` conservando el contenido y los problemas intencionales de la referencia.
2. Crear los contratos de lectura e interacción y sus barrels.
3. Implementar el adaptador del archivo fijo, sin acceso arbitrario a rutas ni dependencia del directorio desde el que se inicia la aplicación.
4. Crear el prompt propio y `ReadFileUseCase`, con validación completa y una única llamada streaming.
5. Añadir pruebas del caso y del lector.
6. Implementar `ReadFileCliInteraction`, presentación numerada, chunks, métricas y errores seguros.
7. Componer las dependencias en `src/main.ts` y conectar la opción 6 en `src/presentation/cli/menu.ts`.
8. Añadir pruebas de presentación y navegación.
9. Limpiar el prompt de Streaming Response y ajustar las pruebas que exijan su contenido anterior.
10. Actualizar barrels, README afectados, `AGENTS.md`, `ARCHITECTURE.md` y `.env.template`, registrando decisiones y evidencias.

Cada paso deberá mantener compilación y pruebas aplicables operativas.

## Criterios de aceptación

- [ ] La opción 5 ejecuta `ReadFileUseCase` conservando su nombre actual.
- [ ] Se solicita proveedor y modelo mediante el selector existente.
- [ ] No se solicitan pregunta ni ruta.
- [ ] Cancelar la selección evita lectura, creación del cliente y llamada al LLM.
- [ ] El archivo local conserva el contenido de la referencia.
- [ ] La lectura funciona tanto en desarrollo como después de compilar.
- [ ] El acceso al disco permanece en infraestructura.
- [ ] Se valida el prompt completo antes de crear el cliente.
- [ ] Un rechazo no crea cliente ni llama al proveedor.
- [ ] Un límite insuficiente rechaza el análisis sin truncar el archivo.
- [ ] Se conserva el límite predeterminado de Guardrails.
- [ ] Read File recibe e inyecta su límite de 16.000 caracteres sin alterar la configuración compartida de `.env`.
- [ ] Existe un prompt propio dentro de `read-file/prompts/`.
- [ ] La ejecución realiza exactamente una llamada `client.stream()`.
- [ ] El request no contiene tools, executor ni historial.
- [ ] La descripción solicitada aparece inmediatamente después del encabezado.
- [ ] Se muestra el archivo completo una sola vez con números de línea.
- [ ] Los números de línea no se añaden al código enviado al modelo.
- [ ] Los chunks se muestran incrementalmente sin reimprimir `response.text`.
- [ ] Se muestran metadatos del archivo y métricas neutrales del LLM.
- [ ] Los errores de lectura no provocan llamadas al proveedor.
- [ ] Un fallo streaming conserva el parcial y omite métricas finales.
- [ ] No se exponen credenciales, rutas absolutas internas ni stack traces.
- [ ] El prompt de documentación no contiene instrucciones dependientes de tools.
- [ ] Se reutilizan readline, limiter y tracker compartidos.
- [ ] Las pruebas no requieren red ni credenciales reales.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** archivo fijo versionado; permite reproducir el ejemplo sin descargas.
- **No:** rutas interactivas; ampliarían el alcance y las políticas de acceso.
- **Sí:** lectura mediante puerto y adaptador; respeta las fronteras existentes.
- **No:** usar tools para cargar el contenido.
- **Sí:** prompt propio dentro del caso de uso, según decisión del usuario.
- **No:** compartir el prompt mediante importaciones desde otro caso de uso.
- **Sí:** mostrar el código completo numerado y analizarlo sin truncamiento.
- **Sí:** configurar el límite mediante la variable existente.
- **No:** elevar silenciosamente el límite predeterminado compartido.
- **Sí:** retirar instrucciones de capacidades no disponibles en Streaming Response.
- **No:** modificar el contrato de la fábrica ni configurar prompts por defecto.

**Evidencia técnica:** documentación oficial de Node.js consultada mediante Context7 sobre lectura UTF-8 con `fsPromises.readFile` y resolución mediante URL de módulo. Las referencias externas indicadas definen el archivo de ejemplo y el comportamiento del prompt.

## Riesgos

| Riesgo                                   | Mitigación                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------ |
| Configuración insuficiente de Guardrails | Rechazar sin truncar y documentar el requisito.                                      |
| Falsos positivos sobre código legítimo   | Mantener el rechazo tipado sin eludir Guardrails.                                    |
| Archivo no disponible tras compilar      | Resolver su ubicación independientemente del directorio actual y probar ambos modos. |
| Fallo después de emitir chunks           | Conservar el parcial y mostrar un aviso seguro.                                      |
| El modelo incumple el formato solicitado | No presentar las instrucciones del prompt como garantías.                            |

## Lo que **no** está incluido en este spec

- Tools, RAG, agentes o conversaciones.
- Selección o edición de archivos.
- Truncamiento, modificación o ejecución del código.
- Persistencia de análisis.
- Nuevos proveedores, dependencias o contratos LLM.

---

Plan de implementación:

1.  Versionar el archivo de referencia en data/code-review/rest-api.service.cs.
2.  Crear contratos y barrels.
3.  Implementar el adaptador de lectura segura.
4.  Crear el prompt y el caso de uso.
5.  Añadir pruebas del caso y lector.
6.  Implementar la interacción CLI y la salida streaming.
7.  Componer el caso e integrar la opción 6.
8.  Añadir pruebas de presentación y navegación.
9.  Retirar instrucciones de tools del prompt existente y ajustar sus pruebas.
10. Actualizar barrels y documentación, incluida la configuración recomendada de Guardrails.
