# 🧩 Shared

## 🎯 Objetivo

Consulta esta capa para identificar configuración, errores y utilidades
transversales reutilizadas por el resto de la aplicación.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Config["config/"] --> Consumers["Capas consumidoras"]
    Errors["errors/"] --> Consumers
    Utils["utils/"] --> Consumers
```

Esta capa contiene utilidades transversales que pueden ser utilizadas por las demás capas sin introducir dependencias hacia un proveedor concreto.

## Responsabilidades

- Proveer utilidades comunes y contratos técnicos reutilizables.
- Centralizar configuración transversal, errores y logging inicial.
- Leer y validar variables de entorno únicamente mediante
  [`config/environment.ts`](config/environment.ts), agrupadas en la API diferida
  `envs`; las entradas cargan `.env` explícitamente desde la raíz estable.
- Centralizar errores de aplicación mediante `errors/`, sin depender de capas
  superiores ni de SDKs.
- Mantener componentes pequeños y sin lógica de negocio.

## Reglas

- No depende de casos de uso concretos.
- No debe convertirse en un contenedor de lógica de negocio.
- Las utilidades deben tener pruebas aisladas cuando su comportamiento sea verificable.
- Los errores, códigos, factories, normalización y resúmenes seguros se mantienen
  en [`errors/README.md`](errors/README.md); no se definen errores de producción
  fuera de ese módulo.

## 📚 Módulos

- [Configuración](config/README.md): carga y validación centralizada del entorno.
- [Errores](errors/README.md): tipos, códigos, normalización y resúmenes seguros.
- [Utilidades](utils/README.md): helpers técnicos neutrales.

## 🧭 Navegación

- [← Código fuente](../README.md)
- [↑ README principal](../../README.md)
- Siguiente: [Configuración](config/README.md)
