# SPEC 17 — Caso de uso Streaming Response

> **Estado:** Aprobado
> **Depende de:** SPEC 11, SPEC 12, SPEC 14
> **Fecha:** 2026-12-10
> **Objetivo:** Implementar Streaming Response como un caso de uso interactivo que selecciona un LLM, valida una pregunta con Guardrails y transmite una única respuesta mediante `LlmClient.stream()` usando un prompt de documentación especializado.

## Por qué existe este spec

La referencia `03-streaming-response.ts` demuestra la entrega incremental de una respuesta, pero compara una llamada normal y una streaming, mezcla aplicación con consola y vuelve a imprimir la respuesta final. Esta spec conserva el aprendizaje relevante y adapta el flujo a la arquitectura existente: una única llamada streaming, chunks escritos por un puerto de interacción y métricas finales sin duplicar el texto.

## Alcance

**Incluye:**

- `StreamingResponseUseCase` bajo `src/application/use-cases/streaming-response/`.
- `StreamingResponseInteractionPort` bajo `src/application/ports/streaming-response/`.
- Selección de proveedor y modelo mediante el selector existente.
- Solicitud interactiva de una pregunta.
- Reintento de preguntas vacías sin consumir Guardrails ni LLM.
- Validación de la pregunta mediante `GuardrailsService` inyectado.
- Creación del cliente mediante `LlmClientFactory` después de validar.
- Una única llamada `client.stream()`.
- Prompt literal `DOCUMENTATION_ASSISTANT_PROMPT` bajo `prompts/` del caso de uso.
- Emisión incremental mediante `beginResponse()` y `writeChunk()` del puerto.
- Resultado final con pregunta sanitizada y `LlmResponse` neutral.
- Presentación final de tokens, proveedor, modelo y requests físicos.
- Integración de la opción `4. Streaming Response` del menú.
- Reutilización del selector, readline, limiter y tracker existentes.
- Pruebas sin red, credenciales reales ni proveedores activos.
- Actualización completa de barrels y documentación.

**Fuera de alcance (para specs futuras):**

- Comparación entre llamada normal y streaming.
- Reimpresión de `response.text` después de emitir chunks.
- Chat multitur­no, historial y persistencia.
- Tools, `toolExecutor`, Agentic Loop y RAG.
- Uso de `ConversationService` en este caso de uso.
- Solicitud o edición del system prompt por el usuario.
- Nuevos proveedores, modelos, variables de entorno, SDKs o dependencias.
- Cambios al contrato neutral `LlmClient` o a sus adaptadores.
- Cambios funcionales en las demás opciones del menú.

## Modelo de datos

### Puerto de interacción

```ts
interface StreamingResponseInteractionPort {
  selectLlm(): Promise<LlmSelection | null>;
  askQuestion(): Promise<string | null>;
  beginResponse(question: string): void;
  writeChunk(chunk: string): void;
}
```

`askQuestion()` devolverá una pregunta no vacía o `null` cuando se cancele o cierre la sesión. `beginResponse()` se ejecutará una sola vez antes del primer chunk o antes de una respuesta vacía. `writeChunk()` no deberá duplicar ni transformar el contenido recibido.

### Resultado

```ts
type StreamingResponseResult =
  | {
      status: "completed";
      sanitizedQuestion: string;
      response: LlmResponse;
    }
  | {
      status: "rejected";
      guardrail: GuardrailResult;
    }
  | {
      status: "cancelled";
    };
```

El texto se mostrará durante los callbacks de streaming. El resultado completado conserva `response.text` para pruebas, métricas y consumidores, pero la CLI no lo volverá a imprimir.

### Prompt especializado

`src/application/use-cases/streaming-response/prompts/documentation-assistant.prompt.ts` exportará `DOCUMENTATION_ASSISTANT_PROMPT` con el contenido literal de la referencia `system.prompt.ts`, incluida la sección que describe tools. Esta spec no enviará `tools` ni `toolExecutor`; el texto del prompt no implica que esas capacidades estén disponibles en esta ejecución.

## Flujo de ejecución

1. El menú selecciona la opción `4. Streaming Response`.
2. El adaptador CLI solicita proveedor y modelo mediante `runLlmSelector`.
3. Si la selección se cancela, el caso devuelve `cancelled`.
4. El adaptador solicita la pregunta y repite entradas vacías con `Debe ingresar una pregunta.`.
5. Si la entrada se cancela o se cierra readline, el caso devuelve `cancelled`.
6. El caso valida la pregunta con el `GuardrailsService` inyectado.
7. Si Guardrails rechaza la pregunta, devuelve `rejected` sin crear cliente ni llamar al proveedor.
8. Si es segura, crea el cliente mediante `factory.create(selection)`.
9. Ejecuta una única llamada `client.stream({ prompt, systemPrompt, onChunk })` con la pregunta sanitizada y el prompt especializado.
10. El primer uso de streaming inicia la presentación y cada chunk se escribe progresivamente.
11. Al completar, el caso devuelve `completed` con la pregunta sanitizada y el `LlmResponse`.
12. La CLI muestra métricas sin reimprimir la respuesta completa.
13. El flujo regresa inmediatamente al menú.
14. Si el proveedor falla después de emitir chunks, la presentación conserva el parcial, muestra una alerta segura y vuelve al menú sin inventar métricas finales.

## Plan de implementación

