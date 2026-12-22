# Ejemplo: exploración de código

<a id="caso-exploracion-codigo"></a>

[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: búsqueda en documentación →](documentation-search.md#caso-busqueda-documentacion)

Transcript de una exploración de código usando Gemini
`gemini-3.1-flash-lite`. La pregunta busca dónde se valida
`GUARDRAIL_MAX_INPUT_LENGTH`; las respuestas y métricas pueden variar entre modelos.

> **Transcripción histórica:** se conserva la salida de esa ejecución; no representa
> una ejecución actual ni garantiza los mismos textos o métricas.

## Cómo funciona

Explora el código de la aplicación usando únicamente tools de filesystem de solo
lectura (`list_files`, `find_file`, `read_file` y `search_file_content`), limitadas
a `src/`. Busca evidencia concreta en los archivos y responde con referencias a las
rutas consultadas; no modifica código ni ejecuta comandos.

## Flujo de comunicación

```mermaid
flowchart TD
    A[Elegir Exploración de código] --> B[Seleccionar modelo de chat]
    B --> C[Escribir pregunta]
    C --> D[Validar entrada con Guardrails]
    D -->|Rechazada| E[Mostrar rechazo y volver al submenú]
    D -->|Aceptada| F[Leer archivos bajo src/]
    F --> G[Transmitir respuesta con evidencia]
    G --> H[Mostrar tools, estadísticas y métricas]
    H --> I[Volver al submenú]
```

Las rutas de filesystem se expresan relativas a `src/`; por ejemplo,
`shared/config/environment.ts`.

## Transcript
```text
yo: Busca GUARDRAIL_MAX_INPUT_LENGTH en shared/config/environment.ts. Indica cómo se valida, en 3 puntos.
there are non-text parts functionCall in the response, returning concatenation of all text parts. Please refer to the non text parts for a full response from model.
there are non-text parts functionCall in the response, returning concatenation of all text parts. Please refer to the non text parts for a full response from model.
there are non-text parts functionCall in the response, returning concatenation of all text parts. Please refer to the non text parts for a full response from model.
agente: En el archivo `shared/config/environment.ts`, la variable `GUARDRAIL_MAX_INPUT_LENGTH` se valida mediante la función `readNumber` dentro de `createEnvironmentConfig`. Aquí tienes los 3 puntos clave de su validación:

1.  **Uso de un valor por defecto:** Si la variable de entorno no está definida, se utiliza el valor `DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH`, que es `8_000`.
2.  **Validación de tipo y valor:** La función verifica que el valor proporcionado sea un número entero (`Number.isInteger(value)`) y que sea mayor o igual a 1 (`value >= 1`).
3.  **Manejo de errores:** Si la validación falla (es decir, el valor no cumple con ser un entero positivo), se lanza una excepción utilizando `invalidGuardrailConfigurationError("GUARDRAIL_MAX_INPUT_LENGTH")`.
Herramientas utilizadas: read_file

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 2
   • Tokens entrada: 5485
   • Tokens salida: 226
   • Contexto estimado: 416 tokens
   • Tools último turno: 1
   • Nombres de tools: read_file

--------------------------------------------------
🧾 Tokens Entrada: 5485
🧾 Tokens Salida: 226
🏢 Proveedor: gemini
🤖 Modelo: gemini-3.1-flash-lite
📡 Requests físicos: 2
--------------------------------------------------
```

[↑ Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: búsqueda en documentación →](documentation-search.md#caso-busqueda-documentacion)
