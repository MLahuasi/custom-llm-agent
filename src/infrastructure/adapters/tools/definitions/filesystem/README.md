# 📐 Definiciones filesystem

## 🎯 Objetivo

Consulta las definiciones y bindings que exponen las cuatro acciones filesystem
read-only como tools LLM.

## 📝 Descripción

`definitions.ts` describe `list_files`, `find_file`, `read_file` y
`search_file_content`; los bindings validan los argumentos y delegan en acciones
inyectadas.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Model["Llamada del modelo"] --> Binding["Binding filesystem"]
    Binding --> Action["Acción filesystem"]
    Action --> Result["Resultado serializable"]
```

## ⚙️ Decisiones técnicas

- Mantener los esquemas neutrales respecto a proveedores.
- No importar implementaciones concretas de acciones dentro de las definiciones.
- Conservar límites y errores seguros en la frontera.

## 🧭 Navegación

- [← Definiciones de tools](../README.md)
- [↑ README principal](../../../../../../README.md)
- Siguiente: [Composición de catálogos](../../executor/README.md)
