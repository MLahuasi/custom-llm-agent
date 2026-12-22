# 🧩 Aplicación

## 🎯 Objetivo

Consulta esta guía para encontrar los flujos de aplicación, sus contratos y las
políticas reutilizables que los coordinan.

## 📝 Descripción

La capa de aplicación orquesta casos de uso mediante puertos neutrales. Sus
servicios reutilizables implementan políticas de conversaciones, ejecución LLM,
seguridad, RAG y tools sin importar SDK de proveedores.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Ports["ports/<br/>contratos de entrada y salida"]
    Cases["use-cases/<br/>flujos de aplicación"]
    Services["services/<br/>políticas reutilizables"]

    Cases --> Ports
    Cases --> Services
```

## ⚙️ Decisiones técnicas

- Inyectar puertos y servicios; no construir dependencias de infraestructura
  dentro de un caso de uso.
- Mantener contratos neutrales respecto a proveedores, CLI y persistencia.
- Representar los nuevos ejemplos de agentes, RAG y tools como casos de uso.
- Consultar las guías de cada módulo para sus límites y reglas específicas.

## 📚 Secciones

- [Puertos](ports/README.md)
- [Servicios](services/README.md)
- [Casos de uso](use-cases/README.md)

## 🧭 Navegación

- [← Código fuente](../README.md)
- [↑ README principal](../../README.md)
- Siguiente: [Infraestructura](../infrastructure/README.md)
