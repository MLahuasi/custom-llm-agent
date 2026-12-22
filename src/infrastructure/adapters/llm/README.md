# 🤖 Adaptadores LLM

## 🎯 Objetivo

Usa esta guía para comprender cómo los proveedores implementan el contrato LLM
neutral y qué políticas deben compartir.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Factory["LlmClientFactory"] --> Provider["Adaptador de proveedor"]
    Provider --> Contract["LlmClient neutral"]
    Provider --> Execution["Política de ejecución compartida"]
    Provider --> Usage["Limiter y tracker"]
```

Esta carpeta contiene implementaciones de los puertos LLM definidos en
`src/application/ports/llm/`. Cada proveedor debe permanecer aislado en su propio
módulo y no debe filtrar tipos del SDK hacia la aplicación.

Los errores neutrales y la clasificación de estados de proveedor se centralizan
en `src/shared/errors/llm-errors.ts`; consulta
[`src/shared/errors/README.md`](../../../shared/errors/README.md). Los adaptadores
preservan errores ya normalizados y no exponen payloads ni credenciales.

## Reglas

- Inyectar el cliente del proveedor mediante el constructor.
- Convertir requests, mensajes, tools, respuestas y errores en el contrato neutral.
- Usar `envs.llm.execution` para leer los límites compartidos de iteraciones y
  tools desde `src/shared/config/environment.ts`.
- Usar `maxTokensTools` para separar el límite de una respuesta directa del límite
  de las iteraciones que ejecutan tools.
- Consumir el limiter inmediatamente antes de cada llamada física y registrar una
  métrica agregada por ejecución mediante el tracker opcional.
- Mantener las pruebas sin red ni credenciales reales.
- Añadir un barrel `index.ts` con exports nombrados explícitos.

La política segura y neutral de ejecución de tools está en
`src/application/services/llm/execution/`. Todos los proveedores reutilizan esa
política para validar argumentos, deduplicar llamadas, ocultar errores internos,
ejecutar llamadas independientes en paralelo y conservar el orden de resultados.

Consulta los README locales:

- `anthropic/README.md` para el adaptador Anthropic.
- `gemini/README.md` para el adaptador Gemini.
- `groq/README.md` para el adaptador Groq.
- `ollama/README.md` para el adaptador Ollama.
- `openai/README.md` para el adaptador OpenAI y embeddings.

Cada README de proveedor documenta el flujo de `ask`, streaming, historial,
tools, límites, métricas y errores específicos de su cliente.

## Fábrica y ciclo de vida

`llm-client.factory.ts` implementa el puerto `LlmClientFactory` y es la única
composición de infraestructura que construye los adaptadores de Anthropic, OpenAI,
Gemini, Groq y Ollama. Antes de construir un SDK valida el proveedor y el modelo
activo de tipo `chat` mediante el catálogo, y lee la configuración del proveedor
inmediatamente antes de crear la instancia.

La fábrica recibe opcionalmente `LlmExecutionDependencies` y las propaga a cada
adaptador creado. La composición de la aplicación entrega las instancias
compartidas de limiter y tracker para que todas las llamadas de la sesión respeten
el presupuesto y actualicen las métricas.

Cada llamada a `create(selection)` devuelve una instancia nueva. No existe caché
implícito ni comprobación de salud o conectividad; la llamada real al proveedor
gestiona los errores de red. La aplicación recibe únicamente `LlmClient`, por lo
que un caso de uso puede pedir varios clientes mediante llamadas individuales.

Los códigos `LLM_PROVIDER_NOT_ENABLED`, `LLM_MODEL_NOT_AVAILABLE`,
`LLM_INVALID_MODEL_TYPE` y `LLM_INCOMPLETE_CONFIGURATION` son estables y sus
errores no contienen valores de credenciales.

## 🧭 Navegación

- [← Adaptadores](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Anthropic](anthropic/README.md)
