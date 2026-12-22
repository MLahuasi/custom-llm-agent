# 🛡️ Seguridad de entrada y Guardrails

## 🎯 Objetivo

Consulta esta guía para aplicar la protección heurística de prompts antes de
procesarlos con un LLM.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["Caso de uso"] --> Guardrails["GuardrailsService inyectado"]
    Guardrails --> Validation["Validación y sanitización"]
    Validation --> Presenter["Presentador CLI seguro"]
```

Este módulo contiene la capa básica de protección de entrada de la aplicación.
Sus reglas son reutilizables por todos los casos de uso que reciban prompts y
deben ejecutarse antes de procesar una entrada con un LLM.

## Documentación relacionada

- [Arquitectura del repositorio](../../../../ARCHITECTURE.md)
- [Guía para agentes](../../../../AGENTS.md)
- [Servicios de aplicación](../README.md)
- [Errores centralizados](../../../shared/errors/README.md)

## Responsabilidades

- Sanitizar texto de entrada sin reemplazar el contenido legible original.
- Detectar heurísticamente patrones de prompt injection en español, inglés,
  portugués, francés, alemán e italiano.
- El patrón español de asignación de rol requiere una formulación de rol/instrucción
  (por ejemplo, “actúa como si fueras otro asistente”); no bloquea usos descriptivos
  como “actúa como una inversión”, que pueden aparecer en respuestas ordinarias.
- Aplicar el rate limit propio de entradas seguras de Guardrails.
- Devolver códigos y patrones estables para que los casos de uso no analicen
  mensajes libres.
- Obtener códigos de rechazo y errores de configuración desde
  `src/shared/errors/guardrail-errors.ts`; los rechazos tipados siguen siendo
  resultados y no se convierten en excepciones.
- Formatear resultados de forma segura mediante `writeGuardrailResult` y
  `preview`.

## Composición e inyección

La implementación vive en `guardrails/` y se expone mediante el barrel
`security/index.ts`. `GuardrailsService` no crea casos de uso ni escribe en la
consola. Cada caso de uso que valide prompts debe recibir una instancia de
`GuardrailsService` por constructor y usar `validatePrompt` para delegar la
validación.

`GuardrailsUseCase` recibe el servicio compuesto para las validaciones manuales.
Sus ejemplos crean servicios aislados, de modo que las demostraciones no
consumen el rate limit de futuras validaciones.

## Limitaciones y configuración

Guardrails es una protección básica y heurística, no una garantía de seguridad
completa. No sustituye autenticación, autorización, moderación especializada,
detección de secretos ni políticas de seguridad de cada caso de uso. No añade
dependencias externas, persistencia ni servicios de moderación.

- `GUARDRAIL_MAX_INPUT_LENGTH`: máximo de caracteres, por defecto `8000`.
- Read File recibe un máximo de prompt propio de `16000` caracteres por inyección
  y lo pasa a la validación por llamada. No modifica `GUARDRAIL_MAX_INPUT_LENGTH`
  ni los límites de sanitización predeterminados de los demás casos de uso.
- `GUARDRAIL_MAX_REQUESTS`: entradas seguras por ventana, por defecto `20`.
- `GUARDRAIL_WINDOW_MS`: duración de la ventana en milisegundos, por defecto
  `600000`.

Estas políticas son independientes del limiter de consumo LLM
(`LLM_MAX_REQUESTS` y `LLM_USAGE_WINDOW_MS`).

## 🧭 Navegación

- [← Servicios de aplicación](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Servicio Guardrails](guardrails/README.md)
