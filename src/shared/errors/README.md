# 🚨 Errores centralizados

## 🎯 Objetivo

Usa este módulo como única ubicación de producción para crear, normalizar y
presentar errores de aplicación de forma segura.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Failure["Fallo interno o externo"] --> Factory["Factory por responsabilidad"]
    Factory --> AppError["AppError con código estable"]
    AppError --> Summary["Resumen seguro"]
    AppError --> Handler["handleError()"]
```

Este módulo es la única ubicación de producción para definir y construir errores
de aplicación, mantener códigos estables, normalizar fallos externos y producir
resúmenes públicos seguros. Se exporta explícitamente desde
[`../index.ts`](../index.ts).

## Familias

| Archivo | Responsabilidad |
| --- | --- |
| `app-error.ts` | Tipo común `AppError`, código, causa y contexto opcionales. |
| `cli-errors.ts` | Selección LLM, entrada de consola y mensajes de recuperación/importación. |
| `conversation-errors.ts` | Validación y concurrencia de conversaciones. |
| `dev-assistant-errors.ts` | Validación y persistencia local de issues de Dev Assistant. |
| `csv-errors.ts` | Lectura, parsing y validación del CSV del catálogo. |
| `custom-tool-errors.ts` | Configuración y resultados seguros de custom tools. |
| `environment-errors.ts` | Variables de entorno obligatorias ausentes. |
| `file-errors.ts` | Lectura del archivo fijo y configuración de Read File. |
| `guardrail-errors.ts` | Configuración y rechazos de Guardrails. |
| `llm-errors.ts` | Ejecución LLM, proveedores, streaming, límites y embeddings. |
| `sqlite-errors.ts` | Validación de snapshots y persistencia SQLite del catálogo. |
| `error-handler.ts` | Registro centralizado de errores interceptados. |
| `safe-error-summary.ts` | Mensajes públicos por código y fallbacks seguros. |
| `index.ts` | Superficie pública con exports nombrados explícitos. |

Cada familia mantiene sus códigos y funciones específicas. Los consumidores
obtienen los símbolos públicos a través del barrel apropiado; no deben construir
`AppError`, introducir códigos locales ni duplicar mensajes de fallo en otras
capas.

## Normalización y presentación

- Los mensajes destinados a usuarios están centralizados y en español.
- `createProviderError` clasifica errores del proveedor por estado HTTP, conserva
  el proveedor y operación como metadatos internos, y elimina patrones comunes
  de credenciales del mensaje del proveedor.
- `getSafeErrorSummary` resuelve únicamente códigos registrados. Para códigos
  desconocidos y errores no normalizados usa textos genéricos, sin exponer el
  mensaje, contexto, ruta o payload original.
- Los resultados tipados y el JSON de tools conservan sus contratos; sus códigos
  provienen de estas familias.

## Registro y capturas operativas

`handleError` no relanza la excepción ni termina el proceso. No registra nada
salvo que `APP_ENV=dev`; en ese modo añade el error original o la causa de un
`AppError` para diagnóstico. Los errores normalizados de proveedor conservan la
excepción original como `cause`. La interfaz de usuario continúa mostrando
únicamente mensajes seguros; el diagnóstico completo se escribe en la consola
del proceso solo en desarrollo.

Las capturas `try/catch` permanecen cerca de la operación cuando se necesitan
para limpiar recursos, recuperar el menú, revertir transacciones o preservar
salida parcial de streaming. La política y la creación del error se delegan a
este módulo; la ubicación de la captura no cambia los contratos del flujo.

## Pruebas

Las pruebas de `tests/shared/errors/` cubren las familias, el barrel y las reglas
arquitectónicas. Las pruebas de regresión en `tests/shared/utils/` verifican el
registro y los resúmenes seguros. Las comprobaciones de arquitectura rechazan
construcción explícita de errores de producción fuera de este módulo y el regreso
de la ruta legacy `src/shared/utils/errors/`.

## 🧭 Navegación

- [← Shared](../README.md)
- [↑ README principal](../../../README.md)
- Siguiente: [Utilidades compartidas](../utils/README.md)
