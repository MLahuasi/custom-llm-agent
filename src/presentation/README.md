# 🖥️ Presentación

## 🎯 Objetivo

Consulta esta guía para ubicar las interfaces que permiten interactuar con los
casos de uso.

## 📝 Descripción

La presentación contiene la interfaz CLI. Sus adaptadores traducen entradas y
resultados entre la consola y los puertos de aplicación; no implementan reglas de
negocio ni acceden directamente a SDK o bases de datos.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    User["Persona usuaria"]
    CLI["cli/<br/>menú, items y utilidades"]
    Ports["Puertos de aplicación"]
    UseCases["Casos de uso"]

    User --> CLI
    CLI --> Ports
    Ports --> UseCases
```

## ⚙️ Decisiones técnicas

- Mantener una sola sesión de readline compartida durante el menú.
- Agrupa cada opción, sus adaptadores CLI y su presentación en el módulo del item.
- Delegar la lógica funcional en casos de uso.
- Presenta errores mediante resúmenes seguros y aplicar colores solo en terminal.

## 📚 Secciones

- [CLI](cli/README.md)

## 🧭 Navegación

- [← Código fuente](../README.md)
- [↑ README principal](../../README.md)
- Anterior: [Infraestructura](../infrastructure/README.md)
- Siguiente: [Scripts](../scripts/README.md)
