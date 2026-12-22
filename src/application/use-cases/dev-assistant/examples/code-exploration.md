# Ejemplo: exploración de código

<a id="caso-exploracion-codigo"></a>

[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: búsqueda en documentación →](documentation-search.md#caso-busqueda-documentacion)

Transcripción de la opción **1. Exploración de código**, ejecutada con OpenAI
`gpt-6-luna`. La pregunta pide localizar `colors.ts` y mostrar su contenido.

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

## ▶️ Ejemplo de ejecución
````txt
--------------------------------------------------
╔═══════════════╗
║ Dev Assistant ║
╚═══════════════╝


🧰 Asistente de desarrollo con exploración de código, documentación e issues locales.

Selecciona un proveedor (embedding):

1. openai
0. Cancelar

Opción: 1

Selecciona un modelo (embedding):

1. text-embedding-3-small — entrada: $0.020000/M tokens, salida: $0.000000/M tokens, tool_calling=no
2. text-embedding-3-large — entrada: $0.130000/M tokens, salida: $0.000000/M tokens, tool_calling=no
0. Cancelar

Opción: 1

Dev Assistant
────────────────────────────────────────
1. Exploración de código
2. Búsqueda en documentación
3. Tarea multi-tool
4. Registro de issues
5. Ingestar documentación
6. Volver
Selecciona una opción: 1

╔══════════════════════════╗
║ 1. Exploración de código ║
╚══════════════════════════╝
Explora las fuentes de la aplicación con herramientas de solo lectura.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 5

Selecciona un modelo:

1. gpt-6-luna — entrada: $0.100000/M tokens, salida: $0.500000/M tokens, tool_calling=yes
2. gpt-5.6-luna — entrada: $0.200000/M tokens, salida: $1.200000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1
yo: busca el archivo colors.ts y muestra su codigo
agente: El archivo está en `presentation/cli/utils/colors.ts`:

```ts
/** ANSI color sequences used by the CLI presentation layer. */
export const CLI_COLORS = Object.freeze({
  reset: '\u001B[0m',
  black: '\u001B[30m',
  red: '\u001B[31m',
  green: '\u001B[32m',
  yellow: '\u001B[33m',
  blue: '\u001B[34m',
  purple: '\u001B[35m',
  cyan: '\u001B[36m',
  gray: '\u001B[90m',
  orange: '\u001B[38;5;208m',
});

/** Applies an ANSI color only when the output supports terminal styling.
 *
 * @param value Text to present.
 * @param color ANSI color sequence from `CLI_COLORS`.
 * @param isTTY Whether the destination is an interactive terminal.
 * @returns Colored text for TTY output, or plain text otherwise.
 */
export function colorize(value: string, color: string, isTTY: boolean): string {
  return isTTY ? `${color}${value}${CLI_COLORS.reset}` : value;
}
````
Herramientas utilizadas: find_file, read_file

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 3
   • Tokens entrada: 2372
   • Tokens salida: 303
   • Contexto estimado: 421 tokens
   • Tools último turno: 2
   • Nombres de tools: find_file, read_file

--------------------------------------------------
🧾 Tokens Entrada: 2372
🧾 Tokens Salida: 303
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 3
--------------------------------------------------
```

[↑ Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md) ·
[Siguiente: búsqueda en documentación →](documentation-search.md#caso-busqueda-documentacion)
