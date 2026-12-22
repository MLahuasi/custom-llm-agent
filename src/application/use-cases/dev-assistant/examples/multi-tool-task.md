# Ejemplo: tarea multi-tool

<a id="caso-tarea-multi-tool"></a>

[← Anterior: búsqueda en documentación](documentation-search.md#caso-busqueda-documentacion) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: registro de issues →](issue-recording.md#caso-registro-issues)

Transcript de una revisión del flujo de ingesta RAG con Anthropic
`claude-haiku-5-5`. El modelo produjo mensajes de progreso, pero **no llegó a
completar el resumen pedido**.

> **Transcripción histórica:** se conserva la salida de esa ejecución; no representa
> una ejecución actual ni garantiza los mismos textos o métricas.

## Cómo funciona

Coordina varias de las seis tools disponibles cuando la solicitud necesita
investigar en más de una fuente: archivos de `src/`, documentación indexada y,
si la petición lo justifica, una propuesta de issue que igualmente requiere
confirmación explícita. El agente debe reunir evidencia antes de resumir; más
tools y contenido de archivos pueden elevar notablemente el consumo.

## Flujo de comunicación

```mermaid
flowchart TD
    A[Elegir Tarea multi-tool] --> B[Seleccionar modelo de chat]
    B --> C[Escribir tarea y alcance]
    C --> D[Validar entrada con Guardrails]
    D -->|Rechazada| E[Mostrar rechazo y volver al submenú]
    D -->|Aceptada| F[Coordinar tools pertinentes]
    F --> G[Consultar código y documentación]
    G --> H{¿Evidencia suficiente?}
    H -->|No| I[Comunicar limitación]
    H -->|Sí| J[Resumir hallazgos y fuentes]
    I --> K[Mostrar tools y métricas]
    J --> K
    K --> L[Volver al submenú]
```

## Transcript

```text
yo: Revisa el flujo de ingesta RAG en el código y la documentación. Señala un posible problema solo si encuentras evidencia. Resume en 3 puntos.
agente: Voy a revisar el código bajo src/ y la documentación indexada en paralelo.La búsqueda muestra que el flujo de ingesta está en `application/use-cases/ingest-rag/`. Leo los archivos clave en paralelo.El caso de uso, el chunker y el script CLI son coherentes con su README. Falta revisar el lector del corpus y la persistencia atómica.
Herramientas utilizadas: list_files, search_docs, search_file_content, read_file

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 5
   • Tokens entrada: 115026
   • Tokens salida: 2558
   • Contexto estimado: 303 tokens
   • Tools último turno: 11
   • Nombres de tools: list_files, search_docs, search_file_content, read_file

--------------------------------------------------
🧾 Tokens Entrada: 115026
🧾 Tokens Salida: 2558
🏢 Proveedor: anthropic
🤖 Modelo: claude-haiku-5-5
📡 Requests físicos: 5
--------------------------------------------------
```

Esta ejecución consumió 115.026 tokens de entrada y realizó 11 invocaciones de
tools. Para reducir recursos, acota la consulta a uno o dos archivos y una sola
fuente documental; pedir una respuesta de tres puntos no limita el contexto leído.

[← Anterior: búsqueda en documentación](documentation-search.md#caso-busqueda-documentacion) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: registro de issues →](issue-recording.md#caso-registro-issues)
