# 🧩 Composición de catálogos de tools

## 🎯 Objetivo

Consulta este módulo para conocer qué tools se componen para cada caso de uso.

## 📝 Descripción

Los compositores crean registros explícitos con acciones y definiciones de
infraestructura. El catálogo filesystem contiene cuatro herramientas read-only;
el catálogo de Dev Assistant contiene esas cuatro más `search_docs` y
`create_issue`.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    FS["createFileSystemToolRegistry()"] --> Four["4 tools filesystem"]
    DA["createDevAssistantToolRegistry()"] --> Six["4 filesystem + 2 Dev Assistant"]
```

## ⚙️ Decisiones técnicas

- Mantener las factories de catálogo como módulos hermanos.
- Componer cada catálogo explícitamente; no añadir descubrimiento automático.
- Inyectar el registro apropiado al caso de uso consumidor.

## 🧭 Navegación

- [← Tools](../README.md)
- [↑ README principal](../../../../../README.md)
- Anterior: [Definiciones de tools](../definitions/README.md)
