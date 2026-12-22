# ⚙️ Configuración compartida

## 🎯 Objetivo

Usa este módulo para cargar y validar la configuración de la aplicación desde un
punto central.

## 📝 Descripción

`environment.ts` carga `.env` desde la raíz estable y expone grupos de
configuración tipados. Las credenciales y los ajustes de cada proveedor o función
se validan al utilizar el flujo que los necesita.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Entry["Punto de entrada"] --> Load["loadEnvironment()"]
    Load --> Config["envs.*"]
    Config --> Consumers["Casos de uso y adaptadores"]
```

## ⚙️ Decisiones técnicas

- Leer el entorno de producción mediante `src/shared/config/environment.ts`.
- No incluir secretos en mensajes, logs, pruebas ni documentación.
- Mantener la validación de configuración diferida cuando una función no sea
  necesaria para otros casos de uso.

## 🧭 Navegación

- [← Shared](../README.md)
- [↑ README principal](../../../README.md)
- Siguiente: [Errores centralizados](../errors/README.md)
