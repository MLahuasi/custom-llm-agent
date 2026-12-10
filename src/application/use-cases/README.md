# Casos de uso

Esta capa orquesta las acciones que la aplicación puede ejecutar.

Cada ejemplo de agente LLM, RAG, Function Calling o Tools deberá implementarse como un caso de uso independiente.

## Responsabilidades

- Coordinar reglas de dominio y puertos de entrada/salida.
- Validar la intención y los datos necesarios para ejecutar una operación.
- Devolver resultados definidos por la aplicación.
- Convertir errores técnicos en errores útiles para el flujo de aplicación.

## Simple Call

`SimpleCallUseCase` coordina una selección de modelo, una pregunta de usuario,
Guardrails y una llamada neutral mediante `LlmClientFactory`. Devuelve estados
tipados `completed`, `rejected` o `cancelled`; no recibe un `LlmClient` ya creado
ni contiene lógica específica de consola.

## System Prompt

`SystemPromptUseCase` coordina la selección de proveedor y modelo, valida el prompt
fijo que contiene el código problemático mediante Guardrails y ejecuta una única
llamada con `CODE_REVIEWER_PROMPT` en `LlmRequest.systemPrompt`. Devuelve estados
tipados `completed`, `rejected` o `cancelled`; no configura prompts predeterminados
en `LlmClientFactory` ni contiene lógica específica de consola.

## Reglas

- No importa SDKs concretos de proveedores.
- Depende de abstracciones declaradas en `application/ports`.
- No contiene lógica específica de la consola.
