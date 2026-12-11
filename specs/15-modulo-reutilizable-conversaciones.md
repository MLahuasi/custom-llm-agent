# SPEC 15 — Módulo reutilizable de conversaciones

> **Estado:** Implementado
> **Depende de:** SPEC 08, SPEC 12, SPEC 14
> **Fecha:** 2026-12-10
> **Objetivo:** Implementar un servicio de conversaciones en memoria que reutilice el contrato neutral LLM para enviar turnos secuenciales, conservar historial exitoso y acumular estadísticas sin acoplarse a proveedores ni a la CLI.

## Por qué existe este spec

Las referencias de `ai-agent-labs` contienen una clase `Conversation` que coordina historial, system prompt, ejecución LLM y estadísticas. El proyecto ya posee los contratos neutrales equivalentes, por lo que esta spec adapta el comportamiento sin copiar ni duplicar los tipos de `src/types/agent`.

El servicio será una capacidad reutilizable para futuros casos de Chat y Agentic Loop. No implementará todavía ningún caso de uso interactivo.

## Alcance

**Incluye:**

- `ConversationService` bajo `src/application/services/conversation/`.
- Configuración inmutable de system prompt y límites LLM.
- Executor neutral inyectado para ejecutar cada `LlmRequest`.
- Historial en memoria de turnos confirmados.
- Envío de la pregunta actual únicamente mediante `LlmRequest.prompt`.
- Reutilización de `LlmMessage`, `LlmRequest`, `LlmResponse`, `LlmToolDefinition` y `LlmToolExecutor` existentes.
- Soporte opcional de tools, executor de tools y `onChunk` por turno.
- Estadísticas acumuladas de turnos, requests físicos, tokens y tools.
- Estimación del contexto mediante `Math.ceil(caracteres / 4)`.
- Limpieza explícita del historial y estadísticas.
- Validación de prompts, configuración y concurrencia.
- Pruebas unitarias sin red ni credenciales.
- Barrels explícitos y documentación de servicios y arquitectura.

**Fuera de alcance (para specs futuras):**

- Caso de uso Chat y su integración en la opción `5`.
- Caso de uso Agentic Loop y su integración en la opción `7`.
- Declaraciones o implementaciones concretas de custom tools.
- Persistencia en JSON, SQLite u otra tecnología.
- Recorte automático del historial por turnos o tokens.
- Importación o reemplazo externo del historial.
- Cambio de proveedor o modelo dentro de una misma instancia.
- Duplicación de los tipos de `src/types/agent`.
- Nueva dependencia o SDK.

## Modelo de datos

### Configuración

```ts
interface ConversationOptions {
  systemPrompt?: string;
  maxTokens?: number;
  maxTokensTools?: number;
  maxIterations?: number;
  maxToolCalls?: number;
}
```

La configuración se valida al construir el servicio. Cada límite definido debe ser un entero positivo.

### Executor

```ts
type ConversationExecutor = (request: LlmRequest) => Promise<LlmResponse>;
```

El executor se recibe en el constructor y no cambia durante la vida de la conversación. Puede envolver `LlmClient.ask()` o `LlmClient.stream()`.

### Opciones de turno

```ts
interface ConversationTurnOptions {
  tools?: readonly LlmToolDefinition[];
  toolExecutor?: LlmToolExecutor;
  onChunk?: (chunk: string) => unknown | Promise<unknown>;
}
```

Si se proporciona una de las dos capacidades de tools, deben proporcionarse ambas.

### Resultado y estadísticas

```ts
interface ConversationStats {
  turns: number;
  providerRequests: number;
  inputTokens: number;
  outputTokens: number;
  toolCallsLastTurn: number;
  toolsUsedLastTurn: string[];
  estimatedContextTokens: number;
}
```

El historial conserva únicamente mensajes `user` y `assistant` de turnos completados. Las llamadas y resultados internos de tools no se agregan como historial público.

### Códigos de error

```ts
const CONVERSATION_ERROR_CODES = {
  emptyPrompt: "CONVERSATION_EMPTY_PROMPT",
  invalidConfiguration: "CONVERSATION_INVALID_CONFIGURATION",
  invalidToolConfiguration: "CONVERSATION_INVALID_TOOL_CONFIGURATION",
  sendInProgress: "CONVERSATION_SEND_IN_PROGRESS",
} as const;
```

Los errores deben ser `AppError` y no incluir prompts, credenciales ni detalles internos del proveedor.

## Flujo de ejecución

1. El consumidor crea `ConversationService` con un executor y una configuración opcional.
2. `send(prompt, options?)` rechaza prompts vacíos o compuestos solo por espacios.
3. Rechaza un segundo envío mientras exista un turno pendiente.
4. Valida que `tools` y `toolExecutor` aparezcan juntos.
5. Construye un `LlmRequest` con la pregunta actual en `prompt`, el system prompt configurado, el historial confirmado y los límites configurados.
6. Ejecuta el executor inyectado.
7. Si el executor falla, no registra el turno ni sus estadísticas.
8. Si finaliza correctamente, agrega el mensaje de usuario y la respuesta assistant al historial.
9. Acumula requests físicos, tokens y tools del resultado.
10. Libera el estado de envío y devuelve el `LlmResponse`.
11. `clear()` reinicia historial y estadísticas, pero rechaza la operación mientras exista un envío pendiente.

