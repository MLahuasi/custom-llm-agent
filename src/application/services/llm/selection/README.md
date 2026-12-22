# 🎛️ Selección de modelos LLM

## 🎯 Objetivo

Consulta este módulo para entender cómo se obtienen modelos de chat disponibles
sin construir clientes.

## 📝 Descripción

`LlmSelectorService` consulta el catálogo, filtra modelos activos y considera la
configuración disponible de cada proveedor. Devuelve selecciones neutrales.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Selector["LlmSelectorService"] --> Catalog["LlmCatalogReader"]
    Selector --> Config["Configuración diferida"]
    Selector --> Choice["Selección neutral"]
```

## ⚙️ Decisiones técnicas

- No importar SDKs ni construir clientes desde el selector.
- Validar credenciales solo en el flujo que requiere el proveedor.
- Mantener separada la composición en `LlmClientFactory`.

## 🧭 Navegación

- [← Servicios LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Uso y límites LLM](../usage/README.md)
