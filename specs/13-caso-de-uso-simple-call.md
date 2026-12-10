# SPEC 13 — Caso de uso Simple Call

> **Estado:** Implementado  
> **Depende de:** SPEC 11, SPEC 12  
> **Fecha:** 2026-12-10  
> **Objetivo:** Implementar Simple Call como un caso de uso que selecciona un modelo, solicita y valida una pregunta, crea el cliente mediante la fábrica y muestra la respuesta con sus métricas desde la opción 2 del CLI.

## Alcance

**Incluye:**

- `SimpleCallUseCase` bajo `src/application/use-cases/simple-call/`.
- Puerto `SimpleCallInteractionPort` bajo `src/application/ports/simple-call/`.
- Selección de proveedor y modelo coordinada dentro del caso de uso mediante el puerto de interacción.
- Solicitud interactiva de la pregunta mediante el mismo puerto.
- Inyección de `GuardrailsService` y `LlmClientFactory` en `SimpleCallUseCase`.
- Creación del `LlmClient` dentro del caso de uso mediante la selección obtenida y `LlmClientFactory`.
- Validación de la pregunta antes de crear el cliente.
- Una llamada neutral `LlmClient.ask()` sin historial, system prompt ni tools.
- Resultado tipado para ejecución completada, rechazo por guardrails y cancelación.
- Reemplazo del placeholder `2. Simple Call` del menú principal.
- Reutilización de `runLlmSelector` y de la interfaz `readline/promises` compartida.
- Reintento de preguntas vacías sin consumir guardrails ni llamadas LLM.
- Inyección del limitador y tracker compartidos en los clientes creados por la fábrica concreta.
- Registro y presentación del uso correspondiente a la llamada.
- Errores seguros y regreso al menú ante fallos recuperables.
- Pruebas sin red ni credenciales reales.
- Actualización de barrels y documentación arquitectónica.

**Fuera de alcance:**

- Pregunta fija del laboratorio de referencia.
- System prompts.
- Historial o conversación.
- Streaming.
- Tools, Function Calling, RAG o bucles de agentes.
- Inspección o moderación de la respuesta generada.
- Persistencia de preguntas o respuestas.
- Nuevos proveedores, modelos, variables de entorno o dependencias.
- Cambios funcionales en las demás opciones provisionales.

## Modelo de datos

### Puerto de interacción

```ts
interface SimpleCallInteractionPort {
  selectLlm(): Promise<LlmSelection | null>;
  askQuestion(): Promise<string | null>;
}
```

`selectLlm()` delegará la interacción concreta al selector CLI. `askQuestion()` devolverá una pregunta no vacía o `null` cuando la sesión sea cancelada o cerrada.

### Resultado

