# 🔌 Infraestructura

## 🎯 Objetivo

Usa esta guía para localizar los adaptadores que conectan la aplicación con
proveedores, archivos y persistencia.

## 📝 Descripción

La capa de infraestructura implementa puertos definidos por la aplicación.
Contiene adaptadores LLM, almacenamiento SQLite, lectura de corpus y archivos, y
tools que el menú compone explícitamente.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Ports["Puertos de aplicación"]
    Adapters["adapters/<br/>implementaciones externas"]
    Providers["Proveedores, archivos<br/>y almacenamiento"]

    Adapters --> Ports
    Adapters --> Providers
```

## ⚙️ Decisiones técnicas

- Mantener los SDK y detalles de persistencia dentro de adaptadores.
- Implementar contratos de aplicación sin filtrar tipos del proveedor hacia
  dominio o casos de uso.
- Cerrar explícitamente los recursos persistentes.
- Exponer tools al modelo solo mediante catálogos compuestos para el caso de uso
  correspondiente.

## 📚 Secciones

- [Adaptadores](adapters/README.md)

## 🧭 Navegación

- [← Código fuente](../README.md)
- [↑ README principal](../../README.md)
- Anterior: [Aplicación](../application/README.md)
- Siguiente: [Presentación](../presentation/README.md)
