# 📊 Uso y límites LLM

## 🎯 Objetivo

Usa estos servicios para limitar llamadas en memoria y registrar su consumo
normalizado.

## 📝 Descripción

`LlmUsageLimiterService` controla requests durante una ventana; el tracker
acumula requests, tokens y costos con precios congelados al registrar cada uso.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Adapter["Adaptador LLM"] --> Limiter["Limiter en memoria"]
    Adapter --> Tracker["Tracker de uso"]
    Tracker --> Catalog["Catálogo de precios"]
```

## ⚙️ Decisiones técnicas

- Mantener limiter y tracker como políticas separadas de Guardrails.
- Comparte las instancias mediante composición explícita.
- Representar el costo desconocido con `null`, nunca con cero.
- No persistir el estado de sesión.

## 🧭 Navegación

- [← Servicios LLM](../README.md)
- [↑ README principal](../../../../../README.md)
