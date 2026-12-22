# 🧰 Utilidades compartidas

## 🎯 Objetivo

Consulta este módulo para encontrar helpers técnicos neutrales usados por más de
una capa.

## 📝 Descripción

`utils/` contiene funciones pequeñas y contratos técnicos compartidos, como la
comprobación de registros, identificadores de proveedores y el contrato del
índice RAG. No debe convertirse en una ubicación de lógica de negocio.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Shared["Utilidades compartidas"] --> Application["Aplicación"]
    Shared --> Infrastructure["Infraestructura"]
    Shared --> Presentation["Presentación"]
```

## ⚙️ Decisiones técnicas

- Mantener cada helper independiente de proveedores y casos de uso concretos.
- Conservar la superficie pública mediante el barrel explícito del módulo.
- Ubica la creación y normalización de errores en `errors/`, no aquí.

## 🧭 Navegación

- [← Shared](../README.md)
- [↑ README principal](../../../README.md)
- Anterior: [Configuración](../config/README.md)