1. Crear `StreamingResponseInteractionPort` y sus barrels explícitos.
2. Crear el prompt literal bajo `prompts/` y su barrel.
3. Crear `StreamingResponseUseCase` con Guardrails y fábrica inyectados y estados tipados.
4. Añadir pruebas del caso para cancelación, entrada, rechazo, request streaming y resultado completado.
5. Crear `StreamingResponseCliInteraction` con selector, pregunta, `beginResponse()` y `writeChunk()` sobre la interfaz readline y `Writable` compartidas.
6. Implementar la salida incremental, pregunta abreviada, métricas y manejo seguro de errores parciales.
7. Integrar la opción `4` del menú y mantener las demás opciones sin cambios funcionales.
8. Componer `StreamingResponseUseCase` en `src/main.ts` con la misma fábrica, limiter, tracker y Guardrails compartidos.
9. Añadir pruebas del adaptador, navegación, cancelación, rechazo, chunks, salida sin duplicación y fallo parcial.
10. Actualizar README locales, `README.md`, `AGENTS.md` y `ARCHITECTURE.md` con el flujo y las decisiones.
11. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [ ] Existe `StreamingResponseUseCase` como caso de uso independiente.
- [ ] Existe `StreamingResponseInteractionPort` en la capa de aplicación.
- [ ] El constructor del caso recibe `GuardrailsService` y `LlmClientFactory`.
- [ ] El caso solicita selección y pregunta mediante el puerto.
- [ ] Una selección cancelada devuelve `status: 'cancelled'`.
- [ ] Una pregunta vacía se reintenta y no consume Guardrails ni LLM.
- [ ] Guardrails valida la pregunta antes de crear el cliente.
- [ ] Un rechazo devuelve `status: 'rejected'` y no crea cliente ni llama al proveedor.
- [ ] La fábrica se invoca como `factory.create(selection)`.
- [ ] La ejecución realiza exactamente una llamada `client.stream()`.
- [ ] La solicitud contiene la pregunta sanitizada en `prompt`.
- [ ] La solicitud contiene `DOCUMENTATION_ASSISTANT_PROMPT` en `systemPrompt`.
- [ ] La solicitud no contiene `tools` ni `toolExecutor`.
- [ ] `onChunk` delega cada chunk al puerto de interacción.
- [ ] `beginResponse()` se ejecuta una sola vez por ejecución completada.
- [ ] Los chunks se muestran en tiempo real y no se duplica `response.text` al final.
- [ ] El resultado completado incluye pregunta sanitizada y `LlmResponse`.
- [ ] La CLI muestra tokens, proveedor, modelo y requests físicos.
- [ ] La CLI no muestra el contenido completo del system prompt.
- [ ] Un fallo posterior a chunks conserva el parcial y muestra una alerta segura.
- [ ] Un fallo técnico no termina la aplicación ni expone detalles internos.
- [ ] La opción `4. Streaming Response` ejecuta el flujo real.
- [ ] El flujo vuelve inmediatamente al menú al completar, cancelar o rechazar.
- [ ] Se reutiliza la interfaz readline compartida.
- [ ] El limiter y tracker compartidos registran la ejecución mediante la fábrica.
- [ ] No se usan conversaciones, historial, tools ni persistencia.
- [ ] Las pruebas no requieren red, credenciales ni proveedores activos.
- [ ] Se actualizan README locales, `README.md`, `AGENTS.md` y `ARCHITECTURE.md`.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** ejecutar solo streaming.
- **No:** conservar la comparación normal versus streaming de la referencia.
- **Sí:** aplicar `DOCUMENTATION_ASSISTANT_PROMPT` a la solicitud streaming.
- **Sí:** copiar el prompt completo y literal.
- **No:** enviar tools solo porque el prompt las mencione.
- **Sí:** usar un puerto con `beginResponse()` y `writeChunk()`.
- **No:** escribir en `process.stdout` desde la aplicación.
- **Sí:** emitir cada chunk una sola vez.
- **No:** reimprimir `response.text` después del stream.
- **Sí:** validar únicamente la pregunta con Guardrails.
- **No:** modificar o sanitizar el prompt especializado mediante Guardrails.
- **Sí:** seleccionar proveedor y modelo con el selector existente.
- **No:** restringir proveedores seleccionables.
- **Sí:** mantener el contrato de `LlmClient` sin cambios.
- **No:** introducir un cliente streaming nuevo o una dependencia adicional.
- **Sí:** mantener Streaming Response independiente de `ConversationService`.
- **No:** convertir un turno único en una abstracción de chat.

## Riesgos

| Riesgo                                          | Mitigación                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| La respuesta aparece duplicada.                 | Emitir chunks en callbacks y reservar `response.text` para el resultado y pruebas.   |
| La consola queda desordenada durante streaming. | Usar un único `Writable` compartido y un método `beginResponse()` explícito.         |
| El proveedor falla después de salida parcial.   | Conservar el parcial, mostrar alerta segura y no mostrar métricas inventadas.        |
| Guardrails bloquea una pregunta legítima.       | Devolver rechazo tipado y conservar el comportamiento heurístico existente.          |
| El system prompt se expone.                     | No imprimirlo; mantenerlo únicamente en el request neutral.                          |
| Se introduce acoplamiento a tools.              | No enviar `tools` ni `toolExecutor` y documentar el prompt como instrucción textual. |

## Lo que **no** está incluido en este spec

- Comparación entre `ask()` y `stream()`.
- Chat multitur­no o historial.
- ConversationService.
- Tools, Agentic Loop o RAG.
- Persistencia.
- Nuevos proveedores, SDKs, dependencias o variables de entorno.
- Cambios en el contrato neutral o adaptadores LLM.

---

Plan

1.  Crear puerto y barrels.
2.  Crear prompt y barrel.
3.  Crear StreamingResponseUseCase.
4.  Añadir pruebas del caso.
5.  Crear interacción CLI.
6.  Implementar salida, métricas y errores parciales.
7.  Integrar opción 4 del menú.
8.  Componer el caso en src/main.ts.
9.  Añadir pruebas del adaptador e integración.
10. Actualizar documentación.
11. Ejecutar typecheck, tests y build.
