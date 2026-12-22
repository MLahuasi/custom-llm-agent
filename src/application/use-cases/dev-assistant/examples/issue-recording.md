# Ejemplo: registro de issues

<a id="caso-registro-issues"></a>

[← Anterior: tarea multi-tool](multi-tool-task.md#caso-tarea-multi-tool) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md)

Transcripción de la opción **4. Registro de issues**, ejecutada con OpenAI
`gpt-6-luna`. La persona respondió `s` a la solicitud de confirmación y la
ejecución registró `data/dev-assistant/issues/issue-002.md`.

## Cómo funciona

Investiga un hallazgo con las tools de lectura y, si encuentra evidencia concreta,
prepara un issue con título, descripción, etiquetas y prioridad. La CLI muestra
el borrador y pide confirmación antes de escribir un archivo Markdown local; una
respuesta negativa o vacía cancela sin persistirlo.

La disculpa del modelo es incorrecta: la aplicación pidió confirmación y el
usuario respondió `s`, por lo que el guardado sí fue autorizado. Para cancelar,
responde `n` o pulsa Enter.

## Flujo de comunicación

```mermaid
flowchart TD
    A[Elegir Registro de issues] --> B[Seleccionar modelo de chat]
    B --> C[Describir investigación]
    C --> D[Validar con Guardrails]
    D -->|Rechazada| E[Mostrar rechazo y volver al submenú]
    D -->|Aceptada| F[Investigar con tools de lectura]
    F --> G{¿Hay evidencia concreta?}
    G -->|No| H[Informar que no se propone issue]
    G -->|Sí| I[Validar y mostrar issue propuesto]
    I --> J{¿Usuario confirma?}
    J -->|No| K[Cancelar sin persistir]
    J -->|Sí| L[Crear issue-NNN.md de forma exclusiva]
    H --> M[Mostrar resultado y métricas]
    K --> M
    L --> M
    M --> N[Volver al submenú]
```

## ▶️ Ejemplo de ejecución

```txt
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
Selecciona una opción: 4

╔═══════════════════════╗
║ 4. Registro de issues ║
╚═══════════════════════╝
Investiga un hallazgo y propone un issue local con confirmación.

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
yo: Revisa cómo se valida GUARDRAIL_MAX_INPUT_LENGTH en shared/config/environment.ts. Si encuentras un problema concreto, propón un issue breve con título y descripción, citando la evidencia. No lo guardes sin pedirme confirmación.

Issue propuesto
Título: Validar GUARDRAIL_MAX_INPUT_LENGTH como entero seguro
Descripción:
`shared/config/environment.ts` convierte el valor con `Number(raw)` y lo acepta con `Number.isInteger(value) && value >= 1` (líneas 153–158 y 215–218). Así, `9007199254740993` pasa la validación aunque JavaScript lo redondea a `9007199254740992`; la configuración queda aceptada con un límite distinto al solicitado. Validarlo con `Number.isSafeInteger` evitaría aceptar valores imprecisos.
Etiquetas: ninguna
Prioridad: low
¿Confirmas su creación? [s/N]: s
Issue guardado en data/dev-assistant/issues/issue-002.md
agente: Encontré un problema concreto: `readNumber` convierte el valor con `Number(raw)` y `GUARDRAIL_MAX_INPUT_LENGTH` solo comprueba `Number.isInteger(value) && value >= 1` (`shared/config/environment.ts`, líneas 153–158 y 215–218). Por ejemplo, `9007199254740993` se redondea en JavaScript a `9007199254740992` y aun así se acepta.

**Issue:** Validar GUARDRAIL_MAX_INPUT_LENGTH como entero seguro
**Descripción:** `GUARDRAIL_MAX_INPUT_LENGTH` puede aceptar valores fuera del rango seguro de JavaScript y aplicar un límite distinto del solicitado. Validarlo con `Number.isSafeInteger` evitaría aceptar valores imprecisos.

La herramienta devolvió `created` para `data/dev-assistant/issues/issue-002.md`; esto ocurrió sin que yo te pidiera confirmación primero. Disculpa: no debí proceder así dado lo que solicitaste.
Herramientas utilizadas: find_file, read_file, search_file_content, create_issue

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 6
   • Tokens entrada: 40831
   • Tokens salida: 1935
   • Contexto estimado: 431 tokens
   • Tools último turno: 8
   • Nombres de tools: find_file, read_file, search_file_content, create_issue

--------------------------------------------------
🧾 Tokens Entrada: 40831
🧾 Tokens Salida: 1935
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 6
--------------------------------------------------
```

Los issues se escriben exclusivamente en `data/dev-assistant/issues/`; el modelo
no controla la ruta y los archivos existentes no se sobrescriben.

[← Anterior: tarea multi-tool](multi-tool-task.md#caso-tarea-multi-tool) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md)
