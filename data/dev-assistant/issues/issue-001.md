# Validar GUARDRAIL_MAX_INPUT_LENGTH como entero seguro

**Priority:** medium
**Labels:** None

`shared/config/environment.ts` valida `GUARDRAIL_MAX_INPUT_LENGTH` con `Number.isInteger(value) && value >= 1`, que acepta enteros fuera del rango seguro de JavaScript (por ejemplo, `9007199254740992`). Esos valores pasan la configuración y, al usarse en `slice`, pueden dejar el límite de longitud efectivamente desactivado. Validarlo con `Number.isSafeInteger` evitaría aceptar límites imprecisos o inoperantes.