```ts
type SimpleCallResult =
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

La CLI solo mostrará una vista abreviada de `sanitizedQuestion` o del texto sanitizado incluido en el resultado de guardrails.

### Error de selección

`LLM_SELECTION_ERROR_CODES` incorporará:

```ts
selectionUnavailable: "LLM_SELECTION_UNAVAILABLE";
```

El adaptador de Simple Call lanzará este error cuando no exista ninguna selección disponible antes de abrir el selector. Una cancelación explícita seguirá produciendo `status: "cancelled"`.

## Flujo de ejecución

1. El caso de uso solicita una selección mediante `interaction.selectLlm()`.
2. Si el usuario cancela, devuelve `cancelled`.
3. El caso solicita una pregunta mediante `interaction.askQuestion()`.
4. La CLI repite la solicitud ante entradas vacías.
5. Si la entrada se cancela, devuelve `cancelled`.
6. El caso valida la pregunta con el `GuardrailsService` inyectado.
7. Si la validación rechaza la pregunta, devuelve `rejected` sin crear un cliente.
8. Si es segura, crea el cliente mediante `factory.create(selection)`.
9. Ejecuta `client.ask({ prompt: guardrail.sanitized })`.
10. Devuelve `completed` con la pregunta sanitizada y el `LlmResponse`.
11. La CLI presenta el resultado y vuelve al menú principal.

## Plan de implementación

1. Añadir `LLM_SELECTION_UNAVAILABLE` y su constructor de error seguro al módulo `llm-selection`.
2. Crear `src/application/ports/simple-call/simple-call-interaction.ts` y sus barrels explícitos.
3. Crear `src/application/use-cases/simple-call/simple-call.use-case.ts` con sus contratos y pruebas unitarias.
4. Extender la fábrica concreta para recibir `LlmExecutionDependencies` y pasarlas a cada cliente creado.
5. Probar que los clientes creados por la fábrica usan el limitador y tracker compartidos.
6. Crear `src/presentation/cli/simple-call.ts`, reutilizando `runLlmSelector`, `preview` y la entrada/salida compartida del menú.
7. Implementar el reintento con `Ingresa tu pregunta:` y `Debe ingresar una pregunta.`.
8. Presentar la respuesta completa, proveedor, modelo, requests físicos y tokens de entrada y salida.
9. Integrar el flujo en la opción `2. Simple Call` y conservar como provisionales las opciones restantes.
10. Componer `LlmSelectorService`, `LlmClientFactory` y `SimpleCallUseCase` en `src/main.ts`.
11. Añadir pruebas del caso de uso, presentación, menú, cancelación, guardrails y errores seguros.
12. Actualizar barrels, README de capas, `README.md`, `AGENTS.md` y `ARCHITECTURE.md`.
13. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [x] Existe `SimpleCallInteractionPort` en la capa de aplicación.
- [x] Existe `SimpleCallUseCase` como caso de uso independiente.
- [x] Su constructor recibe `GuardrailsService` y `LlmClientFactory`.
- [x] El caso de uso no recibe un `LlmClient`.
- [x] El caso solicita la selección mediante `SimpleCallInteractionPort`.
- [x] El caso crea el cliente mediante `LlmClientFactory.create(selection)`.
- [x] No existir selecciones disponibles produce `LLM_SELECTION_UNAVAILABLE`.
- [x] Cancelar explícitamente la selección devuelve `status: "cancelled"`.
- [x] Ctrl+C o EOF cierran la sesión limpiamente.
- [x] La pregunta se solicita después de seleccionar el modelo.
- [x] Una pregunta vacía muestra `Debe ingresar una pregunta.` y vuelve a solicitarla.
- [x] Las preguntas vacías no consumen guardrails ni llamadas LLM.
- [x] Guardrails valida la pregunta antes de crear el cliente.
- [x] Un rechazo devuelve `status: "rejected"` con el `GuardrailResult`.
- [x] Un rechazo no crea un cliente ni llama al proveedor.
- [x] Una pregunta segura se envía usando únicamente `{ prompt: sanitized }`.
- [x] Simple Call no agrega historial, system prompt, tools ni límites fijos.
- [x] Una ejecución correcta devuelve `status: "completed"`, `sanitizedQuestion` y `LlmResponse`.
- [x] La CLI muestra solamente una vista abreviada de la pregunta.
- [x] La CLI muestra la respuesta completa y las métricas de la llamada.
- [x] La fábrica concreta inyecta el limitador y tracker compartidos en cada cliente.
- [x] La llamada actualiza el resumen de consumo de la sesión.
- [x] La opción `2. Simple Call` ejecuta el flujo real.
- [x] Las demás opciones provisionales mantienen su comportamiento.
- [x] Un fallo técnico presenta una alerta segura y regresa al menú.
- [x] No se muestran credenciales, prompts completos ni detalles internos.
- [x] El flujo reutiliza la interfaz `readline/promises` del menú.
- [x] No se agregan dependencias, persistencia ni variables de entorno.
- [x] Las pruebas no requieren red, credenciales ni proveedores activos.
- [x] Los nuevos símbolos cumplen las reglas JSDoc, comentarios y barrels.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** coordinar selección y pregunta dentro del caso mediante un puerto.
- **No:** importar `runLlmSelector` o `readline` desde aplicación.
- **Sí:** usar un puerto específico de Simple Call.
- **No:** crear un puerto genérico de consola prematuramente.
- **Sí:** inyectar `GuardrailsService` y `LlmClientFactory`.
- **No:** inyectar un cliente ya creado.
- **Sí:** crear el cliente después de validar la pregunta.
- **Sí:** devolver el `LlmResponse` neutral completo.
- **Sí:** conservar el `GuardrailResult` completo en el resultado rechazado.
- **Sí:** limitar la exposición en presentación mediante `preview`.
- **Sí:** distinguir indisponibilidad de una cancelación normal.
- **No:** modificar el contrato general de cancelación de `runLlmSelector`.
- **Sí:** utilizar los límites predeterminados de cada adaptador.
- **No:** introducir límites fijos o nuevas variables.
- **Sí:** inyectar limitador y tracker en la fábrica concreta.
- **Sí:** tomar el laboratorio enlazado como referencia conceptual.
- **No:** copiar su mezcla de consola, seguridad y llamada LLM.
- **No:** conservar su pregunta fija.
- **No:** añadir historial, system prompt o tools.
- **Sí:** conservar una sola interfaz readline; la documentación vigente de Node.js 24 confirma que `close`, EOF y SIGINT determinan el fin de la interfaz.

## Riesgos

| Riesgo                                        | Mitigación                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------- |
| El caso de uso se acopla a la consola         | Depender únicamente de `SimpleCallInteractionPort`.                       |
| Se confunde falta de modelos con cancelación  | Usar `LLM_SELECTION_UNAVAILABLE` antes de abrir el selector.              |
| Se muestra el prompt completo                 | Aplicar `preview` exclusivamente en presentación.                         |
| El cliente no participa en límites o métricas | Inyectar `LlmExecutionDependencies` desde la fábrica concreta.            |
| El catálogo cambia después de seleccionar     | Mantener la revalidación que realiza la fábrica.                          |
| Un fallo del proveedor cierra la aplicación   | Capturar el error en presentación y volver al menú con una alerta segura. |
| Se crean varias interfaces readline           | Reutilizar la interfaz propiedad de `runMenu`.                            |

## Lo que **no** está incluido en este spec

- System prompts, chat, streaming o historial.
- Tools, agentes, RAG u orquestación.
- Moderación de respuestas.
- Persistencia.
- Nuevas configuraciones o dependencias.
- Cambios funcionales en otras opciones del menú.

---

Plan

1.  Añadir LLM_SELECTION_UNAVAILABLE.
2.  Crear el puerto de interacción.
3.  Crear el caso de uso y pruebas.
4.  Extender la fábrica con dependencias de ejecución.
5.  Probar limiter y tracker.
6.  Crear el adaptador CLI.
7.  Implementar reintentos de entrada vacía.
8.  Mostrar respuesta y métricas.
9.  Integrar la opción 2.
10. Componer dependencias en main.ts.
11. Completar pruebas.
12. Actualizar documentación y barrels.
13. Ejecutar typecheck, tests y build.
