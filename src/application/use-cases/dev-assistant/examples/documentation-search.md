# Ejemplo: búsqueda en documentación

<a id="caso-busqueda-documentacion"></a>

[← Anterior: exploración de código](code-exploration.md#caso-exploracion-codigo) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: tarea multi-tool →](multi-tool-task.md#caso-tarea-multi-tool)

Transcript de una consulta sobre `RAG_TOP_K` con Groq
`openai/gpt-oss-safeguard-20b`. Las respuestas y métricas pueden variar.

> **Transcripción histórica:** se conserva la salida de esa ejecución; no representa
> una ejecución actual ni garantiza los mismos textos o métricas.

## Cómo funciona

Consulta la documentación indexada mediante `search_docs`, que busca fragmentos en
el índice RAG compartido y devuelve sus fuentes. El modelo redacta una respuesta
basada en esos resultados; `top_k` limita cuántos fragmentos se recuperan. No es una
búsqueda arbitraria en el filesystem.

## Flujo de comunicación

```mermaid
flowchart TD
    A[Elegir Búsqueda en documentación] --> B[Seleccionar modelo de chat]
    B --> C[Escribir consulta y top_k]
    C --> D[Validar consulta con Guardrails]
    D -->|Rechazada| E[Mostrar rechazo y volver al submenú]
    D -->|Aceptada| F[search_docs consulta el índice RAG]
    F --> G[Generar embedding y recuperar fragmentos]
    G --> H[Transmitir respuesta con fuente]
    H --> I[Mostrar tools, estadísticas y métricas]
    I --> J[Volver al submenú]
```

## Transcript

````text
yo: Busca RAG_TOP_K en la documentación. Devuelve su valor predeterminado y la fuente. Usa top_k=1.
agente: **Valor predeterminado de `RAG_TOP_K`**

- **Valor**: `5`  
- **Fuente**: `shared/config/environment.ts`

> ```
> export const DEFAULT_RAG_TOP_K = 5;
> ```

Esta constante define el número máximo de fragmentos que se recuperan cuando se realiza una búsqueda de RAG (Retrieval-Augmented Generation). La documentación del caso de uso también confirma que el valor predeterminado es 5 (ver la tabla en `application/use-cases/agentic-loop-rag/README.md`).
Herramientas utilizadas: search_docs, search_file_content

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 3
   • Tokens entrada: 3058
   • Tokens salida: 314
   • Contexto estimado: 277 tokens
   • Tools último turno: 2
   • Nombres de tools: search_docs, search_file_content

--------------------------------------------------
🧾 Tokens Entrada: 3058
🧾 Tokens Salida: 314
🏢 Proveedor: groq
🤖 Modelo: openai/gpt-oss-safeguard-20b
📡 Requests físicos: 3
--------------------------------------------------
````

`top_k=1` reduce fragmentos recuperados, pero no garantiza una solicitud pequeña:
también cuentan instrucciones y contexto enviados al modelo.

[← Anterior: exploración de código](code-exploration.md#caso-exploracion-codigo) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: tarea multi-tool →](multi-tool-task.md#caso-tarea-multi-tool)
