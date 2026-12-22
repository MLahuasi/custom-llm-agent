# 🚦 Executor neutral de tools

## 🎯 Objetivo

Usa este módulo para registrar bindings neutrales y despachar llamadas sin
dependencia de nombres o categorías de negocio.

## 📝 Descripción

`CustomToolRegistryService` valida y expone bindings; `RegistryToolExecutor`
implementa el dispatch neutral y `createToolBinding()` adapta una definición a
una acción inyectada.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Bindings["Bindings registrados"] --> Registry["Registro neutral"]
    Registry --> Executor["RegistryToolExecutor"]
    Executor --> Policy["executeToolCalls()"]
```

## ⚙️ Decisiones técnicas

- Delegar ejecución multi-call en `executeToolCalls()`.
- No añadir switches sobre nombres o categorías de tools.
- Devolver errores serializables y seguros para el modelo.
- Mantener la composición de catálogos concretos en infraestructura.

## 🧭 Navegación

- [← Tools de aplicación](../README.md)
- [↑ README principal](../../../../../README.md)