## Plan de implementación

1. Crear los contratos, códigos de error y barrel de `src/application/services/conversation/` sin modificar los contratos LLM existentes.
2. Implementar la validación de configuración y prompts con errores `AppError` seguros.
3. Implementar `ConversationService.send()` con control de concurrencia, construcción de requests e historial sin duplicar la pregunta actual.
4. Implementar acumulación de estadísticas, estimación de contexto y `clear()`.
5. Añadir pruebas unitarias para éxito, historial, configuración, errores, tools, concurrencia, limpieza y fallos del executor.
6. Exportar el servicio desde los barrels de servicios y aplicación sin introducir ciclos.
7. Actualizar `src/application/services/README.md`, `src/application/README.md` si existe, `README.md`, `AGENTS.md` y `ARCHITECTURE.md` con el contrato, decisiones y límites del módulo.
8. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [x] Existe `ConversationService` bajo `src/application/services/conversation/`.
- [x] El servicio recibe un executor neutral por constructor.
- [x] La configuración de system prompt y límites no puede mutarse después de construirlo.
- [x] Un prompt vacío produce `CONVERSATION_EMPTY_PROMPT` sin invocar el executor.
- [x] Un límite no entero o no positivo produce `CONVERSATION_INVALID_CONFIGURATION`.
- [x] Tools sin executor, o executor sin tools, producen `CONVERSATION_INVALID_TOOL_CONFIGURATION`.
- [x] Un segundo `send()` concurrente produce `CONVERSATION_SEND_IN_PROGRESS`.
- [x] `clear()` durante un envío produce `CONVERSATION_SEND_IN_PROGRESS`.
- [x] La pregunta actual aparece solo en `prompt` y no se duplica en `history`.
- [x] El historial solo contiene turnos que finalizaron correctamente.
- [x] Un fallo del executor no modifica historial ni estadísticas.
- [x] `onChunk` se propaga al request del executor cuando se proporciona.
- [x] El resultado del executor se devuelve sin alterar sus métricas normalizadas.
- [x] Las estadísticas acumulan turnos, requests físicos y tokens.
- [x] Las estadísticas registran tools usados y llamadas del último turno.
- [x] La estimación de contexto incluye system prompt e historial y usa `Math.ceil(caracteres / 4)`.
- [x] `clear()` reinicia historial, estadísticas y tools del último turno.
- [x] No se duplican los contratos existentes de `src/application/ports/llm/`.
- [x] No se agregan persistencia, SDKs, variables de entorno ni dependencias.
- [x] Las pruebas no requieren red, credenciales ni proveedores activos.
- [x] Se actualizan README locales, `README.md`, `AGENTS.md` y `ARCHITECTURE.md`.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.

## Decisiones tomadas y descartadas

- **Sí:** crear `ConversationService` como servicio reutilizable de aplicación.
- **No:** ubicarlo en dominio, porque coordina un puerto de ejecución LLM.
- **Sí:** reutilizar los contratos neutrales existentes.
- **No:** copiar `src/types/agent` de la referencia.
- **Sí:** inyectar un executor neutral.
- **No:** acoplar el servicio a `LlmClient`, SDKs o `readline`.
- **Sí:** mantener historial y métricas en memoria.
- **No:** persistir conversaciones en esta spec.
- **Sí:** confirmar únicamente turnos exitosos.
- **No:** conservar preguntas sin respuesta tras un fallo.
- **Sí:** conservar solo usuario y respuesta assistant en el historial público.
- **No:** ampliar `LlmResponse` para exponer trazas internas de tools.
- **Sí:** configurar system prompt y límites en la instancia.
- **No:** permitir cambiar configuración global en cada turno.
- **Sí:** rechazar concurrencia y `clear()` durante un envío.
- **No:** encolar silenciosamente operaciones concurrentes.

## Riesgos

| Riesgo                                      | Mitigación                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| El historial crece sin límite.              | Dejar el recorte fuera de esta spec y exponer la estimación de contexto.    |
| Un executor reutilizado mezcla proveedores. | El consumidor crea una instancia por conversación y el executor queda fijo. |
| Se duplican tipos neutrales.                | Reutilizar exclusivamente `src/application/ports/llm/`.                     |
| Una respuesta fallida deja estado parcial.  | Confirmar historial y métricas solo después de completar el executor.       |
| Se exponen errores internos.                | Usar códigos `AppError` estables y mensajes seguros.                        |

## Lo que **no** está incluido en este spec

- Chat interactivo.
- Agentic Loop.
- Custom tools concretas.
- Persistencia o recuperación de conversaciones.
- Recorte automático del contexto.
- Cambio de modelo durante una conversación.
- Cambios a SDKs, adaptadores o contratos LLM.
- Cambios funcionales en opciones del menú.

---
