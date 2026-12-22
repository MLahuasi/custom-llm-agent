# 🛡️ Guardrails

## 🎯 Objetivo

Usa `GuardrailsService` como protección heurística básica antes de procesar
prompts de usuario.

## 📝 Descripción

El servicio valida longitud, patrones y límites de solicitudes; devuelve una
decisión y una vista segura. Los casos de uso reciben el servicio por inyección.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Prompt["Prompt"] --> Guardrails["GuardrailsService"]
    Guardrails --> Accepted["Entrada aceptada y sanitizada"]
    Guardrails --> Rejected["Rechazo seguro"]
```

## ⚙️ Decisiones técnicas

- Validar antes de crear el cliente o continuar el flujo LLM.
- Mantener Guardrails separado del limiter de consumo LLM.
- No presentar el prompt completo, credenciales ni patrones internos.
- No lo tratar como sustituto de autenticación, autorización o moderación
  especializada.

## 🧭 Navegación

- [← Seguridad](../README.md)
- [↑ README principal](../../../../../README.md)
