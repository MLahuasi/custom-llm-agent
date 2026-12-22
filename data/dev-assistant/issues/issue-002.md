# Validar GUARDRAIL_MAX_INPUT_LENGTH como entero seguro

**Priority:** low
**Labels:** None

`shared/config/environment.ts` convierte el valor con `Number(raw)` y lo acepta con `Number.isInteger(value) && value >= 1` (líneas 153–158 y 215–218). Así, `9007199254740993` pasa la validación aunque JavaScript lo redondea a `9007199254740992`; la configuración queda aceptada con un límite distinto al solicitado. Validarlo con `Number.isSafeInteger` evitaría aceptar valores imprecisos.
