# SPEC 14 — Caso de uso System Prompt

> **Estado:** Aprobado
> **Depende de:** SPEC 11, SPEC 12, SPEC 13
> **Fecha:** 2026-12-10
> **Objetivo:** Implementar el caso de uso System Prompt para revisar código problemático con un prompt especializado después de seleccionar un proveedor y modelo desde el CLI.

## Por qué existe este spec

SPEC 13 estableció el patrón para los casos de uso interactivos que seleccionan un
modelo, validan entradas y muestran una respuesta LLM desde el menú compartido.
Esta spec aplica el mismo patrón al laboratorio de System Prompt basado en las
referencias externas indicadas, manteniendo el system prompt como parte de la
solicitud `client.ask()`.

El laboratorio mostrará un código con problemas y solicitará su revisión usando
`CODE_REVIEWER_PROMPT`. No se enviará un system prompt predeterminado al cliente
desde `LlmClientFactory`.

## Alcance

**Incluye:**

- `SystemPromptUseCase` bajo `src/application/use-cases/system-prompt/`.
- `SystemPromptInteractionPort` bajo `src/application/ports/system-prompt/`.
- Resultado tipado con estados `completed`, `rejected` y `cancelled`.
- Código problemático literal basado en `02-system-prompt.ts` bajo
  `src/application/use-cases/system-prompt/problematic-code.ts`.
- Prompt de revisión literal basado en `system.prompt.ts` bajo
  `src/application/use-cases/system-prompt/prompts/code-reviewer.prompt.ts`.
- Selección de proveedor y modelo mediante el selector existente.
- Validación del prompt que contiene el código mediante el `GuardrailsService`
  inyectado.
- Creación del cliente mediante `LlmClientFactory` después de la validación.
- Una llamada `LlmClient.ask()` con el código como `prompt` y
  `CODE_REVIEWER_PROMPT` como `systemPrompt`.
- Uso de los límites predeterminados de cada adaptador.
- Adaptador CLI basado en `SimpleCallCliInteraction`, la interfaz de
  `readline/promises` compartida y el selector existente.
- Impresión del código problemático una sola vez antes de la respuesta.
- Impresión de la respuesta completa y de proveedor, modelo, requests físicos y
  tokens de entrada y salida.
- Integración de la opción `3. System Prompt` del menú principal.
- Regreso inmediato al menú después de completar, cancelar o rechazar el flujo.
- Reutilización del limiter y tracker compartidos ya compuestos por SPEC 13.
- Pruebas sin red, credenciales reales ni proveedores activos.
- Actualización de barrels, README locales, `README.md`, `AGENTS.md` y
  `ARCHITECTURE.md`.

**Fuera de alcance (para specs futuras):**

- Configurar un system prompt predeterminado en `LlmClientFactory`.
- Añadir un parámetro `systemPrompt` a `LlmClientFactory.create()`.
- Enviar el system prompt desde la fábrica al construir el cliente.
- Comparar una llamada sin system prompt contra otra con system prompt.
- Solicitar al usuario el system prompt o el código a revisar.
- Permitir editar el código problemático desde el CLI.
- Historial, chat, streaming, tools, Function Calling, RAG o bucles de agentes.
- Inspección o moderación de la respuesta generada.
- Persistencia de preguntas, código, respuestas o resultados.
- Nuevos proveedores, modelos, variables de entorno o dependencias.
- Cambios funcionales en las demás opciones provisionales del menú.

## Modelo de datos

### Puerto de interacción

```ts
interface SystemPromptInteractionPort {
  selectLlm(): Promise<LlmSelection | null>;
}
```

`selectLlm()` delegará la selección concreta al selector CLI. El caso de uso no
solicitará una pregunta porque el código y el prompt del laboratorio son fijos.

### Resultado del caso de uso

```ts
type SystemPromptResult =
  | {
      status: "completed";
      problematicCode: string;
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

El resultado `completed` devolverá el código problemático y la respuesta neutral
del proveedor. La presentación aplicará `preview` únicamente a los campos que no
deban imprimirse completos; la respuesta LLM se mostrará completa, igual que en
Simple Call.

### Código problemático

`problematic-code.ts` exportará una constante con el contenido literal usado por
la referencia:

```ts
const CODIGO_CON_PROBLEMAS = `
async function getUser(id) {
  const query = "SELECT * FROM users WHERE id = " + id;
  const result = await db.query(query);
  return result[0];
}

function calcularDescuento(precio, tipo) {
  if (tipo == "vip") {
    return precio * 0.8;
  } else if (tipo == "regular") {
    return precio * 0.9;
  } else {
    return precio;
  }
}
`;
```

El prompt enviado al cliente será:

```ts
const prompt =
  `Revisa este código:\n` + `\`\`\`javascript\n${CODIGO_CON_PROBLEMAS}\`\`\``;
