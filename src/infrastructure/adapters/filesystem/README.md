# 📁 Contención de filesystem

## 🎯 Objetivo

Usa este módulo para reutilizar comprobaciones internas de pertenencia a una raíz
de archivos sin exponerlas como tools del modelo.

## 📝 Descripción

`path-containment.ts` ofrece la política neutral de contención que pueden
reutilizar adaptadores de filesystem. Las acciones LLM y sus límites se
documentan por separado en `tools/actions/filesystem/`.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Action["Acción filesystem"] --> Check["Comprobación de contención"]
    Check --> Root["Raíz permitida"]
    Check --> Result["Acepta o rechaza la ruta"]
```

## ⚙️ Decisiones técnicas

- Tratar esta función como capacidad interna; no registrar automáticamente la función
  ante un LLM.
- Canonicalizar y verificar rutas en el adaptador que realiza el acceso.
- Mantener la capa de aplicación libre de dependencias de filesystem.

## 🧭 Navegación

- [← Adaptadores](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Lectura del corpus RAG](../rag/README.md)
