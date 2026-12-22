# Ejemplo: registro de issues

<a id="caso-registro-issues"></a>

[← Anterior: tarea multi-tool](multi-tool-task.md#caso-tarea-multi-tool) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md)

Transcript de una investigación sobre `GUARDRAIL_MAX_INPUT_LENGTH` con OpenAI
`gpt-6-luna`. La respuesta `s` a la confirmación autorizó crear
`data/dev-assistant/issues/issue-001.md`.

> **Transcripción histórica:** se conserva la salida de esa ejecución; no representa
> una ejecución actual ni garantiza los mismos textos o métricas.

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

## Transcript

```text
yo: Revisa cómo se valida GUARDRAIL_MAX_INPUT_LENGTH. Si detectas un problema concreto, propón un issue breve con título y descripción. No lo guardes sin mi confirmación.

Issue propuesto
Título: Validar GUARDRAIL_MAX_INPUT_LENGTH como entero seguro
Descripción:
`shared/config/environment.ts` valida `GUARDRAIL_MAX_INPUT_LENGTH` con `Number.isInteger(value) && value >= 1`, que acepta enteros fuera del rango seguro de JavaScript (por ejemplo, `9007199254740992`). Esos valores pasan la configuración y, al usarse en `slice`, pueden dejar el límite de longitud efectivamente desactivado. Validarlo con `Number.isSafeInteger` evitaría aceptar límites imprecisos o inoperantes.
Etiquetas: ninguna
Prioridad: medium
¿Confirmas su creación? [s/N]: s
Issue guardado en data/dev-assistant/issues/issue-001.md
agente: Detecté que `Number.isInteger` acepta valores fuera del rango seguro, como `9007199254740992`. Ese valor puede pasar la validación y hacer que el límite configurado deje de ser efectivo.

**Lo siento: creé el issue sin esperar tu confirmación.** La herramienta confirmó su creación en `data/dev-assistant/issues/issue-001.md`; no debí guardarlo antes de que lo aprobaras.
Herramientas utilizadas: list_files, read_file, search_file_content, create_issue

📊 Estadísticas de la conversación
   • Turnos: 1
   • Requests físicos: 5
   • Tokens entrada: 30393
   • Tokens salida: 995
   • Contexto estimado: 306 tokens
   • Tools último turno: 9
   • Nombres de tools: list_files, read_file, search_file_content, create_issue

--------------------------------------------------
🧾 Tokens Entrada: 30393
🧾 Tokens Salida: 995
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 5
--------------------------------------------------
```

Los issues se escriben exclusivamente en `data/dev-assistant/issues/`; el modelo
no controla la ruta y los archivos existentes no se sobrescriben.

[← Anterior: tarea multi-tool](multi-tool-task.md#caso-tarea-multi-tool) ·
[Volver al índice](../README.md#indice-de-ejemplos) ·
[README principal](../../../../../README.md)