```

### System prompt

`code-reviewer.prompt.ts` exportará `CODE_REVIEWER_PROMPT` con el contenido
literal de la referencia. El texto instruirá al modelo para actuar como Senior
Developer, limitar los hallazgos, usar las secciones acordadas, mantener la
respuesta por debajo de 400 palabras y responder en español o inglés según el
idioma del código.

El system prompt se enviará únicamente en la solicitud neutral:

```ts
client.ask({
  prompt: guardrail.sanitized,
  systemPrompt: CODE_REVIEWER_PROMPT,
});
```

La fábrica seguirá recibiendo únicamente la selección de proveedor y modelo:

```ts
factory.create(selection);
```

## Flujo de ejecución

1. El menú selecciona la opción `3. System Prompt`.
2. El adaptador crea `SystemPromptCliInteraction` con el selector y el
   `readline` compartido.
3. El caso de uso solicita una selección mediante
   `interaction.selectLlm()`.
4. Si el usuario cancela, devuelve `status: 'cancelled'`.
5. El caso de uso construye la pregunta fija con el código problemático.
6. El caso valida la pregunta completa con el `GuardrailsService` inyectado.
7. Si Guardrails rechaza el prompt, devuelve `status: 'rejected'` sin crear un
   cliente ni realizar una llamada LLM.
8. Si la validación es segura, crea el cliente mediante
   `factory.create(selection)`.
9. Ejecuta una única llamada `client.ask()` con el prompt sanitizado y
   `CODE_REVIEWER_PROMPT` en `systemPrompt`.
10. Devuelve `status: 'completed'`, el código problemático y el `LlmResponse`.
11. La CLI imprime el código una sola vez antes de la respuesta.
12. La CLI imprime la respuesta y sus métricas.
13. El flujo regresa inmediatamente al menú principal.

## Plan de implementación

1. Crear `SystemPromptInteractionPort` y sus barrels explícitos bajo
   `src/application/ports/system-prompt/`.
2. Crear `problematic-code.ts` con la constante literal y su documentación.
3. Crear `prompts/code-reviewer.prompt.ts` con el system prompt literal y el
   barrel explícito del directorio `prompts`.
4. Crear `SystemPromptUseCase` con la inyección de `GuardrailsService` y
   `LlmClientFactory`, devolviendo los tres estados acordados.
5. Probar selección cancelada, rechazo por Guardrails, creación posterior a la
   validación, envío de `systemPrompt` y resultado completado.
6. Crear el adaptador CLI del caso de uso, reutilizando el selector y el
   `readline` compartido sin crear una segunda interfaz.
7. Implementar la impresión única del código, la respuesta completa y las
   métricas neutralizadas de la ejecución.
8. Integrar la opción `3` del menú con el caso de uso y el selector existentes,
   regresando al menú sin solicitar una pausa adicional.
9. Añadir pruebas del adaptador CLI, navegación del menú, cancelación, rechazo,
   salida y errores recuperables.
10. Verificar que la fábrica existente continúa inyectando el limiter y tracker
    compartidos y que sus pruebas actuales siguen pasando, sin cambiar su
    contrato.
11. Actualizar barrels, README locales, `README.md`, `AGENTS.md` y
    `ARCHITECTURE.md` con el flujo y las decisiones de esta spec.
12. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [ ] Existe `SystemPromptInteractionPort` en la capa de aplicación.
- [ ] Existe `SystemPromptUseCase` como caso de uso independiente.
- [ ] El constructor del caso recibe `GuardrailsService` y `LlmClientFactory`.
- [ ] El caso solicita el proveedor y modelo mediante el puerto de interacción.
- [ ] Cancelar el selector devuelve `status: 'cancelled'`.
- [ ] El código problemático coincide literalmente con el código de la
      referencia aprobada.
- [ ] `CODE_REVIEWER_PROMPT` coincide literalmente con el prompt de la
      referencia aprobada.
- [ ] El prompt completo que contiene el código se valida antes de crear el
      cliente.
- [ ] Un rechazo de Guardrails devuelve `status: 'rejected'`.
- [ ] Un rechazo de Guardrails no crea un cliente ni llama al proveedor.
- [ ] Una ejecución segura crea el cliente mediante
      `factory.create(selection)`.
- [ ] La ejecución realiza exactamente una llamada `client.ask()`.
- [ ] La solicitud contiene el prompt sanitizado en `prompt`.
- [ ] La solicitud contiene `CODE_REVIEWER_PROMPT` en `systemPrompt`.
- [ ] La fábrica no recibe ni almacena el system prompt.
- [ ] La fábrica no cambia su contrato `create(selection)`.
- [ ] No se agregan historial, tools, streaming ni límites fijos a la llamada.
- [ ] El resultado completado incluye el código problemático y el
      `LlmResponse` neutral.
- [ ] La CLI imprime el código problemático exactamente una vez.
- [ ] La CLI imprime la respuesta completa.
- [ ] La CLI imprime proveedor, modelo, requests físicos y tokens de entrada y
      salida.
- [ ] La CLI no imprime el contenido completo del system prompt.
- [ ] La opción `3. System Prompt` ejecuta el flujo real.
- [ ] El flujo reutiliza el selector y la interfaz `readline/promises` del menú.
- [ ] El flujo regresa inmediatamente al menú al completar, cancelar o rechazar.
- [ ] Un fallo técnico muestra una alerta segura y no termina la aplicación.
- [ ] No se muestran credenciales ni detalles internos del proveedor.
- [ ] El limiter y tracker compartidos siguen registrando la llamada a través de
      los adaptadores creados por la fábrica.
- [ ] Las pruebas no requieren red, credenciales reales ni proveedores activos.
- [ ] Los nuevos símbolos cumplen las reglas JSDoc, comentarios y barrels.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.
- [ ] La documentación describe que el system prompt se envía en `client.ask()` y
      no en `LlmClientFactory`.

## Decisiones tomadas y descartadas

- **Sí:** seguir el patrón de `SimpleCallUseCase` para separar caso de uso,
  puerto de interacción y adaptador CLI.
- **Sí:** mantener un puerto específico `SystemPromptInteractionPort` con solo la
  selección de LLM, porque el laboratorio no solicita una pregunta al usuario.
- **Sí:** usar el código problemático y el prompt de revisión literales de las
  referencias indicadas.
- **Sí:** validar el prompt construido con el `GuardrailsService` antes de crear
  el cliente.
- **Sí:** enviar `CODE_REVIEWER_PROMPT` dentro de `client.ask()` mediante el
  campo neutral `systemPrompt`.
- **Sí:** mantener `LlmClientFactory.create(selection)` sin cambios.
- **No:** configurar el system prompt por defecto en la fábrica o en los
  adaptadores.
- **No:** añadir el system prompt a `LlmSelection`.
- **No:** ejecutar una comparación entre una llamada sin system prompt y otra con
  system prompt; el flujo aprobado realiza una sola llamada.
- **Sí:** utilizar los límites predeterminados de cada adaptador.
- **Sí:** reutilizar el limiter y tracker compartidos ya compuestos por SPEC 13.
- **Sí:** imprimir el código una sola vez antes de la respuesta.
- **Sí:** mostrar la respuesta y las métricas de la ejecución con el estilo de
  Simple Call.
- **No:** pedir al usuario el código, el system prompt o una edición del
  contenido fijo.
- **No:** conectar el caso con otras opciones provisionales del menú.

## Riesgos

| Riesgo                                                                       | Mitigación                                                                                                   |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| El system prompt se mezcla accidentalmente con la configuración del cliente. | Mantenerlo como `systemPrompt` de `LlmRequest` y probar que la fábrica solo recibe `LlmSelection`.           |
| Guardrails bloquea parte del código legítimo por heurística.                 | Validar el prompt completo, devolver el rechazo de forma tipada y documentar que la detección es heurística. |
| La salida expone instrucciones internas.                                     | No imprimir el system prompt y limitar la presentación a código, respuesta y métricas.                       |
| El flujo crea una segunda interfaz de entrada.                               | Reutilizar el `readline` compartido del menú mediante el adaptador CLI.                                      |
| Un fallo del proveedor interrumpe la sesión.                                 | Capturar el error en presentación, mostrar un código seguro cuando exista y volver al menú.                  |
| El código literal cambia entre la referencia y el laboratorio.               | Mantenerlo en un archivo versionado dedicado y probar su contenido esperado.                                 |

## Lo que **no** está incluido en este spec

- Configuración de system prompts en `LlmClientFactory`.
- System prompts predeterminados en clientes o adaptadores.
- Comparación de llamadas con y sin system prompt.
- Entrada editable para el código o el prompt.
- Historial, chat, streaming, tools, agentes u orquestación.
- RAG, persistencia o nuevos proveedores.
- Cambios funcionales en las demás opciones del menú.

---

Plan de implementación

1.  Crear puerto y barrels.
2.  Crear código problemático.
3.  Crear prompt y barrel.
4.  Crear SystemPromptUseCase.
5.  Añadir pruebas del caso de uso.
6.  Crear adaptador CLI.
7.  Implementar salida y métricas.
8.  Integrar opción 3 del menú.
9.  Añadir pruebas CLI, menú y errores.
10. Verificar fábrica, limiter y tracker.
11. Actualizar documentación.
12. Ejecutar typecheck, tests y build.
